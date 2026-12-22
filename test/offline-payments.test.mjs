import {mkdtempDisposableSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHmac,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {seed} from '../server/seed.mjs'
import {FakeGateway,offlinePayments} from '../server/offline-payments.mjs'
import {restrictedDrive,privateStorage,deliveryFixture} from '../qa/private-delivery.mjs'

const sign=(raw,key)=>createHmac('sha256',key).update(raw).digest('hex')
function fixture(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const gateway=new FakeGateway(),store=seed()
 const keys={checkout:randomUUID(),webhooks:[randomUUID(),randomUUID()]}
 const reload=()=>offlinePayments(db,gateway,keys)
 const api=reload()
 const begin=(key='attempt')=>api.begin('buyer',key,store,{ids:['p1','p6'],revision:0,code:'CREATE20'})
 const pay=order=>{
  const p={id:'pay_'+randomUUID(),order_id:order.providerId,status:'captured',captured:true,currency:'INR',amount:71840}
  gateway.payments.set(p.id,p)
  return p
 }
 const reply=p=>({razorpay_payment_id:p.id,razorpay_order_id:p.order_id,razorpay_signature:sign(p.order_id+'|'+p.id,keys.checkout)})
 const event=(id,type='payment.captured')=>{
  const raw=Buffer.from(JSON.stringify({event:type,payload:{payment:{entity:{id}}}},null,2))
  return [raw,sign(raw,keys.webhooks[1])]
 }
 return {db,gateway,api,reload,begin,pay,reply,event}
}
test('Fake provider timeout and overlapping retries produce one order and one grant per line',async t=>{
 const {begin,gateway,api,pay,reply,db,event}=fixture(t)
 gateway.timeout=true
 assert.throws(()=>begin(),/timeout/)
 const attempts=await Promise.all(Array.from({length:10},()=>Promise.resolve().then(()=>begin())))
 assert.equal(gateway.orders.size,1)
 assert.equal(new Set(attempts.map(o=>o.id)).size,1)
 const order=attempts[0],p=pay(order)
 const call=()=>api.callback('buyer',order.id,reply(p))
 assert.throws(()=>api.callback('other',order.id,reply(p)))
 assert.throws(()=>api.callback('buyer',order.id,{...reply(p),razorpay_signature:'0'.repeat(64)}))
 for(const override of [{amount:1},{currency:'USD'},{captured:false}]){
  gateway.payments.set(p.id,{...p,...override});assert.throws(call)
 }
 gateway.payments.set(p.id,{...p,status:'authorized',captured:false})
 assert.equal(call(),'pending')
 assert.equal(api.allowed('buyer',order.id,'p1'),false)
 gateway.payments.set(p.id,p)
 assert.equal(call(),'fixture_verified')
 call()
 api.receive('callback-race',...event(p.id))
 assert.equal(db.prepare('select count(*) n from fake_outbox').get().n,2)
 assert.equal(api.allowed('other',order.id,'p1'),false)
 assert.equal(api.allowed('buyer',order.id,'p20'),false)
})
test('Signed raw inbox survives processor restart, duplicate, missing provider and late capture',t=>{
 const {api,begin,pay,event,reload,gateway,reply}=fixture(t)
 const order=begin(),p=pay(order)
 const [raw,sig]=event(p.id)
 assert.throws(()=>api.receive('event',Buffer.concat([raw,Buffer.from(' ')]),sig))
 assert.throws(()=>api.receive('event',raw,'invalid'))
 gateway.payments.delete(p.id)
 assert.throws(()=>api.receive('event',raw,sig),/unavailable/)
 gateway.payments.set(p.id,p)
 const worker=reload()
 assert.deepEqual(worker.recover(),[])
 assert.equal(worker.receive('event',raw,sig),'duplicate')
 assert.throws(()=>worker.receive('event',...event(p.id,'refund.processed')),/Conflicting/)
 assert.equal(worker.allowed('buyer',order.id,'p1'),true)
 gateway.payments.delete(p.id)
 assert.throws(()=>worker.receive('refund',...event(p.id,'refund.processed')),/unavailable/)
 assert.equal(worker.allowed('buyer',order.id,'p1'),false)
 gateway.payments.set(p.id,p)
 assert.deepEqual(worker.recover(),[])
 assert.equal(worker.callback('buyer',order.id,reply(p)),'revoked')
 assert.equal(worker.allowed('buyer',order.id,'p1'),false)
 const other=begin('next'),second=pay(other)
 second.disputed=true
 worker.recover()
 second.disputed=false
 worker.receive('late',...event(second.id))
 assert.equal(worker.allowed('buyer',other.id,'p1'),false)
})
test('Synthetic downloads enforce buyer, grant, expiry, single use and immediate revocation',async t=>{
 const {api,begin,pay}=fixture(t)
 const order=begin(),p=pay(order)
 let now=0
 const drive=restrictedDrive(),storage=privateStorage(()=>now)
 const server=deliveryFixture({allowed:api.allowed,drive,storage,authenticate:req=>({id:req.headers['x-fixture'],verified:req.headers['x-unverified']!=='yes'})})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const request=(path='download',ticket,id='buyer',verified=true)=>fetch(origin+'/'+path,{method:'POST',headers:{origin,'Content-Type':'application/json','X-Fixture':id,'X-Unverified':verified?'no':'yes'},body:JSON.stringify({receipt:order.id,product:'p1',ticket,owner:'buyer'})})
 const issue=async()=> (await (await request('ticket')).json()).ticket
 assert.equal((await request('ticket')).status,403)
 api.recover()
 drive.blocked=true
 assert.throws(()=>api.drain(drive),/Permission/)
 assert.equal((await request()).status,403)
 drive.blocked=false
 api.drain(drive)
 assert.equal((await request()).status,200)
 assert.equal((await request('download',undefined,'buyer',false)).status,403)
 const ticket=await issue()
 assert.equal((await request('download',ticket,'other')).status,403)
 assert.equal((await request('download',ticket)).status,200)
 assert.equal((await request('download',ticket)).status,403)
 const expired=await issue()
 now+=30000
 assert.equal((await request('download',expired)).status,403)
 const revoked=await issue()
 p.amount_refunded=1
 api.recover()
 assert.equal((await request()).status,403)
 assert.equal((await request('download',revoked)).status,403)
 api.drain(drive)
 assert.throws(()=>drive.read('buyer',order.id,'p1'))
})
test('File-backed inbox and outbox survive SQLite close and reopen',t=>{
 const temp=mkdtempDisposableSync(join(tmpdir(),'offline-orders-'))
 const path=join(temp.path,'test.sqlite')
 const gateway=new FakeGateway()
 const keys={checkout:randomUUID(),webhooks:[randomUUID()]}
 let db=new DatabaseSync(path)
 t.after(()=>{if(db.isOpen)db.close();temp.remove()})
 const restart=()=>{
  db.close()
  db=new DatabaseSync(path)
  return offlinePayments(db,gateway,keys)
 }
 const api=offlinePayments(db,gateway,keys)
 const order=api.begin('buyer','a',seed(),{revision:0,ids:['p1']})
 const raw=Buffer.from(JSON.stringify({event:'payment.captured',payload:{payment:{entity:{id:'payment'}}}}))
 assert.throws(()=>api.receive('evt',raw,sign(raw,keys.webhooks[0])),/unavailable/)
 gateway.payments.set('payment',{id:'payment',order_id:order.providerId,amount:49900,currency:'INR',status:'captured',captured:true})
 const worker=restart()
 assert.deepEqual(worker.recover(),[])
 const jobs=[]
 const sink={apply:(...args)=>jobs.push(args)}
 restart().drain(sink)
 restart().drain(sink)
 assert.deepEqual(jobs,[['buyer',order.id,'p1','grant']])
})

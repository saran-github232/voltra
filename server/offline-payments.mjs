// Test fixture only. No network transport or production permissions.
import {randomUUID,createHash} from 'node:crypto'
import {check,quote} from './store.mjs'
import {orderRequest,verifyCheckout,verifyWebhook,matchCapture} from './razorpay.mjs'

export class FakeGateway{
 orders=new Map()
 payments=new Map()
 create(request){
  const existing=this.orders.get(request.receipt)
  if(existing)return existing
  const order={...request,id:'order_'+randomUUID()}
  this.orders.set(order.receipt,order)
  if(this.timeout){this.timeout=false;throw Error('Provider timeout')}
  return order
 }
 fetch(id){
  const payment=this.payments.get(id)
  check(payment,'Payment unavailable')
  return structuredClone(payment)
 }
}

export function offlinePayments(db,gateway,{checkout,webhooks}){
 check(gateway instanceof FakeGateway&&checkout&&webhooks.length&&!webhooks.includes(checkout))
 db.exec(`
  create table if not exists fake_attempt(
   id text primary key, owner text not null, attempt text not null, basket text not null,
   amount integer not null, provider text unique, payment text unique, state text not null default 'pending',
   unique(owner,attempt));
  create table if not exists fake_inbox(event text primary key,digest text, payment text, processed integer default 0);
  create table if not exists fake_holds(payment text primary key);
  create table if not exists fake_access(receipt text,product text,active integer,primary key(receipt,product));
  create table if not exists fake_outbox(receipt text,product text,action text,done integer default 0,
    primary key(receipt,product,action));`)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 const get=(sql,...args)=>db.prepare(sql).get(...args)
 const all=(sql,...args)=>db.prepare(sql).all(...args)
 function transaction(fn){
  db.exec('begin immediate')
  try{const result=fn();db.exec('commit');return result}
  catch(error){db.exec('rollback');throw error}
 }
 function order(row){
  check(row,'Unknown order')
  return {id:row.id,status:row.state,providerId:row.provider,quote:{total:row.amount}}
 }
 function begin(owner,key,store,basket){
  check(typeof owner==='string'&&owner&&typeof key==='string'&&key.length>0&&key.length<=100)
  const {ids,code='',revision}=basket
  const data=JSON.stringify({ids,code,revision})
  const row=transaction(()=>{
   const prior=get('select * from fake_attempt where owner=? and attempt=?',owner,key)
   if(prior){check(prior.basket===data,'Attempt reused');return prior}
   check(revision===store.revision)
   const {total}=quote(store,{ids,code})
   check(total>0,'Free orders need a separate policy')
   const id=randomUUID()
   run('insert into fake_attempt(id,owner,attempt,basket,amount) values(?,?,?,?,?)',id,owner,key,data,total)
   return get('select * from fake_attempt where id=?',id)
  })
  if(row.provider)return order(row)
  // The fake gateway exposes receipt lookup for recovery after an ambiguous create.
  const request=orderRequest(order(row))
  const remote=gateway.orders.get(row.id)??gateway.create(request)
  check(remote.receipt===row.id&&remote.amount===row.amount&&remote.currency==='INR'&&remote.id)
  run('update fake_attempt set provider=? where id=? and provider is null',remote.id,row.id)
  return order(get('select * from fake_attempt where id=?',row.id))
 }
 function reconcile(paymentId,expectedReceipt,event){
  const p=gateway.fetch(paymentId)
  return transaction(()=>{
   const row=get('select * from fake_attempt where provider=?',p.order_id)
   check(row&&(!expectedReceipt||expectedReceipt===row.id)&&p.id===paymentId&&p.amount===row.amount&&p.currency==='INR','Payment mismatch')
   if(row.payment&&row.payment!==p.id)throw Error('Different payment requires review')
   const revoked=p.status==='refunded'||p.disputed===true||p.amount_refunded>0||get('select 1 from fake_holds where payment=?',p.id)
   let state=row.state
   if(state!=='revoked'&&revoked)state='revoked'
   else if(state==='pending'&&p.status==='captured'){
    matchCapture(order(row),p,paymentId)
    state='fixture_verified'
   }else if(state==='pending'&&p.status==='authorized')return state
   else if(state==='pending')throw Error('Unconfirmed payment')
   if(state!==row.state){
    run('update fake_attempt set state=?,payment=? where id=?',state,p.id,row.id)
    const active=state==='fixture_verified'?1:0
    for(const product of JSON.parse(row.basket).ids){
     run('insert or replace into fake_access values(?,?,?)',row.id,product,active)
     if(!active)run("update fake_outbox set done=1 where receipt=? and product=? and action='grant'",row.id,product)
     run('insert into fake_outbox(receipt,product,action) values(?,?,?)',row.id,product,active?'grant':'revoke')
    }
   }
   if(event)run('update fake_inbox set processed=1 where event=?',event)
   return state
  })
 }
 function callback(owner,id,reply){
  const row=get('select * from fake_attempt where owner=? and id=?',owner,id)
  return reconcile(verifyCheckout(order(row),reply,checkout),id)
 }
 function receive(event,raw,signature){
  check(typeof event==='string'&&event.length>0&&event.length<=120&&Buffer.isBuffer(raw)&&raw.length<=65536)
  let payload
  for(const key of webhooks){
   try{payload=verifyWebhook(raw,signature,key);break}catch{}
  }
  check(payload&&['payment.captured','payment.authorized','refund.processed','payment.dispute.created'].includes(payload.event),'Invalid webhook')
  const entity=payload.payload
  const hold=payload.event==='refund.processed'||payload.event==='payment.dispute.created'
  const id=entity?.payment?.entity?.id??(hold?(entity?.refund?.entity?.payment_id??entity?.dispute?.entity?.payment_id):undefined)
  check(typeof id==='string'&&id.length>0&&id.length<=100)
  const digest=createHash('sha256').update(raw).digest('hex')
  const row=transaction(()=>{
   run('insert or ignore into fake_inbox(event,digest,payment) values(?,?,?)',event,digest,id)
   const stored=get('select * from fake_inbox where event=?',event)
   check(stored.digest===digest,'Conflicting event')
   if(hold)run('insert or ignore into fake_holds values(?)',id)
   return stored
  })
  if(!row.processed)return reconcile(id,null,event)
  return 'duplicate'
 }
 function recover(){
  const failed=[]
  for(const e of all('select * from fake_inbox where processed=0')){
   try{reconcile(e.payment,null,e.event)}catch{failed.push(e.event)}
  }
  for(const p of gateway.payments.values()){
   if(!get('select id from fake_attempt where provider=?',p.order_id))continue
   try{reconcile(p.id)}catch{failed.push(p.id)}
  }
  return failed
 }
 function drain(adapter){
  for(const job of all('select * from fake_outbox where done=0 order by rowid')){
   const {receipt,product,action}=job
   const {owner,state}=get('select owner,state from fake_attempt where id=?',receipt)
   if(action==='grant'&&(state!=='fixture_verified'||!allowed(owner,receipt,product)))continue
   adapter.apply(owner,receipt,product,action)
   run('update fake_outbox set done=1 where receipt=? and product=? and action=?',receipt,product,action)
  }
 }
 function allowed(owner,receipt,product){
  return !!get("select 1 from fake_access a join fake_attempt b on a.receipt=b.id where b.owner=? and a.receipt=? and a.product=? and a.active=1 and b.state='fixture_verified' and not exists(select 1 from fake_holds where payment=b.payment)",owner,receipt,product)
 }
 return {begin,callback,receive,reconcile,recover,drain,allowed}
}

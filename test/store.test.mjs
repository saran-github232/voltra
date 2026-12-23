import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {get} from 'node:http'
import {seed} from '../server/seed.mjs'
import {edit,catalog,quote,delivery} from '../server/store.mjs'
import {database,server} from '../server.mjs'
import {pair,approve,setAdmin} from '../server/access.mjs'
const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

test('21 distinct categories include separate Udemy and online courses',()=>{
 const s=seed()
 assert.equal(new Set(s.categories.map(c=>c.name)).size,21)
 assert.deepEqual(s.categories.filter(c=>c.course).map(c=>c.name),['Online courses','Udemy'])
 edit(s,{area:'categories',value:{name:'Workshops',group:'Learning',course:true}})
 assert.equal(catalog(s).categories[0].course,true)
 assert.throws(()=>edit(s,{area:'categories',remove:true,id:'c1'}))
})
test('Sample files and durable progress require an owned, active demo line',async t=>{
 const {store,db}=await setup(t)
 const buyer=async()=> (await store('/api/catalog')).headers.get('set-cookie').split(';')[0]
 const a=await buyer(),b=await buyer()
 const {id}=await (await store('/api/order',{ids:['p20'],revision:0,total:129900,key:randomUUID()},a)).json()
 const line={id,product:'p20',index:1,done:true}
 const call=(path,owner=a,input=line)=>store('/api/'+path,input,owner)
 for(const path of ['progress','sample'])assert.equal((await call(path)).status,400)
 await call('simulate')
 for(const path of ['progress','sample']){
  assert.equal((await call(path,b)).status,400)
  assert.equal((await call(path,a,{...line,product:'p6'})).status,400)
 }
 assert.match((await (await call('sample')).json()).text,/Python Masterclass/)
 for(const bad of [{index:-1},{index:8},{done:'true'}])assert.equal((await call('progress',a,{...line,...bad})).status,400)
 for(let i=0;i<2;i++)assert.deepEqual(await (await call('progress')).json(),{completed:[1]})
 assert.deepEqual((await (await store('/api/library',undefined,a)).json())[0].items[0].completed,[1])
 assert.deepEqual(await (await call('progress',a,{...line,done:false})).json(),{completed:[]})
 db.prepare("update orders set content=json_set(content,'$.status','revoked') where id=?").run(id)
 for(const path of ['progress','sample'])assert.equal((await call(path)).status,400)
})
test('Photo descriptions follow images and reject private links and malformed values',()=>{
 const s=seed(),item={...s.products[0],photos:[pixel]}
 const save=photoAlts=>edit(s,{area:'products',id:item.id,value:{...item,photoAlts}})
 for(const values of [null,[],[1],['x'.repeat(201)],['drive.google.com/private']])assert.throws(()=>save(values))
 save(['  Input example  '])
 assert.deepEqual(catalog(s).products[0].photoAlts,['Input example'])
})
test('paid pair excludes duplicate IDs and free items',()=>{
 const s=seed()
 assert.equal(quote(s,{ids:['p1','p6']}).savings,8980)
 assert.equal(quote(s,{ids:['p1','p12']}).savings,0)
 assert.equal(quote(s,{ids:['p12']}).total,0)
 for(const ids of [[],['p1','p1'],['p19'],['missing']])assert.throws(()=>quote(s,{ids}))
})
test('thresholds in rupees, totals in paise, higher automatic discount wins',()=>{
 const s=seed()
 for(const [price,percent] of [[3999,0],[4000,15],[4999,15],[5000,25]]){
  s.products[0].price=price
  assert.equal(quote(s,{ids:['p1']}).savings,price*percent)
 }
 assert.equal(quote(s,{ids:['p1','p6'],code:'CREATE20'}).savings,5399*25)
})
test('case-insensitive coupon applies to eligible lines only, never stacks',()=>{
 const s=seed(),ids=['p1','p6','p0']
 assert.equal(quote(s,{ids,code:' create20 '}).savings,898*20)
 assert.equal(quote(s,{ids,code:'NOPE'}).savings,1247*10)
 s.rules[3].targets=['p1']
 assert.equal(quote(s,{ids,code:'CREATE20'}).savings,1247*10)
 s.rules[3].minItems=2
 assert.equal(quote(s,{ids:['p1'],code:'CREATE20'}).savings,0)
})
test('admin adds, updates, pauses and removes products, blocks referenced removal',()=>{
 const s=seed(),area='products'
 edit(s,{area,value:{...s.products[0],name:'New',photos:[pixel]}})
 const p=s.products[0],id=p.id
 assert.equal(catalog(s).products[0].photos.length,1)
 edit(s,{area,id,value:{...p,status:'paused'}})
 assert.ok(!catalog(s).products.some(p=>p.id===id))
 assert.throws(()=>quote(s,{ids:[id]}))
 edit(s,{area,id,remove:true})
 assert.equal(s.products.length,21)
 assert.throws(()=>edit(s,{area,id:'p6',remove:true}))
 for(const patch of [{price:-1},{drive:'https://drive.google.com.example/a'},{photos:['data:image/svg+xml;base64,xx']},{photos:['data:image/jpeg;base64,/9j/abcd']},{photos:[pixel.slice(0,-8)]},{photos:Array(6).fill(pixel)}]){
  assert.throws(()=>edit(s,{area,value:{...p,...patch}}))
 }
})
test('manual and automatic rules can target one or more products',()=>{
 const s=seed(),area='rules'
 edit(s,{area,value:{...s.rules[0],targets:['p1','p0'],percent:50,minSpend:848}})
 const id=s.rules[0].id
 assert.equal(quote(s,{ids:['p1','p0','p6']}).savings,42400)
 edit(s,{area,id,value:{...s.rules[0],code:'special',minItems:1,minSpend:0,targets:['p0']}})
 assert.equal(quote(s,{ids:['p0'],code:'special'}).total,17450)
 edit(s,{area,id,remove:true})
 assert.equal(quote(s,{ids:['p0'],code:'special'}).savings,0)
})
test('local demo never releases Drive fields even with a verified flag',()=>{
 const items=[{drive:'https://drive.google.com/file/d/fixture'}]
 const order={owner:'a',items,status:'verified'}
 assert.throws(()=>delivery(order,'a'))
 assert.throws(()=>delivery(order,'b'))
 assert.throws(()=>delivery({...order,status:'pending'},'a'))
 assert.equal(delivery({...order,status:'demo'},'a').items[0].drive,undefined)
})
async function setup(t){
 const db=database()
 const instances=[]
 t.after(()=>{for(const app of instances)app.close();db.close()})
 async function listen(admin){
  const app=server(db,admin).listen(0,'127.0.0.1')
  instances.push(app)
  await once(app,'listening')
  const origin='http://127.0.0.1:'+app.address().port
  const access=admin?pair(db):null
  if(admin)approve(db,access.request)
  return (path,body,cookie='',from=origin,token=access?.token||'')=>fetch(origin+path,{redirect:'manual',method:body?'POST':'GET',headers:{cookie,origin:from,'X-Vaultora-Admin':token,'content-type':'application/json'},body:JSON.stringify(body)})
 }
 return {db,store:await listen(false),admin:await listen(true)}
}
test('HTTP separation, stale edits and invalid origins',async t=>{
 const {store,admin}=await setup(t)
 for(const path of ['/admin.js','/server.mjs','/data/demo.sqlite','/api/manage'])assert.ok(!(await store(path)).ok)
 for(const path of ['/','/style.css','/shop.js','/covers.js','/folder.svg'])assert.ok((await store(path)).ok)
 assert.equal((await admin('/api/manage',undefined,'','http://example.com')).status,400)
 const update={area:'categories',revision:0,value:{name:'New',group:'Development'}}
 assert.ok((await admin('/api/edit',update)).ok)
 assert.equal((await admin('/api/edit',update)).status,400)
})
test('HTTP order tampering, retry, session isolation and private lesson snapshot',async t=>{
 const {store,admin}=await setup(t)
 const p=seed().products.find(p=>p.id==='p20')
 p.drive='https://drive.google.com/file/d/fixture'
 p.lessons[0].content='private practice text'
 assert.ok((await admin('/api/edit',{area:'products',revision:0,id:p.id,value:p})).ok)
 const response=await store('/api/catalog')
 const cookie=res=>res.headers.get('set-cookie').split(';')[0]
 const a=cookie(response),b=cookie(await store('/api/catalog'))
 assert.doesNotMatch(await response.text(),/fixture|private practice text|CREATE20/)
 const order={ids:['p20'],revision:1,total:129900,key:randomUUID(),status:'verified'}
 for(const patch of [{total:1},{revision:0}])assert.equal((await store('/api/order',{...order,...patch},a)).status,400)
 const create=async()=> (await store('/api/order',order,a)).json()
 const [first,second]=await Promise.all([create(),create()])
 assert.ok(first.id)
 assert.equal(first.id,second.id)
 assert.equal((await store('/api/order',{...order,code:'different'},a)).status,400)
 const library=async owner=>(await store('/api/library',undefined,owner)).json()
 assert.deepEqual(await library(a),[])
 assert.equal((await store('/api/simulate',first,b)).status,400)
 for(let i=0;i<2;i++)assert.ok((await store('/api/simulate',first,a)).ok)
 assert.deepEqual(await library(b),[])
 const receipts=await library(a)
 assert.equal(receipts.length,1)
 assert.equal(receipts[0].items[0].lessons[0].content,'private practice text')
 assert.doesNotMatch(JSON.stringify(receipts),/fixture/)
})
test('duplicate records never mutate settings on failure',()=>{
 const s=seed(),before=structuredClone(s)
 assert.throws(()=>edit(s,{area:'categories',value:s.categories[0]}),/Duplicate/)
 assert.throws(()=>edit(s,{area:'rules',id:'r0',value:{...s.rules[3],code:'create20'}}),/Duplicate/)
 assert.deepEqual(s,before)
})
test('coupon feedback uses the actual winner even if an automatic label matches',()=>{
 const s=seed(),code='CREATE20'
 s.rules[0].name=code
 assert.match(quote(s,{ids:['p1','p13'],code}).note,/Automatic/)
 s.rules[0].percent=20
 assert.match(quote(s,{ids:['p1','p6'],code}).note,/Automatic/)
})
test('external document navigation allowed, cross-site API reads still denied',async t=>{
 const db=database(),app=server(db).listen(0,'127.0.0.1')
 t.after(()=>{app.close();db.close()})
 await once(app,'listening')
 const visit=path=>new Promise((resolve,reject)=>{
  get({host:'127.0.0.1',port:app.address().port,path,headers:{
   'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate','sec-fetch-dest':'document'
  }},res=>{res.resume();resolve(res.statusCode)}).on('error',reject)
 })
 assert.equal(await visit('/'),200)
 assert.equal(await visit('/api/library'),400)
})
test('admin course, photo, coupon and storefront lifecycle over HTTP',async t=>{
 const {store,admin}=await setup(t)
 let revision=0
 async function save(area,value,id,remove=false){
  const res=await admin('/api/edit',{area,value,id,remove,revision})
  const s=await res.json()
  assert.ok(res.ok,s.error)
  assert.equal(s.revision,++revision)
  return s[area][0]
 }
 const cat=await save('categories',{name:'Demo course',group:'Learning',course:true})
 const p=await save('products',{...seed().products[0],category:cat.id,name:'Sample',price:250,photos:[pixel],lessons:[{title:'A',content:'B'}],status:'soon'})
 const response=await store('/api/catalog'),cookie=response.headers.get('set-cookie').split(';')[0]
 const list=await response.json()
 assert.equal(list.products[0].photos[0],pixel)
 assert.deepEqual(list.products[0].outline,['A'])
 const ids=[p.id]
 assert.equal((await store('/api/quote',{ids},cookie)).status,400)
 await save('products',{...p,status:'active'},p.id)
 const rule=await save('rules',{...seed().rules[3],targets:ids,code:'TRIAL',percent:100})
 const payload={ids,revision,code:'TRIAL'}
 const q=await (await store('/api/quote',payload,cookie)).json()
 assert.equal(q.total,0)
 const order=await (await store('/api/order',{...payload,key:randomUUID(),total:0},cookie)).json()
 assert.ok(order.id)
 await save('products',{...p,status:'paused'},p.id)
 assert.equal((await store('/api/simulate',{id:order.id},cookie)).status,400)
 assert.match((await (await store('/api/quote',payload,cookie)).json()).error,/Catalog changed/)
 assert.ok(!(await (await store('/api/catalog')).json()).products.some(x=>x.id===p.id))
 await save('rules',null,rule.id,true)
 await save('products',null,p.id,true)
 await save('categories',null,cat.id,true)
 const {accessUntil,orders,...restored}=await (await admin('/api/manage')).json()
 assert.equal(orders[0].id,order.id)
 assert.equal(orders[0].status,'pending')
 assert.equal(orders[0].total,0)
 assert.deepEqual(Object.keys(orders[0].items[0]).sort(),['id','name','price'])
 assert.ok(accessUntil>Date.now())
 assert.deepEqual(restored,{...seed(),revision})
})
test('bad request methods and malformed data fail without disrupting subsequent orders',async t=>{
 const {store,admin}=await setup(t)
 const cookie=(await store('/api/catalog')).headers.get('set-cookie').split(';')[0]
 assert.equal((await admin('/api/manage',{})).status,400)
 assert.equal((await store('/api/order',undefined,cookie)).status,400)
 for(const body of [{ids:[null]},{ids:['p1'],code:'x'.repeat(33)},{ids:{}}]){
  assert.equal((await store('/api/quote',body,cookie)).status,400)
 }
 const body={ids:['p12'],revision:0,total:0,key:randomUUID()}
 const {id}=await (await store('/api/order',body,cookie)).json()
 const receipt=await (await store('/api/simulate',{id},cookie)).json()
 assert.equal(receipt.quote.total,0)
 assert.equal(receipt.status,'demo')
})
test('admin approval, expiry, lock and origin enforcement',async t=>{
 const {admin,db}=await setup(t)
 const get=token=>admin('/api/manage',undefined,'',undefined,token)
 const post=(path,token,origin)=>admin('/api/'+path,{},'',origin,token)
 assert.equal((await get('')).status,401)
 assert.equal((await post('edit','')).status,401)
 assert.equal((await post('pair','','http://example.com')).status,400)
 const {request,token}=await (await post('pair','')).json()
 assert.equal((await get(token)).status,401)
 approve(db,request)
 assert.throws(()=>approve(db,request))
 assert.equal((await get(token)).status,200)
 assert.equal((await post('edit',token,'http://example.com')).status,400)
 assert.equal((await post('logout',token)).status,200)
 assert.equal((await get(token)).status,401)
 const expired=pair(db)
 db.prepare('UPDATE adminAccess SET expires=0').run()
 assert.throws(()=>approve(db,expired.request))
 assert.equal((await admin('/api/manage')).status,401)
})
test('buyer sessions must exist and expire server-side',async t=>{
 const {db,store}=await setup(t)
 const c=(await store('/api/catalog')).headers.get('set-cookie').split(';')[0]
 assert.ok((await store('/api/quote',{ids:['p1']},c)).ok)
 db.prepare('UPDATE buyers SET expires=0').run()
 assert.equal((await store('/api/quote',{ids:['p1']},c)).status,400)
 assert.deepEqual(await (await store('/api/library',undefined,c)).json(),[])
})
test('reject Drive links in customer-visible fields and non-boolean removal flags',()=>{
 const s=seed(),p=s.products[0]
 for(const patch of [{description:'https://drive.google.com/file/d/example'},{name:'Docs.google.com/document/d/demo'},{lessons:[{title:'Title',content:'drive.google.com/open?id=example'}]}]){
  assert.throws(()=>edit(s,{area:'products',value:{...p,...patch}}),/private field/)
 }
 assert.throws(()=>edit(s,{area:'products',remove:'false',id:'p20'}))
 assert.deepEqual(s,seed())
})
test('legacy text redaction, demo snapshots and payment routes stay isolated',async t=>{
 const {db,store}=await setup(t)
 const s=seed()
 s.products[0].description='Sample https://drive.google.com/file/d/old'
 s.products[0].drive='https://drive.google.com/file/d/private'
 db.prepare('UPDATE settings SET content=?').run(JSON.stringify(s))
 const response=await store('/api/catalog')
 assert.doesNotMatch(await response.text(),/drive\.google\.com/i)
 assert.match(response.headers.get('content-security-policy'),/form-action 'none'/)
 assert.equal(response.headers.get('cache-control'),'no-store')
 const cookie=response.headers.get('set-cookie').split(';')[0]
 const body={ids:['p1'],revision:0,total:49900,key:randomUUID(),status:'verified'}
 const {id}=await (await store('/api/order',body,cookie)).json()
 assert.ok(id)
 const snapshot=JSON.parse(db.prepare('SELECT content FROM orders WHERE id=?').get(id).content)
 assert.equal(snapshot.status,'pending')
 assert.equal(snapshot.items[0].drive,undefined)
 assert.equal((await store('/api/simulate',{id},cookie,'http://example.com')).status,400)
 for(const path of ['/api/verify','/api/webhook','/api/delivery','/api/pair','/api/edit']){
  assert.equal((await store(path,{id},cookie)).status,400)
 }
 assert.deepEqual(await (await store('/api/library',undefined,cookie)).json(),[])
})
test('slash admin, local password rotation, session revocation and throttling',async t=>{
 const {store,admin,db}=await setup(t)
 const login={username:'fixture',password:'fictional-password-a'}
 const next={username:'renamed',password:'fictional-password-b'}
 setAdmin(db,login.username,login.password)
 for(const route of ['/admin','/admin/']){
  const redirect=await store(route)
  assert.equal(redirect.status,302)
  assert.equal(redirect.headers.get('location'),'http://127.0.0.1:4311/admin')
  assert.match(await (await admin(route)).text(),/id="localLogin"/)
 }
 assert.equal((await store('/api/login',login)).status,400)
 assert.equal((await admin('/api/login',login,'','http://example.com')).status,400)
 assert.equal((await admin('/api/pair',{})).status,400)
 assert.equal((await admin('/api/manage')).status,401)
 const sign=async fields=>(await admin('/api/login',fields)).json()
 const {token}=await sign(login)
 assert.ok(token)
 const use=(path,body)=>admin('/api/'+path,body,'',undefined,token)
 assert.ok((await use('manage')).ok)
 const update={...next,currentName:login.username,currentPassword:login.password}
 assert.equal((await use('account',{...update,currentPassword:'wrong'})).status,400)
 assert.ok((await use('account',update)).ok)
 assert.equal((await use('manage')).status,401)
 assert.ok((await sign(login)).error)
 assert.ok((await sign(next)).token)
 for(let i=0;i<5;i++)assert.ok((await sign({...next,username:'wrong'})).error)
 assert.match((await sign(next)).error,/one minute/)
})

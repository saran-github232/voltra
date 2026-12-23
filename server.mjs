import {branded,storeName} from './branding.mjs'
import {createServer} from 'node:http'
import {randomUUID,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {seed} from './server/seed.mjs'
import {initializeAccess,approve,authorized,pair,revoke,buyer,configured,setAdmin,signIn} from './server/access.mjs'
import {check,Invalid,edit,catalog,quote,delivery,publicJSON} from './server/store.mjs'

export function database(path=':memory:'){
 const db=new DatabaseSync(path)
 db.exec(`CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, content TEXT);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, owner TEXT, request TEXT, content TEXT, UNIQUE(owner,request))`)
 db.prepare('INSERT OR IGNORE INTO settings VALUES (1,?)').run(JSON.stringify(seed()))
 initializeAccess(db)
 return db
}

function api(db,admin,path,body,owner){
 const s=JSON.parse(db.prepare('SELECT content FROM settings').get().content)
 if(admin){
  if(path==='/api/manage'){
   const orders=db.prepare('SELECT content FROM orders ORDER BY rowid DESC LIMIT 100').all().map(row=>{
    const {id,status,createdAt,items,quote}=JSON.parse(row.content)
    return {id,status,createdAt,items:items.map(({id,name,price})=>({id,name,price})),
     subtotal:quote.subtotal,savings:quote.savings,total:quote.total}
   })
   return {...s,orders}
  }
  check(path==='/api/edit'&&body)
  check(body.revision===s.revision,'Another edit was saved. Refresh before continuing.')
  edit(s,body)
  db.prepare('UPDATE settings SET content=?').run(JSON.stringify(s))
  return s
 }
 if(path==='/api/catalog')return catalog(s)
 if(path==='/api/library'){
  return db.prepare('SELECT content FROM orders WHERE owner=? ORDER BY rowid DESC').all(owner)
   .map(row=>JSON.parse(row.content)).filter(o=>o.status==='demo').map(o=>delivery(o,owner))
 }
 check(body)
 if(path==='/api/quote'){
  check(body.revision===undefined||body.revision===s.revision,'Catalog changed. Reload to review your cart.')
  return quote(s,body)
 }
 if(path==='/api/order'){
  check(typeof body.key==='string'&&/^[a-f0-9-]{36}$/.test(body.key))
  const prior=db.prepare('SELECT content FROM orders WHERE owner=? AND request=?').get(owner,body.key)
  const fingerprint=JSON.stringify([body.ids,body.code,body.revision,body.total])
  if(prior){
   const order=JSON.parse(prior.content)
   check(order.fingerprint===fingerprint,'Request key reused')
   return {id:order.id,quote:order.quote}
  }
  const q=quote(s,body)
  check(s.revision===body.revision&&q.total===body.total,'Prices changed. Refresh and review your cart.')
  const items=body.ids.map(id=>{
   const {name,price,lessons}=s.products.find(p=>p.id===id)
   return {id,name,price,lessons}
  })
  const order={id:randomUUID(),createdAt:new Date().toISOString(),owner,fingerprint,items,quote:q,status:'pending',revision:s.revision}
  db.prepare('INSERT INTO orders VALUES (?,?,?,?)').run(order.id,owner,body.key,JSON.stringify(order))
  return {id:order.id,quote:q}
 }
 if(path==='/api/sample'||path==='/api/progress'){
  check(typeof body.id==='string'&&typeof body.product==='string')
  const row=db.prepare('SELECT content FROM orders WHERE owner=? AND id=?').get(owner,body.id)
  check(row,'Sample unavailable')
  const order=JSON.parse(row.content)
  const item=delivery(order,owner).items.find(p=>p.id===body.product)
  check(item,'Sample unavailable')
  if(path==='/api/sample'){
   return {text:storeName+' demo sample for '+item.name+'\n'+(item.lessons.map(l=>l.title).join('\n')||'Project checklist\n1. Define your audience\n2. Choose your format\n3. Draft, review and export')}
  }
  const line=order.items.find(p=>p.id===body.product)
  check(Number.isInteger(body.index)&&body.index>=0&&body.index<line.lessons.length&&typeof body.done==='boolean')
  const completed=new Set(line.completed||[])
  if(body.done)completed.add(body.index)
  else completed.delete(body.index)
  line.completed=[...completed].sort((a,b)=>a-b)
  db.prepare('UPDATE orders SET content=? WHERE id=? AND owner=?').run(JSON.stringify(order),order.id,owner)
  return {completed:line.completed}
 }
 if(path==='/api/simulate'){
  check(typeof body.id==='string')
  const row=db.prepare('SELECT content FROM orders WHERE owner=? AND id=?').get(owner,body.id)
  check(row,'Order unavailable')
  const order=JSON.parse(row.content)
  if(order.status==='pending'){
   check(order.revision===s.revision,'Catalog changed. Refresh and review your cart.')
   order.status='demo'
   db.prepare('UPDATE orders SET content=? WHERE id=?').run(JSON.stringify(order),order.id)
  }
  return delivery(order,owner)
 }
 throw new Invalid('Unknown endpoint')
}
export function server(db,admin=false){
 const assets=admin?['admin.html','admin.js','motion.js','style.css','money.js']:['index.html','shop.js','motion.js','birds.js','style.css','folder.svg','covers.js','money.js']
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  res.setHeader('Content-Type','application/json; charset=utf-8')
  try{
   const host='127.0.0.1:'+req.socket.localPort
   check(req.headers.host===host&&(!req.headers.origin||req.headers.origin==='http://'+host),'Open the local 127.0.0.1 URL')
   const path=req.url.split('?')[0]
   const adminPage=path==='/admin'||path==='/admin/'
   const navigation=req.method==='GET'&&req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'&&(adminPage||['/','/'+assets[0]].includes(path))
   check(navigation||!req.headers['sec-fetch-site']||['none','same-origin'].includes(req.headers['sec-fetch-site']),'Cross-origin request blocked')
   if(!path.startsWith('/api/')){
    check(req.method==='GET'||req.method==='HEAD')
    if(adminPage&&!admin){
     res.writeHead(302,{Location:'http://127.0.0.1:4311/admin'}).end()
     return
    }
    const file=path==='/'||adminPage?assets[0]:path.slice(1)
    if(!assets.includes(file)){res.statusCode=404;return res.end('{}')}
    const type={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}[file.split('.').pop()]
    res.setHeader('Content-Type',type+'; charset=utf-8')
    const content=readFileSync(new URL('./public/'+file,import.meta.url))
    return res.end(file.endsWith('.html')?branded(content.toString('utf8')):content)
   }
   const reads=admin?['/api/manage']:['/api/catalog','/api/library']
   const writes=admin?['/api/edit','/api/pair','/api/logout','/api/login','/api/account']:['/api/quote','/api/order','/api/simulate','/api/progress','/api/sample']
   check(req.method==='GET'?reads.includes(path):req.method==='POST'&&writes.includes(path),'Unknown endpoint or method')
   const token=req.headers['x-vaultora-admin']
   const accessUntil=admin&&authorized(db,token)
   if(admin&&path!=='/api/pair'&&path!=='/api/login'&&!accessUntil){
    res.statusCode=401
    return res.end(JSON.stringify({error:'Sign in to manage the store.'}))
   }
   const owner=admin?null:buyer(db,req,res)
   let body
   if(req.method==='POST'){
    check(req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json')
    const chunks=[]
    let size=0
    for await(const chunk of req){
     size+=chunk.length
     check(size<=(path==='/api/edit'?5000000:16384),'Request too large')
     chunks.push(chunk)
    }
    body=JSON.parse(Buffer.concat(chunks).toString())
    check(body&&typeof body==='object'&&!Array.isArray(body))
   }else check(req.method==='GET')
   if(path==='/api/login')return res.end(JSON.stringify(signIn(db,body)))
   if(path==='/api/account'){
    check(authorized(db,token),'Session expired')
    signIn(db,{username:body.currentName,password:body.currentPassword},true)
    setAdmin(db,body.username,body.password,true)
    return res.end('{}')
   }
   if(path==='/api/pair'){
    check(!configured(db),'Sign in with your local admin account.')
    return res.end(JSON.stringify(pair(db)))
   }
   if(path==='/api/logout'){revoke(db,token);return res.end('{}')}
   if(admin)check(authorized(db,token),'Approval expired')
   const result=api(db,admin,path,body,owner)
   res.end(admin?JSON.stringify({...result,accessUntil}):publicJSON(result))
  }catch(e){
   res.statusCode=e instanceof Invalid||e instanceof SyntaxError?400:500
   res.end(JSON.stringify({error:e instanceof Invalid?e.message:'Request failed'}))
  }
 })
}
if(import.meta.main&&['init-admin','reset-admin'].includes(process.argv[2])){
 mkdirSync('data',{recursive:true})
 const db=database('data/demo.sqlite')
 try{
  const password=randomBytes(18).toString('base64url')
  setAdmin(db,'admin',password,process.argv[2]==='reset-admin')
  console.log('Local review account created. Save this temporary password now.\nUsername: admin\nPassword: '+password)
 }catch(e){console.error(e instanceof Invalid?e.message:'Unable to configure local admin.');process.exitCode=1}
 finally{db.close()}
}else if(import.meta.main&&process.argv[2]==='approve'){
 const db=new DatabaseSync('data/demo.sqlite',{open:true})
 try{approve(db,process.argv[3]);console.log('Approved for one hour. Return to the admin tab.')}
 catch(e){console.error(e instanceof Invalid?e.message:'Start the demo server first.');process.exitCode=1}
 finally{db.close()}
}else if(import.meta.main){
 mkdirSync('data',{recursive:true})
 const db=database('data/demo.sqlite')
 const listeners=[]
 for(const [admin,port] of [[false,4310],[true,4311]]){
  const app=server(db,admin)
  listeners.push(app)
  app.once('error',error=>{
   console.error(error.code==='EADDRINUSE'?'Port '+port+' is in use. Check whether the store is already running.':error.message)
   for(const listener of listeners)listener.close()
   process.exitCode=1
  })
  app.listen(port,'127.0.0.1',()=>console.log(admin?'Admin':'Store','http://127.0.0.1:'+port))
 }
}

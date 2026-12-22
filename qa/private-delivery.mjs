// Isolated HTTP contract for tests only. No cloud clients, files or real grants.
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {check} from '../server/store.mjs'

const line=(...args)=>JSON.stringify(args)
export function restrictedDrive(){
 const grants=new Set()
 return {
  blocked:false,
  apply(owner,receipt,product,action){
   const key=line(owner,receipt,product)
   if(action==='revoke'){grants.delete(key);return}
   check(!this.blocked,'Permission failed')
   grants.add(key)
  },
  read(owner,receipt,product){
   check(!this.blocked&&grants.has(line(owner,receipt,product)))
   return 'Restricted Drive fixture'
  }
 }
}
export function privateStorage(now=Date.now){
 const tickets=new Map()
 return {
  issue(owner,receipt,product){
   const ticket=randomUUID()
   for(const [key,item] of tickets)if(item.expires<=now())tickets.delete(key)
   tickets.set(ticket,{line:line(owner,receipt,product),expires:now()+30000})
   return ticket
  },
  read(owner,receipt,product,ticket){
   const item=tickets.get(ticket)
   check(item&&item.line===line(owner,receipt,product)&&item.expires>now())
   tickets.delete(ticket)
   return 'Private storage fixture'
  }
 }
}
export function deliveryFixture({authenticate,allowed,drive,storage}){
 // Test server only. Bind to loopback and inject a synthetic identity resolver.
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Type','application/json')
  try{
   const origin='http://127.0.0.1:'+req.socket.localPort
   check(req.headers.host===origin.slice(7)&&req.headers.origin===origin&&req.method==='POST'&&req.headers['content-type']==='application/json')
   const session=authenticate(req)
   check(session?.verified===true&&typeof session.id==='string')
   const chunks=[]
   let size=0
   for await(const chunk of req){size+=chunk.length;check(size<=2048);chunks.push(chunk)}
   const {receipt,product,ticket}=JSON.parse(Buffer.concat(chunks).toString())
   check(authenticate(req)?.id===session.id&&authenticate(req)?.verified===true)
   const args=[session.id,receipt,product]
   check(typeof product==='string'&&typeof receipt==='string'&&allowed(...args))
   if(req.url==='/ticket')return res.end(JSON.stringify({ticket:storage.issue(...args)}))
   check(req.url==='/download')
   const text=ticket===undefined?drive.read(...args):storage.read(...args,ticket)
   res.setHeader('Content-Type','text/plain; charset=utf-8')
   res.setHeader('Content-Disposition','attachment; filename="fixture.txt"')
   res.end(text)
  }catch{res.writeHead(403).end('{}')}
 })
}

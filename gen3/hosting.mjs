import {readFileSync,lstatSync} from 'node:fs'

export const assets=['index.html','admin.html','style.css','folder.svg','shop.js','motion.js','birds.js','admin.js']
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}
export function policy(origin){
 const url=new URL(origin)
 if(url.origin!==origin||!/^https?:$/.test(url.protocol)||!/^[\w.:-]+$/.test(url.host))throw Error('Invalid backend origin')
 return "default-src 'self'; connect-src 'self' "+url.origin+"; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'"
}
export function headers(origin){
 return {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()','X-Frame-Options':'DENY',
  'Content-Security-Policy':policy(origin)+"; frame-ancestors 'none'"}
}
export function serveAssets(req,res,backend){
 for(const [k,v] of Object.entries(headers(backend)))res.setHeader(k,v)
 const path=req.url.split('?')[0]
 const file=path==='/'?'index.html':['/admin','/admin/'].includes(path)?'admin.html':path.slice(1)
 if(!path.startsWith('/')||!assets.includes(file)||req.method!=='GET')return res.writeHead(404).end()
 try{
  const target='dist-gen3/'+file
  if(!lstatSync(target).isFile())return res.writeHead(404).end()
  const data=readFileSync(target)
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]+'; charset=utf-8'}).end(data)
 }catch{res.writeHead(500).end()}
}

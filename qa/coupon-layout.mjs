import {branded} from '../branding.mjs'
// Standalone local browser check. No persistent database or production routes.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {database,server} from '../server.mjs'

const store=server(database())
const index=branded(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'))
const report=readFileSync(new URL('./coupon-layout.html',import.meta.url))
createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:4322'){res.writeHead(400).end();return}
 if(req.url==='/'||req.url==='/check'){
  // Only the fixture's in-memory store can be embedded in its own report.
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"frame-ancestors 'self'"})
  return res.end(req.url==='/'?index:report)
 }
 store.emit('request',req,res)
}).listen(4322,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4322/check'))

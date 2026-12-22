// UI fixture only. It serves fictional records and no real SDK, API or credentials.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {page} from '../gen3/build.mjs'
const files=new Map([
 ['/motion.js','public/motion.js'],['/birds.js','public/birds.js'],
 ['/admin','public/admin.html'],['/admin/','public/admin.html'],
 ['/checks','qa/gen3-checks.html'],['/checks.js','qa/gen3-checks.js'],
 ['/','public/index.html'],['/admin.html','public/admin.html'],['/shop.js','public/shop.js'],
 ['/admin.js','public/admin.js'],['/covers.js','public/covers.js'],['/money.js','public/money.js'],
 ['/style.css','public/style.css'],['/folder.svg','public/folder.svg'],
 ['/gen3/browser.mjs','qa/mock-client.mjs'],['/gen3/adapter.mjs','gen3/adapter.mjs'],
 ['/seed.mjs','server/seed.mjs'],['/store.mjs','server/store.mjs']
])
createServer((req,res)=>{
 const path=req.url.split('?')[0],file=files.get(path)
 if(!file||req.method!=='GET'||req.headers.host!=='127.0.0.1:4326'){res.writeHead(404).end();return}
 let content=readFileSync(file,'utf8')
 if(file.startsWith('public/')&&file.endsWith('html'))content=page(content).replace('<title>','<title>Mock · ')
 if(file.endsWith('store.mjs'))content=content.replace("import { randomUUID } from 'node:crypto'","const randomUUID=()=>crypto.randomUUID()")
 if(path==='/shop.js'||path==='/admin.js')content='const VAULTORA_GEN3=true;\n'+content
 const type={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml'}[file.split('.').pop()]
 res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; connect-src 'none'; frame-ancestors 'self'; form-action 'none'"})
 res.end(content)
}).listen(4326,'127.0.0.1',()=>console.log('Mock UI http://127.0.0.1:4326/'))

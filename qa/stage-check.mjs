// Offline staging smoke check. No backend configuration is read.
import {createServer} from 'node:http'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {build} from '../gen3/build.mjs'
import {assets,serveAssets} from '../gen3/hosting.mjs'
import {catalog} from '../server/store.mjs'
import {seed} from '../server/seed.mjs'

const port=4327,origin='http://127.0.0.1:'+port
await build({AMPLIFY_BACKEND_URL:origin,AMPLIFY_BACKEND_PUBLISHABLE_KEY:'offline-fixture-only'})
const app=createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+port)return res.writeHead(400).end()
 if(req.method==='GET'&&req.url==='/auth/get-session')return res.writeHead(200,{'Content-Type':'application/json'}).end('null')
 if(req.method==='POST'&&req.url==='/rest/rpc/store_catalog'&&req.headers.origin===origin){
  return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(catalog(seed())))
 }
 serveAssets(req,res,origin)
})
app.listen(port,'127.0.0.1')
await once(app,'listening')
try{
 for(const path of ['/admin','/admin/']){
  const response=await fetch(origin+path)
  assert.equal(response.status,200)
  const html=await response.text()
  assert.match(html,/id="pair"/)
  assert.doesNotMatch(html,/localLogin|accountForm/)
 }
 for(const asset of assets){
  const response=await fetch(origin+'/'+asset)
  assert.equal(response.status,200)
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.match(response.headers.get('cache-control'),/no-store/)
  const text=await response.text()
  if(asset.endsWith('.html'))assert.match(text,/http-equiv="Content-Security-Policy"/)
 }
 for(const path of ['/api/simulate','/api/order','/api/manage','/api/sample','/api/progress','/api/pair','/api/delivery','/qa/screens.html','/server.mjs','/amplify.jsonc']){
  for(const method of ['POST','GET'])assert.equal((await fetch(origin+path,{method})).status,404)
 }
 console.log('Staging bundle and HTTP checks passed. Offline fixtures only.')
 if(process.argv.includes('--preview')){
  console.log('Temporary public catalog and locked admin preview at '+origin+' for 90 seconds')
  await new Promise(resolve=>setTimeout(resolve,90000))
 }
}finally{app.close()}

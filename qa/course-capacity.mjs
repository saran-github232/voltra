// Disposable local API measurement with synthetic metadata and no uploaded photos.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {database,server} from '../server.mjs'
import {seed} from '../server/seed.mjs'

const db=database()
const app=server(db,false).listen(0,'127.0.0.1')
await once(app,'listening')
try{
 for(const count of [600,1005]){
  const state=seed()
  const sample=state.products.find(product=>product.id==='p20')
  state.products=Array.from({length:count},(_,i)=>({...sample,id:'course'+i,name:'Sample course '+i}))
  db.prepare('UPDATE settings SET content=? WHERE id=1').run(JSON.stringify(state))
  const start=performance.now()
  const response=await fetch('http://127.0.0.1:'+app.address().port+'/api/catalog')
  assert.equal(response.status,200)
  const body=await response.text()
  assert.equal(JSON.parse(body).products.length,count)
  console.log(count+' courses, '+Buffer.byteLength(body)+' bytes, '+Math.round(performance.now()-start)+' ms on loopback')
 }
}finally{
 app.closeAllConnections()
 await new Promise(resolve=>app.close(resolve))
 db.close()
}

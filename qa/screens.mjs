import {branded} from '../branding.mjs'
// Standalone throwaway fixtures. This process never opens the regular database.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {server,database} from '../server.mjs'
import {setAdmin} from '../server/access.mjs'

const host='127.0.0.1'
const labels=['Storefront','Admin']

// The browser owns the checks. HTTP readiness alone never counts as a pass.
export async function startScreens({once=false,ports=[4324,4325],timeoutMs=120000,log=console.log}={}){
 const databases=[],listeners=[],results=new Map()
 const {promise:done,resolve}=Promise.withResolvers()
 let stopping=false,deadline
 async function stop(reason='manual stop',code=0){
  if(stopping)return done
  stopping=true
  if([...results.values()].includes(false)){
   code=1
   if(!reason.includes('failed'))reason+=', browser checks failed'
  }
  clearTimeout(deadline)
  await Promise.all(listeners.map(listener=>new Promise(finish=>{
   const drain=setTimeout(()=>listener.closeAllConnections(),2000)
   listener.close(()=>{clearTimeout(drain);finish()})
  })))
  for(const db of databases)db.close()
  log('Fixture stopped ('+reason+'). Listeners and in-memory database closed. Exit '+code+'.')
  resolve(code)
  return code
 }
 try{
  for(const [index,label] of labels.entries()){
   const admin=index===1
   const db=database()
   databases.push(db)
   if(admin){
    setAdmin(db,"fixture","fictional-review-only")
    const order={id:'fixture-order',status:'demo',items:[{id:'p20',name:'Sample course',price:100}],quote:{subtotal:10000,savings:1000,total:9000}}
    db.prepare('INSERT INTO orders VALUES(?,?,?,?)').run(order.id,'fixture-buyer','fixture-request',JSON.stringify(order))
   }
   const app=server(db,admin)
   const listener=createServer((req,res)=>{
    const address=host+':'+req.socket.localPort
    if(req.headers.host!==address){res.writeHead(400).end();return}
    const path=req.url.split('?')[0]
    if(path==='/report'){
     // Finish the reporting socket before closing its listener.
     res.setHeader('Connection','close')
     const raw=req.headers['x-screen-report']
     if(req.method!=='POST'||req.headers.origin!=='http://'+address||typeof raw!=='string'){
      res.writeHead(403).end();return
     }
     if(stopping||once&&results.has(label)){res.writeHead(409).end();return}
     let message
     try{message=decodeURIComponent(raw).replace(/[\x00-\x1f\x7f-\x9f]/g,' ')}
     catch{res.writeHead(400).end();return}
     const passed=/^[1-9]\d* checks\. PASS$/.test(message)
     results.set(label,passed)
     log(label+' '+(passed?'PASS':'FAIL')+' | '+message)
     res.writeHead(204).end()
     if(once&&results.size===labels.length){
      const ok=[...results.values()].every(Boolean)
      void stop(ok?'both reports passed':'browser checks failed',ok?0:1)
     }
     return
    }
    if(path==='/'||path==='/screens'){
     const file=path==='/screens'?'./screens.html':admin?'../public/admin.html':'../public/index.html'
     res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"frame-ancestors 'self'; object-src 'none'; base-uri 'none'"})
     return res.end(branded(readFileSync(new URL(file,import.meta.url),'utf8')))
    }
    app.emit('request',req,res)
   })
   await new Promise((ready,reject)=>{
    listener.once('error',reject)
    listener.listen(ports[index],host,()=>{
     listener.off('error',reject)
     listener.on('error',err=>void stop(label+' listener error: '+err.message,1))
     listeners.push(listener)
     ready()
    })
   })
  }
 }catch(err){
  await stop('startup error: '+err.message,1)
  throw err
 }
 const urls=listeners.map(listener=>'http://'+host+':'+listener.address().port+'/screens')
 urls.forEach((url,i)=>log(labels[i]+' '+url))
 if(once){
  deadline=setTimeout(()=>{
   const missing=labels.filter(name=>!results.has(name))
   void stop('timeout waiting for '+missing.join(' and '),1)
  },timeoutMs)
 }
 return {urls,done,stop}
}

if(import.meta.main){
 const once=process.argv.includes('--once')
 const fixture=await startScreens({once})
 console.log(once?'Both reports required within 120 seconds. Open both pages.':'Open both pages. Press Enter to stop cleanly. For automated runs use --once.')
 const interrupt=()=>void fixture.stop('interrupted',once?1:0)
 const enter=chunk=>{if(/[\r\n]/.test(chunk))void fixture.stop('Enter')}
 process.on('SIGINT',interrupt)
 process.on('SIGTERM',interrupt)
 if(!once)process.stdin.on('data',enter)
 process.exitCode=await fixture.done
 process.off('SIGINT',interrupt)
 process.off('SIGTERM',interrupt)
 if(!once){process.stdin.off('data',enter);process.stdin.pause()}
}

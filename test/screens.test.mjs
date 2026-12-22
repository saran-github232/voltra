import {test} from 'node:test'
import assert from 'node:assert/strict'
import {startScreens} from '../qa/screens.mjs'

async function start(t,options={}){
 const messages=[]
 const fixture=await startScreens({once:true,ports:[0,0],log:m=>messages.push(m),...options})
 t.after(()=>fixture.stop())
 return {...fixture,messages}
}
function report(url,result,origin=new URL(url).origin){
 return fetch(new URL('/report',url),{method:'POST',headers:{origin,'X-Screen-Report':encodeURIComponent(result)}})
}

test('Screen fixture waits for distinct same-origin reports and releases both ports',async t=>{
 const {urls:[shop,admin],done,stop}=await start(t)
 assert.equal((await report(shop,'1 checks. PASS',new URL(admin).origin)).status,403)
 assert.equal((await report(shop,'130 checks. PASS')).status,204)
 assert.equal((await report(shop,'130 checks. PASS')).status,409)
 assert.equal((await report(admin,'91 checks. PASS')).status,204)
 assert.equal(await done,0)
 assert.equal(await stop(),0)
 for(const url of [shop,admin])await assert.rejects(fetch(url))
 const rebound=await start(t,{once:false,ports:[shop,admin].map(url=>Number(new URL(url).port))})
 assert.equal(await rebound.stop(),0)
})
test('Screen fixture reports a failed browser check even when the other page passes',async t=>{
 const {urls:[shop,admin],done,messages}=await start(t)
 await report(admin,'91 checks. PASS')
 await report(shop,'FAIL sample assertion')
 assert.equal(await done,1)
 assert.ok(messages.some(line=>line.includes('Storefront FAIL | FAIL sample assertion')))
})
test('Screen fixture identifies missing reports on timeout',async t=>{
 const {done,messages}=await start(t,{timeoutMs:40})
 assert.equal(await done,1)
 assert.match(messages.at(-1),/timeout waiting for Storefront and Admin/)
})
test('Interactive shutdown preserves a reported failure',async t=>{
 const {urls,stop}=await start(t,{once:false})
 await report(urls[1],'91 checks. Coupon editor clipped')
 assert.equal(await stop(),1)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {adapter} from '../gen3/adapter.mjs'
import {checkArtifact,publicConfig} from '../gen3/build.mjs'
import {sampleSql} from '../gen3/sample.mjs'
import {seed} from '../server/seed.mjs'

const origin='https://example.invalid'
function mock(user){
 const calls=[]
 const chain={
  select(fields){calls.push(fields);return this},
  order(key,direction){calls.push([key,direction]);return this},
  limit(n){calls.push(n);return {data:[]}}
 }
 const client={
  auth:{
   hostedSignInUrl({redirectUri}){return redirectUri},
   getSession(){return {data:{session:user?{user}:null}}},
   signOut(){calls.push('signOut');return {}}
  },
  rpc(name,args){calls.push([name,args]);return {data:{id:'order',status:'pending'}}},
  from(table){calls.push(table);return chain}
 }
 return {calls,client,api:adapter(client,origin)}
}
const verified={id:'fixture',emailVerified:true}
test('Gen3 build consumes only explicit public fields and fails without configuration',()=>{
 const config=JSON.parse(readFileSync('amplify.jsonc','utf8'))
 assert.equal(config.deploy.output_directory,'dist-gen3')
 assert.equal(config.backend.auth.emailAndPassword.requireEmailVerification,true)
 assert.equal(config.backend.auth.platform.hostedUi.enabled,true)
 assert.throws(()=>publicConfig({}))
 assert.throws(()=>publicConfig({AMPLIFY_BACKEND_URL:'http://example.org',AMPLIFY_BACKEND_PUBLISHABLE_KEY:'fixture'}))
 const d=publicConfig({AMPLIFY_BACKEND_URL:origin,AMPLIFY_BACKEND_PUBLISHABLE_KEY:'fixture',OTHER:'never inline'})
 assert.deepEqual(Object.keys(d).sort(),['VAULTORA_GEN3','VAULTORA_PUBLIC_KEY','VAULTORA_URL'])
 assert.equal(d.VAULTORA_URL,JSON.stringify(origin))
})

test('Installed Amplify SDK builds sign-in redirects and sends public RPCs through an offline transport',async()=>{
 const {createClient}=await import('@aws-amplifygen3/backend-client-js')
 const base='https://fixture.invalid'
 const calls=[]
 const transport=async(input,options)=>{
  const url=new URL(input)
  assert.equal(url.origin,base)
  if(url.pathname==='/auth/get-session')return Response.json(null)
  calls.push([url.pathname,options.method,JSON.parse(options.body)])
  return Response.json({sample:true})
 }
 const client=createClient(base,'offline-fixture-only',{
  auth:{sessionStore:'sessionStorage'},global:{fetch:transport}
 })
 const api=adapter(client,origin)
 for(const admin of [false,true]){
  const redirect=new URL(api.signIn(admin))
  assert.equal(redirect.origin,base)
  assert.equal(redirect.searchParams.get('redirect_uri'),origin+(admin?'/admin.html':'/'))
 }
 assert.equal(await api.user(),null)
 assert.deepEqual(await api.request('catalog'),{sample:true})
 const payload={ids:['p1','p6'],code:'CREATE20',revision:1}
 assert.deepEqual(await api.request('quote',payload),{sample:true})
 await assert.rejects(api.request('order',payload),/verified email/)
 assert.deepEqual(calls,[['/rest/rpc/store_catalog','POST',{}],['/rest/rpc/store_quote','POST',{payload}]])
})
test('anonymous visitors can request catalog and quotes only',async()=>{
 for(const account of [null,{...verified,emailVerified:false}]){
  const {api,calls}=mock(account)
  await api.request('catalog')
  await api.request('quote',{ids:['p1']})
  for(const path of ['order','library','manage','edit','simulate','verify','pair','logout','constructor']){
   await assert.rejects(api.request(path))
  }
  assert.deepEqual(calls,[['store_catalog',{}],['store_quote',{payload:{ids:['p1']}}]])
 }
})
test('Gen3 uses hosted auth and caller-scoped data operations with no simulation',async()=>{
 const {api,calls,client}=mock(verified)
 assert.equal(api.signIn(),origin+'/')
 assert.equal(api.signIn(true),origin+'/admin.html')
 assert.equal((await api.user()).id,verified.id)
 const request={ids:['p1'],key:'fixture'}
 assert.equal((await api.request('order',request)).status,'pending')
 assert.deepEqual(await api.request('library'),[])
 assert.deepEqual(calls,[['store_order',{payload:request}],'store_orders','id,items,quote,status,created_at',['created_at',{ascending:false}],100])
 client.rpc=()=>({data:{status:'verified',id:'bad'}})
 await assert.rejects(api.request('order',request),/pending/)
 client.rpc=()=>({error:{code:'42501',message:'private details'}})
 await assert.rejects(api.request('manage'),/Access denied/)
 await api.signOut()
 assert.equal(calls.at(-1),'signOut')
})
test('migration contracts restrict private data, draft mutations and execution grants',()=>{
 const files=readdirSync('migrations').sort()
 for(const file of files)assert.match(file,/^\d{14}_[a-z_]+\.sql$/)
 const sql=files.map(f=>readFileSync('migrations/'+f,'utf8')).join('\n')
 const privileged=[...sql.matchAll(/create (?:or replace )?function (\w+\.\w+)\([^)]*\) returns \w+\s+language \w+(?: stable| volatile)? security definer set search_path=''/gi)].map(m=>m[1])
 assert.equal(privileged.length,sql.match(/security definer/gi).length)
 assert.deepEqual([...new Set(privileged)].sort(),['public.store_catalog','public.store_edit','public.store_manage','public.store_order','public.store_quote'])
 assert.match(sql,/owner_id=\(select auth.uid\(\)\)/)
 assert.match(sql,/where user_id=actor_id/)
 assert.match(sql,/check\(status='pending'\)/)
 assert.doesNotMatch(sql,/grant (insert|update|delete|all)|store_simulate/i)
 const sample=sampleSql()
 for(const c of seed().categories)assert.ok(sample.includes(c.name))
 assert.doesNotMatch(sample,/vault.admins|drive.google.com|store_orders/)
})
test('Gen3 release guard rejects demo checkout, downloads and pairing code',()=>{
 for(const sample of ['"/api/simulate"','Simulate purchase','Download sample','sample.txt','node server.mjs approve','X-Vaultora-Admin','vaultoraAdmin'])assert.throws(()=>checkArtifact(sample),/Local-only/)
 checkArtifact('Pending orders only')
})
test('PostgreSQL 17 and 19 grants, migration backfill, SDK and pricing parity',async()=>{
 await import('../gen3/postgres-check.mjs')
})

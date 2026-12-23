// Optional PostgreSQL integration harness for an isolated in-memory database.
import {PGlite as Current} from '@electric-sql/pglite'
import {PGlite as Target} from 'pglite17'
import {createClient} from '@aws-amplifygen3/backend-client-js'
import {adapter} from './adapter.mjs'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {sampleSql} from './sample.mjs'
import {seed} from '../server/seed.mjs'
import {quote,catalog} from '../server/store.mjs'
for(const PGlite of [Target,Current]){
const db=new PGlite()
const version=(await db.query('show server_version')).rows[0].server_version
if(PGlite===Target)assert.match(version,/^17\./)
const as=async(role,user='',verified=true)=>{
 await db.exec('reset role')
 await db.query("select set_config('fixture.uid',$1,false), set_config('fixture.verified',$2,false)",[user,String(verified)])
 await db.exec('set role '+role)
}
const rpc=async(name,input)=>{
 const sql='select public.store_'+name+'('+(input?'$1::jsonb':'')+') as value'
 return (await db.query(sql,input?[JSON.stringify(input)]:[])).rows[0].value
}
try{
 await db.exec(`create role anon;
 create role authenticated;
 create schema auth;
 grant usage on schema auth to authenticated,anon;
 create function auth.uid() returns text language sql stable as $$ select nullif(current_setting('fixture.uid',true),'') $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email_verified',current_setting('fixture.verified',true)::boolean) $$;`)
 for(const file of readdirSync('migrations').sort()){
  if(file.endsWith('photo_descriptions.sql')){
   await db.exec(sampleSql())
   await db.exec("update vault.products set photos='[\"legacy\"]'::jsonb where id='p1'")
  }
  await db.exec(readFileSync('migrations/'+file,'utf8'))
 }
 assert.deepEqual((await db.query("select photo_alts from vault.products where id='p1'")).rows[0].photo_alts,[''])
 await db.exec("update vault.products set photos='[]',photo_alts='[]' where id='p1'")
 await db.exec("insert into vault.admins values('editor')")
 await as('anon')
 const s=seed()
 s.revision=1
 assert.deepEqual(await rpc('catalog'),catalog(s))
 await assert.rejects(rpc('manage'),/permission denied/)
 await assert.rejects(db.exec('select * from vault.products'),/permission denied/)
 for(const ids of [['p12'],['p1'],['p1','p6'],['p20','p6'],['p20','p13','p14','p2','p11'],['p20','p13','p14','p2','p11','p1']]){
  for(const code of ['','CREATE20','invalid']){
   const basket={ids,code,revision:1}
   assert.deepEqual(await rpc('quote',basket),quote(s,basket))
  }
 }
 // The installed SDK constructs the requests. The transport calls the actual SQL functions in memory.
 const client=createClient('https://fixture.invalid','offline-fixture-only',{global:{fetch:async(url,options)=>{
  const path=new URL(url).pathname
  if(path==='/auth/get-session')return Response.json(null)
  const match=path.match(/^\/rest\/rpc\/store_(catalog|quote)$/)
  assert.ok(match)
  return Response.json(await rpc(match[1],JSON.parse(options.body).payload))
 }}})
 const shop=adapter(client,'https://shop.invalid')
 assert.deepEqual(await shop.request('catalog'),catalog(s))
 const basket={ids:['p1','p6'],code:'CREATE20',revision:1}
 assert.deepEqual(await shop.request('quote',basket),quote(s,basket))
 const req={ids:['p1','p6'],code:'CREATE20',revision:1,total:71840,key:randomUUID(),owner_id:'other',status:'verified'}
 await assert.rejects(rpc('order',req),/permission denied/)
 await as('authenticated','alice',false)
 await assert.rejects(rpc('order',req),/Access denied/)
 await as('authenticated','alice')
 await assert.rejects(rpc('manage'),/Access denied/)
 await assert.rejects(rpc('order',{...req,total:1}),/Total changed/)
 const order=await rpc('order',req)
 assert.equal(order.status,'pending')
 assert.deepEqual(await rpc('order',req),order)
 const orders=async()=> (await db.query('select id,items,quote,status,created_at from public.store_orders')).rows
 assert.equal((await orders()).length,1)
 await assert.rejects(db.exec("update public.store_orders set status='pending'"),/permission denied/)
 await as('authenticated','bob')
 assert.equal((await orders()).length,0)
 await as('authenticated','editor')
 const before=await rpc('manage')
 assert.equal(before.products.length,21)
 assert.equal(before.orders[0].id,order.id)
 assert.equal(before.orders[0].total,71840)
 assert.equal(before.orders[0].owner_id,undefined)
 const patch={area:'products',id:'p1',revision:1,value:{...before.products[0],drive:'https://drive.google.com/file/d/fixture',lessons:[{title:'Lesson',content:'hidden fixture'}]}}
 const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
 patch.value.photos=[pixel]
 for(const photoAlts of [[],[false],['a'.repeat(201)],['https://drive.google.com/file/d/private']]){
  await assert.rejects(rpc('edit',{...patch,value:{...patch.value,photoAlts}}))
 }
 patch.value.photoAlts=['Sample screen']
 const after=await rpc('edit',patch)
 assert.deepEqual(after.products[0].photoAlts,['Sample screen'])
 assert.equal(after.revision,2)
 const batch={revision:2,area:'pricing',changes:[{id:'p6',price:321,status:'active'}]}
 await assert.rejects(rpc('edit',{...batch,changes:[...batch.changes,{id:'missing',price:1,status:'active'}]}))
 const repriced=await rpc('edit',batch)
 assert.equal(repriced.revision,3)
 assert.equal(repriced.products.find(p=>p.id==='p6').price,321)
 await assert.rejects(rpc('edit',patch),/Refresh/)
 await db.exec("reset role; delete from vault.admins where user_id='editor'")
 await as('authenticated','editor')
 await assert.rejects(rpc('manage'),/Access denied/)
 await assert.rejects(rpc('edit',{...patch,revision:2}),/Access denied/)
 await as('anon')
 assert.deepEqual((await rpc('catalog')).products[0].photoAlts,['Sample screen'])
 assert.doesNotMatch(JSON.stringify(await rpc('catalog')),/fixture|CREATE20/)
 console.log('PostgreSQL '+version+' fixture passed. Gen3 service integration is still unverified.')
}finally{await db.close()}
}

// Handler-level integration checks. No browser, SDK or remote endpoint involved.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {money} from '../public/money.js'
import {seed} from '../server/seed.mjs'
import {edit,quote,catalog} from '../server/store.mjs'
import {adapter} from '../gen3/adapter.mjs'

function setup(){
 const entries=new Map(),saved=new Map(),records=seed(),calls=[],orders=[]
 let role=null
 const field=id=>{
  if(!entries.has(id))entries.set(id,{value:'',hidden:true,innerHTML:'',insertBefore(){},replaceChildren(){},close(){},click(){return this.onclick?.()}})
  return entries.get(id)
 }
 const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}
 storage.setItem('cart','["p1","p6"]')
 const client={
  auth:{
   getSession:()=>({data:{session:role?{user:{id:role,emailVerified:true}}:null}}),
   hostedSignInUrl:()=>'/fixture-signin',
   signOut:()=>{role=null;return {}}
  },
  rpc(name,{payload}){
   calls.push(name)
   if(name==='store_catalog')return {data:catalog(records)}
   if(name==='store_quote')return {data:quote(records,payload)}
   if(name==='store_order'){
    const order={id:'example',status:'pending',items:[{name:'Mock item'}],quote:quote(records,payload)}
    orders.push(order)
    return {data:order}
   }
   if(role!=='editor')return {error:{code:'42501'}}
   if(name==='store_edit')edit(records,payload)
   return {data:records}
  },
  from(){return this},select(){return this},order(){return this},limit(){return {data:orders}}
 }
 const location={hash:'#cart',origin:'https://example.invalid',assign(url){this.next=url},replace(url){this.next=url}}
 const history={replaceState(a,b,route){location.hash=route}}
 const document={getElementById:field,createElement:field,querySelector:field}
 const ctx={VAULTORA_GEN3:true,money,cloud:adapter(client,location.origin),cover:()=>'',localStorage:storage,sessionStorage:storage,
  window:{scrollTo(){}},location,history,document,crypto,setTimeout:()=>1,clearTimeout(){}}
 async function mount(file){
  const source=readFileSync('public/'+file+'.js','utf8').replace(/^import .*$/gm,'').replace(/^const cloud=.*$/m,'')
  await runInNewContext('(async()=>{'+source+'})()',ctx)
  await new Promise(resolve=>setImmediate(resolve))
 }
 return {ctx,field,mount,location,calls,records,login:r=>{role=r}}
}
test('Gen3 checkout returns from hosted auth with the coupon, then records only a pending order',async()=>{
 const {ctx,field,mount,location,calls,login}=setup()
 await mount('shop')
 assert.match(field('main').innerHTML,/₹808.20/)
 field('coupon').onsubmit({preventDefault(){},target:{querySelector:()=>({value:'CREATE20'})}})
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(field('main').innerHTML,/₹718.40/)
 location.hash='#checkout'
 ctx.window.onhashchange()
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(field('main').innerHTML,/Sign in to continue/)
 await field('pay').onclick({target:field('pay')})
 assert.equal(location.next,'/fixture-signin')
 login('buyer')
 location.hash=''
 await mount('shop')
 assert.equal(location.hash,'#checkout')
 assert.match(field('main').innerHTML,/Save pending order/)
 assert.match(field('main').innerHTML,/₹718.40/)
 await field('pay').onclick({target:field('pay')})
 assert.equal(calls.filter(x=>x==='store_order').length,1)
 location.hash='#library'
 ctx.window.onhashchange()
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(field('main').innerHTML,/Pending · example/)
 assert.doesNotMatch(field('main').innerHTML,/download=|Open in Drive|Simulate purchase/)
})

test('1,005 Udemy courses page through every result in batches of 24',async()=>{
 const {field,mount,location,records}=setup()
 const sample=records.products.find(p=>p.id==='p20')
 records.products=Array.from({length:1005},(_,i)=>({...sample,id:'course'+i,name:'Course '+i}))
 location.hash='#category/'+sample.category
 field('main').querySelector=()=>null
 field('pageCount').focus=()=>{}
 await mount('shop')
 for(let index=0;index<42;index++){
  const html=field('pagedCatalog').innerHTML
  assert.equal((html.match(/<article>/g)||[]).length,index===41?21:24)
  assert.ok(html.includes('Course '+(index*24)+'</h3>'))
  if(index<41)field('nextPage').click()
 }
})
test('Home drops unavailable offers and keeps the full catalog reachable',async()=>{
 const {field,mount,location,records}=setup()
 location.hash=''
 for(const p of records.products)p.status=p.price===0?'paused':'soon'
 await mount('shop')
 const html=field('main').innerHTML
 assert.doesNotMatch(html,/href="#free"|href="#budget"|data-add=|class="starter"/)
 assert.match(html,/Browse the full catalog/)
})

test('Budget collection includes the price ceiling and excludes upcoming items',async()=>{
 const {field,mount,location,records}=setup()
 location.hash='#budget'
 field('main').querySelector=()=>null
 records.products[0].price=500
 records.products[1].price=501
 await mount('shop')
 const html=field('main').innerHTML
 assert.match(html,/ChatGPT Prompt Vault/)
 assert.doesNotMatch(html,/Canva Social Media Kit|Content License Kit|Freelance Field Guide/)
})
test('Gen3 admin hides the editor after denial, loads approved products and locks on sign-out',async()=>{
 const {field,mount,login,ctx}=setup()
 login('buyer')
 await mount('admin')
 assert.equal(field('dashboard').hidden,true)
 assert.match(field('authError').textContent,/Access denied/)
 login('editor')
 await mount('admin')
 assert.equal(field('dashboard').hidden,false)
 assert.match(field('list').innerHTML,/ChatGPT Prompt Vault/)
 await ctx.document.onclick({target:{dataset:{toggle:'p1'}}})
 assert.match(field('list').innerHTML,/Paused/)
 await field('logout').click()
 assert.equal(field('dashboard').hidden,true)
})

test('Product galleries use only public metadata and escape expandable copy',async()=>{
 const {field,mount,location,records}=setup()
 location.hash='#product/p20'
 const p=records.products.find(item=>item.id==='p20')
 p.description='Learn <Python>\n## Requirements <aside>\nUse "examples" & practice\n## Contents\nEight projects'
 p.lessons[0].content='PRIVATE LESSON'
 p.drive='https://drive.google.com/file/d/sample/view'
 await mount('shop')
 const html=field('main').innerHTML
 assert.match(html,/Learn &lt;Python&gt;/)
 assert.match(html,/<summary>Requirements &lt;aside&gt;<\/summary>/)
 assert.match(html,/<summary>Contents<\/summary>/)
 assert.match(html,/First lessons/)
 assert.doesNotMatch(html,/PRIVATE LESSON|drive\.google|<aside>/)
})

test('Learn a skill includes newly added course categories in other groups',async()=>{
 const {field,mount,location,records}=setup()
 records.categories.push({id:'c21',name:'Sound design',group:'Audio',course:true})
 records.products.push({...records.products[0],name:'Audio basics',id:'p21',category:'c21'})
 field('main').querySelector=()=>null
 location.hash='#goal/learn'
 await mount('shop')
 assert.match(field('main').innerHTML,/Audio basics/)
 assert.match(field('main').innerHTML,/Python Masterclass/)
 assert.doesNotMatch(field('main').innerHTML,/Workflow Bundle/)
})

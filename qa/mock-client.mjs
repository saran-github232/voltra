import {adapter} from './adapter.mjs'
import {seed} from '/seed.mjs'
import {catalog,quote,edit} from '/store.mjs'
const state=seed(),orders=[]
const role=new URLSearchParams(location.search).get('fixture')
if(!role){
 localStorage.setItem('cart','["p1","p6"]')
}
const client={
 auth:{
  getSession(){return {data:{session:role?{user:{id:role,emailVerified:true}}:null}}},
  hostedSignInUrl(){return '/?fixture=buyer'},
  signOut(){return {}}
 },
 rpc(name,{payload}){
  if(name==='store_catalog')return {data:catalog(state)}
  if(name==='store_quote')return {data:quote(state,payload)}
  if(role&&name==='store_order'){
   const order={id:crypto.randomUUID(),items:state.products.filter(p=>payload.ids.includes(p.id)).map(({id,name})=>({id,name})),quote:quote(state,payload),status:'pending'}
   orders.push(order)
   return {data:order}
  }
  if(role==='editor'&&['store_manage','store_edit'].includes(name)){
   if(payload)edit(state,JSON.parse(JSON.stringify(payload)))
   return {data:state}
  }
  return {error:{code:'42501'}}
 },
 from(){return this},select(){return this},order(){return this},limit(){return {data:orders}}
}
export const cloud=adapter(client,location.origin)

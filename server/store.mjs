import { randomUUID } from 'node:crypto'
export class Invalid extends Error {}
export function check(ok,message='Invalid request'){if(!ok) throw new Invalid(message)}
const drivePattern=/(?:drive|docs)\.google\.com|drive\.usercontent\.google\.com|drive\.googleusercontent\.com/i
// Backstop for old records created before public fields were checked on save.
export function publicJSON(value){
 return JSON.stringify(value,(key,field)=>{
  if(key==='drive')return undefined
  if(typeof field==='string'&&drivePattern.test(field))return '[Private link removed]'
  return field
 })
}
function str(v,max=120,optional=false,privateField=false){
 check(typeof v==='string'&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v),'Invalid text')
 check(typeof v==='string' && v.isWellFormed() && (optional||v.trim()) && v.length<=max,'Check required fields and text lengths')
 check(privateField||!drivePattern.test(v),'Use the private field for Drive links')
 return v.trim()
}
function num(v,min,max=1000000){
 check(Number.isInteger(v)&&v>=min&&v<=max,'Number outside allowed range')
 return v
}
function unique(list,item,key){
 check(!list.some(v=>v.id!==item.id&&v[key].toLowerCase()===item[key].toLowerCase()),'Duplicate '+key)
}
function photo(src){
 const match=typeof src==='string'&&src.length<=666700&&/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src)
 check(match,'Choose PNG or JPEG under 500 KB')
 const bytes=Buffer.from(match[2],'base64')
 check(bytes.length<=500000&&bytes.toString('base64')===match[2],'Invalid photo or over 500 KB')
 if(match[1]==='png'){
  check(bytes.length>=45&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&
   bytes.toString('ascii',12,16)==='IHDR'&&bytes.toString('ascii',bytes.length-8,bytes.length-4)==='IEND','Invalid PNG')
 }else{
  check(bytes.length>16&&bytes.readUInt16BE()===0xffd8&&bytes.readUInt16BE(bytes.length-2)===0xffd9,'Invalid JPEG')
 }
}
export function edit(s,{area,id,remove,value:v,changes}){
 if(area==='pricing'){
  check(Array.isArray(changes)&&changes.length>0&&changes.length<=30,'Choose 1 to 30 products')
  const validated=changes.map(change=>{
   const product=s.products.find(p=>p.id===change?.id)
   check(product&&Number.isInteger(change.price)&&change.price>=0&&change.price<=1000000&&['active','paused','soon'].includes(change.status),'Invalid product, price or status')
   return {product,price:change.price,status:change.status}
  })
  for(const {product,price,status} of validated)Object.assign(product,{price,status})
  s.revision++
  return
 }
 check(remove===undefined||typeof remove==='boolean')
 check(id===undefined||typeof id==='string'&&id.length>0)
 check(['products','rules','categories'].includes(area))
 const list=s[area], i=list.findIndex(x=>x.id===id)
 check(!id||i>=0,'Record missing')
 const item={id:id||randomUUID()}
 if(remove){
  check(i>=0)
  if(area==='categories')check(!s.products.some(p=>p.category===id),'Move products first')
  if(area==='products')check(!s.rules.some(r=>r.targets.includes(id)),'Remove this product from discount rules first')
  list.splice(i,1)
 }else{
  check(v)
  item.name=str(v.name)
  if(area==='categories'){
   Object.assign(item,{group:str(v.group,50),course:v.course===true})
  }else if(area==='products'){
   check(s.categories.some(c=>c.id===v.category),'Choose a category')
   check(['active','paused','soon'].includes(v.status))
   const drive=str(v.drive,1500,true,true)
   check(!drive||/^https:\/\/drive\.google\.com\/[\w/?=&#.%-]+$/.test(drive),'Use a drive.google.com HTTPS link')
   check(Array.isArray(v.photos)&&v.photos.length<=5,'Maximum five photos')
   v.photos.forEach(photo)
   const captions=v.photoAlts===undefined?v.photos.map(()=>''):v.photoAlts
   check(Array.isArray(captions)&&captions.length===v.photos.length,'One description per photo')
   item.photoAlts=captions.map(text=>str(text,200,true))
   check(Array.isArray(v.lessons)&&v.lessons.length<=80,'Maximum 80 lessons')
   const lessons=v.lessons.map(l=>({title:str(l?.title),content:str(l?.content,12000)}))
   Object.assign(item,{category:v.category,price:num(v.price,0),description:str(v.description,5000),format:str(v.format),drive,photos:v.photos,lessons,status:v.status})
  }else{
   const code=str(v.code,32,true).toUpperCase()
   check(code.length<=32&&(!code||/^[A-Z0-9_-]+$/.test(code)),'Use up to 32 letters, numbers, dashes or underscores')
   check(Array.isArray(v.targets)&&v.targets.length<=s.products.length&&v.targets.every(t=>s.products.some(p=>p.id===t)),'Unknown product')
   Object.assign(item,{code,targets:[...new Set(v.targets)],minItems:num(v.minItems,1,100),minSpend:num(v.minSpend,0,100000000),percent:num(v.percent,1,100),enabled:v.enabled===true})
  }
  if(area==='categories')unique(list,item,'name')
  if(area==='rules'&&item.code)unique(list,item,'code')
  if(i<0)list.unshift(item)
  else list[i]=item
 }
 s.revision++
}
export function catalog(s){
 return {revision:s.revision,categories:s.categories,offers:s.rules.filter(r=>r.enabled&&!r.code),
 products:s.products.filter(p=>p.status!=='paused').map(({id,name,category,description,price,format,status,photos,photoAlts,lessons})=>({id,name,category,description,price,format,status,photos,photoAlts:photoAlts??photos.map(()=>''),outline:lessons.map(l=>l.title)}))}
}
export function quote(s,{ids,code=''}){
 check(Array.isArray(ids)&&ids.length&&ids.length<=100&&ids.every(id=>typeof id==='string'&&id.length<=36)&&new Set(ids).size===ids.length,'Select 1 to 100 distinct products')
 code=str(code,32,true).toUpperCase()
 const items=ids.map(id=>s.products.find(p=>p.id===id))
 check(items.every(p=>p?.status==='active'),'Some items are unavailable. Refresh the store.')
 const paid=items.filter(p=>p.price)
 const sum=arr=>arr.reduce((n,p)=>n+p.price*100,0)
 const subtotal=sum(paid)
 let savings=0,offer='',accepted=false,usedCoupon=false
 for(const rule of s.rules){
  if(!rule.enabled||(rule.code&&rule.code!==code))continue
  const eligible=paid.filter(p=>!rule.targets.length||rule.targets.includes(p.id))
  const amount=sum(eligible)
  if(eligible.length<rule.minItems||amount<rule.minSpend*100)continue
  if(rule.code)accepted=true
  const discount=Math.round(amount*rule.percent/100)
  if(discount>savings||(discount===savings&&!rule.code)){
   savings=discount
   usedCoupon=Boolean(rule.code)
   offer=(rule.code||rule.name)+' ('+rule.percent+'%)'
  }
 }
 return {subtotal,savings,total:subtotal-savings,offer,note:!code?'':!accepted?'Code invalid or ineligible.':usedCoupon?'Coupon applied.':'Automatic offer saves as much or more.'}
}
// No provider verification is connected, so even a stored "verified" flag is insufficient.
export function delivery(order,owner){
 check(owner&&order&&order.owner===owner&&order.status==='demo','Access denied')
 return {id:order.id,status:order.status,quote:order.quote,items:order.items.map(p=>({
  id:p.id,name:p.name,lessons:p.lessons,completed:p.completed||[]
 }))}
}

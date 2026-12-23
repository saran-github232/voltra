import {money} from './money.js'
const cloud=typeof VAULTORA_GEN3!=='undefined'&&VAULTORA_GEN3?(await import('../gen3/browser.mjs')).cloud:null
const hosted=typeof VAULTORA_GEN3!=='undefined'&&VAULTORA_GEN3
const $=id=>document.getElementById(id)
const h=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const sections={products:['Products','product'],categories:['Categories','category'],automatic:['Automatic discounts','discount'],coupons:['Coupons','coupon']}
const statuses={active:'Active',paused:'Paused',soon:'Coming Soon'}
sections.orders=['Orders','order']
let data,page='products',photos=[],editing,saving=false
let productQuery='',productPage=0
const area=()=>['coupons','automatic'].includes(page)?'rules':page
const popup=$('popup'),form=$('form')
let token='',expiryTimer,epoch=0
LOCAL_ONLY: if(!hosted)try{token=sessionStorage.getItem('vaultoraAdmin')||''}catch{}
function remember(value){
 token=value
 try{if(value)sessionStorage.setItem('vaultoraAdmin',value);else sessionStorage.removeItem('vaultoraAdmin')}catch{}
}
function lock(){
 epoch++
 clearTimeout(expiryTimer)
 LOCAL_ONLY: remember('')
 popup.close()
 form.replaceChildren()
 $('list').replaceChildren()
 $('dashboard').hidden=true
 $('gate').hidden=false
 LOCAL_ONLY: if(!hosted){
  $('localSettings').open=false
  $('accountForm').reset()
  $('accountError').textContent=''
 }
 data=null
 photos=[]
}
async function adminApi(path,body){
 if(hosted){
  if(path==='logout')return cloud.signOut()
  try{return await cloud.request(path,body)}
  catch(error){
   if(path==='manage'||/Access denied|Sign in/.test(error.message))lock()
   throw error
  }
 }
 LOCAL_ONLY: {
 const headers={'X-Vaultora-Admin':token}
 if(body)headers['Content-Type']='application/json'
 const response=await fetch('/api/'+path,{method:body?'POST':'GET',headers,body:JSON.stringify(body)})
 const result=await response.json()
 if(response.status===401&&!$('dashboard').hidden)lock()
 if(!response.ok)throw Error(result.error)
 return result
 }
}
if(hosted)$('pair').onclick=()=>location.assign(cloud.signIn(true))
LOCAL_ONLY: if(!hosted){
 $('localLogin').onsubmit=async e=>{
  e.preventDefault()
  const fields=new FormData(e.currentTarget)
  $('loginButton').disabled=true
  $('authError').textContent=''
  try{
   const result=await adminApi('login',Object.fromEntries(fields))
   remember(result.token)
   $('localLogin').reset()
   await request()
   $('logout').focus()
  }catch(err){$('authError').textContent=err.message}
  finally{$('loginButton').disabled=false}
 }
 $('accountForm').onsubmit=async e=>{
  e.preventDefault()
  const {confirmation,...fields}=Object.fromEntries(new FormData(e.currentTarget))
  if(confirmation!==fields.password){$('accountError').textContent='New passwords do not match.';return}
  try{
   await adminApi('account',fields)
   lock()
   $('authError').textContent='Account updated. Sign in with your new details.'
  }catch(err){$('accountError').textContent=err.message}
 }
}
$('logout').onclick=async()=>{
 try{await adminApi('logout',{})}catch(e){$('authError').textContent=e.message}
 finally{lock();if(hosted)location.replace('/')}
}
async function request(body){
 const session=token,started=epoch
 const result=await adminApi(body?'edit':'manage',body?{area:area(),...body,revision:data.revision}:undefined)
 if(started!==epoch||(!hosted&&!session)||session!==token)return
 data={...result,orders:result.orders??data?.orders??[]}
 clearTimeout(expiryTimer)
 expiryTimer=setTimeout(()=>{lock();$('authError').textContent='Session locked. Sign in again.'},hosted?900000:Math.max(0,result.accessUntil-Date.now()))
 $('gate').hidden=true
 $('dashboard').hidden=false
 render()
}
function render(){
 const [title,label]=sections[page]
 $('tabs').innerHTML=Object.entries(sections).map(([k,v])=>`<button data-tab="${k}" aria-pressed="${page===k}" class="${page===k?'selected':''}">${v[0]}</button>`).join('')
 $('title').textContent=title
 $('new').hidden=page==='orders'
 if(page==='orders'){
  $('list').innerHTML='<p>Latest 100 orders, newest first. Totals include discounts.</p><label>Order status<select id="orderStatus"><option value="">All statuses</option><option value="pending">Pending</option><option value="demo">Demo completed</option></select></label><button id="refreshOrders">Refresh orders</button><div id="orderRows"></div>'
  const show=()=>{
   const categoryOf=id=>data.products.find(p=>p.id===id)?.category
   const rows=data.orders.filter(o=>(!$('orderStatus').value||o.status===$('orderStatus').value)&&
    (!$('orderCategory').value||o.items.some(p=>categoryOf(p.id)===$('orderCategory').value)))
   $('orderRows').innerHTML=rows.map(o=>`<details><summary><strong>${money(o.total/100)}</strong> · ${o.status==='demo'?'Demo completed':'Pending'} · ${h(o.id.slice(0,8))}</summary>
   <p>Order ${h(o.id)} · ${o.createdAt?h(new Date(o.createdAt).toLocaleString()):'Date unavailable'}</p>
   <ul>${o.items.map(p=>'<li>'+h(p.name)+' · '+money(p.price)+'</li>').join('')}</ul>
   <p>Subtotal ${money(o.subtotal/100)} · Savings ${money(o.savings/100)} · Total ${money(o.total/100)}</p></details>`).join('')||'<p>No matching orders.</p>'
  }
  $('orderStatus').onchange=show
  $('refreshOrders').insertAdjacentHTML('beforebegin','<label>Current product category<select id="orderCategory"><option value="">All categories</option>'+data.categories.map(c=>'<option value="'+h(c.id)+'">'+h(c.name)+'</option>').join('')+'</select></label>')
  $('orderCategory').onchange=show
  $('refreshOrders').onclick=()=>request().catch(err=>alert(err.message))
  show()
  return
 }
 $('new').textContent='+ Add '+label
 let list=data[area()].filter(x=>area()!=='rules'||Boolean(x.code)===(page==='coupons'))
 let productTools=''
 if(page==='products'){
  list=list.filter(p=>(p.name+' '+(data.categories.find(c=>c.id===p.category)?.name||'')).toLowerCase().includes(productQuery.trim().toLowerCase()))
  const pages=Math.max(1,Math.ceil(list.length/30))
  productPage=Math.min(productPage,pages-1)
  productTools='<label>Find by title or category<input type="search" id="findProduct" autocomplete="off" value="'+h(productQuery)+'"></label>'+
   (pages>1?'<div class="controls"><button id="prevProducts" '+(!productPage?'disabled':'')+'>Previous</button> Page '+(productPage+1)+' of '+pages+' <button id="nextProducts" '+(productPage+1===pages?'disabled':'')+'>Next</button></div>':'')
  list=list.slice(productPage*30,(productPage+1)*30)
  if(list.length)productTools+='<button class="outline" id="quickPricing">Edit prices and visibility</button>'
 }
 $('list').innerHTML=(area()==='rules'?'<p>Configurable demo defaults. Only the best eligible offer applies. Paid items within the selected products count toward both thresholds.</p>':'')+
 (list.map(x=>{
  const info=page==='products'?data.categories.find(c=>c.id===x.category).name+' · '+money(x.price)+' · '+statuses[x.status]+' · '+x.photos.length+' photos':
   page==='categories'?x.group+(x.course?' · Course':'')+' · '+data.products.filter(p=>p.category===x.id).length+' products':
   (x.enabled?'Enabled':'Disabled')+' · '+x.percent+'% off · '+x.minItems+'+ items · '+money(x.minSpend)+' minimum · '+(x.targets.length?x.targets.length+' selected':'All products')
  return `<div class="line">${x.photos?.length?'<img alt="" src="'+x.photos[0]+'">':''}<div><b>${h(x.code?x.code+' / ':'')}${h(x.name)}</b><small>${h(info)}</small></div>
  ${page==='products'?'<button data-toggle="'+x.id+'">'+(x.status==='active'?'Pause':'Activate')+'</button>':''}
  <button class="outline" data-edit="${x.id}">Edit</button><button data-remove="${x.id}">Remove</button></div>`
 }).join('')||'<p>No records yet.</p>')
 if(page==='products'){
  const counts=Object.entries(statuses).map(([key,label])=>data.products.filter(p=>p.status===key).length+' '+label)
  $('list').insertAdjacentHTML?.('afterbegin','<p>'+data.products.length+' products · '+counts.join(' · ')+'</p>'+productTools)
  $('findProduct').oninput=e=>{productQuery=e.target.value;productPage=0;render();$('findProduct').focus()}
  if($('quickPricing'))$('quickPricing').onclick=()=>openPricing(list)
  if($('prevProducts'))$('prevProducts').onclick=()=>{productPage--;render();$('findProduct').focus()}
  if($('nextProducts'))$('nextProducts').onclick=()=>{productPage++;render();$('findProduct').focus()}
 }
}
function openPricing(products){
 form.innerHTML='<h2 id="editorTitle">Prices and visibility</h2><p>Save all changed rows on this page together.</p>'+
  products.map(p=>'<fieldset data-pricing="'+h(p.id)+'"><legend>'+h(p.name)+'</legend>'+number('Price in rupees','price',p.price)+select('Visibility','status',p.status,statuses)+'</fieldset>').join('')+
  '<p id="err" role="alert"></p><button id="save" class="primary">Save all changes</button>'
 popup.showModal()
}
function field(label,key,value='',attrs='required maxlength="120"'){
 return `<label>${label}<input autocomplete="off" name="${key}" value="${h(value)}" ${attrs}></label>`
}
function select(label,key,value,options){
 return `<label>${label}<select required name="${key}">${Object.entries(options).map(([id,name])=>`<option value="${id}" ${value===id?'selected':''}>${h(name)}</option>`).join('')}</select></label>`
}
const checkbox=(label,key,checked,value='on')=>`<label><input type="checkbox" name="${key}" value="${value}" ${checked?'checked':''}> ${h(label)}</label>`
const number=(label,key,value,min=0,max=1000000)=>field(label,key,value,`type="number" min="${min}" max="${max}" required`)
function lesson(l={}){
 return `<fieldset class="lesson">${field('Public lesson title','title',l.title)}<label>Sample lesson content<textarea required maxlength="12000" name="content">${h(l.content)}</textarea></label><button type="button" data-move="-1">Move up</button> <button type="button" data-move="1">Move down</button> <button type="button" data-drop>Remove lesson</button></fieldset>`
}
function gallery(){
 updatePreview()
 $('photos').innerHTML=photos.map(({src,alt},i)=>`<div class="line"><img src="${h(src)}" alt="Photo ${i+1}"><label>Photo ${i+1} description<input data-alt="${i}" maxlength="200" autocomplete="off" value="${h(alt)}"></label><button type="button" data-cover="${i}">${i?'Make cover':'Cover'}</button><button type="button" data-delete="${i}">Remove</button></div>`).join('')
}
function updatePreview(){
 const preview=$('listingPreview')
 if(!preview)return
 const f=form.elements
 const titles=[...form.querySelectorAll('.lesson input[name="title"]')].map(el=>el.value.trim()).filter(Boolean)
 preview.innerHTML=(photos[0]?'<img class="previewCover" src="'+h(photos[0].src)+'" alt="'+h(photos[0].alt||'Cover preview')+'">':'<p>Upload a cover to preview it here.</p>')+
  '<small>'+h(f.category.selectedOptions[0]?.textContent)+' · '+h(statuses[f.status.value])+'</small><h3>'+h(f.catalogTitle.value||'Untitled product')+'</h3><strong>'+money(Number(f.price.value))+'</strong> · '+h(f.format.value)+
  '<p class="previewText">'+h(f.description.value)+'</p>'+titles.map(t=>'<div>'+h(t)+'</div>').join('')
}
function openEditor(x={}){
 if(!data)return
 if(page==='products'&&!data.categories.length){alert('Create a category first.');return}
 editing=x.id
 photos=(x.photos||[]).map((src,i)=>({src,alt:x.photoAlts?.[i]||''}))
 let html='<h2 id="editorTitle">'+(editing?'Edit ':'Add ')+sections[page][1]+'</h2>'+field(page==='categories'?'Category title':'Listing title','catalogTitle',x.name)
 if(page==='products'){
  html+=select('Category','category',x.category,Object.fromEntries(data.categories.map(c=>[c.id,c.name])))+
  select('Visibility','status',x.status||'paused',statuses)+number('Price in whole rupees','price',x.price)+field('Format or duration','format',x.format)+
  `<label>Public description<textarea required rows="4" maxlength="5000" name="description">${h(x.description)}</textarea></label>
  <details><summary>Draft listing from public fields</summary>
  <p>Offline template. Review and edit the draft before applying it. Applying replaces the title and description in this form only.</p>
  <button type="button" class="outline" id="draft">Preview draft</button>
  <div id="draftPanel" hidden><label>Suggested title<input maxlength="120" id="draftTitle" autocomplete="off"></label>
  <label>Suggested description<textarea rows="5" maxlength="5000" id="draftText"></textarea></label>
  <button type="button" class="outline" id="acceptDraft">Apply reviewed draft</button></div></details>
  <small>Start with a benefit. For optional expandable sections, put a heading such as “## Requirements” on a new line and write the details below it. Public fields and photos are visible to shoppers. Keep all delivery links in the private field below.</small>
  <label>Upload up to five PNG or JPEG photos (8 MB each). Larger files are resized locally to fit 500 KB.<input id="upload" type="file" accept="image/jpeg,image/png" multiple></label><div id="photos"></div>`+
  field('Private Google Drive URL (optional, sample only)','drive',x.drive,'type="url" maxlength="1500"')+
  '<h3>Course content</h3><small>Use practice material only. Demo buyers can read all lesson text.</small><div id="lessons">'+(x.lessons||[]).map(lesson).join('')+'</div><button type="button" class="outline" id="lesson">+ Add lesson</button>'
 }else if(page==='categories'){
  html+=field('Catalog group','catalogGroup',x.group,'required maxlength="50" list="groups"')+'<datalist id="groups">'+[...new Set(data.categories.map(c=>c.group))].map(g=>'<option value="'+h(g)+'"></option>').join('')+'</datalist>'+checkbox('Show under Courses','course',x.course)
 }else{
  if(page==='coupons')html+=field('Coupon code','code',x.code,'required pattern="[A-Za-z0-9_\\-]+" maxlength="32"')
  html+=number('Discount percent','percent',x.percent??10,1,100)+number('Minimum eligible paid items','minItems',x.minItems??1,1,100)+number('Minimum eligible spend in rupees','minSpend',x.minSpend??0,0,100000000)+checkbox('Enabled','enabled',x.enabled??true)+
  '<fieldset class="targets"><legend>Eligible products (none selected means all)</legend>'+data.products.map(p=>checkbox(p.name,'targets',x.targets?.includes(p.id),p.id)).join('')+'</fieldset>'
 }
 if(page==='products')html+='<details open><summary>Shopper preview</summary><small>Review the cover, price, public description and lesson titles. Save changes to apply your edits.</small><article id="listingPreview"></article></details>'
 form.innerHTML=html+'<p id="err" role="alert"></p><button class="primary" id="save">Save changes</button>'
 if(page==='products'){
  gallery()
  $('draft').onclick=()=>{
   const f=form.elements
   const category=f.category.selectedOptions[0].textContent
   const format=f.format.value.trim()
   const title=f.catalogTitle.value.trim()||category
   $('draftTitle').value=(title+(format?' · '+format:'')).slice(0,120)
   const parts=[f.description.value.trim()||title,'## Category',category]
   if(format)parts.push('## Format',format)
   const titles=new FormData(form).getAll('title').filter(t=>t.trim())
   if(titles.length)parts.push('## Topics',...titles)
   $('draftText').value=parts.join('\n').slice(0,5000)
   $('draftPanel').hidden=false
   $('draftTitle').focus()
  }
  $('acceptDraft').onclick=()=>{
   form.elements.catalogTitle.value=$('draftTitle').value
   form.elements.description.value=$('draftText').value
   updatePreview()
   $('draftPanel').hidden=true
   form.elements.catalogTitle.focus()
  }
  $('lesson').onclick=()=>$('lessons').insertAdjacentHTML('beforeend',lesson())
  $('upload').onchange=async e=>{
   const upload=e.target,save=$('save'),error=$('err')
   const files=[...e.target.files]
   e.target.value=''
   if(files.length+photos.length>5||files.some(f=>f.size>8000000||!['image/jpeg','image/png'].includes(f.type))){
    $('err').textContent='Choose up to five JPEG or PNG files under 8 MB each.';return
   }
   upload.disabled=save.disabled=true
   try{
    const added=await Promise.all(files.map(f=>new Promise((resolve,reject)=>{
     const r=new FileReader()
     r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)
    })))
    const resized=await Promise.all(added.map(async(src,i)=>{
     const img=new Image()
     img.src=src
     await img.decode()
     if(files[i].size<=500000)return src
     const canvas=document.createElement('canvas')
     const ratio=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight))
     canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
     canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='#fff'
     ctx.fillRect(0,0,canvas.width,canvas.height)
     ctx.drawImage(img,0,0,canvas.width,canvas.height)
     for(const quality of [.84,.68,.48]){
      const result=canvas.toDataURL('image/jpeg',quality)
      if(result.length<666680)return result
     }
     throw Error('Photo exceeds the storage limit')
    }))
    if(upload.isConnected){photos.push(...resized.map(src=>({src,alt:''})));gallery();error.textContent=''}
   }catch{error.textContent='Photo could not be read. Choose a valid PNG or JPEG.'}
   finally{upload.disabled=save.disabled=false}
  }
 }
 popup.showModal()
 popup.scrollTop=0
}
form.oninput=e=>{
 if(form.querySelector('[data-pricing]'))return
 if(e.target.dataset.alt!==undefined)photos[Number(e.target.dataset.alt)].alt=e.target.value
 if(page==='products')updatePreview()
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(saving||$('save').disabled)return
 const pricing=[...form.querySelectorAll('[data-pricing]')]
 if(pricing.length){
  const changes=pricing.map(row=>({id:row.dataset.pricing,price:Number(row.elements.price.value),status:row.elements.status.value}))
   .filter(change=>{const p=data.products.find(item=>item.id===change.id);return p.price!==change.price||p.status!==change.status})
  if(!changes.length){popup.close();return}
  saving=$('save').disabled=true
  try{await request({area:'pricing',changes});popup.close()}
  catch(err){$('err').textContent=err.message}
  finally{saving=false;$('save').disabled=false}
  return
 }
 const fields=new FormData(form),value=Object.fromEntries(fields)
 value.name=fields.get('catalogTitle')
 if(page==='categories')value.group=fields.get('catalogGroup')
 if(page==='products'){
  value.price=Number(value.price)
  value.photos=photos.map(p=>p.src)
  value.photoAlts=photos.map(p=>p.alt.trim())
  value.lessons=fields.getAll('title').map((title,i)=>({title,content:fields.getAll('content')[i]}))
 }else if(page==='categories')value.course=fields.has('course')
 else{
  for(const key of ['minItems','minSpend','percent'])value[key]=Number(value[key])
  value.code=value.code||''
  value.enabled=fields.has('enabled')
  value.targets=fields.getAll('targets')
 }
 saving=$('save').disabled=true
 if($('upload'))$('upload').disabled=true
 try{await request({id:editing,value});popup.close()}
 catch(err){($('err')||$('authError')).textContent=err.message}
 finally{saving=false;if($('save'))$('save').disabled=false;if($('upload'))$('upload').disabled=false}
}
popup.oncancel=e=>{if(saving)e.preventDefault()}
document.onclick=async e=>{
 if(saving)return
 const d=e.target.dataset
 if(d.tab){page=d.tab;render();document.querySelector('[data-tab="'+page+'"]').focus()}
 if(e.target.id==='new')openEditor()
 if(e.target.id==='close')popup.close()
 if(d.move){
  const row=e.target.closest('.lesson')
  const neighbor=d.move==='1'?row.nextElementSibling:row.previousElementSibling
  if(neighbor){
   if(d.move==='1')neighbor.after(row)
   else neighbor.before(row)
   e.target.focus()
  }
 }
 if('drop' in d)e.target.closest('fieldset').remove()
 if(d.move||'drop' in d)updatePreview()
 if(d.delete){photos.splice(Number(d.delete),1);gallery()}
 if(d.cover){photos.unshift(...photos.splice(Number(d.cover),1));gallery()}
 const id=d.edit||d.remove||d.toggle
 if(!id)return
 const x=data[area()].find(x=>x.id===id)
 if(d.edit)openEditor(x)
 try{
  if(d.toggle)await request({id,value:{...x,status:x.status==='active'?'paused':'active'}})
  if(d.remove&&confirm('Remove '+x.name+'? Existing order snapshots will remain.'))await request({id,remove:true})
 }catch(err){alert(err.message)}
}
if(hosted){
 try{
  if(await cloud.user()){
   $('pair').textContent='Sign out'
   $('pair').onclick=()=>$('logout').click()
   await request()
  }
 }catch(err){$('authError').textContent=err.message}
}else if(token)request().catch(error=>$('authError').textContent=error.message)

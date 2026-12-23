import {cover} from './covers.js'
import {money} from './money.js'
const cloud=typeof VAULTORA_GEN3!=='undefined'&&VAULTORA_GEN3?(await import('../gen3/browser.mjs')).cloud:null
const hosted=typeof VAULTORA_GEN3!=='undefined'&&VAULTORA_GEN3
let account=null
const $=id=>document.getElementById(id)
const h=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const main=$('main'),popup=$('popup'),search=$('search')
function restore(key){
 try{
  const ids=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(ids))return [...new Set(ids.filter(id=>typeof id==='string'))]
 }catch{}
 return []
}
let data,cart=restore('cart'),saved=restore('saved'),paying=false,storageWarning=false
let sort='',price='',code='',generation=0,timer
function startSignIn(){
 try{
  if(location.hash==='#checkout'||location.hash==='#library'){
   sessionStorage.setItem('vaultoraReturn',JSON.stringify({route:location.hash,code}))
  }
  location.assign(cloud.signIn())
 }catch{flash('Could not start sign-in. Allow session storage and retry.')}
}
async function api(path,body){
 if(hosted)return cloud.request(path,body)
 LOCAL_ONLY: {
 const res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const value=await res.json()
 if(!res.ok)throw Error(value.error)
 return value
 }
}
function flash(msg){
 clearTimeout(timer);$('notice').textContent=msg
 timer=setTimeout(()=>$('notice').textContent='',3500)
}
const product=id=>data.products.find(p=>p.id===id)
const category=p=>data.categories.find(c=>c.id===p.category)
const pageEmpty=title=>'<h1>'+title+'</h1><a class="primary" href="#shop" data-reset>Browse all products</a>'
const back='<a class="back" href="#shop">← All products</a>'
const image=(p,decorative=false)=>'<img src="'+h(cover(p))+'" alt="'+(decorative?'':h(p.photoAlts?.[0]||p.name))+'">'
function add(p){
 return p.status==='soon'?'<span class="soon">Coming Soon</span>':cart.includes(p.id)?'<a class="primary" href="#cart">View cart →</a>':'<button class="primary" aria-label="Add to cart: '+h(p.name)+'" data-add="'+p.id+'"><i class="bag"></i>Add to cart</button>'
}
function heart(p){
 const on=saved.includes(p.id)
 return `<button class="heart" aria-label="Save ${h(p.name)}" aria-pressed="${on}" data-save="${p.id}">${on?'♥':'♡'}</button>`
}
function grid(list){
 return list.length?'<div class="grid">'+list.map(p=>`<article>
 <a href="#product/${p.id}">${image(p,true)}<small>${h(category(p).name)}</small><h3>${h(p.name)}</h3><span class="format">${h(p.format)}</span></a>
 ${heart(p)}<div class="row"><strong>${money(p.price)}</strong>${add(p)}</div></article>`).join('')+'</div>':empty('No products here yet')
}
function empty(title){return '<section class="empty"><h2>'+title+'</h2><a class="primary" href="#shop" data-reset>Browse all products</a></section>'}
function modal(content){
 $('inside').innerHTML=content
 $('inside').querySelector('h2').id='dialogTitle'
 popup.showModal()
}
const groups=()=>[...new Set(data.categories.map(c=>c.group))]
const groupPath=g=>'group/name-'+encodeURIComponent(g.toWellFormed())
function groupName(id){
 // Keep old numbered links usable while new links survive catalog reordering.
 return groups().find(g=>groupPath(g)==='group/'+id)??(/^\d+$/.test(id)?groups()[Number(id)]:undefined)
}
function categories(){
 modal('<h2>Categories</h2><div class="menu">'+groups().map(g=>`<section><a href="#${groupPath(g)}"><b>${h(g)}</b></a>${data.categories.filter(c=>c.group===g).map(c=>'<a href="#category/'+c.id+'">'+h(c.name)+'</a>').join('')}</section>`).join('')+'</div>')
}
// Match public catalog groups, keeping new course categories discoverable.
const goals=[
 ['design','Design a post','Design','M3 21l4-1L21 6l-3-3L4 17zM14 7l3 3'],
 ['automate','Automate tasks','AI & Automation','M14 2 4 14h7l-1 8 10-13h-7z'],
 ['web','Build a website','Development','m7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18'],
 ['video','Edit media','Video & Photo','M3 4h18v16H3zM10 9l5 3-5 3z'],
 ['business','Run a business','Business','M2 7h20v14H2zM8 7V3h8v4M2 12q10 4 20 0'],
 ['learn','Learn a skill','Learning','M1 9l11-5 11 5-11 5zM6 12v6q6 4 12 0v-6']
]
function matchesGoal(c,goal){return c.group===goal[2]||(goal[0]==='learn'&&c.course)}
function hero(){
 return `<section class="hero">
 <div><h1>Creative tools.<br><em>Practical courses.</em></h1>
 <p>Pick a template, plan a launch or learn to code. Find a starting point that fits your budget.</p>
 <form class="search" role="search" id="discover" autocomplete="off"><i></i><input type="search" id="query" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="120" placeholder="Try Canva or Python" aria-label="Search products and courses"><button class="primary">Search</button></form>
 <a href="#shop">Shop all products →</a><a href="#courses">Explore courses →</a></div>
 <img src="/folder.svg" alt=""></section>
 <section class="goals" aria-label="Shop by goal">${goals.filter(g=>data.categories.some(c=>matchesGoal(c,g))).map(([id,label,,path])=>`<a href="#goal/${id}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}</a>`).join('')}</section>`
}
// Use catalog order for discovery. A product appears in at most one home collection.
function collections(list){
 const active=list.filter(p=>p.status==='active')
 const paid=active.filter(p=>p.price>0&&!category(p).course)
 const featured=paid.slice(0,4)
 const budget=paid.slice(4).filter(p=>p.price<=500).slice(0,4)
 const free=active.find(p=>p.price===0&&!category(p).course)??active.find(p=>p.price===0)
 const courses=active.filter(p=>p!==free&&category(p).course).slice(0,4)
 function shelf(items,title,link,label,kind){
  if(!items.length)return ''
  return `<section class="collection ${kind}"><div class="row heading"><h2>${title}</h2><div class="controls">
  ${kind==='featured'?'<button id="filters" class="outline">Filters</button>':''}
  <a href="#${link}">${label} →</a></div></div>${grid(items)}</section>`
 }
 return shelf(featured,'Featured products','shop','Shop all','featured')+
  (free?`<section class="starter"><div><small>Free resource</small><h2><a href="#product/${free.id}">${h(free.name)}</a></h2>
  <p>${h(free.description.split(/\r?\n/)[0])}</p></div><a class="primary" href="#free">Browse free products →</a></section>`:'')+
  shelf(budget,'Picks up to '+money(500),'budget','All budget picks','affordable')+
  shelf(courses,'Courses','courses','All courses','training')+
  '<div class="catalogEnd"><a class="outline" href="#shop">Browse the full catalog →</a></div>'
}
function listing(page,id){
 const q=search.value.trim().toLowerCase()
 const preset=page==='free'?'free':page==='budget'?'500':''
 const limit=preset||(page?price:'')
 const home=!page&&!q
 if(home){
  price=sort=''
  main.innerHTML=hero()+collections(data.products)
  $('discover').onsubmit=e=>{
   e.preventDefault()
   search.value=$('query').value.trim()
   history.replaceState(null,'','#shop')
   render()
   search.focus()
  }
 }
 const current=data.categories.find(c=>c.id===id)
 const group=page==='group'?groupName(id):undefined
 const goal=page==='goal'?goals.find(g=>g[0]===id):null
 const scope=goal?goal[1]:page==='category'?current?.name:page==='group'?group:page==='courses'?'Courses':page==='saved'?'Saved products':''
 const tabs=[['shop','All'],...groups().map(g=>[groupPath(g),g]),['courses','Courses'],...data.categories.filter(c=>c.course).map(c=>['category/'+c.id,c.name])]
 if(!home){
  const title=q?'Search results':scope||(preset==='free'?'Free products':preset?'Budget picks':'All products')
  const active=[scope,q&&'Search: '+search.value.trim(),limit&&(limit==='free'?'Free':money(1)+' to '+money(Number(limit)))].filter(Boolean)
  const list=data.products.filter(p=>{
   const c=category(p)
   return (!q||[p.name,p.description,c.group,c.name,p.format].join(' ').toLowerCase().includes(q))&&
   (!goal||matchesGoal(c,goal))&&(page!=='group'||c.group===group)&&(page!=='category'||p.category===id)&&(page!=='courses'||c.course)&&(page!=='saved'||saved.includes(p.id))&&
   (!preset||p.status==='active')&&(!limit||(limit==='free'?p.price===0:p.price>0&&p.price<=Number(limit)))
  })
  if(sort)list.sort((a,b)=>sort==='az'?a.name.localeCompare(b.name):(a.price-b.price)*(sort==='low'?1:-1))
  const pageSize=24
  const pages=Math.ceil(list.length/pageSize)
  const heading=`<div class="row heading"><h1>${h(title)}</h1><div class="controls">
  <button id="filters" class="outline">☷ Filters${active.length?' ('+active.length+')':''}</button>
  <select id="sort" aria-label="Sort by"><option value="">Featured</option><option value="low">Price ↑</option><option value="high">Price ↓</option><option value="az">Name A-Z</option></select></div></div>
  <div class="tabs">${tabs.map(([path,label])=>'<a '+(((page==='shop')&&path==='shop'||location.hash==='#'+path)?'class="selected" aria-current="page"':'')+' href="#'+path+'">'+h(label)+'</a>').join('')}</div>
  ${active.length?'<div class="applied" role="status"><b>'+list.length+(list.length===1?' result':' results')+'</b>'+active.map(label=>'<span>'+h(label)+'</span>').join('')+'<a href="#shop" data-reset>Clear all</a></div>':''}`
  main.innerHTML=heading+(pages>1?'<div id="pagedCatalog"></div>':grid(list))
  if(pages>1){
   const draw=index=>{
    $('pagedCatalog').innerHTML='<p tabindex="-1" id="pageCount">Page '+(index+1)+' of '+pages+' · '+list.length+' products</p>'+grid(list.slice(index*pageSize,(index+1)*pageSize))+
     '<div class="controls"><button id="prevPage" '+(index===0?'disabled':'')+'>Previous page</button><button id="nextPage" '+(index+1===pages?'disabled':'')+'>Next page</button></div>'
    const move=next=>{draw(next);$('pageCount').focus()}
    $('prevPage').onclick=()=>move(index-1)
    $('nextPage').onclick=()=>move(index+1)
   }
   draw(0)
  }
  const selected=main.querySelector('.tabs .selected')
  if(selected)selected.parentElement.scrollLeft=Math.max(0,selected.offsetLeft-selected.parentElement.offsetLeft-12)
  $('sort').value=sort
  $('sort').onchange=e=>{sort=e.target.value;render();$('sort').focus()}
 }
 if(!$('filters'))return
 $('filters').onclick=()=>{
  modal(`<h2>Filters</h2><label>Category<select autocomplete="off" id="cat"><option value="shop">All products</option>${goal?'<option value="goal/'+goal[0]+'">'+goal[1]+'</option>':page==='saved'?'<option value="saved">Saved products</option>':''}${tabs.slice(1,groups().length+2).map(([v,t])=>'<option value="'+v+'">'+h(t)+'</option>').join('')}${data.categories.map(c=>'<option value="category/'+c.id+'">'+h(c.name)+'</option>').join('')}</select></label>
  <label>Price<select autocomplete="off" id="price"><option value="">Any price</option><option value="free">Free</option><option value="500">${money(1)} to ${money(500)}</option><option value="1000">${money(1)} to ${money(1000)}</option></select></label>
  <button class="primary" id="apply">Show products</button> <a href="#shop" data-reset>Reset</a>`)
  $('price').value=limit
  if(group)$('cat').value=groupPath(group)
  else if(['category','courses','goal','saved'].includes(page))$('cat').value=location.hash.slice(1)
  $('apply').onclick=()=>{
   price=$('price').value
   popup.close()
   history.replaceState(null,'','#'+$('cat').value)
   render();$('filters').focus()
  }
 }
}
// Editorial suggestions keyed by category, never read lesson bodies or delivery fields.
const ideas=new Map([
 ['AI prompts & tools','Give one campaign a playful voice and a formal voice. Compare which fits your audience.'],
 ['ChatGPT prompt bundles','Draft three openings for a newsletter. Pick one and rewrite it in your own voice.'],
 ['n8n automation workflows','Map how a sample inquiry moves from a form to a follow-up reminder.'],
 ['Website templates','Build a one-page case study around a project you’re proud of.'],
 ['WordPress themes','Plan a journal with a short introduction and three featured stories.'],
 ['Source code & scripts','Check a small sample file for missing fields before importing it.'],
 ['Canva templates','Turn a product announcement into three slides. Show the problem, your solution and a next step.'],
 ['Social media templates','Plan a week of posts around a launch, from the teaser to a customer Q&A.'],
 ['Instagram reels bundles','Cut a 15-second story with a title, a demonstration and a closing shot.'],
 ['Video editing assets','Try two transitions on the same scene and compare the pace.'],
 ['Lightroom presets','Compare two color treatments on a single outdoor portrait.'],
 ['Graphic design resources','Mock up a signup form and its success screen.'],
 ['E-books & PDFs','Write down the scope, deadline and deliverables for your next client brief.'],
 ['Excel templates','Chart a month of sample expenses and identify your largest spending category.'],
 ['Power BI dashboards','Compare sales targets with sample results across two regions.'],
 ['Resume templates','Adapt the first section of your resume to a specific job listing.'],
 ['Business resources','Create a kickoff checklist for a fictional client.'],
 ['Digital marketing resources','Group five related search terms into a publishing plan.'],
 ['PLR & MRR products','List the permissions you would need before distributing a digital file.']
])
function detail(p){
 if(!p){main.innerHTML=pageEmpty('Product unavailable');return}
 const slides=(p.photos.length?p.photos:[cover(p)]).map((src,i)=>[src,p.photoAlts?.[i]||'Product image '+(i+1)])
 const course=p.outline.length>0
 const [benefit,...sections]=p.description.split(/\r?\n(?=## [^\r\n])/)
 const extra=sections.map(section=>{
  const [heading,...lines]=section.slice(3).split(/\r?\n/)
  return '<details><summary>'+h(heading)+'</summary><p>'+h(lines.join('\n'))+'</p></details>'
 }).join('')
 const idea=course?null:ideas.get(category(p).name)
 const preview=course?p.outline.slice(0,4):idea?[idea]:[category(p).name,p.format]
 const related=data.products.filter(x=>x!==p&&category(x).group===category(p).group).slice(0,4)
 main.innerHTML=back+`<section class="split product"><div class="gallery" role="group" aria-label="Product gallery">
 ${image(p)}<button id="enlarge" aria-haspopup="dialog">Enlarge image ↗</button><div class="preview" role="status" hidden><b>${course?'First lessons':idea?'Project idea':'Product overview'}</b>${preview.map(t=>'<span>'+h(t)+'</span>').join('')}</div>
 ${slides.map(([src,label],i)=>'<button aria-label="'+label+'" aria-pressed="'+(i===0)+'" data-pic="'+i+'"><img alt="" src="'+h(src)+'"></button>').join('')}
 <button aria-pressed="false" data-pic="info">${course?'Lessons':idea?'Try this':'Overview'}</button></div>
 <div><a href="#category/${p.category}">${h(category(p).name)}</a><h1>${h(p.name)}</h1><b class="format">${h(p.format)}</b>
 <h2>${course?'What you’ll practice':'How to use it'}</h2><p>${h(benefit)}</p>
 <div class="row"><strong>${money(p.price)}</strong>${add(p)}${heart(p)}</div><small>${hosted?'Preview only. No charge or file delivery.':'Demo only. My library contains samples.'}</small>
 ${extra}
 ${course?'<h2>Course outline</h2><ol>'+p.outline.map(l=>'<li>'+h(l)+'</li>').join('')+'</ol>':''}
 </div></section>
 `+(related.length?'<h2>More to explore</h2>'+grid(related):'')
}
function summary(q){
 return `<p class="row">Subtotal <b>${money(q.subtotal/100)}</b></p>${q.savings?'<p class="row green">You save · '+h(q.offer)+' <b>−'+money(q.savings/100)+'</b></p>':''}
 <h3 class="row">Total <span>${money(q.total/100)}</span></h3>`
}
async function basket(checkout,version){
 if(!cart.length){main.innerHTML=pageEmpty('Your cart is empty');return}
 const payload={ids:[...cart],code,revision:data.revision}
 main.innerHTML='<p role="status">Checking prices...</p>'
 const q=await api('quote',payload)
 if(version!==generation)return
 const key=crypto.randomUUID()
 const confirm=typeof VAULTORA_GEN3!=='undefined'&&VAULTORA_GEN3
  ?'<p>Save a pending order only. No charge, enrollment or file access.</p><button id="pay" class="primary">'+(account?'Save pending order':'Sign in to continue')+'</button>'
  :'<p>Simulation only. No charge or real Drive access. Use this browser for your sample library.</p><button id="pay" class="primary">Simulate purchase · '+money(q.total/100)+'</button>'
 main.innerHTML=(checkout?'<a href="#cart" class="back">← Edit cart</a>':back)+`<h1>${checkout?'Review checkout':'Your cart'}</h1>
 <section class="split"><div>${cart.map(id=>{const p=product(id);return `<div class="line"><a href="#product/${id}">${image(p)}</a><div><b>${h(p.name)}</b><small>${money(p.price)}</small></div>${checkout?'':'<button data-remove="'+id+'">Remove</button>'}</div>`}).join('')}
 <h3>Automatic offers · Demo</h3>${data.offers.map(o=>'<p>'+h(o.name)+' · '+o.percent+'% off '+o.minItems+'+ eligible paid items'+(o.minSpend?' from '+money(o.minSpend):'')+(o.targets.length?' ('+h(o.targets.map(t=>product(t)?.name||'Unavailable').join(', '))+')':'')+'</p>').join('')}
 <small>The best single discount applies. Offers do not stack.</small></div>
 <aside><h3>Order summary</h3>${checkout?'':'<form id="coupon" autocomplete="off" class="row"><input maxlength="32" aria-label="Coupon" placeholder="Coupon code (optional)" value="'+h(code)+'"><button class="outline">Apply</button></form>'}
 <small role="status">${h(q.note)}</small>${summary(q)}
 ${checkout?confirm:'<a class="primary" href="#checkout">Checkout →</a>'}</aside></section>`
 if(!checkout)$('coupon').onsubmit=e=>{e.preventDefault();code=e.target.querySelector('input').value.trim();render().then(()=>$('coupon')?.querySelector?.('input')?.focus())}
 else $('pay').onclick=async e=>{
  if(paying||version!==generation)return
  if(hosted&&!account){startSignIn();return}
  const button=e.target
  paying=button.disabled=true
  try{
   const order=await api('order',{...payload,total:q.total,key})
   LOCAL_ONLY: if(!hosted)await api('simulate',{id:order.id})
   cart=cart.filter(id=>!payload.ids.includes(id));code='';persist()
   if(version===generation)go('library')
   else render()
   flash(hosted?'Pending order saved. No payment taken.':'Demo purchase complete')
  }catch(err){button.disabled=false;flash(err.message)}
  finally{paying=false}
 }
}
async function library(version){
 if(hosted&&!account){
  main.innerHTML=back+'<h1>My library</h1><button id="signin" class="primary">Sign in to view orders</button>'
  $('signin').onclick=startSignIn
  return
 }
 const orders=await api('library')
 if(version!==generation)return
 if(hosted){
  main.innerHTML=back+'<h1>My library</h1><p>Latest 100 orders. Payments and downloads are disabled.</p>'+
   (orders.length?orders.map(o=>'<aside><b>Pending · '+h(o.id.slice(0,8))+'</b>'+o.items.map(p=>'<h3>'+h(p.name)+'</h3>').join('')+summary(o.quote)+'</aside>').join(''):empty('No orders yet'))
  return
 }
 LOCAL_ONLY: if(!hosted)sampleLibrary(orders)
}
function sampleLibrary(orders){
 function course(p){
  if(!p.lessons.length)return ''
  const done=p.completed||[]
  return `<p role="status">${done.length} of ${p.lessons.length} lessons complete</p>
   <button class="outline" data-resume>${done.length===p.lessons.length?'Review course':done.length?'Resume course':'Start course'}</button>`+
   p.lessons.map((l,i)=>`<details><summary>${i+1}. ${h(l.title)}</summary><p>${h(l.content)}</p>
    <label><input type="checkbox" data-index="${i}" ${done.includes(i)?'checked':''}> Lesson complete</label></details>`).join('')
 }
 main.innerHTML=back+'<h1>My library</h1><p>Samples and progress are available while your local browser session lasts.</p>'+(orders.length?orders.map(o=>`<aside><b>Demo order · ${h(o.id.slice(0,8))}</b>
 ${o.items.map(p=>`<section data-order="${h(o.id)}" data-product="${h(p.id)}"><h2>${h(p.name)}</h2>${course(p)}<button class="outline" data-sample>Download sample</button></section>`).join('')}${summary(o.quote)}</aside>`).join(''):empty('No purchases yet'))
 for(const section of main.querySelectorAll('[data-order]')){
  const ids={id:section.dataset.order,product:section.dataset.product}
  const boxes=[...section.querySelectorAll('[data-index]')]
  const resume=section.querySelector('[data-resume]')
  if(resume)resume.onclick=()=>{
   const next=(boxes.find(box=>!box.checked)||boxes[0]).closest('details')
   next.open=true
   next.querySelector('summary').focus()
  }
  for(const box of boxes)box.onchange=async()=>{
   for(const input of boxes)input.disabled=true
   try{
    const {completed}=await api('progress',{...ids,index:Number(box.dataset.index),done:box.checked})
    boxes.forEach((input,i)=>input.checked=completed.includes(i))
    section.querySelector('[role=status]').textContent=completed.length+' of '+boxes.length+' lessons complete'
    resume.textContent=completed.length===boxes.length?'Review course':completed.length?'Resume course':'Start course'
   }catch(err){box.checked=!box.checked;flash(err.message)}
   finally{for(const input of boxes)input.disabled=false;box.focus()}
  }
  section.querySelector('[data-sample]').onclick=async()=>{
   try{
    const result=await api('sample',ids)
    const link=document.createElement('a')
    link.download='sample.txt'
    link.href='data:text/plain;charset=utf-8,'+encodeURIComponent(result.text)
    link.click()
   }catch(err){flash(err.message)}
  }
 }
}
function persist(){
 $('count').textContent=cart.length
 try{
  localStorage.setItem('cart',JSON.stringify(cart))
  localStorage.setItem('saved',JSON.stringify(saved))
 }catch{
  if(!storageWarning)flash('Browser storage unavailable. Changes may be lost on reload.')
  storageWarning=true
 }
}
async function render(){
 const version=++generation
 const [page,id]=location.hash.slice(1).split('/')
 try{
  if(search.value.trim())listing(page,id)
  else if(page==='product')detail(product(id))
  else if(page==='cart'||page==='checkout')await basket(page==='checkout',version)
  else if(page==='library')await library(version)
  else listing(page,id)
 }catch(err){if(version===generation)main.innerHTML='<h2>'+h(err.message)+'</h2><button class="primary" id="retry">Reload store</button>'}
}
function go(route){
 if(location.hash==='#'+route||(!route&&!location.hash))render()
 else location.hash=route
}
try{
 if(hosted){
  account=await cloud.user()
  if(account){
   try{
    const backTo=JSON.parse(sessionStorage.getItem('vaultoraReturn'))
    sessionStorage.removeItem('vaultoraReturn')
    if(['#checkout','#library'].includes(backTo?.route)){
     if(typeof backTo.code==='string')code=backTo.code.slice(0,32)
     history.replaceState(null,'',backTo.route)
    }
   }catch{}
  }
  const auth=document.createElement('button')
  auth.className='account'
  auth.textContent=account?'Sign out':'Sign in'
  auth.onclick=async()=>{
   if(!account){startSignIn();return}
   try{await cloud.signOut()}catch(err){alert(err.message)}
   location.replace('/')
  }
  document.querySelector('nav').insertBefore(auth,document.querySelector('nav .primary'))
 }
 data=await api('catalog')
 cart=cart.filter(id=>product(id)?.status==='active').slice(0,100);persist()
 $('browse').onclick=categories
 $('close').onclick=()=>popup.close()
 search.oninput=()=>{
  if(!/^#(free$|budget$|goal\/|group\/|category\/|courses|saved)/.test(location.hash))history.replaceState(null,'','#shop')
  window.scrollTo(0,0);render()
 }
 window.onkeydown=e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!popup.open&&document.activeElement.tagName!=='INPUT'){e.preventDefault();($('query')||search).focus()}}
 window.onhashchange=()=>{search.value='';popup.close();window.scrollTo(0,0);main.focus?.();render()}
 document.onclick=e=>{
  const el=e.target.closest('button,a')
  if(!el)return
  if(el.classList?.contains('skip')){e.preventDefault();main.focus();return}
  const d=el.dataset
  if(el.id==='retry'){location.reload();return}
  if(el.tagName==='A'&&el.getAttribute('href').startsWith('#')){
   popup.close();search.value=''
   if('reset' in d||['','#shop','#free','#budget'].includes(el.hash))price=sort=''
   if(el.hash===location.hash)render()
  }
  if(el.id==='enlarge'){
   const current=document.querySelector('.gallery>img')
   modal('<h2>'+h(current.alt)+'</h2><button class="outline" id="zoom" aria-pressed="false">2× zoom</button><div class="photoPane" tabindex="0" role="region" aria-label="Image preview"><img class="largePhoto" alt="'+h(current.alt)+'" src="'+h(current.src)+'"></div>')
   $('zoom').onclick=()=>{
    const zoom=$('zoom')
    zoom.setAttribute('aria-pressed',String(zoom.getAttribute('aria-pressed')!=='true'))
    zoom.nextElementSibling.scrollTo(0,0)
   }
  }
  if(d.pic){
   const img=document.querySelector('.gallery>img')
   img.hidden=d.pic==='info'
   $('enlarge').hidden=img.hidden
   document.querySelector('.preview').hidden=!img.hidden
   if(!img.hidden){
    img.src=el.querySelector('img').src
    img.alt=product(location.hash.split('/')[1]).name+', '+el.getAttribute('aria-label')
   }
   for(const btn of document.querySelectorAll('[data-pic]'))btn.setAttribute('aria-pressed',String(btn===el))
  }
  if(d.add||d.remove||d.save){
   if(d.add&&cart.length>=100){flash('The cart holds up to 100 products.');return}
   if(d.add&&!cart.includes(d.add)){cart.push(d.add);flash('Added to cart')}
   if(d.remove)cart=cart.filter(x=>x!==d.remove)
   if(d.save)saved=saved.includes(d.save)?saved.filter(x=>x!==d.save):[...saved,d.save]
   const scope=el.closest('.product')?'.product ':'.grid '
   const index=[...document.querySelectorAll(scope+'article')].indexOf(el.closest('article'))
   const draft=$('query')?.value
   const slide=document.querySelector('[data-pic][aria-pressed="true"]')?.dataset.pic
   persist();render().then(()=>{
    if(draft&&$('query'))$('query').value=draft
    if(slide)document.querySelector('[data-pic="'+slide+'"]')?.click()
    const target=index<0?document.querySelector('.product'):document.querySelectorAll('.grid article')[index]
    const next=d.remove?document.querySelector('[data-remove]'):target?.querySelector(d.save?'.heart':'.primary')
    ;(next||main).focus({preventScroll:true})
   })
  }
 }
 render()
}catch{main.innerHTML='<h2>Catalog unavailable</h2><a href="/">Try again</a>'}

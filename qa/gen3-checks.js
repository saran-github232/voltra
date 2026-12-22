const [phone,desktop]=document.querySelectorAll('iframe')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function until(d,s){
 for(let i=0;i<120;i++){
  const el=d.querySelector(s)
  if(el)return el
  await wait(30)
 }
 throw Error('Missing '+s)
}
async function page(frame,path,selector){
 const loaded=new Promise(resolve=>frame.onload=resolve)
 frame.src=path
 await loaded
 const d=frame.contentDocument
 await until(d,selector)
 if(d.documentElement.scrollWidth>d.documentElement.clientWidth)throw Error('Overflow '+path)
 if(d.querySelector('[data-sample]')||d.body.textContent.includes('Simulate purchase'))throw Error('Unexpected local code')
 return d
}
async function check(frame){
 await page(frame,'/','.featured')
 const buyer=await page(frame,'/?fixture=buyer#cart','#coupon')
 buyer.querySelector('#coupon input').value='CREATE20'
 buyer.querySelector('#coupon').requestSubmit()
 await until(buyer,'#coupon')
 buyer.querySelector('[href="#checkout"]').click()
 const pay=await until(buyer,'#pay')
 if(!buyer.body.textContent.includes('718.40')||pay.textContent!=='Save pending order')throw Error('Pending order review')
 pay.click()
 await until(buyer,'aside b')
 if(!buyer.body.textContent.includes('Pending')||buyer.querySelector('[download]'))throw Error('Preview release')
 const denied=await page(frame,'/admin.html?fixture=buyer','#authError:not(:empty)')
 if(!denied.querySelector('#dashboard').hidden)throw Error('Buyer opened admin')
 const editor=await page(frame,'/admin.html?fixture=editor','[data-edit="p1"]')
 editor.querySelector('[data-toggle="p1"]').click()
 for(let i=0;i<80;i++){
  if(editor.querySelector('[data-toggle="p1"]').textContent==='Activate')return
  await wait(20)
 }
 throw Error('Mock admin edit')
}
const status=document.querySelector('#result')
try{
 for(const width of [320,360,390,768,1024,1440]){
  phone.width=width
  await check(phone)
 }
 phone.width=390
 await page(phone,'/','.featured')
 await page(desktop,'/admin.html?fixture=editor','[data-edit="p1"]')
 status.textContent='PASS · 6 widths · anonymous, buyer, pending order, admin denial, editor'
}catch(e){status.textContent='FAIL '+e.message}

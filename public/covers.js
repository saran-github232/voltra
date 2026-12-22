// Locally rendered sample cover designs. Uploaded photography takes precedence.
const cache=new Map()
export function cover(p){
 if(p.photos.length)return p.photos[0]
 if(cache.has(p.id))return cache.get(p.id)
 const canvas=document.createElement('canvas')
 canvas.width=800;canvas.height=500
 const c=canvas.getContext('2d')
 const rect=(x,y,w,h,color,r=0)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 let maxWidth=700
 const label=(t,x,y,size,color='white',weight=700)=>{
  c.fillStyle=color;c.font=weight+' '+size+'px Arial';c.fillText(t,x,y,maxWidth)
 }
 const dot=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=color;c.fill()}
 function shade(a,b){
  const g=c.createLinearGradient(0,0,800,500);g.addColorStop(0,a);g.addColorStop(1,b);rect(0,0,800,500,g)
 }
 function tag(t,color='white'){
  rect(49,50,26,26,color,7);label(t,92,72,25,color)
 }
 // Use bespoke covers only while their visible claims match the listing.
 const originals={
  p1:['ChatGPT Prompt Vault','1,000 prompts'],
  p6:['Canva Social Media Kit','120 templates'],
  p20:['Python Masterclass','8 lessons'],
  p2:['n8n Workflow Bundle','80 JSON files']
 }
 const original=originals[p.id]
 switch(original&&original[0]===p.name&&original[1]===p.format?p.id:null){
 case 'p1':
  shade('#081914','#103f31')
  for(let j=0;j<155;j++){
   c.beginPath()
   const a=j/24
   c.ellipse(685+90*Math.sin(a),258+160*Math.cos(a),170,90,a*.66,0,7)
   c.strokeStyle='hsl('+(148+j/6)+' 84% '+(45+24*Math.cos(a*3))+'%)'
   c.lineWidth=2.2;c.stroke()
  }
  tag('1,000 PROMPTS','#81f8be')
  label('ChatGPT',47,218,99);label('Prompt',47,315,99);label('Vault',47,412,99,'#83ffc9')
  break
 case 'p6':
  shade('#ffb996','#ec724a')
  for(let i=0;i<3;i++){
   c.save();c.translate(310+i*168,80-i*82);c.rotate(.24)
   for(let j=0;j<3;j++){
    const y=j*208,bg=['#fff6e5','#db5226','#462f27','#ffcab1'][(j+i)%4]
    rect(0,y,154,196,bg,5)
    dot(76,y+108,51,'#ff9966');dot(91,y+96,35,'#ef6134')
    label(['CREATE','FORM','STYLE'][j],12,y+42,31,bg==='#fff6e5'?'#442217':'white')
    label('S T U D I O',15,y+182,13,'#ce947c')
   }c.restore()
  }
  rect(35,42,354,416,'#fff6e9',8)
  label('Canva',67,171,98,'#462319','italic bold')
  label('SOCIAL',69,258,66,'#cb4720');label('MEDIA KIT',69,327,55,'#cb4720')
  label('120 TEMPLATES',70,411,25,'#462319')
  break
 case 'p20':
  shade('#193272','#377ce6')
  for(let i=0;i<15;i++){dot(653,252,300-i*14,'#ffffff0b')}
  tag('COURSE','#cfe1ff');label('Python',45,240,101);label('Masterclass',45,324,68);label('08   /   LESSONS',50,431,26,'#b9ddff')
  c.translate(623,246);c.rotate(.16)
  for(const color of ['#74c5ff','#ffda59']){
   rect(-71,-143,140,135,color,35);rect(-133,-70,148,62,color,30);rect(-133,-68,50,124,color,25)
   dot(-33,-116,10,'#174887');c.rotate(Math.PI)
  }break
 case 'p2':
  shade('#29143d','#6a36a0')
  for(let i=0;i<800;i+=32)for(let j=0;j<500;j+=32)dot(i,j,2,'#ffffff30')
  label('n8n',48,138,111,'#ff978e');label('Workflow Bundle',48,216,74)
  rect(100,363,610,6,'#ff918b')
  ;['@','↯','✦','✓'].forEach((t,i)=>{
   rect(53+i*190,299,128,128,'#fffbff',32);label(t,81+i*190,388,71,['#f04b4b','#fe8549','#5c42fa','#129576'][i])
  });break
 default:{
  const n=Array.from(p.id).reduce((a,b)=>(a*31+b.charCodeAt(0)*43)%360,0)
  shade('hsl('+n+' 53% 21%)','hsl('+(n+45)+' 59% 52%)')
  c.save()
  c.translate(666,268)
  const tint='hsl('+((n+53)%360)+' 90% 78%)'
  switch(n%3){
   case 0:
    for(let i=0;i<26;i++){
     c.rotate(Math.PI/13)
     rect(-9,42,18,156,tint,9)
    }
    break
   case 1:
    c.rotate(-.28)
    for(let i=0;i<6;i++){
     rect(-115,-192+i*45,230,125,i%2?tint:'#fff4de',22)
     dot(-80,-164+i*45,9,'#183941')
    }
    break
   default:
    for(let i=0;i<32;i++){
     c.rotate(.1)
     c.beginPath();c.ellipse(0,0,126,186,0,0,7)
     c.lineWidth=2;c.strokeStyle=tint;c.stroke()
    }
  }
  c.restore()
  maxWidth=490
  tag(document.getElementById('storeName').textContent.toUpperCase()+'   /   COLLECTION')
  maxWidth=440
  const parts=p.name.split(' '),mid=Math.ceil(parts.length/2)
  label(parts.slice(0,mid).join(' '),46,231,78);label(parts.slice(mid).join(' '),46,313,74)
  label(p.format,50,440,32)
 }}
 const url=canvas.toDataURL('image/jpeg',.93)
 cache.set(p.id,url)
 return url
}

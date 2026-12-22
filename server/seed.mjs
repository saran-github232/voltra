const groups = ['AI & Automation','Design','Development','Video & Photo','Business','Learning']
const rows = [
 [1,'AI prompts & tools','AI Creator Toolkit','PDF + TXT',349,'Plan a campaign, draft posts and refine your tone with 50 guided exercises.'],
 [1,'ChatGPT prompt bundles','ChatGPT Prompt Vault','1,000 prompts',499,'A searchable collection of writing, marketing and research prompts with input examples.'],
 [1,'n8n automation workflows','n8n Workflow Bundle','80 JSON files',799,'Import editable flows for lead routing, scheduling and email follow-ups. Requires your own n8n instance.'],
 [3,'Website templates','Studio Portfolio Kit','HTML + CSS',699,'A responsive portfolio with case study layouts, gallery and contact page.'],
 [3,'WordPress themes','Journal Theme','WordPress ZIP',899,'Build a publication with flexible article layouts and an archive.'],
 [3,'Source code & scripts','TypeScript Utilities','25 scripts',399,'Small utilities for parsing files, validating inputs and processing dates.'],
 [2,'Canva templates','Canva Social Media Kit','120 templates',399,'Customize carousels, story layouts and launch announcements in Canva.'],
 [2,'Social media templates','Launch Week','24 layouts',249,'A seven-day release calendar and editable posts.'],
 [4,'Instagram reels bundles','Reels Starter Pack','30 MP4 clips',299,'Vertical background footage for short-form edits.'],
 [4,'Video editing assets','Motion Essentials','60 transitions',599,'Transitions and title sequences for Premiere Pro.'],
 [4,'Lightroom presets','Alpine Film Presets','12 XMP files',249,'Cool shadows and warm skin tones for outdoor portraits.'],
 [2,'Graphic design resources','Figma UI Essentials','240 components',649,'Build screens with auto layout components, flexible buttons and form controls.'],
 [6,'E-books & PDFs','Freelance Field Guide','PDF',0,'A free checklist for scoping a first client project.'],
 [6,'Online courses','Web Design Foundations','6 lessons',1499,'Turn a simple wireframe into a responsive landing page.'],
 [5,'Excel templates','Personal Finance Tracker','XLSX',299,'Track spending, income and monthly savings with editable charts.'],
 [5,'Power BI dashboards','Sales Analytics Dashboard','PBIX',899,'Compare regions, targets and revenue over time with sample data.'],
 [5,'Resume templates','Career Starter','DOCX',149,'A clean resume and matching cover letter.'],
 [5,'Business resources','Client Onboarding Kit','DOCX + PDF',499,'Collect requirements with a brief, kickoff agenda and handover checklist.'],
 [5,'Digital marketing resources','SEO Planning Kit','XLSX + PDF',349,'Map keywords to content and track publishing dates.'],
 [5,'PLR & MRR products','Content License Kit','PDF',299,'Sample license templates for understanding different resale terms. No resale rights included in this demo.'],
 [6,'Udemy','Python Masterclass','8 lessons',1299,'Explore Python through short practical projects. Sample listing only. No Udemy enrollment or affiliation.']
]
export function seed(){
 const categories=rows.map(([g,name],i)=>({id:'c'+i,name,group:groups[g-1],course:[13,20].includes(i)}))
 const products=[1,6,20,2,14,11,10,3,13,0,4,5,7,8,9,12,15,16,17,18,19].map(i=>{
  const [,,name,format,price,description]=rows[i]
  const lessons=i===20?['Setup','Variables','Collections','Control flow','Functions','Files','Testing','Build a CLI']:i===13?['Brief','Wireframes','Type','Layout','Breakpoints','Review']:[]
  return {id:'p'+i,category:'c'+i,name,format,price,description,status:i===19?'soon':'active',photos:[],drive:'',lessons:lessons.map(title=>({title,content:'Practice '+title.toLowerCase()+' in a small project and record one improvement. Sample lesson only.'}))}
 })
 const rules=[['Pair discount',2,0,10,''],['Large basket',1,4000,15,''],['Full bundle',1,5000,25,''],['Creator special',1,0,20,'CREATE20']].map(([name,minItems,minSpend,percent,code],i)=>({id:'r'+i,name,minItems,minSpend,percent,code,targets:code?['p1','p6']:[],enabled:true}))
 return {categories,products,rules,revision:0}
}

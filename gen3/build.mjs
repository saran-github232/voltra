import {assets,policy} from './hosting.mjs'
import {branded} from '../branding.mjs'
import {copyFileSync,mkdirSync,readdirSync,lstatSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

export function publicConfig({AMPLIFY_BACKEND_URL:url,AMPLIFY_BACKEND_PUBLISHABLE_KEY:key}){
 if(!url||!key||typeof key!=='string'||!key.trim())throw Error('Gen3 backend URL and publishable key required')
 const target=new URL(url)
 const local=['localhost','127.0.0.1'].includes(target.hostname)
 if((target.protocol!=='https:'&&!(local&&target.protocol==='http:'))||target.username||target.password||target.search||target.hash||target.pathname!=='/')throw Error('Invalid backend origin')
 return {VAULTORA_URL:JSON.stringify(target.origin),VAULTORA_PUBLIC_KEY:JSON.stringify(key),VAULTORA_GEN3:'true'}
}
export function page(html){
 return branded(html.replaceAll('Local admin','Store admin')
  .replace('Local demo · Sample products and discounts · No real payments','Preview · Pending orders only · Payments disabled')
  .replace('Local demo only. Use sample data and refresh the storefront after edits.','Preview only. Refresh the storefront after edits.')
  .replace(/<form id="localLogin"[\s\S]*?<\/form>/,'<p>Sign in with an approved administrator account.</p><button class="primary" id="pair">Sign in</button>')
  .replace(/<details id="localSettings">[\s\S]*?<\/details>/,''))
}
export function checkArtifact(content){
 if(/Simulate purchase|["']simulate["']|sample\.txt|Download sample|localLogin|accountForm|vaultoraAdmin|X-Vaultora-Admin|node server\.mjs approve|\/api\/simulate|\/api\/sample/i.test(content))throw Error('Local-only code found in Gen3 output')
}
export async function build(config){
 const define=publicConfig(config)
 const {build}=await import('esbuild')
 const out='dist-gen3'
 const names=assets
 const csp=policy(JSON.parse(define.VAULTORA_URL))
 mkdirSync(out,{recursive:true})
 if(lstatSync(out).isSymbolicLink()||readdirSync(out).some(f=>!names.includes(f)||!lstatSync(out+'/'+f).isFile()))throw Error('Unexpected build output')
 for(const file of ['style.css','folder.svg','motion.js','birds.js'])copyFileSync('public/'+file,out+'/'+file)
 for(const file of ['index.html','admin.html']){
  const html=page(readFileSync('public/'+file,'utf8'))
  writeFileSync(out+'/'+file,html.replace('<meta charset="utf-8">',`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer">`))
 }
 await build({entryPoints:['public/shop.js','public/admin.js'],bundle:true,outdir:out,format:'esm',
  dropLabels:['LOCAL_ONLY'],platform:'browser',target:'es2022',define,minify:true,sourcemap:false,legalComments:'inline'})
 if(readdirSync(out).length!==names.length)throw Error('Unexpected Gen3 bundle files')
 for(const name of names)checkArtifact(readFileSync(out+'/'+name,'utf8'))
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.env)

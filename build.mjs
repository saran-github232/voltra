import {branded} from './branding.mjs'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync,lstatSync} from 'node:fs'
const assets=['index.html','style.css','covers.js','folder.svg','shop.js','motion.js','birds.js','money.js']
mkdirSync('dist',{recursive:true})
if(lstatSync('dist').isSymbolicLink())throw Error('Expected a regular dist directory')
for(const name of readdirSync('dist')){
 if(!assets.includes(name)||!lstatSync('dist/'+name).isFile())throw Error('Unexpected output file: '+name)
}
for(const name of assets){
 if(name.endsWith('.html'))writeFileSync('dist/'+name,branded(readFileSync('public/'+name,'utf8')))
 else copyFileSync('public/'+name,'dist/'+name)
}
console.log('Prepared static storefront in dist. A compatible API is required.')

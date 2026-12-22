import {readFileSync} from 'node:fs'

// Only the public display name crosses into HTML. Keep the project ID stable.
export const storeName=JSON.parse(readFileSync(new URL('./amplify.jsonc',import.meta.url),'utf8')).backend.auth.appName

export function branded(html,name=storeName){
 if(typeof name!=='string'||!name.trim()||name!==name.trim()||/[\u0000-\u001f\u007f]/.test(name))throw Error('Use a nonempty, single-line store name')
 const safe=name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 return html.replaceAll('{{storeName}}',()=>safe)
}

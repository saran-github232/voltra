import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {branded,storeName} from '../branding.mjs'
import {page} from '../gen3/build.mjs'

test('Both storefront and admin use one escaped display name in local and hosted HTML',()=>{
 for(const file of ['index','admin']){
  const template=readFileSync('public/'+file+'.html','utf8')
  const sample=branded(template,'A & B <Studio> $&')
  const expected='A &amp; B &lt;Studio&gt; $&amp;'
  assert.equal(sample.split(expected).length-1,file==='index'?3:2)
  assert.ok(sample.includes('<span id="storeName">'+expected+'</span>'))
  assert.ok(sample.includes('<title>'+expected+' | '))
  assert.ok(!sample.includes('<Studio>'))
  assert.ok(page(template).includes(branded('<span id="storeName">{{storeName}}</span>',storeName)))
  assert.ok(!page(template).includes('{{storeName}}'))
 }
 for(const invalid of [null,'','  ','two\nlines'])assert.throws(()=>branded('{{storeName}}',invalid))
})

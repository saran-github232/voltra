import {test} from 'node:test'
import assert from 'node:assert/strict'
import {money} from '../public/money.js'
import {quote} from '../server/store.mjs'
import {seed} from '../server/seed.mjs'

test('INR always uses two decimals and Indian grouping',()=>{
 for(const [amount,expected] of [[0,'₹0.00'],[499,'₹499.00'],[399.2,'₹399.20'],[0.01,'₹0.01'],[1234567.89,'₹12,34,567.89']]){
  assert.equal(money(amount),expected)
 }
})
test('pair savings, stronger coupon, weaker coupon and free items reconcile to the paise',()=>{
 const s=seed()
 for(const [ids,code,subtotal,saved,total] of [
  [['p1','p6'],'',89800,8980,80820],
  [['p1','p6'],'create20',89800,17960,71840],
  [['p20','p6'],'CREATE20',169800,16980,152820],
  [['p1','p12'],'',49900,0,49900],
  [['p1','p12'],'CREATE20',49900,9980,39920],
  [['p12'],'CREATE20',0,0,0]
 ]){
  const result=quote(s,{ids,code})
  assert.deepEqual([result.subtotal,result.savings,result.total],[subtotal,saved,total])
  assert.equal(result.total+result.savings,result.subtotal)
 }
})
test('multi-item thresholds replace the pair discount without stacking',()=>{
 const s=seed()
 for(const [amount,saved,total] of [[3999,39990,359910],[4000,60000,340000],[4999,74985,424915],[5000,125000,375000]]){
  s.products.find(p=>p.id==='p20').price=amount-499
  const q=quote(s,{ids:['p1','p20'],code:'CREATE20'})
  assert.deepEqual([q.savings,q.total],[saved,total])
 }
})
test('targeted coupon counts only matching paid items for both minimums',()=>{
 const s=seed(),coupon=s.rules.find(r=>r.code==='CREATE20')
 Object.assign(coupon,{minItems:2,minSpend:899,percent:33})
 const request={ids:['p1','p6','p0'],code:coupon.code}
 assert.equal(quote(s,request).savings,12470)
 coupon.minSpend=898
 const q=quote(s,request)
 assert.equal(q.savings,29634)
 assert.equal(money(q.total/100),'₹950.66')
 coupon.enabled=false
 assert.equal(quote(s,request).savings,12470)
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHmac,randomUUID} from 'node:crypto'
import {orderRequest,verifyCheckout,verifyWebhook,matchCapture} from '../server/razorpay.mjs'
const secret=randomUUID(),webhookSecret=randomUUID()
const sign=(message,key)=>createHmac('sha256',key).update(message).digest('hex')
const order={id:'local',status:'pending',providerId:'order_sample',quote:{total:39920}}
test('server order and checkout proof use stored provider order',()=>{
 assert.deepEqual(orderRequest(order),{amount:39920,currency:'INR',receipt:'local'})
 const reply={razorpay_order_id:'order_sample',razorpay_payment_id:'pay_sample',razorpay_signature:sign('order_sample|pay_sample',secret)}
 assert.equal(verifyCheckout(order,reply,secret),'pay_sample')
 assert.throws(()=>verifyCheckout(order,{...reply,razorpay_order_id:'another'},secret))
 assert.throws(()=>verifyCheckout(order,{...reply,razorpay_payment_id:'another'},secret))
 assert.throws(()=>orderRequest({...order,quote:{total:0}}))
})
test('webhook verification requires exact bytes and separate key',()=>{
 const raw=Buffer.from('{ "event": "payment.captured" }')
 const sig=sign(raw,webhookSecret)
 assert.equal(verifyWebhook(raw,sig,webhookSecret).event,'payment.captured')
 assert.throws(()=>verifyWebhook(raw,sig,secret))
 assert.throws(()=>verifyWebhook(Buffer.from(JSON.stringify(JSON.parse(raw))),sig,webhookSecret))
 assert.throws(()=>verifyWebhook(raw,'',webhookSecret))
})
test('capture must agree on payment, order, status, amount and currency',()=>{
 const payment={id:'pay_sample',order_id:order.providerId,amount:39920,currency:'INR',status:'captured',captured:true}
 assert.equal(matchCapture(order,payment,payment.id),payment.id)
 for(const patch of [{id:'other'},{order_id:'other'},{status:'authorized'},{captured:false},{amount:1},{currency:'USD'}]){
  assert.throws(()=>matchCapture(order,{...payment,...patch},payment.id))
 }
})

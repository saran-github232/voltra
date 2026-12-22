// Offline contract helpers. No routes, secrets, provider calls or fulfillment side effects.
import {createHmac,timingSafeEqual} from 'node:crypto'
import {check} from './store.mjs'

export function orderRequest(order){
 check(order.status==='pending'&&Number.isSafeInteger(order.quote.total)&&order.quote.total>0)
 check(typeof order.id==='string'&&order.id.length>0&&order.id.length<=40)
 return {amount:order.quote.total,currency:'INR',receipt:order.id}
}
function authenticate(bytes,signature,secret){
 check(typeof secret==='string'&&secret.length>0)
 check(typeof signature==='string'&&/^[0-9a-f]{64}$/i.test(signature))
 const expected=createHmac('sha256',secret).update(bytes).digest()
 check(timingSafeEqual(expected,Buffer.from(signature,'hex')),'Signature mismatch')
}
export function verifyCheckout(order,reply,secret){
 check(order.providerId&&reply.razorpay_order_id===order.providerId)
 check(typeof reply.razorpay_payment_id==='string'&&reply.razorpay_payment_id)
 authenticate(order.providerId+'|'+reply.razorpay_payment_id,reply.razorpay_signature,secret)
 return reply.razorpay_payment_id
}
export function verifyWebhook(raw,signature,webhookSecret){
 check(Buffer.isBuffer(raw))
 authenticate(raw,signature,webhookSecret)
 return JSON.parse(raw.toString('utf8'))
}
// Caller must fetch payment from provider using server credentials first.
export function matchCapture(order,payment,expectedId){
 check(order.status==='pending'&&order.providerId&&expectedId&&payment.id===expectedId)
 check(payment.order_id===order.providerId&&payment.amount===orderRequest(order).amount&&payment.currency==='INR')
 check(payment.status==='captured'&&payment.captured===true,'Capture unconfirmed')
 return payment.id
}

// Only use the publishable client. PostgreSQL decides ownership and permissions.
export function adapter(client,origin){
 async function user(){
  const result=await client.auth.getSession()
  if(result.error)throw Error('Unable to check sign-in. Please retry.')
  return result.data?.session?.user??null
 }
 function signIn(admin=false){
  return client.auth.hostedSignInUrl({redirectUri:origin+(admin?'/admin.html':'/')})
 }
 async function signOut(){
  const {error}=await client.auth.signOut()
  if(error)throw Error('Remote sign-out could not be confirmed. Your session may remain active.')
 }
 async function request(path,body){
  const rpc={catalog:'store_catalog',quote:'store_quote',order:'store_order',manage:'store_manage',edit:'store_edit'}
  if(path!=='library'&&!Object.hasOwn(rpc,path))throw Error('Unsupported operation')
  if(!['catalog','quote'].includes(path)){
   const current=await user()
   if(!current?.id||current.emailVerified!==true)throw Error('Sign in with a verified email to continue.')
  }
  const result=path==='library'
   ?await client.from('store_orders').select('id,items,quote,status,created_at').order('created_at',{ascending:false}).limit(100)
   :await client.rpc(rpc[path],body?{payload:body}:{})
  if(result.error){
   if(result.error.code==='42501')throw Error('Access denied. Check your account permissions.')
   if(result.error.code==='23505')throw Error('A record with this name or code already exists.')
   if(result.error.code==='23503')throw Error('Move the linked records first.')
   if(result.error.code==='P0001'&&result.error.message==='Preview pending order limit reached')throw Error('The preview limit of 100 pending orders has been reached.')
   if(result.error.code==='P0001')throw Error('Check the values or reload to review changes.')
   throw Error('Service unavailable. Try again later.')
  }
  if(path==='order'&&(!result.data?.id||result.data.status!=='pending'))throw Error('Could not confirm the pending order.')
  return result.data
 }
 return {request,user,signIn,signOut}
}

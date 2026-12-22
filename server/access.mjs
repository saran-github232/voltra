import {createHash,randomBytes,randomUUID,scryptSync,timingSafeEqual} from 'node:crypto'
import {check} from './store.mjs'

const hash=value=>createHash('sha256').update(value).digest('hex')
export function initializeAccess(db){
 db.exec(`CREATE TABLE IF NOT EXISTS adminAccess(
  request TEXT PRIMARY KEY, digest TEXT UNIQUE, expires INTEGER, approved INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS localAdmin(
   id INTEGER PRIMARY KEY CHECK(id=1),username TEXT NOT NULL,salt BLOB NOT NULL,verifier BLOB NOT NULL,
   failures INTEGER DEFAULT 0,retryAt INTEGER DEFAULT 0);
  CREATE TABLE IF NOT EXISTS buyers(digest TEXT PRIMARY KEY, expires INTEGER)`)
}
export function configured(db){
 return !!db.prepare('SELECT 1 FROM localAdmin WHERE id=1').get()
}
function derive(password,salt){
 return scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})
}
export function setAdmin(db,username,password,replace=false){
 check(typeof username==='string'&&/^[A-Za-z0-9._-]{3,32}$/.test(username),'Use 3–32 letters, numbers, dots, underscores or dashes.')
 check(typeof password==='string'&&password.trim().length>=14&&password.length<=128&&password.isWellFormed(),'Use 14–128 characters for the new password.')
 const salt=randomBytes(24),verifier=derive(password,salt)
 db.exec('BEGIN IMMEDIATE')
 try{
  check(replace||!configured(db),'Admin already configured. Sign in or use reset-admin.')
  db.prepare('INSERT OR REPLACE INTO localAdmin(id,username,salt,verifier) VALUES(1,?,?,?)').run(username,salt,verifier)
  db.exec('DELETE FROM adminAccess; COMMIT')
 }catch(error){db.exec('ROLLBACK');throw error}
}
export function signIn(db,{username,password},verifyOnly=false){
 const account=db.prepare('SELECT * FROM localAdmin WHERE id=1').get()
 check(account,'Run node server.mjs init-admin in the project folder first.')
 check(account.retryAt<=Date.now(),'Too many attempts. Wait one minute before retrying.')
 check(typeof password==='string'&&password.length<=128&&password.isWellFormed(),'Incorrect username or password.')
 const valid=timingSafeEqual(derive(password,account.salt),account.verifier)&&username===account.username
 const failures=valid?0:account.failures+1
 db.exec('BEGIN IMMEDIATE')
 try{
  const updated=db.prepare('UPDATE localAdmin SET failures=?,retryAt=? WHERE id=1 AND salt=?')
   .run(failures>=5?0:failures,failures>=5?Date.now()+60000:0,account.salt)
  check(updated.changes===1,'Account changed. Try again.')
  if(valid&&verifyOnly){db.exec('COMMIT');return}
  if(valid){
   const session=pair(db)
   approve(db,session.request)
   db.exec('COMMIT')
   return {token:session.token}
  }
  db.exec('COMMIT')
 }catch(error){db.exec('ROLLBACK');throw error}
 check(false,'Incorrect username or password.')
}
export function pair(db){
 const now=Date.now()
 db.prepare('DELETE FROM adminAccess WHERE expires<=?').run(now)
 check(db.prepare('SELECT count(*) AS n FROM adminAccess WHERE approved=0').get().n<30,'Too many requests. Retry in five minutes.')
 const request=randomBytes(8).toString('hex'),token=randomBytes(32).toString('hex')
 db.prepare('INSERT INTO adminAccess(request,digest,expires) VALUES(?,?,?)').run(request,hash(token),now+300000)
 return {request,token}
}
// Only a process with local database access can approve a browser request.
export function approve(db,request){
 const now=Date.now()
 check(typeof request==='string'&&/^[a-f0-9]{16}$/.test(request),'Invalid request ID')
 const changed=db.prepare('UPDATE adminAccess SET approved=1,expires=? WHERE request=? AND approved=0 AND expires>?')
  .run(now+3600000,request,now)
 check(changed.changes===1,'Approval request missing, used or expired')
}
export function authorized(db,token){
 return typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)&&
  db.prepare('SELECT expires FROM adminAccess WHERE digest=? AND approved=1 AND expires>?').get(hash(token),Date.now())?.expires
}
export function revoke(db,token){
 db.prepare('DELETE FROM adminAccess WHERE digest=?').run(hash(token))
}
export function buyer(db,req,res){
 const cookies=(req.headers.cookie||'').split(/;\s*/)
 const key='vaultora_buyer_'+req.socket.localPort
 const raw=cookies.find(c=>c.startsWith(key+'='))?.slice(key.length+1)
 const now=Date.now()
 if(raw?.length===36&&db.prepare('SELECT 1 FROM buyers WHERE digest=? AND expires>?').get(hash(raw),now))return hash(raw)
 check(req.method==='GET','Session expired. Reload to start a session.')
 const token=randomUUID()
 db.prepare('DELETE FROM buyers WHERE expires<=?').run(now)
 db.prepare('INSERT INTO buyers VALUES(?,?)').run(hash(token),now+604800000)
 // Upgrade the demo's previous cookie only when it owns an existing legacy order.
 const legacy=cookies.find(c=>/^buyer=[a-f0-9-]{36}$/.test(c))?.slice(6)
 if(legacy&&req.socket.localPort===4310){
  db.prepare("UPDATE orders SET owner=?,content=json_set(content,'$.owner',?) WHERE owner=?").run(hash(token),hash(token),legacy)
 }
 res.setHeader('Set-Cookie',key+'='+token+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age=604800')
 return hash(token)
}

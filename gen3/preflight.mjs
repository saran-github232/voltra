// Readiness inventory only. No network, provider calls or environment secrets.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
const sqlite=new DatabaseSync(':memory:')
console.log('Node',process.version,'SQLite',sqlite.prepare('select sqlite_version() as v').get().v)
sqlite.close()
const checks={
 'Node 24 parity':process.versions.node.split('.')[0]==='24',
 'Gen3 config':JSON.parse(readFileSync('amplify.jsonc','utf8')).deploy.output_directory==='dist-gen3',
 'migration filenames':readdirSync('migrations').every(file=>/^\d{14}_[a-z0-9_]+\.sql$/.test(file)),
 'locked dependencies':existsSync('package-lock.json')
}
for(const pkg of ['@aws-amplifygen3/backend-client-js','esbuild','@electric-sql/pglite','pglite17']){
 try{import.meta.resolve(pkg);checks[pkg]=true}catch{checks[pkg]=false}
}
for(const [item,ok] of Object.entries(checks))console.log(ok?'OK':'MISSING',item)
if(!Object.values(checks).every(Boolean))process.exitCode=1
console.log('Also verify real Gen3 auth, SQL policies, account limits, usage and approval separately.')

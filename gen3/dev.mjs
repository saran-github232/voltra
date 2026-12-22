import {createServer} from 'node:http'
import {serveAssets} from './hosting.mjs'
import {build} from './build.mjs'

const endpoint=new URL(process.env.AMPLIFY_BACKEND_URL)
if(!['localhost','127.0.0.1'].includes(endpoint.hostname))throw Error('Use only the local Gen3 backend for dev')
await build(process.env)
const port=5173
createServer((req,res)=>{
 if(req.headers.host!==endpoint.hostname+':'+port)return res.writeHead(404).end()
 serveAssets(req,res,endpoint.origin)
}).listen(port,endpoint.hostname,()=>console.log('Local: http://'+endpoint.hostname+':'+port+'/'))

import {createClient} from '@aws-amplifygen3/backend-client-js'
import {adapter} from './adapter.mjs'

// These are the only two build substitutions. No IAM client or credential provider.
const client=createClient(VAULTORA_URL,VAULTORA_PUBLIC_KEY,{auth:{sessionStore:'sessionStorage'}})
export const cloud=adapter(client,location.origin)

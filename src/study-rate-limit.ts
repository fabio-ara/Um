import {createHmac} from 'node:crypto';
import {Buffer} from 'node:buffer';
import process from 'node:process';
import ipaddr from 'ipaddr.js';
import {pool} from './db.ts';
import {ensure} from './errors.ts';
const blocked=new Map<string,number>();
function rateError(allowed:boolean){ensure(allowed,'RATE_LIMIT','Muitas tentativas deste acesso. Aguarde um minuto e tente novamente.',429);}

// The runtime supplies the address: a Node socket, or the managed Supabase
// ingress's CF-Connecting-IP. Never select a caller's X-Forwarded-For value.
export function studySourceDigest(address:string|undefined):string {
 ensure(address&&ipaddr.isValid(address),'UNAVAILABLE','Acesso por código temporariamente indisponível.',503);
 const key=process.env.UM_OAUTH_ENCRYPTION_KEY;
 ensure(key&&/^[A-Za-z0-9_-]{43}$/.test(key),'UNAVAILABLE','Acesso por código temporariamente indisponível.',503);
 const normalized=ipaddr.process(address).toNormalizedString();
 return createHmac('sha256',Buffer.from(key,'base64url')).update('um-study-source:'+normalized).digest('hex');
}
export async function limitStudyExchange(address:string|undefined){
 const digest=studySourceDigest(address),now=Date.now();rateError((blocked.get(digest)??0)<=now);
 const db=await pool.connect();let allowed=false;
 try{
  await db.query('begin');await db.query('set local role authenticated');await db.query("set local statement_timeout='5000'");
  allowed=(await db.query('select um.consume_study_exchange_attempt($1) allowed',[digest])).rows[0].allowed;
  await db.query('commit');
 }catch(e){await db.query('rollback');throw e;}finally{db.release();}
 if(!allowed){
  if(blocked.size>=10000){for(const[k,until]of blocked)if(until<=now)blocked.delete(k);if(blocked.size>=10000)blocked.delete(blocked.keys().next().value!);}
  blocked.set(digest,Date.now()+60000);
 }
 rateError(allowed);
}

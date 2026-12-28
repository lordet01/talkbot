import {randomBytes} from 'node:crypto';
import {digest} from './auth.mjs';

const providers={
 naver:{authorize:'https://nid.naver.com/oauth2.0/authorize',token:'https://nid.naver.com/oauth2.0/token',profile:'https://openapi.naver.com/v1/nid/me'},
 kakao:{authorize:'https://kauth.kakao.com/oauth/authorize',token:'https://kauth.kakao.com/oauth/token',profile:'https://kapi.kakao.com/v2/user/me?property_keys=%5B%5D'}
};
async function json(send,url,options){
 const response=await send(url,{...options,redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!response.ok)throw Error('PROVIDER');
 return response.json();
}
export function socialLogin(env,origin,send=fetch){
 const enabled=new Map();
 const pending=new Map();
 for(const [key,urls] of Object.entries(providers)){
  const prefix=key.toUpperCase();
  const id=env[prefix+'_CLIENT_ID']?.trim(),secret=env[prefix+'_CLIENT_SECRET']?.trim();
  if(id&&secret)enabled.set(key,{...urls,id,secret,uri:origin+'/auth/'+key+'/callback'});
 }
 function prune(){
  for(const [id,t] of pending)if(t.expires<=Date.now())pending.delete(id);
 }
 function start(guest,provider,entry){
  const config=enabled.get(provider);
  if(!config||!guest||guest.learner)return null;
  const state=randomBytes(32).toString('base64url');
  const destination=['#records','#settings'].includes(entry)?entry:'';
  pending.set(guest.id,{provider,state,destination,expires:Date.now()+600000});
  const query=new URLSearchParams({response_type:'code',client_id:config.id,redirect_uri:config.uri,state});
  return config.authorize+'?'+query;
 }
 async function finish(guest,provider,params){
  const entry=pending.get(guest?.id);
  if(!entry||guest.learner||entry.provider!==provider||entry.expires<=Date.now()||
    params.getAll('state').length!==1||params.get('state')!==entry.state)return null;
  pending.delete(guest.id);
  const code=params.get('code');
  if(params.has('error')||params.getAll('code').length!==1||!code||code.length>2048)return null;
  const config=enabled.get(provider);
  const body=new URLSearchParams({grant_type:'authorization_code',client_id:config.id,
   client_secret:config.secret,redirect_uri:config.uri,code,state:entry.state});
  const token=await json(send,config.token,{method:'POST',body});
  if(token.error||!token.access_token||typeof token.access_token!=='string')return null;
  const info=await json(send,config.profile,{headers:{Authorization:'Bearer '+token.access_token}});
  let sub;
  if(provider==='naver'&&info.resultcode==='00')sub=info.response?.id;
  if(provider==='kakao'&&Number.isSafeInteger(info.id)&&info.id>0)sub=String(info.id);
  if(typeof sub!=='string'||!sub.trim()||sub.length>256)return null;
  // Only a stable, provider-scoped ID is kept. Email is never a join key.
  return {account:digest(provider+'|'+config.id+'|'+sub),destination:entry.destination};
 }
 return {enabled:[...enabled.keys()],start,finish,prune};
}

// Firebase's same-origin sign-in helper. Fixed upstream and paths only.
// Never forward the family's session cookie or upstream Set-Cookie headers.
export async function firebaseHelper(req,res,project,send=fetch){
 const path=req.url.split('?')[0];
 if(!project||!/^\/__\/auth\/(?:handler|iframe|handler\.js|iframe\.js|experiments\.js|links\.js)$/.test(path)||
    !['GET','HEAD'].includes(req.method)||req.url.length>16384){res.writeHead(404);return res.end()}
 const upstream=await send('https://'+project+'.firebaseapp.com'+req.url,
   {method:req.method,redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!upstream.ok){res.writeHead(502);return res.end()}
 const content=req.method==='GET'?Buffer.from(await upstream.arrayBuffer()):null;
 res.setHeader('Content-Type',path.endsWith('.js')?'application/javascript; charset=utf-8':'text/html; charset=utf-8');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Frame-Options','SAMEORIGIN');
 // A returning cross-origin popup must stay connected to the app window.
 // Preserve Firebase's opener policy independently of the top-level app.
 res.removeHeader('Cross-Origin-Opener-Policy');
 const opener=upstream.headers.get('cross-origin-opener-policy');
 if(opener)res.setHeader('Cross-Origin-Opener-Policy',opener);
 res.removeHeader('Content-Security-Policy');
 const csp=upstream.headers.get('content-security-policy');
 if(csp)res.setHeader('Content-Security-Policy',csp);
 res.writeHead(200);res.end(content);
}

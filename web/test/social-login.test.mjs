import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {makeApp} from '../server.mjs';

const host='talkyday.xyz',origin='https://'+host;
async function fixture(t,config={}){
 const calls=[];
 const env={PUBLIC_ORIGIN:origin,FIREBASE_PROJECT:'talky-test',FIREBASE_API_KEY:'public',FIREBASE_APP_ID:'fixture',
  NAVER_CLIENT_ID:'naver-client',NAVER_CLIENT_SECRET:'n-secret',KAKAO_CLIENT_ID:'k-client',KAKAO_CLIENT_SECRET:'k-secret',...config};
 const server=makeApp({env,identityFetch:async(url,o)=>{
  calls.push({url,o});
  if(url.startsWith('https://talky-test.firebaseapp.com/'))return new Response('helper',{headers:{'set-cookie':'not-forwarded'}});
  if(url.includes('/token')){
   if(o.body.get('code')==='invalid')return Response.json({error:'invalid_grant'});
   return Response.json({access_token:'private-token'});
  }
  return Response.json(url.includes('kakao.com')?{id:4728}:{resultcode:'00',response:{id:'4728'}});
 }}).listen(0,'127.0.0.1');
 await once(server,'listening');t.after(()=>server.close());
 function req(path,cookie='',data){
  return new Promise((resolve,reject)=>{
   const r=http.request({host:'127.0.0.1',port:server.address().port,path,method:data?'POST':'GET',
    headers:{host,origin,'x-dorani':'web',cookie,'content-type':'application/json'}},res=>{
     let raw='';res.on('data',c=>raw+=c);res.on('end',()=>resolve({raw,body:raw.startsWith('{')?JSON.parse(raw):null,status:res.statusCode,
      cookie:res.headers['set-cookie']?.[0]?.split(';')[0],headers:res.headers}));
    });
   r.on('error',reject);r.end(data?JSON.stringify(data):null);
  });
 }
 const session=cookie=>req('/api/session',cookie,{});
 const start=async (provider,entry)=>{
  const guest=await session();
  const response=await req('/api/social/start',guest.cookie,{provider,entry,tag:guest.body.historyTag});
  assert.equal(response.status,200);
  const url=new URL(response.body.url),state=url.searchParams.get('state');
  const path='/auth/'+provider+'/callback';
  assert.equal(url.searchParams.get('redirect_uri'),origin+path);
  assert.ok(state.length>=40);
  assert.doesNotMatch(guest.raw+response.raw,/n-secret|k-secret|private-token/);
  return {callback:path+'?state='+state,cookie:guest.cookie,url};
 };
 return {calls,req,session,start};
}
test('two code flows use distinct accounts even for identical subject strings, preserve profiles on reentry',async t=>{
 const {req,calls,session,start}=await fixture(t);
 const users={};
 for(const provider of ['naver','kakao','naver','kakao']){
  const {callback,cookie,url}=await start(provider,'#settings');
  assert.equal(url.hostname,provider==='naver'?'nid.naver.com':'kauth.kakao.com');
  const r=await req(callback+'&code=ok',cookie);
  assert.equal(r.status,303);
  assert.equal(r.headers.location,users[provider]?'/#settings':'/#welcome');
  assert.notEqual(r.cookie,cookie);
  assert.match(r.headers['set-cookie'][0],/HttpOnly; Path=\/; SameSite=Lax; Max-Age=34560000; Secure/);
  assert.equal(calls.at(-2).o.body.get('client_secret'),provider==='naver'?'n-secret':'k-secret');
  assert.equal(calls.at(-1).o.headers.Authorization,'Bearer private-token');
  const user=await session(r.cookie);
  assert.equal(user.body.loggedIn,true);
  assert.doesNotMatch(user.raw,/n-secret|k-secret|private-token/);
  if(users[provider])assert.equal(user.body.activeProfile,users[provider]);
  users[provider]=user.body.activeProfile;
  assert.equal((await req(callback+'&code=ok',cookie)).headers.location,'/#login-failed');
  await req('/api/logout',r.cookie,{});
  assert.equal((await session(r.cookie)).body.loggedIn,false);
 }
 assert.notEqual(users.kakao,users.naver);
 assert.equal(calls.length,8);
});
test('reject unbound callbacks, duplicate state, wrong provider, cancellation, failure and replay',async t=>{
 const {req,session,start,calls}=await fixture(t);
 const {callback,cookie}=await start('kakao','https://example.org');
 const other=await session();
 for(const [path,c] of [[callback+'&code=x',other.cookie],[callback+'x&code=x',cookie],
  [callback+'&code=x&state=b',cookie],[callback.replace('kakao','naver')+'&code=x',cookie],
  [callback+'&error=denied',cookie],[callback+'&code=x',cookie]]){
  const res=await req(path,c);assert.equal(res.headers.location,'/#login-failed');assert.equal(res.cookie,undefined);
 }
 assert.equal(calls.length,0);
 const bad=await start('naver');
 assert.equal((await req(bad.callback+'&code=invalid',bad.cookie)).headers.location,'/#login-failed');
 assert.equal(calls.length,1);
 assert.equal((await session(bad.cookie)).body.loggedIn,false);
});
test('hide unfinished integrations, constrain the Firebase helper to the configured project and known assets',async t=>{
 const {req,session,calls}=await fixture(t,{NAVER_CLIENT_SECRET:'',FIREBASE_AUTH_DOMAIN:host});
 const guest=await session();
 assert.deepEqual(guest.body.auth.providers,['kakao']);
 assert.equal(guest.body.auth.firebase.authDomain,host);
 assert.equal(guest.headers['cross-origin-opener-policy'],'same-origin-allow-popups');
 const start=await req('/api/social/start',guest.cookie,{provider:'naver',tag:guest.body.historyTag});
 assert.equal(start.status,403);
 const helper=await req('/__/auth/handler?mode=signIn',guest.cookie);
 assert.equal(helper.headers['cross-origin-opener-policy'],undefined);
 assert.equal(helper.raw,'helper');assert.equal(helper.headers['set-cookie'],undefined);
 assert.equal(calls[0].url,'https://talky-test.firebaseapp.com/__/auth/handler?mode=signIn');
 assert.equal(calls[0].o.headers,undefined);
 assert.equal((await req('/__/auth/other')).status,404);
 assert.equal(calls.length,1);
});

test('a stale social flow expires before any exchange',async t=>{
 const {start,req,calls}=await fixture(t);
 const a=await start('naver');
 const now=Date.now();
 t.mock.method(Date,'now',()=>now+600001);
 const stale=await req(a.callback+'&code=expired',a.cookie);
 assert.equal(stale.headers.location,'/#login-failed');
 assert.equal(calls.length,0);
});

test('Naver shows its member restriction until the app passes review',async t=>{
 for(const [flag,expected] of [['0',true],['1',false]]){
  const {session}=await fixture(t,{NAVER_PUBLIC:flag});
  const {body:{auth}}=await session();
  assert.equal(!!auth.naverMembersOnly,expected);
  assert.deepEqual(auth.providers,['naver','kakao']);
 }
});

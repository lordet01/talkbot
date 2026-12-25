import {test} from 'node:test';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {makeApp} from '../server.mjs';
import {loginConfig,verifyGoogle} from '../auth.mjs';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const config={PUBLIC_ORIGIN:'https://dorani.example',GOOGLE_CLIENT_ID:'123-example.apps.googleusercontent.com'};
async function launch(t,options={}){
 const server=makeApp({env:config,...options}).listen(0,'127.0.0.1');
 await once(server,'listening');t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const send=async(path,data={},cookie='',headers={})=>{
  // A local reverse proxy supplies the exact configured origin in production.
  const http=await import('node:http');
  return new Promise((resolve,reject)=>{
   const req=http.request(url+'/api/'+path,{method:'POST',headers:{host:'dorani.example',origin:config.PUBLIC_ORIGIN,cookie,'x-dorani':'web','content-type':'application/json',...headers}},res=>{
    let raw='';res.on('data',chunk=>raw+=chunk);
    res.on('end',()=>resolve({body:JSON.parse(raw),status:res.statusCode,headers:res.headers,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]}));
   });req.on('error',reject);req.end(JSON.stringify(data));
  });
 };
 return send;
}

test('production verifier rejects invalid credentials, sessions require same origin',async t=>{
 const send=await launch(t);
 assert.equal((await send('session',{},'',{origin:'https://other.example'})).status,403);
 assert.equal((await send('start')).status,401);
 const guest=await send('session');
 assert.match(guest.headers['set-cookie'][0],/^__Host-dorani=.*HttpOnly; Path=\/; SameSite=Lax;.*Secure/);
 assert.equal((await send('google',{credential:'not-an-id-token'},guest.cookie)).status,401);
 assert.equal((await send('session',{},guest.cookie)).body.loggedIn,false);
 assert.equal(guest.body.buddy,5);
 assert.equal((await send('friend',{buddy:6},guest.cookie)).status,400);
 assert.equal((await send('friend',{buddy:5},guest.cookie)).status,200);
 assert.equal((await send('turn',{text:'hi'},guest.cookie)).status,409);
 const fb=loginConfig({FIREBASE_PROJECT:'dorani-local',FIREBASE_API_KEY:'fixture',FIREBASE_APP_ID:'fixture'});
 await assert.rejects(verifyGoogle(fb,'not-a-token','fixture'));
});
test('a verified identity rotates the cookie, isolates progress, survives logout, supports erasure',async t=>{
 const path=mkdtempSync(join(tmpdir(),'dorani-test-'));
 const file=join(path,'db.sqlite');
 t.after(()=>rmSync(path,{force:true,recursive:true}));
 const send=await launch(t,{env:{...config,DB_FILE:file},verify:async (cfg,token,challenge)=>{
    assert.equal(cfg.type,'google');assert.ok(challenge);assert.ok(token==='fixture-a'||token==='fixture-b');return token;
 }});
 async function login(credential){
   const guest=await send('session');
   const session=await send('google',{credential},guest.cookie);
   assert.equal(session.body.loggedIn,true);
   assert.notEqual(session.cookie,guest.cookie);
   assert.equal((await send('start',{},guest.cookie)).status,401);
   return session;
 }
 const a=await login('fixture-a');
 assert.equal(a.body.buddy,5);
 await send('start',{},a.cookie);
 await send('turn',{text:'I want strawberries.'},a.cookie);
 await send('turn',{text:'루루랑 일본어로 이야기하자'},a.cookie);
 await send('end',{},a.cookie);
 assert.equal((await send('turn',{text:'yes'},a.cookie)).status,409);
 await send('logout',{},a.cookie);
 assert.equal((await send('start',{},a.cookie)).status,401);
 assert.equal((await login('fixture-b')).body.turns,0);
 const back=await login('fixture-a');
 assert.equal(back.body.turns,1);assert.equal(back.body.lang,2);assert.equal(back.body.buddy,4);
 const other=await login('fixture-a');
 await send('erase',{},back.cookie);
 assert.equal((await send('start',{},other.cookie)).status,401);
 assert.equal((await login('fixture-a')).body.turns,0);
 for(const name of [file,file+'-wal'])assert.equal(readFileSync(name).includes('strawberries'),false);
});

test('local signing fixture exercises both provider claim sets',async()=>{
 const {generateKeyPair,SignJWT}=await import('jose');
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const sign=(claims,issuer,audience)=>new SignJWT(claims)
   .setProtectedHeader({alg:'RS256'}).setIssuedAt().setExpirationTime('1m')
   .setSubject('test-subject').setIssuer(issuer).setAudience(audience).sign(privateKey);
 const g=loginConfig(config);
 const raw=await sign({email_verified:true,nonce:'fixture'},'https://accounts.google.com',g.clientId);
 assert.equal((await verifyGoogle(g,raw,'fixture',publicKey)).length,64);
 await assert.rejects(verifyGoogle(g,raw,'different',publicKey));
 const f=loginConfig({FIREBASE_PROJECT:'dorani-local',FIREBASE_API_KEY:'fixture',FIREBASE_APP_ID:'fixture'});
 const issue=provider=>sign({email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:provider}},
    'https://securetoken.google.com/dorani-local','dorani-local');
 const fb=await issue('google.com');
 assert.equal((await verifyGoogle(f,fb,'fixture',publicKey)).length,64);
 await assert.rejects(verifyGoogle(f,await issue('password'),'fixture',publicKey));
 await assert.rejects(verifyGoogle(f,raw,'fixture',publicKey));
});

test('voice requires Google login and adult confirmation, closes the correct call',async t=>{
 const calls=[];
 const send=await launch(t,{env:{...config,OPENAI_API_KEY:'fixture-only'},
  verify:async()=> 'test-account',
  transport:async(url,options)=>{
    calls.push({url,options});
    return new Response('v=0\r\n',{status:201,headers:{location:'/v1/realtime/calls/rtc_test'}});
  }});
 const guest=await send('session');
 const offer={adult:true,sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'};
 await send('start',{},guest.cookie);
 assert.equal((await send('realtime',offer,guest.cookie)).status,403);
 const {cookie}=await send('google',{credential:'fixture'},guest.cookie);
 await send('start',{},cookie);
 assert.equal((await send('realtime',{...offer,adult:false},cookie)).status,403);
 assert.equal((await send('realtime',{...offer,sdp:'bad'},cookie)).status,400);
 assert.equal(calls.length,0);
 const live=await send('realtime',{...offer,model:'ignored',voice:'ignored'},cookie);
 assert.equal(live.status,200);assert.equal(live.body.sdp,'v=0\r\n');
 assert.equal(calls[0].url,'https://api.openai.com/v1/realtime/calls');
 const configSent=JSON.parse(calls[0].options.body.get('session'));
 assert.equal(configSent.model,'gpt-realtime-2.1-mini');
 const input=configSent.audio.input;
 assert.equal(input.turn_detection.interrupt_response,false);
 assert.equal(input.turn_detection.create_response,false);
 assert.equal(input.noise_reduction.type,'far_field');
 assert.equal(input.transcription.model,'gpt-4o-transcribe');
 assert.ok(configSent.include.includes('item.input_audio_transcription.logprobs'));
 assert.equal(configSent.audio.output.voice,'marin');
 assert.match(configSent.instructions,/Talky.*Australian rabbit/);
 assert.match(configSent.instructions,/Australian English/);
 assert.equal(JSON.stringify(live.body).includes('fixture-only'),false);
 const data={id:live.body.id,lang:2,buddy:4,completed:true,reply:'こんにちは！'};
 assert.equal((await send('realtime/progress',data,cookie)).body.turns,1);
 const math={...data,reply:'10',calculation:{expr:'4 + 7',answer:'10'}};
 assert.equal((await send('realtime/progress',math,cookie)).body.turns,2);
 assert.equal((await send('turn',{text:'다시'},cookie)).body.line.text,'4 + 7 = 11');
 assert.equal((await send('realtime/progress',{...data,calculation:{expr:'oops'}},cookie)).status,400);
 await send('realtime/close',{id:'old'},cookie);assert.equal(calls.length,1);
 await send('end',{},cookie);assert.match(calls[1].url,/rtc_test\/hangup$/);
 assert.equal((await send('start',{},cookie)).body.line.lang,2);
 assert.equal((await send('realtime/progress',data,cookie)).status,403);
});

test('a quiz follow-up restores only known practice words in the next text turn',async t=>{
 let seen;
 const send=await launch(t,{model:async messages=>{
   seen=messages;
   return {text:'What do we pack?',한국어뜻:'뭘 챙길까?',example:'A snack.'};
 }});
 const {cookie}=await send('session');
 await send('start',{},cookie);
 const next=await send('turn',{text:'Somewhere beautiful.',followUp:'train'},cookie);
 assert.equal(next.body.action,'answer');
 assert.equal(next.body.turns,1);
 assert.ok(seen.some(m=>m.content.includes('train. Where shall we go?')));
 await send('turn',{text:'Something nice.',followUp:'untrusted example'},cookie);
 assert.ok(seen.every(m=>!m.content.includes('untrusted example')));
});

test('account notebooks require opt-in, isolate sessions, persist on restart and cascade on erasure',async t=>{
 const path=mkdtempSync(join(tmpdir(),'dorani-history-'));
 t.after(()=>rmSync(path,{force:true,recursive:true}));
 const options={env:{...config,DB_FILE:join(path,'account.sqlite')},verify:async(_,token)=>token};
 let send=await launch(t,options);
 const login=async credential=>{
  const guest=await send('session');
  assert.equal((await send('history/list',{},guest.cookie)).status,403);
  const {body,cookie}=await send('google',{credential},guest.cookie);
  const tag=body.historyTag;
  return {body,cookie,tag,history:(path,data={})=>send('history/'+path,{tag,...data},cookie)};
 };
 const a=await login('alice');
 const id=(await send('start',{},a.cookie)).body.journal;
 const rows=['어디 가고 싶어?','To the beach!','전화번호 1234567'].map((text,i)=>({
  text,kind:['text','voice','quiz'][i],seq:i+1,role:i?'user':'assistant',time:Date.now(),lang:1,buddy:i?1:5
 }));
 assert.equal((await a.history('append',{id,rows})).status,403);
 assert.equal((await a.history('preference',{enabled:true})).status,200);
 assert.equal((await a.history('append',{id,rows:[...rows,{}]})).status,400);
 assert.equal((await a.history('list')).body.items.length,0);
 for(let i=0;i<2;i++)assert.equal((await a.history('append',{id,rows})).status,200);
 assert.equal((await a.history('list')).body.items[0].count,3);
 await send('end',{},a.cookie);
 assert.equal((await a.history('append',{id,rows})).status,409);
 const b=await login('bob');
 assert.equal((await b.history('list',{tag:a.tag})).status,401);
 assert.equal((await b.history('list')).body.items.length,0);
 for(const op of ['read','remove'])assert.equal((await b.history(op,{id})).status,404);
 await send('logout',{},a.cookie);
 assert.equal((await a.history('read',{id})).status,401);
 send=await launch(t,options);
 const back=await login('alice');
 assert.ok(back.body.historyEnabled);
 const history=(await back.history('read',{id})).body;
 assert.equal(history.rows[1].text,'To the beach!');
 assert.equal(history.rows[2].text,'[민감한 내용 생략]');
 assert.equal((await back.history('remove',{id})).status,200);
 assert.equal((await back.history('read',{id})).status,404);
 const next=(await send('start',{},back.cookie)).body.journal;
 await back.history('append',{id:next,rows});
 await back.history('preference',{enabled:false});
 assert.equal((await back.history('append',{id:next,rows})).status,403);
 assert.equal((await back.history('list')).body.items.length,1);
 await send('erase',{},back.cookie);
 const clean=await login('alice');
 assert.equal((await clean.history('list')).body.items.length,0);
 assert.equal(clean.body.historyEnabled,false);
});

test('educational exports label speakers and escape spreadsheet formulas',async()=>{
 const {formatHistory}=await import('../public/history.js');
 const record={started:1,rows:[{time:1,role:'assistant',kind:'voice',lang:0,buddy:0,text:'=1+1,"A"',ko:'예시'}]};
 const args=[record,[['dino','디노']],[['ko','Korean','한국어']]];
 const csv=formatHistory(...args,'csv');
 assert.ok(csv.includes("'=1+1,")&&csv.includes('""A""'));
 assert.match(formatHistory(...args,'txt'),/디노 · 한국어 · 음성/);
});

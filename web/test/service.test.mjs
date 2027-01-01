import {test} from 'node:test';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import http from 'node:http';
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
  return new Promise((resolve,reject)=>{
   const req=http.request(url+'/api/'+path,{method:'POST',headers:{host:'dorani.example',origin:config.PUBLIC_ORIGIN,cookie,'x-dorani':'web','content-type':'application/json',...headers}},res=>{
    let raw='';res.on('data',chunk=>raw+=chunk);
    res.on('end',()=>resolve({body:JSON.parse(raw),status:res.statusCode,headers:res.headers,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]}));
   });req.on('error',reject);req.end(JSON.stringify(data));
  });
 };
 return send;
}

test('the previous Quick Tunnel redirects to the public homepage and search crawlers can discover it',async t=>{
 const host='old-link.trycloudflare.com';
 const origin='https://talkyday.xyz';
 const env={...config,PUBLIC_ORIGIN:origin,LEGACY_PUBLIC_ORIGIN:'https://'+host};
 const server=makeApp({env}).listen(0,'127.0.0.1');
 await once(server,'listening');t.after(()=>server.close());
 const request=(host,path='/',method='GET')=>new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host}},res=>{
   let body='';
   res.setEncoding('utf8').on('data',chunk=>body+=chunk);
   res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
  });
  req.on('error',reject);req.end();
 });

 const legacy=await request(host,'/index.html?source=bookmark','HEAD');
 assert.equal(legacy.status,301);
 assert.equal(legacy.headers.location,origin+'/index.html?source=bookmark');
 assert.equal(legacy.headers['x-robots-tag'],'noindex, nofollow');
 const scoped=await request(host,'//other.example/path');
 assert.equal(scoped.status,301);
 assert.equal(new URL(scoped.headers.location).origin,origin);
 assert.equal((await request(host,'/api/session','POST')).status,421);
 assert.equal((await request('another.trycloudflare.com')).status,421);
 const home=await request('talkyday.xyz');
 assert.equal(home.status,200);
 assert.equal(home.headers['x-robots-tag'],undefined);
 assert.ok(home.body.includes('<link rel="canonical" href="https://talkyday.xyz/">'));
 assert.ok(home.body.includes('content="토키데이(TalkyDay)는'));
 assert.match(home.body,/<title>토키데이 \(TalkyDay\) \| 어린이 영어 놀이<\/title>/);
 const intro=home.body.match(/<section [^>]*id="talk"[^>]*>([\s\S]*?)<\/section>/)[1];
 assert.match(intro,/<h1[^>]*>토키데이 \(TalkyDay\)<\/h1>/);
 assert.match(intro,/영어 대화[\s\S]*그림책[\s\S]*파닉스/);
 assert.ok(home.body.includes('<meta property="og:site_name" content="토키데이">'));
 const site=JSON.parse(home.body.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
 assert.equal(site['@type'],'WebSite');
 assert.equal(site.name,'토키데이');
 assert.equal(site.alternateName,'TalkyDay');
 assert.equal(site.url,origin+'/');
 const robots=await request('talkyday.xyz','/robots.txt');
 assert.equal(robots.status,200);
 assert.match(robots.body,/User-agent: Daum\n/);
 assert.match(robots.body,/Disallow: \/api\//);
 assert.ok(robots.body.includes('Disallow: /auth/\nDisallow: /__/auth/'));
 assert.match(robots.body,/User-agent: \*\nDisallow: \//);
 assert.ok(robots.body.includes('Sitemap: '+origin+'/sitemap.xml'));
 const map=await request('talkyday.xyz','/sitemap.xml');
 assert.equal(map.status,200);
 assert.match(map.headers['content-type'],/^application\/xml/);
 assert.deepEqual([...map.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[origin+'/']);
 assert.equal((await request('talkyday.xyz','/sitemap.xml','HEAD')).status,200);
 assert.equal((await request(host,'/sitemap.xml')).headers.location,origin+'/sitemap.xml');
 const alias=await request('talkyday.xyz','/index.html');
 assert.equal(alias.headers['x-robots-tag'],'noindex, nofollow');
 assert.ok(!alias.body.includes('application/ld+json'));
});

test('production verifier rejects invalid credentials, sessions require same origin',async t=>{
 const send=await launch(t);
 assert.equal((await send('session',{},'',{origin:'https://other.example'})).status,403);
 assert.equal((await send('start')).status,401);
 const guest=await send('session');
 assert.equal(guest.headers['x-robots-tag'],'noindex, nofollow');
 assert.match(guest.headers['set-cookie'][0],/^__Host-dorani=.*HttpOnly; Path=\/; SameSite=Lax;.*Secure/);
 assert.equal((await send('google',{credential:'not-an-id-token'},guest.cookie)).status,401);
 assert.equal((await send('session',{},guest.cookie)).body.loggedIn,false);
 assert.equal(guest.body.buddy,5);
 assert.equal(guest.body.loginRequired,true);
 for(const op of ['friend','start','turn','english','support','growth','realtime']){
  const blocked=await send(op,{},guest.cookie);
  assert.equal(blocked.status,403,op);
  assert.equal(blocked.body.error,'LOGIN');
 }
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

test('parent login survives repeated visits beyond the original expiry, but not logout or 400 days idle',async t=>{
 const day=86400000;
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const send=await launch(t,{verify:async()=> 'returning-family'});
 const guest=await send('session');
 assert.match(guest.headers['set-cookie'][0],/Max-Age=7200;/);
 const parent=await send('google',{credential:'fixture'},guest.cookie);
 const persistent=/HttpOnly; Path=\/; SameSite=Lax; Max-Age=34560000; Secure$/;
 assert.match(parent.headers['set-cookie'][0],persistent);
 const cookie=parent.cookie,tag=parent.body.historyTag;
 assert.equal((await send('session',{},cookie)).cookie,undefined);
 for(const days of [8,398,399]){
  t.mock.timers.tick(days*day);
  const again=await send('session',{},cookie);
  assert.equal(again.body.loggedIn,true);
  assert.equal(again.body.historyTag,tag);
  assert.equal(again.cookie,cookie);
  assert.match(again.headers['set-cookie'][0],persistent);
 }
 const other=await send('google',{credential:'fixture'},(await send('session')).cookie);
 const logout=await send('logout',{tag},cookie);
 assert.match(logout.headers['set-cookie'][0],/Max-Age=0;/);
 assert.equal((await send('session',{},cookie)).body.loggedIn,false);
 assert.equal((await send('session',{},other.cookie)).body.loggedIn,true);
 t.mock.timers.tick(400*day);
 const expired=await send('session',{},other.cookie);
 assert.equal(expired.body.loggedIn,false);
 assert.equal((await send('start',{},expired.cookie)).status,403);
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

test('voice follows the Google session without a second prompt, a client flag cannot grant access',async t=>{
 const calls=[];
 const send=await launch(t,{env:{...config,OPENAI_API_KEY:'fixture-only'},
  verify:async()=> 'test-account',
  transport:async(url,options)=>{
    calls.push({url,options});
    return new Response('v=0\r\n',{status:201,headers:{location:'/v1/realtime/calls/rtc_test'}});
  }});
 const guest=await send('session');
 const offer={sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'};
 assert.equal((await send('start',{},guest.cookie)).status,403);
 assert.equal((await send('realtime',offer,guest.cookie)).status,403);
 assert.equal((await send('realtime',{...offer,adult:true},guest.cookie)).status,403);
 const {cookie}=await send('google',{credential:'fixture'},guest.cookie);
 await send('start',{},cookie);
 assert.equal((await send('realtime',{...offer,adult:false},cookie)).status,403);
 assert.equal((await send('realtime',{...offer,sdp:'bad'},cookie)).status,400);
 assert.equal(calls.length,0);
 const live=await send('realtime',{...offer,model:'ignored',voice:'ignored'},cookie);
 assert.equal(live.status,200);assert.equal(live.body.sdp,'v=0\r\n');
 assert.equal(calls[0].url,'https://api.openai.com/v1/realtime/calls');
 const configSent=JSON.parse(calls[0].options.body.get('session'));
 assert.equal(configSent.model,'gpt-realtime-2.1');
 assert.equal(configSent.reasoning.effort,'low');
 assert.deepEqual(configSent.output_modalities,['audio']);
 const input=configSent.audio.input;
 assert.equal(input.turn_detection.interrupt_response,false);
 assert.equal(input.turn_detection.create_response,false);
 assert.equal(input.turn_detection.prefix_padding_ms,1150);
 assert.equal(input.turn_detection.silence_duration_ms,550);
 assert.equal(input.noise_reduction.type,'far_field');
 assert.equal(input.transcription.model,'gpt-4o-transcribe');
 assert.ok(configSent.include.includes('item.input_audio_transcription.logprobs'));
 assert.equal(configSent.audio.output.voice,'marin');
 assert.equal(live.body.buddy,5);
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

test('switching from voice to typing preserves a break or an explicit English choice, until a fresh conversation',async t=>{
 let context;
 const send=await launch(t,{env:{...config,OPENAI_API_KEY:'fixture-only'},verify:async()=>'language-parent',
  transport:async()=>new Response('v=0\r\n',{status:201,headers:{location:'/v1/realtime/calls/rtc_lang'}}),
  model:async messages=>{context=messages;return {text:'나비가 꽃 위에 앉았구나!'}}});
 const guest=await send('session');
 const {cookie}=await send('google',{credential:'fixture'},guest.cookie);
 const {body:{line:{buddy},historyTag:tag}}=await send('start',{},cookie);
 const {body:{id}}=await send('realtime',{sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'},cookie);
 const progress=event=>send('realtime/progress',{id,tag,buddy,lang:1,completed:false,...event},cookie);
 const chat=async text=>(await send('turn',{text,tag},cookie)).body;
 const reply='나비가 어디에 앉았어?';
 assert.equal((await progress({chatStage:'rest',reply})).body.turns,0);
 const rest=await chat('꽃 위에');
 assert.equal(rest.line.landing.stage,'rest');
 assert.equal(rest.turns,0);
 assert.equal(context.at(-2).content,reply);
 assert.match(context[0].content,/Korean only/);
 await progress({landing:{stage:'picnic'}});
 const english=await chat('I want an apple.');
 assert.equal(english.line.immersion,true);
 assert.doesNotMatch(english.line.text,/[가-힣]/);
 const reset=(await send('start',{},cookie)).body.line;
 assert.equal(reset.immersion,false);
 assert.match(reset.text,/영어 선생님/);
});

test('a quiz follow-up restores only known practice words in the next text turn',async t=>{
 let seen;
 const send=await launch(t,{verify:async()=>'quiz-parent',model:async messages=>{
   seen=messages;
   return {text:'예쁜 곳으로 가자! 뭘 챙길까?'};
 }});
 const guest=await send('session');
 const {cookie}=await send('google',{credential:'fixture'},guest.cookie);
 await send('start',{},cookie);
 const next=await send('turn',{text:'Somewhere beautiful.',followUp:'train'},cookie);
 assert.equal(next.body.action,'answer');
 assert.equal(next.body.line.text,'예쁜 곳으로 가자!');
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

test('production entry and the cookie-free version check agree on the deployed assets',async t=>{
 const env={PUBLIC_ORIGIN:'http://127.0.0.1:3400',APP_RELEASE:'vExample1',APP_BUILT_AT:'2026-12-28T15:03:21Z'};
 const server=makeApp({env}).listen(0,'127.0.0.1');
 await once(server,'listening');t.after(()=>server.close());
 const read=(method,path='/',headers={})=>new Promise((resolve,reject)=>{
  const r=http.request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host:'127.0.0.1:3400',...headers}},res=>{
   let body='';
   res.setEncoding('utf8').on('data',part=>body+=part);
   res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
  });
  r.on('error',reject);r.end();
 });
 for(const path of ['/picnic-scenes.jpg','/fonts/nunito.woff2','/fonts/PretendardVariable.woff2','/media/dino-0.m4a','/media/Things.png']){
  const {status,headers}=await read('HEAD',path,{'if-none-match':'"vOld'+path+'"'});
  assert.equal(status,200);
  assert.equal(headers.etag,'"vExample1'+path+'"');
  assert.match(headers['cache-control'],/no-cache/);
  assert.equal((await read('GET',path,{'if-none-match':headers.etag})).status,304);
  assert.equal((await read('GET',path,{range:'bytes=0-3'})).status,206);
 }
 for(const method of ['HEAD','GET']){
  const {status,body,headers}=await read(method);
  assert.equal(status,200);
  assert.equal(headers['x-talkyday-release'],env.APP_RELEASE);
  assert.equal(headers['cache-control'],'no-store');
  assert.equal(headers['cdn-cache-control'],'no-store');
  assert.equal(headers['set-cookie'],undefined);
  if(method==='HEAD')assert.equal(body,'');
  else {
   assert.ok(body.includes('name="talkyday-release" content="vExample1"'));
   assert.ok(body.includes('name="talkyday-built-at" content="2026-12-28T15:03:21.000Z"'));
   assert.ok(body.includes('href="/media/Things.png?v=vExample1"'));
   assert.ok(body.includes('href="fonts/PretendardVariable.woff2?v=vExample1"'));
   for(const f of ['live.js','tablet.css','live.css','speech.js','style.css']){
    assert.ok(body.includes(f+'?v=vExample1"'),f);
    const asset=await read('GET','/'+f+'?v=vExample1');
    assert.equal(asset.status,200);
    assert.equal(asset.headers['cache-control'],'no-store');
    if(f==='style.css')for(const name of ['media/Things.png','media/Picnic.png','fonts/nunito.woff2','fonts/jua.ttf','fonts/PretendardVariable.woff2']){
     assert.ok(asset.body.includes(name+'?v=vExample1'),name);
    }
    if(f==='live.css')assert.ok(asset.body.includes('/picnic-scenes.jpg?v=vExample1'));
   }
  }
 }
});

// A disposable SQLite file and a local signing fixture. No Google, speech
// service, production credentials, or real profiles are used in this test.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPair,SignJWT} from 'jose';
import {verifyGoogle} from '../auth.mjs';
import {makeApp} from '../server.mjs';

test('mixed conversations, exports, growth and parent letters agree across restart and re-login',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'talky-continuity-'));
 const {privateKey,publicKey}=await generateKeyPair('RS256');
 const project='talky-continuity-test';
 const env={PUBLIC_ORIGIN:'https://tutor.example',DB_FILE:join(folder,'test.sqlite'),
  FIREBASE_PROJECT:project,FIREBASE_APP_ID:'fixture',FIREBASE_API_KEY:'fixture',OPENAI_API_KEY:'fixture'};
 // Keep this test away from a KST date boundary even in a midnight CI run.
 const actual=new Date();
 t.mock.timers.enable({apis:['Date'],now:Date.UTC(actual.getUTCFullYear(),actual.getUTCMonth(),actual.getUTCDate(),3)});
 let server;
 async function open(){
  server=makeApp({env,verify:(cfg,token,nonce)=>verifyGoogle(cfg,token,nonce,publicKey),
   transport:async url=>new Response('v=0\r\n',{headers:{location:url+'/fixture'}}),
   model:async()=>{throw Error('Unexpected model call')}}).listen(0,'127.0.0.1');
  await once(server,'listening');
 }
 async function close(){
  if(server?.listening)await new Promise(resolve=>server.close(resolve));
 }
 t.after(async()=>{await close();rmSync(folder,{recursive:true,force:true})});
 await open();
 let cookie='',tag;
 async function post(path,data={},status=200){
  const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/'+path,method:'POST',
   headers:{host:'tutor.example',origin:env.PUBLIC_ORIGIN,cookie,'content-type':'application/json','x-dorani':'web'}});
  req.end(JSON.stringify({tag,...data}));
  const [res]=await once(req,'response');
  let raw='';
  res.setEncoding('utf8');
  for await(const chunk of res)raw+=chunk;
  const response=JSON.parse(raw);
  assert.equal(res.statusCode,status,path+' '+(response.error||''));
  cookie=res.headers['set-cookie']?.[0]?.split(';')[0]??cookie;
  if(response.historyTag)tag=response.historyTag;
  return response;
 }
 async function login(sub){
  tag=undefined;cookie='';
  assert.equal((await post('session')).loggedIn,false);
  const credential=await new SignJWT({email_verified:true,auth_time:Math.floor(Date.now()/1000),
   firebase:{sign_in_provider:'google.com'}}).setProtectedHeader({alg:'RS256'})
   .setSubject(sub).setIssuer('https://securetoken.google.com/'+project)
   .setAudience(project).setIssuedAt().setExpirationTime('2m').sign(privateKey);
  const result=await post('google',{credential});
  assert.equal(result.loggedIn,true);
  return result;
 }
 const parent=await login('family-a');
 assert.equal(parent.historyEnabled,false);
 await post('history/preference',{enabled:true});
 const {journal}=await post('start');
 const entry=(seq,role,text,kind='text',meta={})=>({seq,role,text,kind,lang:1,buddy:5,time:Date.now(),...meta});
 const typed=[];
 await post('turn',{text:'소풍 영어 놀이 하자'});
 for(const text of ['I want an apple.','Under the tree.','Yes, here you go!']){
  const answer=await post('turn',{text});
  assert.equal(answer.action,'answer');
  typed.push(entry(typed.length+1,'user',text),entry(typed.length+2,'assistant',answer.line.text));
 }
 await post('history/append',{id:journal,rows:typed});
 const call=await post('realtime',{adult:true,sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'});
 async function say(index,text,reply){
  const rows=[entry(7+index*2,'user',text,'voice',{callNo:1,usedHint:index===0,responseMs:1000+index*200,source:'transcript'}),
   entry(8+index*2,'assistant',reply,'voice',{callNo:1,source:'realtime'})];
  for(let n=0;n<2;n++){ // retry both writes as if their acknowledgements were lost
   await post('realtime/progress',{id:call.id,lang:1,buddy:5,reply,completed:true,answerId:'voice-'+index});
   await post('history/append',{id:journal,rows});
  }
 }
 await say(0,'I like dogs.','Can your dog run?');
 await post('picnic/complete',{journal,round:1,game:'animal',choices:[0]});
 assert.equal((await post('session')).growth.count,5);
 const pending=await post('letter');
 assert.deepEqual([pending.talk,pending.ready,pending.text],[4,false,undefined]);
 await say(1,'Yes, it can.','Where does it play?');
 const growth=await post('growth'),letter=await post('letter');
 assert.equal(letter.ready,true);
 assert.deepEqual(letter.counts,growth.counts);
 assert.deepEqual([growth.streak,growth.weekly.days,growth.weekly.talk,growth.weekly.games,growth.weekly.pieces],[1,1,5,1,1]);
 assert.equal(letter.gameCount,1);
 assert.deepEqual(letter.observations,{voice:2,measured:2,helped:1});
 assert.doesNotMatch(letter.text,/I like dogs|Where does it play/);
 await close();
 await open();
 assert.equal((await post('session')).activeProfile,parent.activeProfile);
 assert.deepEqual(await post('growth'),growth);
 assert.deepEqual(await post('letter'),letter);
 await post('logout');
 await post('letter',{},401);
 const other=await login('family-b');
 assert.notEqual(other.activeProfile,parent.activeProfile);
 assert.equal((await post('growth')).total,0);
 await post('history/read',{id:journal},404);
 assert.equal((await post('letter')).ready,false);
 await post('logout');
 const restored=await login('family-a');
 assert.equal(restored.activeProfile,parent.activeProfile);
 assert.equal(restored.historyEnabled,true);
 assert.deepEqual(await post('growth'),growth);
 assert.deepEqual(await post('letter'),letter);
 const all=await post('history/analysis',{channel:'all'});
 const voice=await post('history/analysis',{channel:'voice'});
 assert.deepEqual([all.conversations,all.lines,voice.lines,voice.voiceInputs,voice.voiceOutputs,voice.meanResponseMs],[1,10,4,2,2,1100]);
 assert.deepEqual([all.voiceInputs,all.voiceOutputs],[2,2]);
 const rows=(await post('history/export',{format:'jsonl',channel:'all',through:all.through})).content.trim().split('\n').map(x=>JSON.parse(x));
 assert.deepEqual(rows.map(x=>x.seq),Array.from({length:10},(_,i)=>i+1));
 assert.equal(rows.length,all.lines);
 for(const role of ['user','assistant']){
  const byRole=rows.filter(row=>row.role===role);
  assert.equal(byRole.length,5);
  assert.equal(byRole.filter(row=>row.channel==='voice').length,2);
 }
 assert.ok(rows.every(row=>row.profile_id===parent.activeProfile&&row.conversation_id===journal));
 const csv=await post('history/export',{format:'csv',channel:'voice',through:voice.through});
 assert.equal(csv.count,4);
 assert.equal(csv.content.trim().split('\n').length,voice.lines+1); // header + single-line test messages
 assert.match(csv.content,/I like dogs/);
 assert.doesNotMatch(csv.content,/I want an apple/);
 assert.deepEqual(growth.weekly.examples,['I like dogs.']);
 assert.deepEqual(growth.weekly.words,['dog']);
 await post('history/preference',{enabled:false});
 const redacted={...growth,weekly:{...growth.weekly,examples:[]}};
 assert.deepEqual(await post('growth'),redacted);
 assert.equal((await post('history/list')).items.length,1);
 const next=await post('start');
 await post('history/append',{id:next.journal,rows:typed},403);
 await post('history/remove',{id:journal});
 assert.equal((await post('history/analysis')).lines,0);
 assert.deepEqual(await post('growth'),redacted);
 const after=await post('letter');
 assert.equal(after.ready,true);
 assert.equal(after.observations.voice,0);
});

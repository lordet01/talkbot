import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {makeApp} from '../server.mjs';
import {books} from '../public/readers.js';
import {practiceTotal} from '../public/practice.js';

// Exercise actual sessions and SQLite. No Google, model or voice network calls.
async function fixture(t,DB_FILE){
 const env={PUBLIC_ORIGIN:'https://tutor.example',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture',DB_FILE};
 const server=makeApp({env,verify:async(_,id)=>id,model:async()=>null,
  transport:async()=>new Response('v=0\r\n',{headers:{location:'/v1/realtime/calls/example'}})
 }).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 return async owner=>{
  let cookie='',rev;
  async function post(path,data={},status=200){
   const headers={host:'tutor.example',origin:env.PUBLIC_ORIGIN,cookie,'x-dorani':'web','content-type':'application/json'};
   const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/'+path,method:'POST',headers});
   req.end(JSON.stringify(data));
   const [res]=await once(req,'response');
   cookie=res.headers['set-cookie']?.[0]?.split(';')[0]??cookie;
   res.setEncoding('utf8');
   let raw='';
   for await(const chunk of res)raw+=chunk;
   assert.equal(res.statusCode,status,path+' '+raw.slice(0,120));
   const body=JSON.parse(raw);
   if(body.rev)rev=body.rev;
   return body;
  }
  let account=await post('session');
  if(owner)account=await post('google',{credential:owner});
  const tag=account.historyTag;
  const read=()=>post('growth',{tag});
  const act=(action,options={})=>post('english',{action,rev,tag,...options});
  return {post,account,tag,read,act};
 };
}

test('an existing account keeps its library without inventing dates and syncs new participation across devices',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'talkyday-upgrade-'));
 const file=join(dir,'legacy.sqlite');
 const db=new DatabaseSync(file);
 db.exec(`CREATE TABLE learners(id TEXT PRIMARY KEY,lang INTEGER NOT NULL,buddy INTEGER NOT NULL,turns INTEGER NOT NULL);
  INSERT INTO learners VALUES('returning',1,5,123);
  CREATE TABLE english(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,rev TEXT NOT NULL,data TEXT NOT NULL);`);
 db.prepare('INSERT INTO english VALUES(?,?,?)').run('returning','saved',JSON.stringify({
  level:0,skills:{},focus:'listening',review:{},pages:{},read:{[books[0].id]:3},scenes:4,attempts:0
 }));
 db.close();
 const login=await fixture(t,file);
 t.after(()=>rmSync(dir,{force:true,recursive:true}));
 const a=await login('returning'),b=await login('returning');
 const prior=await a.read();
 assert.equal(a.account.turns,123);
 assert.equal(prior.course.books,1);
 assert.equal(prior.course.scenes,4);
 assert.equal(prior.totalDays,0);
 await Promise.all([a,b].map(c=>c.post('start')));
 await Promise.all([a,b].map(c=>c.post('turn',{text:'I want an apple.',tag:c.tag})));
 const current=await b.read();
 assert.deepEqual(current,await a.read());
 assert.equal(current.counts.talk,2);
 assert.equal(current.streak,1);
 assert.equal(current.totalDays,1);
 assert.deepEqual(current.course,prior.course);
});

test('growth follows the signed-in account without requiring chat history or an active conversation',async t=>{
 const login=await fixture(t),guest=await login();
 assert.equal(guest.account.growth,undefined);
 await guest.post('growth',{tag:guest.tag},403);
 await guest.post('start',{},403);
 await guest.post('turn',{text:'I want an apple.'},403);
 const a=await login('one');
 assert.equal(a.account.historyEnabled,false);
 const first=await a.read();
 assert.equal(first.total,0);
 assert.deepEqual(first.course,{books:0,booksTotal:books.length,words:0,wordsTotal:practiceTotal,scenes:0,level:null,stage:null});
 assert.deepEqual(a.account.growth,{today:first.today,count:0,goal:5,streak:0});
 await a.post('growth',{},401);
 await a.post('start');
 await a.post('turn',{text:'I want an apple.',tag:guest.tag},401);
 const chat=await a.post('turn',{text:'I want an apple.',tag:a.tag});
 assert.equal(chat.growth.streak,1);
 for(const text of ['다시','힌트','4 + 7','내 주소는 어디야','일본어로 이야기하자','Under the tree.']){
  assert.equal((await a.post('turn',{text})).growth.count,1,text);
 }
 await a.post('support',{tag:a.tag,signal:'quick'});
 await a.post('end');
 assert.deepEqual((await a.read()).counts,{talk:1,play:0,test:0,book:0,word:0});
 assert.deepEqual((await a.post('history/list',{tag:a.tag})).items,[]);
 await a.post('logout');
 const b=await login('two');
 assert.equal((await b.post('growth',{tag:b.tag,owner:'one'})).total,0);
 const back=await login('one');
 assert.deepEqual(back.account.growth,chat.growth);
 assert.deepEqual((await back.post('start')).growth,chat.growth);
 const other=await login('one');
 await other.post('growth',{tag:back.tag},401);
 await back.post('erase');
 await other.post('growth',{tag:other.tag},401);
 assert.equal((await (await login('one')).read()).total,0);
});

test('peer comparison requires explicit opt-in, protects small cohorts and always supports withdrawal',async t=>{
 const login=await fixture(t),a=await login('sample');
 const enroll=(band,status=200)=>a.post('growth/peers',{tag:a.tag,band,consent:true},status);
 assert.deepEqual((await a.read()).peer,{state:'off',band:null,average:null});
 await a.post('growth/peers',{tag:a.tag,band:'6-7'},400);
 await a.post('growth/peers',{tag:'old',band:'6-7',consent:true},401);
 await enroll('2020-01-01',400);
 assert.deepEqual((await enroll('6-7')).peer,{state:'waiting',band:'6-7',average:null});
 const b=await login('sample');
 assert.equal((await b.read()).peer.band,'6-7');
 await enroll('8-9');
 await b.post('growth/peers',{tag:b.tag,band:'4-5',consent:true},429);
 assert.equal((await a.post('growth/peers',{tag:a.tag,band:null})).peer.state,'off');
 assert.equal((await b.read()).peer.band,null);
});

test('a voice answer credits one English exchange per call item and excludes audio-only events',async t=>{
 const login=await fixture(t),{post,read,tag}=await login('voice');
 await post('start');
 const {id}=await post('realtime',{adult:true,sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'});
 const report=(extra,status=200)=>post('realtime/progress',{id,tag,lang:1,buddy:5,completed:true,reply:'Where shall we sit?',...extra},status);
 await report({answerId:'speech1',id:'expired'},403);
 for(const payload of [{},{answerId:'wrong id'},{answerId:'a',reply:''},{answerId:'b',completed:false},
   {answerId:'c',lang:2},{answerId:'d',calculation:{expr:'4 + 7'}}]){
  assert.equal((await report(payload)).growth.count,0);
 }
 const first=await report({answerId:'item_01'});
 assert.equal(first.growth.count,1);
 assert.deepEqual(await report({answerId:'item_01'}),first);
 await report({answerId:'item_02'});
 assert.equal((await read()).counts.talk,2);
});

test('in-chat worksheets validate the current chat and supported word and ignore repeated or late reports',async t=>{
 const login=await fixture(t),{post,read,tag}=await login('cards');
 const {journal}=await post('start');
 const send=(round,extra={},status=200)=>post('growth/worksheet',{tag,journal,round,word:'apple',...extra},status);
 await send(0,{},400);
 await send(1,{tag:'old'},401);
 await send(1,{word:'any unknown label'},400);
 for(const round of [2,2,1])assert.equal((await send(round)).growth.count,1);
 assert.equal((await send(3)).growth.count,2);
 await post('turn',{text:'일본어로 이야기하자'});
 assert.equal((await send(4)).growth.count,2);
 await post('start');
 await send(5,{},409);
 const details=await read();
 assert.equal(details.counts.word,2);
 assert.equal(details.course.words,0,'the separate curriculum deck has not been opened');
});

test('credit only assessed or advanced lesson responses, including the last placement answer and valid retries',async t=>{
 const login=await fixture(t),a=await login('practice');
 await a.post('start');
 const exam=await a.act('test');
 await a.act('hint');
 const first={mode:'choice',input:exam.unit.choices[0]};
 assert.equal((await a.act('answer',first)).growth.count,1);
 const stale=await a.act('answer',{...first,rev:exam.rev});
 assert.ok(stale.stale);
 assert.equal(stale.growth.count,1);
 await a.act('test');
 await a.act('answer',{mode:'text',input:'no idea'});
 let task;
 for(let i=2;i<14;i++)task=await a.act('skip');
 assert.equal(task.growth.count,1);
 const end=await a.act('answer',{mode:'choice',input:task.unit.choices[0]});
 assert.equal(end.unit.kind,'report');
 assert.equal((await a.post('letter',{tag:a.tag})).ready,false);
 assert.equal(end.growth.count,2);
 assert.equal((await a.read()).course.level,end.study.result.level);
 await a.act('scene');
 const answer=input=>a.act('answer',{mode:'text',input});
 assert.equal((await answer('apple or banana')).growth.count,2);
 for(const word of ['banana','red','bench'])await answer(word);
 for(const mode of ['vocab','phonics','review']){
  const {unit}=await a.act(mode);
  let item=await a.act('answer',{mode:'choice',input:unit.choices[0]});
  if(item.unit.kind!=='feedback')item=await a.act('answer',{mode:'choice',input:unit.choices[1]});
  assert.equal(item.unit.kind,'feedback');
 }
 for(const b of books.slice(0,2)){
  await a.act('read',{id:b.id});
  for(const page of b.pages)await a.act('forward');
  if(b===books[0]){
   const miss=await answer(b.choices.find(c=>c!==b.answer));
   assert.equal(miss.unit.kind,'check');
   await answer(b.answer);
  }else await a.act('skip');
 }
 const details=await a.read();
 assert.deepEqual(details.counts,{talk:0,test:2,play:3,word:3,book:1});
 assert.equal(details.weekPoints,5);
 assert.equal(details.total,9);
 assert.equal(details.course.scenes,1);
 assert.equal(details.course.books,2);
 assert.equal(details.course.words,2);
 assert.equal((await a.post('letter',{tag:a.tag})).ready,false);
 await a.post('turn',{tag:a.tag,text:'소풍 영어 놀이 하자'});
 for(const text of ['I want an apple.','Under the tree.','Yes, here you go!','I like dogs.','I like cats.'])
  await a.post('turn',{tag:a.tag,text});
 const letter=await a.post('letter',{tag:a.tag});
 assert.ok(letter.assessment);
 for(const [skill,evidence] of Object.entries(letter.assessment.evidence))
  for(const key of ['independent','attempted','helped'])assert.equal(evidence[key],end.study.result.evidence[skill][key]);
 assert.match(letter.text,/오늘의 진단 참고/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {makeApp} from '../server.mjs';
import {placementExample} from '../public/placement.js';
import {books} from '../public/readers.js';

// Exercise real HTTP, cookies and SQLite. Only the external identity verifier is stubbed.
async function fixture(t,offline=false){
 const dir=mkdtempSync(join(tmpdir(),'talkyday-course-'));
 const env={PUBLIC_ORIGIN:'https://dorani.example',GOOGLE_CLIENT_ID:'123-example.apps.googleusercontent.com',DB_FILE:join(dir,'course.sqlite')};
 if(offline)delete env.GOOGLE_CLIENT_ID;
 let server;
 async function restart(){
  if(server){server.close();await once(server,'close')}
  server=makeApp({env,verify:async(_,id)=>id}).listen(0,'127.0.0.1');
  await once(server,'listening');
 }
 await restart();
 const db=new DatabaseSync(env.DB_FILE,{readOnly:true});
 t.after(async()=>{
  db.close();server.close();await once(server,'close');
  rmSync(dir,{force:true,recursive:true});
 });
 function profile(owner){
  const row=db.prepare('SELECT data FROM english WHERE owner=?').get(owner);
  return row?JSON.parse(row.data):null;
 }
 async function send(path,data,cookie='',expected=200){
  const headers={host:'dorani.example',origin:env.PUBLIC_ORIGIN,cookie,'x-dorani':'web','content-type':'application/json'};
  const req=request({host:'127.0.0.1',port:server.address().port,path,method:data?'POST':'GET',headers});
  req.end(JSON.stringify(data));
  const [response]=await once(req,'response');
  response.setEncoding('utf8');
  let raw='';
  for await(const chunk of response)raw+=chunk;
  assert.equal(response.statusCode,expected,path+' '+raw.slice(0,150));
  return {body:JSON.parse(raw),cookie:response.headers['set-cookie']?.[0]?.split(';')[0]};
 }
 async function login(owner){
  const guest=await send('/api/session',{});
  const {cookie}=owner?await send('/api/google',{credential:owner},guest.cookie):guest;
  const post=async(path,data={},status)=>(await send('/api/'+path,data,cookie,status)).body;
  const start=await post('start');
  let rev=start.rev;
  async function act(action,extra={},status=200){
   const body=await post('english',{tag:start.historyTag,rev,action,...extra},status);
   if(body.rev)rev=body.rev;
   return body;
  }
  return {start,act,post};
 }
 return {login,profile,send,restart};
}

test('a late refusal arriving as an answer leaves the exam with no credit or lost position',async t=>{
 const {login}=await fixture(t);
 const {act}=await login('a');
 const first=await act('test');
 const left=await act('answer',{mode:'text',input:'이거 안 할래'});
 assert.equal(left.unit,null);
 assert.deepEqual(left.growth,first.growth);
 const resumed=await act('test');
 assert.equal(resumed.unit.id,first.unit.id);
 assert.equal(resumed.unit.progress.done,0);
});

test('diagnostic keys stay private, invalid input leaves the trial open, study contains no child transcript',async t=>{
 const {login,profile,send}=await fixture(t);
 for(const path of ['/placement.js','/practice.js','/readers.js'])await send(path,undefined,'',404);
 const {act}=await login('a');
 await act('test',{tag:'wrong'},401);
 const {unit}=await act('test');
 assert.equal(unit.skill,'listening');
 for(const key of ['answer','key','seed','trials','targets','example'])assert.ok(!(key in unit));
 await act('answer',{mode:'voice',input:'dog'},403);
 await act('answer',{mode:'choice',input:'not an option'},400);
 const retry=await act('answer',{mode:'text',input:'مرحبا'});
 assert.equal(retry.unit.id,unit.id);
 assert.equal(retry.unit.progress.done,0);
 assert.ok(retry.unit.notice);
 const care=await act('answer',{mode:'text',input:'My name is PurpleKite'});
 assert.equal(care.unit.kind,'care');
 assert.equal(care.unit.stop,true);
 assert.equal(care.study.active.done,0);
 assert.equal((await act('test')).unit.id,unit.id);
 const phrase='Our starfish lives on a lavender shelf';
 const reply=await act('answer',{mode:'text',input:phrase});
 assert.equal(reply.unit.progress.done,1);
 assert.equal(profile('a').exam.trials[0].outcome,'unclear');
 assert.equal(reply.unit.notice,undefined);
 assert.doesNotMatch(JSON.stringify([profile('a'),reply,care]),/PurpleKite|lavender|مرحبا/);
});

test('a listening hint survives leaving and server restart, then expires at the next item',async t=>{
 const {login,profile,restart}=await fixture(t);
 const first=await login('a');
 const {unit}=await first.act('today');
 assert.equal(unit.skill,'listening');
 assert.ok(unit.say&&unit.en!==unit.say);
 assert.equal(unit.help,false);
 assert.equal((await first.act('hint')).unit.help,true);
 await first.act('leave');
 await first.post('logout');
 await restart();
 const second=await login('a');
 assert.equal(second.start.study.active.done,0);
 const resume=await second.act('test');
 assert.deepEqual(resume.unit,{...unit,help:true});
 const input=placementExample(profile('a').exam);
 const next=await second.act('answer',{mode:'choice',input,helped:false});
 assert.equal(next.unit.help,false);
 assert.equal(next.unit.progress.done,1);
 const [trial]=profile('a').exam.trials;
 assert.equal(trial.outcome,'helped');
 assert.equal(trial.aidedCorrect,true);
});

test('cross-device stale submissions cannot advance twice, erasure revokes all sessions for one account',async t=>{
 const {login,profile}=await fixture(t);
 const a=await login('a'),other=await login('a'),b=await login('b');
 const first=await a.act('test');
 const second=await a.act('skip');
 for(const duplicate of [await a.act('skip',{rev:first.rev}),await other.act('test')]){
  assert.equal(duplicate.stale,true);
  assert.equal(duplicate.unit.kind,'hub');
  assert.equal(duplicate.rev,second.rev);
  assert.equal(duplicate.study.active.done,1);
 }
 assert.equal((await other.act('test')).unit.id,second.unit.id);
 assert.equal((await b.act('test')).unit.progress.done,0);
 await a.post('erase');
 await other.act('skip',{},401);
 assert.equal(profile('a'),null);
 assert.equal((await login('a')).start.study.active,null);
 assert.equal((await b.act('skip')).unit.progress.done,1);
});

test('an unconfigured local preview keeps guest lessons separate',async t=>{
 const {login}=await fixture(t,true);
 const guest=await login();
 await guest.act('test');
 await guest.act('skip');
 assert.equal((await login()).start.study.active,null);
});

// The answer oracle has access only through this local test database. It is never
// requested over HTTP, and the client sends only the same choices/text as the UI.
async function place(client,profile,weak){
 let reply=await client.act('test');
 for(let done=0;done<15;done++){
  const {skill,choices,progress}=reply.unit;
  assert.equal(progress.done,done);
  const correct=placementExample(profile(weak).exam);
  if(skill===weak&&skill==='speaking')reply=await client.act('skip');
  else reply=await client.act('answer',{mode:choices.length?'choice':'text',
   input:skill===weak?choices.find(c=>c!==correct):correct});
 }
 assert.equal(reply.unit.kind,'report');
 assert.equal(reply.study.active,null);
 assert.equal(reply.study.result.focus,weak);
 assert.equal(reply.guidance.focus,weak);
 assert.equal(reply.guidance.level,reply.study.result.level);
 assert.equal(profile(weak).exam,undefined);
 return reply.study;
}

test('personalised plans route different placement profiles to different first lessons',async t=>{
 const {login,profile}=await fixture(t);
 for(const [weak,expected] of [['phonics','phonics'],['vocab','vocab'],['speaking','scene'],['listening','vocab']]){
  const client=await login(weak);
  const study=await place(client,profile,weak);
  assert.equal(study.next,expected);
  assert.equal(study.result.skills[weak],0);
  if(weak==='listening')assert.equal(study.result.skills.vocab,4);
  assert.equal(study.result.skills.reading,4);
  assert.equal(study.book.level,4);
  const {unit}=await client.act('today');
  assert.equal(unit.kind,expected);
  if(expected==='scene')assert.ok(unit.choices.length);
  else assert.equal(unit.level,0);
 }
});

test('advanced conversation and early reading coexist, resume a page and use the book in conversation',async t=>{
 const {login,profile}=await fixture(t);
 const first=await login('reading');
 const study=await place(first,profile,'reading');
 assert.equal(study.result.level,4);
 assert.equal(study.result.confidence,'medium');
 assert.equal(study.book.level,0);
 assert.equal(study.next,'read');
 const book=books.find(b=>b.id===study.book.id);
 const page=await first.act('today');
 assert.equal(page.unit.say,book.pages[0].en);
 await first.act('forward');
 await first.post('logout');
 const next=await login('reading');
 assert.deepEqual(next.start.study.result,study.result);
 const resume=await next.act('today');
 assert.equal(resume.unit.say,book.pages[1].en);
 for(let i=2;i<book.pages.length;i++)await next.act('forward');
 const check=await next.act('forward');
 assert.equal(check.unit.kind,'check');
 assert.equal(check.unit.answer,undefined);
 const result=await next.act('answer',{mode:'choice',input:book.answer});
 assert.equal(result.unit.won,true);
 assert.equal(result.study.read,1);
 const talk=await next.act('talk');
 assert.equal(talk.line.text,book.followUp);
 assert.equal(talk.line.phase,'chat');
 assert.ok(talk.guidance.targets.includes(book.words[0]));
});

test('a young learner can clarify, answer in either language and carry a picnic story into free conversation',async t=>{
 const {login}=await fixture(t);
 const {act}=await login('picnic');
 const answer=input=>act('answer',{mode:'text',input});
 const first=await act('scene');
 assert.ok(first.unit.choices.includes('banana'));
 const retry=await answer('Apple or banana?');
 assert.equal(retry.unit.progress.done,0);
 assert.ok(retry.unit.notice);
 const snack=await answer('A banana, please!');
 assert.match(snack.unit.en,/banana/i);
 assert.equal(snack.unit.progress.done,1);
 const bag=await answer('파란 가방');
 assert.match(bag.unit.en,/blue/i);
 const rest=await answer('Under the tree.');
 assert.equal(rest.unit.final,true);
 assert.equal(rest.study.scenes,1);
 assert.match(rest.unit.en,/tree/i);
 const follow=await act('talk');
 assert.equal(follow.line.phase,'chat');
 assert.equal(follow.line.text,rest.unit.en);
 assert.match(follow.line.text,/picnic\?/i);
 assert.ok(follow.guidance.targets.includes('tree'));
});

test('conversation guidance follows the account without changing formal placement, revision or answer keys',async t=>{
 const {login,restart}=await fixture(t);
 const {start,act,post}=await login('learner1');
 assert.equal(start.support.seen,0);
 assert.equal(start.recordings.length,14);
 const tag=start.historyTag;
 await post('support',{tag:'wrong',signal:'quick'},401);
 await post('support',{tag,signal:'my sentence'},400);
 const step=signal=>post('support',{tag,signal});
 await step('quick');await step('quick');
 const result=await step('quick');
 assert.equal(result.support.level,1);
 assert.equal(result.book.level,1);
 const exam=await act('test');
 assert.ok(!exam.stale);
 assert.equal(exam.unit.skill,'listening');
 assert.deepEqual((await step('steady')).book.words,[]);
 await restart();
 const first=await login('learner1');
 assert.equal(first.start.support.level,1);
 assert.equal(first.start.study.result,null);
 assert.equal(first.start.study.active.done,0);
 assert.equal((await login('learner2')).start.support.level,0);
});

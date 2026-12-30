import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {begin,view,turn} from '../lesson.mjs';
import {contextLine,resumeLine,sceneOf,sceneAction} from '../public/play-context.js';
import {landingLine} from '../public/landing.js';
import {interestFromText} from '../public/picnic-games.js';
import {evaluate} from '../ops/context-eval.mjs';
import {playMemory} from '../play-memory.mjs';

test('100 contrasting pairs, two further actions after every assigned role and unconditional end commands',async()=>{
 const {pairs,roles,stops}=await evaluate();
 assert.deepEqual([pairs.length,roles.length,stops.length],[100,60,60]);
 for(const group of [pairs,roles,stops])assert.deepEqual(group.filter(t=>!t.pass),[]);
});
const chat=()=>{
 const state=begin({welcome:true});
 const speak=async (input,reply)=>{
  let sent;
  const result=await turn(state,input,async messages=>{sent=messages;return {text:reply}});
  const line=view(state);
  assert.ok(!result.count,input);
  return {...line,sent,action:result.action};
 };
 return {state,speak};
};

test('the role is remembered over open replies, but a fresh scene, refusal, or restart invalidates it',async()=>{
 const {speak}=chat();
 await speak('공룡 버스 하자');
 await speak('내가 운전할게');
 const first=await speak('근데 날개도 달아 줘','창문 옆에 날개를 달자.');
 assert.match(first.sent[0].content,/아이가 기사/);
 assert.equal(first.sent.at(-1).content,'근데 날개도 달아 줘');
 const second=await speak('근데 하늘까지 가는 거야','구름 사이로 날아가자.');
 assert.match(second.sent[0].content,/선생님은 손님/);
 assert.match((await speak('누가 기사였지')).text,/네가 기사님/);
 assert.match((await speak('스톱')).text,/버스.*섰어/);
 assert.match((await speak('누가 운전해')).text,/네가 기사님/);
 assert.match((await speak('다시 출발')).text,/버스.*출발/);
 await speak('아니 내가 칙칙 할래');
 assert.match((await speak('내가 뭐였지')).text,/네가 칙칙/);
 assert.match((await speak('강아지 그림책 보자')).text,/강아지/);
 assert.match((await speak('다음 장')).text,/발자국/);
 await speak('그만할래');
 const clean=chat();
 const fresh=await clean.speak('어제 하던 거 하자');
 assert.doesNotMatch(fresh.text,/공룡|버스|강아지|기사님/);
});
test('a longer tale with errors, hints and corrections never gives English credit or loops back to a rejected role',async()=>{
 const {speak,state}=chat();
 await speak('내가 칙칙 할래');
 for(let i=0;i<8;i++){
  await speak('칙칙');
  await speak('누가 칙칙이야');
  assert.match((await speak('또')).landing.topic,/whistle/);
 }
 assert.equal(state.history.length,28);
 assert.match((await speak('칙칙')).text,/^폭폭/);
 assert.match((await speak('아니 내가 폭폭 할래')).text,/내가 먼저 칙칙/);
 assert.match((await speak('폭폭')).text,/칙칙/);
 await speak('안 할래');
 assert.ok(!state.thread.scene);
 const after=await speak('아까 하던 거 하자');
 assert.equal(after.landing.topic,'noRecall');
});
test('no invite or misattributed preference for family stories and negative predicates',async()=>{
 for(const input of ['할머니가 자동차를 좋아해','아빠가 버스 좋아해','우리 엄마는 공룡이 좋아','친구랑 강아지를 봤는데','기차에서 누가 내렸어','엄마가 차를 몰다 기차를 봤어','공룡이 내 모자를 숨겼어','강아지가 도망갔어','강아지가 싫어하는 건 물이야','토끼가 물을 안 마셔']){
  const {speak}=chat();
  await speak('뭐 할까');
  const reply=await speak(input,'그랬구나.');
  assert.ok(reply.sent,input);
  assert.equal(reply.sent.at(-1).content,input);
  assert.equal(interestFromText(input),null,input);
 }
});
test('no game in listening mode, no double counting on follow-up and no bypass of safety, care or calculation',async()=>{
 const {speak,state}=chat();
 await speak('토키가 강아지 해');
 const rest=await speak('오늘은 게임 안 하고 얘기만 할래');
 assert.equal(rest.landing.topic,'chatOnly');
 for(const word of ['응','나 몰라','집에 장난감 있어','내가 엄마랑 놀고 있었어']){
  const reply=await speak(word,'장난감 얘기구나.');
  assert.ok(!sceneOf(reply.landing)&&state.thread.talkOnly);
 }
 for(const [input,expected] of [['주소 알려줄게','safety'],['나 맞았어','safety'],['강아지가 물어서 무서워','care'],['4 더하기 7','calculation']]){
  const s=begin({welcome:true});
  await turn(s,'내가 칙칙 할래');
  assert.equal((await turn(s,input)).action,expected);
 }
});
test('script keys are bounded and every displayed action has a valid on-screen next state',()=>{
 for(const topic of ['driver','dino','bus','whistle','passenger','engine','puppy','ball','teacher','mum']){
  for(const n of ['0','1','2','3','4','wait','roof','go','stop','catch','red','blue','greet','roles','wave','how']){
   const line=contextLine('act-'+n,topic);
   if(!line)continue;
   assert.deepEqual(landingLine(line.landing.stage,topic),line);
   const action=sceneAction(line.landing);
   if(action)assert.ok(contextLine('act-'+action[0],topic),topic+' '+n);
  }
 }
 for(const [key,stage] of [['__proto__','act-0'],['driver','act-100'],['driver','act-echo'],['puppy','act-open'],['constructor','aside'],['이름','aside']])
  assert.equal(landingLine(stage,key),null);
});
test('Korean day boundary, durable storage, transfer in days 1–3, expiry, correction and deletion',t=>{
 const dir=mkdtempSync(join(tmpdir(),'talky-scene-'));
 const dbPath=join(dir,'memory.db');
 let db=new DatabaseSync(dbPath);
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})});
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE learners(id TEXT PRIMARY KEY); INSERT INTO learners VALUES('a'),('b')");
 const attach=()=>playMemory(db,write=>write());
 let store=attach();
 const {version}=store.configure('a',{version:0,action:'on'});
 const now=Date.parse('2026-04-02T14:59:45Z'),day=86400000;
 const record=(key,stage,seq)=>store.record('a',version,contextLine(stage,key).landing,13,seq,'voice',now);
 record('whistle','act-0',1);
 record('driver','act-stop',3);
 record('whistle','act-0',2);
 record('teacher','act-help',4);
 db.close();db=new DatabaseSync(dbPath);db.exec('PRAGMA foreign_keys=ON');
 store=attach();
 assert.ok(!store.read('b',now).key);
 assert.equal(store.read('a',now).key,'driver');
 const nextDay=store.read('a',now+20000);
 assert.equal(nextDay.age,1);
 assert.match(resumeLine(nextDay).text,/기사님.*멈췄/);
 assert.match(resumeLine(nextDay,true).text,/공이/);
 assert.ok(store.read('a',now+3*day).transfer);
 assert.ok(!store.read('a',now+4*day).transfer);
 assert.equal(store.read('a',now+13*day).key,'driver');
 assert.equal(store.read('a',now+14*day).key,undefined);
 store.prune(now+14*day);
 assert.equal(db.prepare('SELECT scene FROM play_memory').get().scene,null);
 record('teacher','act-0',5);
 db.exec("DELETE FROM learners WHERE id='a'");
 assert.equal(db.prepare('SELECT count(*) n FROM play_memory').get().n,0);
});

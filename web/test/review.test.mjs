import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {lessonEvent,coach,bridge} from '../english.mjs';
import {makeApp} from '../server.mjs';

const minute=60_000,day=1440*minute;
const empty=(level=0)=>({profile:{level,skills:{},focus:'vocab',review:{},pages:{},read:{},scenes:0,attempts:0}});
const step=({profile,task},action,now=0,payload={})=>lessonEvent(profile,task,{action,...payload},now);
const answer=(event,now,input=event.task.item.word)=>step(event,'answer',now,{mode:'voice',input});

test('review starts gently, rotates answers and carries the word into an ordinary conversation',()=>{
 const starter=step(empty(4),'review');
 assert.equal(starter.unit.kind,'vocab');
 assert.equal(starter.unit.level,0);
 assert.equal(starter.unit.review,true);
 assert.equal(starter.task.item.format,'listen');
 const feedback=answer(starter,1);
 assert.equal(feedback.unit.review,true);
 assert.equal(feedback.unit.mode,'vocab');
 assert.equal(bridge(feedback.profile,feedback.task).text,starter.task.item.followUp);
 const r=step(feedback,'review',2);
 assert.equal(r.task.item.id,starter.task.item.id);
 assert.equal(r.task.item.format,'name');
 assert.equal(r.unit.en,starter.task.item.answer);
 const early=answer(r,3);
 const {id}=r.task.item;
 assert.equal(early.profile.review[id].due,day+1);
 assert.equal(early.profile.review[id].stage,1);
 assert.equal(early.profile.review[id].right,1);
 assert.notDeepEqual(step(early,'review',4).unit.choices,r.unit.choices);
});

test('most recent completed practice wins before due, then oldest due across both skills',()=>{
 const vocab=step(empty(2),'vocab');
 const sound=step(answer(vocab,1),'phonics',2);
 const done=answer(sound,3);
 done.profile.lastWord='other';
 const recent=step(done,'review',4);
 assert.equal(recent.task.item.id,sound.task.item.id);
 assert.notDeepEqual(recent.unit.choices,sound.unit.choices);
 const latest=answer(recent,5);
 const due=step(latest,'review',day+4);
 assert.equal(due.task.item.id,vocab.task.item.id);
 assert.equal(due.task.item.format,'complete');
 assert.equal(due.summary.review.due,2);
 assert.deepEqual(due.summary.targets,[]);
 assert.deepEqual(due.summary.book.words,[]);
 assert.deepEqual(coach(due.profile,due.task).targets,[]);
 for(const key of ['word','answer','example','item','id','followUp'])assert.ok(!(key in due.unit));
 const first=answer(due,day+5);
 assert.equal(first.profile.review[vocab.task.item.id].due,4*day+5);
 assert.equal(step(first,'review',day+6).task.item.id,sound.task.item.id);
});

test('hints survive reopening, voluntary misses never postpone review and fresh recall is graded independently',()=>{
 const first=step(empty(),'review');
 const {id}=first.task.item;
 const hinted=step(first,'hint',1);
 const reopened=step(JSON.parse(JSON.stringify(step(hinted,'leave',2))),'review',3);
 assert.ok(reopened.unit.help&&reopened.unit.hint);
 const assisted=answer(reopened,4);
 assert.equal(assisted.unit.won,false);
 assert.equal(assisted.profile.review[id].due,10*minute+4);
 const retry=step(assisted,'review',9*minute);
 assert.equal(retry.unit.help,false);
 const skip=step(retry,'skip',9*minute);
 assert.deepEqual(skip.profile.review,assisted.profile.review);
 assert.equal(skip.profile.attempts,assisted.profile.attempts);
 const wrong=retry.unit.choices.find(c=>c!==retry.task.item.answer);
 const again=step(retry,'answer',9*minute,{mode:'choice',input:wrong});
 assert.equal(again.unit.review,true);
 assert.equal(again.unit.help,true);
 const helped=answer(again,9*minute+1);
 assert.equal(helped.unit.won,false);
 assert.equal(helped.profile.review[id].due,10*minute+4);
 const due=step(helped,'review',10*minute+4);
 assert.equal(due.unit.help,false);
 const won=answer(due,10*minute+5);
 assert.equal(won.unit.won,true);
 assert.equal(won.profile.review[id].stage,1);
 const missed=answer(step(step(won,'review',11*minute),'hint',11*minute),11*minute);
 assert.equal(missed.profile.review[id].stage,0);
 assert.equal(missed.profile.review[id].due,21*minute);
});

const forms=[
  ['1','일 번','첫 번째요','한 번','일번이요','one','the first one','I choose number one'],
  ['2','이 번','두 번째','둘','2번이에요','two','the second one','option two'],
  ['3','삼 번','세 번째','셋','정답은 3번','three','the third one','number three']
 ];

test('spoken choice numbers in both languages follow the visible order, ambiguous input stays ungraded',()=>{
 for(const mode of ['vocab','phonics']){
  let result=answer(step(empty(),mode),0);
  const seen=new Set();
  for(let i=1;i<=3;i++){
   const q=step(result,'review',i);
   const index=q.unit.choices.indexOf(q.task.item.answer);
   seen.add(index);
   for(const [position,variants] of forms.entries())for(const variant of variants){
    const reply=answer(q,i,variant);
    if(position===index)assert.equal(reply.unit.won,true,variant);
    else assert.equal(reply.unit.help,true,variant);
   }
   for(const value of ['one or two','two one','1번 말고 2번','4번','ไม่ได้','...']){
    const unclear=answer(q,i,value);
    assert.equal(unclear.unit.kind,mode);
    assert.equal(unclear.unit.help,false);
    assert.deepEqual(unclear.profile,q.profile);
   }
   result=answer(q,i);
  }
  assert.equal(seen.size,3);
 }
});

test('reading checks understand spoken ordinals even after choices shuffle',()=>{
 let page=step(empty(),'read',0,{id:'red-ball'});
 while(page.unit.kind==='read')page=step(page,'forward');
 assert.equal(page.unit.kind,'check');
 for(let i=0;i<3;i++){
  const options=page.task.options;
  assert.ok(options.includes('a cat'));
  for(const [index,examples] of forms.entries())for(const input of examples){
   const result=answer(page,i,input);
   if(options[index]==='a cat')assert.equal(result.unit.won,true,input);
   else assert.equal(result.task.missed,true,input);
  }
  for(const input of ['not the first one','first or second','2번 아니고 1번','4번']){
   const result=answer(page,i,input);
   assert.equal(result.unit.kind,'check');
   assert.equal(result.task.missed,undefined);
  }
  page.task.options=[...options.slice(1),options[0]];
 }
});

test('HTTP guidance keeps recent targets out of the next review until feedback',async t=>{
 const server=makeApp({env:{}}).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 let cookie='',rev,tag;
 async function post(path,data={}){
  const headers={host:'127.0.0.1:3400',origin:'http://127.0.0.1:3400',cookie,'x-dorani':'web','content-type':'application/json'};
  const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/'+path,method:'POST',headers});
  req.end(JSON.stringify({tag,rev,...data}));
  const [res]=await once(req,'response');
  cookie=res.headers['set-cookie']?.[0]?.split(';')[0]??cookie;
  let raw='';
  for await(const chunk of res)raw+=chunk;
  assert.equal(res.statusCode,200,raw);
  const body=JSON.parse(raw);
  rev=body.rev;
  return body;
 }
 await post('session');
 tag=(await post('start')).historyTag;
 const q=await post('english',{action:'review'});
 const word=q.unit.say.match(/find the (\w+)/i)[1];
 const feedback=await post('english',{action:'answer',mode:'text',input:word});
 assert.equal(feedback.unit.won,true);
 assert.ok(feedback.guidance.targets.includes(word));
 const next=await post('english',{action:'review'});
 assert.equal(next.unit.review,true);
 assert.deepEqual(next.guidance.targets,[]);
 assert.deepEqual(next.study.targets,[]);
 assert.equal(next.unit.hint,'');
});

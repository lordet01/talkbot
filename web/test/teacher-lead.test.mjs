import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {landingLine,repairQuestion,topicGlossary,vocabulary} from '../public/landing.js';
import {nextOffer,lessonIntent} from '../public/voice-lesson.js';

test('a learning plan demonstrates one current idea in Korean before an optional English model',async()=>{
 for(const [init,ask,subject,english] of [
  ['강아지 좋아','오늘은 뭐 배우지?','강아지','dog'],
  ['파란색이 좋아','우리 뭐부터 공부해?','파란색','blue'],
  ['안녕','오늘 뭐 배워?','토끼','rabbit']
 ]){
  const s=begin({welcome:true});
  let calls=0;
  const say=async input=>{
   const r=await turn(s,input,()=>{calls++;return {text:'넌 뭐 할래?'}});
   assert.ok(!r.count);
   const value=view(s).text;
   assert.doesNotMatch(value,/[?？]/);
   return value;
  };
  await say(init);
  const idea=await say(ask);
  assert.ok(idea.includes(subject));
  assert.doesNotMatch(idea,/[a-z]/i);
  assert.ok((await say('응')).includes(english));
  assert.ok((await say('뭐라고 하면 돼?')).includes(english));
  assert.equal(calls,0);
 }
});
test('a child can decline or ask for another suggestion without starting an assessment',async()=>{
 const s=begin({welcome:true});
 for(const [m,re] of [['오늘 뭐 배워',/별/],['오늘 뭐 배워',/달/],['안 할래',/우리말/]]){
  assert.ok(!(await turn(s,m)).count);
  assert.match(view(s).text,re);
  assert.doesNotMatch(view(s).text,/[?？a-z]/i);
 }
});
test('asking to join or for help never makes the learner plan the next step',async()=>{
 for(const [start,ask,model] of [
  ['뭐 할까','같이 해 줘',/칙칙/],
  ['뭐 할까','나도 하고 싶어',/칙칙/],
  ['','뭐라고 말하지?',/안녕/],
  ['오늘 나비 봤어','뭐라고 하면 돼?',/나비.*팔랑/]
 ]){
  const s=begin({welcome:true});
  if(start)await turn(s,start,async()=>({text:'나비를 봤구나!'}));
  let calls=0;
  const answer=await turn(s,ask,async()=>{calls++;return {text:'뭐 할까?'}});
  assert.equal(calls,0,ask);
  assert.ok(!answer.count);
  assert.match(view(s).text,model);
 }
});
test('every model after successful word practice offers an action or an example without another question',()=>{
 const subjects=topicGlossary.split(', ');
 assert.ok(subjects.length>=80);
 for(const ko of subjects){
  const item=vocabulary(ko==='해'?'sun':ko);
  assert.equal(item?.[0],ko);
  const value=landingLine('practised',item[1]);
  assert.ok(value.text.length>5,ko);
  assert.doesNotMatch(value.text,/[?？]|뭐 할|어떤 걸|골라 줘|정해 줘/);
 }
});
test('a rejected live question stays on topic, uses authored text only, and respects a pause',()=>{
 assert.match(repairQuestion('오늘 일찍 일어났어').text,/기지개/);
 assert.match(repairQuestion('하늘에 무지개 봤어').text,/무지개/);
 assert.match(repairQuestion('기차 말고 사과').text,/사과/);
 assert.equal(repairQuestion('무지개 싫어').landing.stage,'quiet');
 assert.equal(repairQuestion('무지개',{stage:'rest'}).landing.stage,'quiet');
 assert.doesNotMatch(repairQuestion('비밀코드 12345').text,/12345|비밀코드|[?？]/);
});
test('a failed text response about a picture book stays on the book',async()=>{
 const s=begin({welcome:true});
 let calls=0;
 await turn(s,'오늘 그림책을 봤어',async()=>{calls++;return {text:'그림책 다음에는 뭘 하고 싶은데?'}});
 assert.equal(calls,1);
 assert.match(view(s).text,/그림책/);
 assert.doesNotMatch(view(s).text,/[?？]|그릴게/);
});
test('one recommended book at a time, keeping the original numbers and explicit selection',()=>{
 const shelf={kind:'shelf',books:[
  {id:'dog',title:'Dog',ko:'강아지',page:2},
  {id:'cat',title:'Cat',ko:'고양이'},
  {id:'duck',title:'Duck',ko:'오리'}
 ]};
 const first=nextOffer({},shelf);
 assert.match(first.text,/강아지.*이어서/);
 assert.doesNotMatch(first.text,/고양이|오리|[?？]/);
 assert.equal(lessonIntent('네가 골라 줘',shelf,first).action,'bookModel');
 assert.equal(lessonIntent('다른 책',shelf,first).action,'alternative');
 const next=nextOffer({},shelf,'',first.id);
 assert.match(next.text,/고양이/);
 assert.deepEqual(lessonIntent('읽어 줘',shelf,next),{action:'read',id:'cat'});
 assert.deepEqual(lessonIntent('첫 번째',shelf,next),{action:'read',id:'dog'});
 assert.deepEqual(lessonIntent('오리 읽어 줘',shelf,next),{action:'read',id:'duck'});
 assert.equal(nextOffer({},shelf,'','duck').id,'dog');
 assert.equal(lessonIntent('지금은 싫어',shelf,next).action,'decline');
 assert.equal(nextOffer({},{kind:'shelf',books:[]}),null);
});
test('help requests in a lesson provide a cue and a slower model, never grading or skipping',()=>{
 for(const kind of ['test','scene','check','vocab','phonics','read']){
  for(const word of ['도와줘','잘 모르겠어','뭐라고 하면 돼?','어떻게 말하면 돼?']){
   assert.equal(lessonIntent(word,{kind})?.action,'hint',kind+word);
   assert.equal(lessonIntent(word,{kind,help:true})?.action,'slow',kind+word);
  }
  if(kind!=='read')assert.equal(lessonIntent('다음 문제',{kind,help:true})?.action,'skip');
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {card,lessonEvent} from '../english.mjs';
import {lessonIntent,nextOffer} from '../public/voice-lesson.js';
import {nextPractice,recordPractice} from '../public/practice.js';
import {books} from '../public/readers.js';
import {gameIds,beginGame,gameView,gameInput,gameChoose} from '../public/picnic-games.js';
import {vocabulary} from '../public/landing.js';
import {bounces} from '../public/play-ideas.js';
import {dialogue} from '../ops/dialogues.mjs';
import {review} from '../ops/voice-dialogues.mjs';

const fresh=(level=0)=>({level,skills:{},focus:'listening',review:{},pages:{},read:{},scenes:0,attempts:0});
const voice=(r,input)=>{
 const intent=lessonIntent(input,r.unit);
 assert.equal(intent?.action,'answer',r.unit.kind+' / '+input);
 return lessonEvent(r.profile,r.task,{...intent,input,mode:'voice'});
};

test('conversation scripts retain context and never bounce a decision back to the child',async()=>{
 for(let i=1;i<=120;i++){
  const {name,rows}=dialogue(i),s=begin({welcome:true});
  s.english={level:(i-1)%5};
  let last=view(s).text;
  for(const cue of rows){
   await turn(s,cue.text,async()=>({text:'넌 뭐 하고 싶어?'}));
   const reply=view(s).text;
   const label=[i,name,cue.text,reply].join(' / ');
   assert.deepEqual(review(cue,reply,last),[],label);
   assert.equal(bounces(reply),false,label);
   last=reply;
  }
 }
});

test('a new object is not a bird and context cannot force it into the reply',async()=>{
 assert.equal(vocabulary('저기 새가 있어')[1],'bird');
 assert.equal(vocabulary('새')[1],'bird');
 for(const word of ['장화','친구','가방','책'])assert.notEqual(vocabulary('내 새 '+word)?.[1],'bird');
 const s=begin({welcome:true});
 const response='새 장화를 선물 받았구나!';
 await turn(s,'어제 이모가 새 장화를 사줬어',async()=>({text:response}));
 assert.equal(view(s).text,response);
});

test('extra local memory does not expand the prompt for unscripted turns',async()=>{
 const s=begin({welcome:true});
 let sent;
 const generate=async messages=>{sent=messages;return {text:'이모랑 산책했구나!'}};
 for(const cue of dialogue(31).rows)await turn(s,cue.text,generate);
 sent=null;
 await turn(s,'오늘 이모랑 산책했어',generate);
 assert.ok(sent&&sent.length<=8);
 assert.equal(sent.at(-1).content,'오늘 이모랑 산책했어');
 assert.ok(s.history.length>6&&s.history.length<=28);
});

test('refusal, help and change of activity do not become scored answers',()=>{
 for(const kind of ['test','vocab','phonics','check','scene']){
  const unit={kind};
  for(const text of ['안 할래','하기 싫어','이거 안 할래요','퀴즈는 하기 싫어','No thanks.'])
   assert.equal(lessonIntent(text,unit)?.action,'decline',kind+' '+text);
  for(const text of ['아니','No','I like dogs.'])
   assert.equal(lessonIntent(text,unit)?.action,'answer',kind+' '+text);
  assert.equal(lessonIntent('도와주세요',unit)?.action,'hint');
  assert.equal(lessonIntent('다른 거 하자',unit)?.action,'changeActivity');
  assert.equal(lessonIntent('다른 문제',unit)?.action,'skip');
  if(kind==='check')continue;
  const r=lessonEvent(fresh(),null,{action:kind});
  const done=lessonEvent(r.profile,r.task,{action:'answer',mode:'voice',input:'이거 하기 싫어'});
  assert.equal(done.unit,null);
  assert.deepEqual(done.profile,r.profile);
 }
});

test('voice selection, page turns, comprehension, retry and completion for every reader',()=>{
 const shelf=lessonEvent(fresh(),null,{action:'shelf'}).unit;
 let offer=nextOffer({},shelf);
 const seen=new Set();
 for(const b of shelf.books){
  assert.equal(offer.id,b.id);
  assert.equal(lessonIntent('책 읽어 줘',shelf,offer)?.id,b.id);
  seen.add(offer.id);
  assert.equal(lessonIntent('다른 책',shelf,offer)?.action,'alternative');
  offer=nextOffer({},shelf,'',offer.id);
 }
 assert.equal(seen.size,books.length);
 for(const b of books){
  for(const title of [b.ko,b.title,b.ko+' 읽어 줘',b.title+' 읽어 줘'])
   assert.equal(lessonIntent(title,shelf,offer)?.id,b.id,title);
  let r=lessonEvent(fresh(),null,{action:'read',id:b.id});
  for(const page of b.pages){
   assert.equal(r.unit.en,page.en,b.id);
   const next=lessonIntent('다음 장',r.unit);
   assert.equal(next?.action,'forward');
   r=lessonEvent(r.profile,r.task,next);
  }
  assert.equal(r.unit.kind,'check');
  for(const input of r.unit.choices){
   const result=voice(r,input);
   if(input===b.answer)assert.equal(result.unit.won,true,b.id+' '+input);
   else{
    assert.equal(result.unit.kind,'check',b.id+' '+input);
    assert.ok(result.task.missed,b.id+' '+input);
    assert.equal(voice(result,b.answer).profile.read[b.id],1,b.id);
   }
  }
 }
});

test('spoken practice choices reach scoring and the same card returns for review',()=>{
 const verified=new Set();
 for(const kind of ['vocab','phonics'])for(let level=0;level<5;level++){
  let profile=fresh(level);
  const seen=new Set();
  for(let i=0;i<100;i++){
   const item=nextPractice(profile,kind,i);
   if(seen.has(item.id))break;
   seen.add(item.id);
   profile=recordPractice(profile,item,true,i);
   if(item.level!==level)continue;
   const task={kind,item},p=fresh(level);
   const r={task,profile:p,unit:card(p,task)};
   for(const input of r.unit.choices){
    const result=voice(r,input);
    const label=item.id+' / '+input;
    if(input===item.answer){
     assert.equal(result.unit.won,true,label);
     assert.equal(result.profile.review[item.id].right,1,label);
     const again=lessonEvent(result.profile,null,{action:'review'},result.profile.review[item.id].due);
     assert.equal(again.task.item.id,item.id,label);
    }else{
     assert.ok(result.task.missed,label);
     assert.equal(result.profile.attempts,0,label);
     const retry=voice(result,item.answer);
     assert.equal(retry.unit.won,false,label);
     assert.equal(retry.profile.review[item.id].wrong,1,label);
    }
   }
   verified.add(item.id);
  }
 }
 assert.equal(verified.size,136);
});

test('each game understands help, leaving, changing and both spoken labels for its choices',()=>{
 for(const id of gameIds){
  const state=beginGame(id);
  assert.equal(gameInput(state,'하기 싫어').kind,'leave',id);
  assert.equal(gameInput(state,'도와주세요').kind,'hint',id);
  assert.equal(gameInput(state,'다른 거 하자').kind,'alternative',id);
  gameView(state).options.forEach(({ko,en},index)=>{
   for(const label of [ko,en])assert.deepEqual(gameInput(state,label),gameChoose(state,index),id+' / '+label);
  });
 }
});

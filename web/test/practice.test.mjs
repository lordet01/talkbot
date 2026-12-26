import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextPractice,scorePractice,recordPractice,dueWords,dueMode,reviewSummary} from '../public/practice.js';
import {safetyRisk} from '../public/safety.js';

const day=86_400_000;
const modes=['vocab','phonics'];
function bank(mode,level){
 let profile={level,review:{}};
 const seen=new Map();
 for(let i=0;i<100;i++){
  const item=nextPractice(profile,mode,i);
  if(seen.has(item.id))break;
  seen.set(item.id,item);
  profile=recordPractice(profile,item,true,i);
 }
 return [...seen.values()].filter(item=>item.level===level);
}
const tasks=modes.flatMap(mode=>Array.from({length:5},(_,i)=>bank(mode,i)).flat());

test('every item has one answer among three distinct choices and a safe model and follow-up',()=>{
 assert.equal(tasks.length,136);
 assert.equal(new Set(tasks.map(item=>item.id)).size,tasks.length);
 for(const mode of modes){
  for(let level=0;level<=4;level++){
   const count=tasks.filter(t=>t.mode===mode&&t.level===level).length;
   assert.equal(count,mode==='vocab'?15:level===2?13:12);
  }
 }
 for(const item of tasks){
  assert.equal(item.choices.length,3,item.id);
  assert.equal(new Set(item.choices).size,3,item.id);
  assert.ok(item.en&&item.ko&&item.say&&item.hint,item.id);
  assert.ok(item.choices.includes(item.answer),item.id);
  assert.ok(item.example.toLowerCase().includes(item.word),item.id);
  assert.equal(item.followUp.split('?').length,2,item.id);
  assert.ok(item.followUp.endsWith('?'));
  assert.equal(safetyRisk(item.example+' '+item.followUp),null,item.id);
  for(const [i,c] of item.choices.entries()){
   for(const input of [c,String(i+1),['첫 번째','두 번째','세 번째'][i],'number '+(i+1)]){
    assert.equal(scorePractice(item,input),c===item.answer,item.id+' '+input);
   }
   if(item.mode==='phonics')assert.ok(item.say.includes(c),item.id);
  }
  assert.equal(scorePractice(item,item.word),true,item.id);
  assert.equal(scorePractice(item,item.example),true,item.id);
  const later=recordPractice({},item,true,0);
  const review=nextPractice(later,item.mode,day);
  assert.equal(review.id,item.id);
  assert.equal(scorePractice(review,review.answer),true);
  assert.equal(new Set(review.choices).size,3,item.id);
  if(item.mode==='vocab'){
   if(item.level<=1){
    assert.equal(item.format,'listen');
    assert.equal(review.format,'name');
    assert.equal(review.en,item.answer);
   }else{
    assert.equal(item.format,'clue');
    assert.equal(review.format,'complete');
    assert.ok(review.en.includes('___'));
   }
  }
 }
});

test('natural short answers and ordinal references count but unclear guesses, noise and private speech do not',()=>{
 const cat=tasks.find(t=>t.id==='vocab-cat');
 for(const reply of ['CAT!', 'I choose a cat.', '고양이요.', '야옹이', '정답은 cat 이에요', 'I think it’s the cat.', 'I like cats.','The answer is a cat.']){
  assert.equal(scorePractice(cat,reply),true,reply);
 }
 for(const reply of ['a dog','강아지','물고기야','dogs'])assert.equal(scorePractice(cat,reply),false,reply);
 for(const reply of ['Not a cat', 'cat 말고 dog','dog or cat','catfish','다시 듣기','my name is Cat','هل هي cat؟','แมว',
  'https://example.org/cat', 'I lost my cat and feel sad.', 'cat 멈춰','...','?', '', null, undefined,{}, 8]){
  assert.equal(scorePractice(cat,reply),null,String(reply));
 }
 const blend=tasks.find(t=>t.id==='phonics-blend-cat');
 assert.equal(scorePractice(blend,'cats'),null,'plural changes the sound pattern');
 assert.equal(scorePractice(blend,'고양이'),null,'a translation cannot demonstrate a blend');
 const three=tasks.find(t=>t.word==='three');
 assert.equal(scorePractice(three,'Three!'),true,'phonics target takes precedence over a bare ordinal');
 const words=word=>tasks.find(t=>t.id==='vocab-'+word);
 assert.equal(scorePractice(words('hungry'),'I’m hungry!'),true);
 assert.equal(scorePractice(words('thirsty'),'You feel tired.'),false);
 assert.equal(scorePractice(words('swim'),'I think I can swim.'),true);
 assert.equal(scorePractice(words('swim'),'I cannot swim.'),null);
 assert.equal(scorePractice(words('open'),'Let’s open!'),true);
});

test('review waits for due evidence, separates skills, deduplicates coaching words and makes a lapse recoverable',()=>{
 const cat=tasks.find(t=>t.id==='vocab-cat');
 const sound=tasks.find(t=>t.id==='phonics-first-cat');
 const p=Object.freeze({level:0,scenes:3,review:Object.freeze({})});
 assert.deepEqual(reviewSummary(p),{due:0,mastered:0,total:0});
 assert.equal(recordPractice(p,cat,null,0),p);
 const correct=recordPractice(p,cat,true,0);
 assert.equal(correct.scenes,3);
 assert.deepEqual(p.review,{});
 const mixed=recordPractice(correct,sound,false,100);
 assert.equal(dueMode(mixed,600099),null);
 assert.equal(dueMode(mixed,600100),'phonics');
 assert.deepEqual(dueWords(mixed,600100),['cat']);
 assert.equal(nextPractice(mixed,'phonics',600100).id,sound.id);
 assert.notEqual(nextPractice(mixed,'vocab',600100).id,cat.id);
 assert.equal(reviewSummary(mixed,day).due,2);
 assert.deepEqual(dueWords(mixed,day),['cat']);
 const bonus=recordPractice(mixed,cat,true,day-1);
 assert.equal(bonus.review[cat.id].due,day);
 assert.equal(bonus.review[cat.id].stage,1);
 const reviewed=recordPractice(bonus,cat,true,day);
 assert.equal(reviewed.review[cat.id].due,4*day);
 assert.equal(reviewSummary(reviewed,day).mastered,0);
 const retained=recordPractice(reviewed,cat,true,4*day);
 assert.equal(retained.review[cat.id].due,11*day);
 assert.equal(reviewSummary(retained,4*day).mastered,1);
 const retry=recordPractice(retained,cat,false,11*day);
 assert.equal(reviewSummary(retry,11*day).mastered,0);
 assert.equal(retry.review[cat.id].due,11*day+600000);
 assert.deepEqual(retry.review[sound.id],mixed.review[sound.id]);
});

test('learner-specific starting points, shorter steps after misses and no runaway promotion in a single sitting',()=>{
 const split={level:2,skills:{vocab:4,phonics:1}};
 assert.equal(nextPractice(split,'vocab',123).level,4);
 assert.equal(nextPractice(split,'phonics',123).level,1);
 for(const mode of modes){
  let profile=split;
  for(let i=0;i<2;i++)profile=recordPractice(profile,nextPractice(profile,mode,i),false,i);
  assert.equal(nextPractice(profile,mode,3).level,split.skills[mode]-1);
  for(const win of [false,true]){
   let current={level:0};
   for(let i=0;i<70;i++){
    const item=nextPractice(current,mode,i);
    assert.ok(item.level<=(win?1:0),item.id);
    current=recordPractice(current,item,win,i);
   }
   if(win){
    assert.equal(reviewSummary(current,100).mastered,0);
    const levels=[];
    // Up to 30 due reviews precede new material.
    for(let i=0;i<45;i++){
     const item=nextPractice(current,mode,day+100+i);
     levels.push(item.level);
     current=recordPractice(current,item,true,day+100+i);
    }
    assert.ok(levels.includes(2),'retained one-step challenge allows further progress');
   }
  }
 }
});

test('multiple days and learner patterns remain deterministic, private and bounded after reconnects',()=>{
 for(let level=0;level<5;level++){
  for(let pattern=0;pattern<3;pattern++){
   let p={level};
   for(let d=0;d<15;d++)for(let n=0;n<12;n++){
    const now=d*day+n*5000,mode=modes[n%2];
    const task=nextPractice(p,mode,now);
    assert.deepEqual(task,nextPractice(JSON.parse(JSON.stringify(p)),mode,now));
    const ok=pattern===0?true:pattern===1?n%3!==0:false;
    const target=ok?task.answer:task.choices.find(c=>c!==task.answer);
    const scored=scorePractice(task,target);
    assert.equal(scored,ok);
    p=recordPractice(p,task,scored,now);
   }
   assert.ok(Object.keys(p.review).length<=136);
   for(const row of Object.values(p.review))assert.ok(Object.values(row).every(x=>typeof x==='boolean'||Number.isFinite(x)));
  }
 }
});

test('actual lessons return to conversation after noise, help or an independent answer across eight days',async()=>{
 const {lessonEvent,bridge}=await import('../english.mjs');
 for(let level=0;level<=4;level++){
  let p={level,skills:{phonics:level,vocab:level},focus:'vocab',review:{},pages:{},read:{},scenes:0,attempts:0};
  for(let d=0;d<8;d++)for(let turn=0;turn<10;turn++){
   const now=d*day+turn*30_000;
   const mode=turn%2?'phonics':'vocab';
   const {task,unit}=lessonEvent(p,null,{action:mode},now);
   const {item}=task;
   assert.ok(!unit.answer&&!unit.followUp&&unit.choices.length===3);
   const noise=lessonEvent(p,task,{action:'answer',mode:'voice',input:'แมว'},now);
   assert.deepEqual(p,noise.profile);
   assert.equal(noise.task.kind,mode);
   let retry=noise.task;
   if(turn%4===1){
    const input=item.choices.find(c=>c!==item.answer);
    const guess=lessonEvent(p,retry,{action:'answer',mode:'choice',input},now+1000);
    assert.ok(guess.task.help);
    retry=guess.task;
   }
   const reply=lessonEvent(p,retry,{action:'answer',mode:'voice',input:item.word},now+2000);
   assert.equal(reply.unit.kind,'feedback');
   assert.equal(reply.unit.won,turn%4!==1);
   assert.equal(bridge(reply.profile,reply.task).text,item.followUp);
   p=JSON.parse(JSON.stringify(reply.profile));
  }
 }
});

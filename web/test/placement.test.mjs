import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
 startPlacement,placementItem,placementProgress,advancePlacement,placementResult,placementExample
} from '../public/placement.js';

function answerAt(state,level,mode='voice'){
 const q=placementItem(state);
 const right=placementExample(state);
 const incorrect=q.choices.find(c=>c!==right);
 let response=right;
 if(q.level>level){
  if(q.skill!=='speaking')response=incorrect;
  else response=q.level===1?'몰라':q.level===4?right.includes('milk')?'milk':'banana':right.split(' ').pop();
 }
 return advancePlacement(state,response,{mode:q.skill==='speaking'?mode:'choice'});
}

function journey(answer,seed=42){
 let state=startPlacement({seed});
 while(placementItem(state)){
  if(state.trials.length>=15)assert.fail('never exceeded the allotted turns');
  const before=JSON.stringify(state);
  const next=answer(state,placementItem(state));
  assert.equal(JSON.stringify(state),before);
  state=next;
 }
 return placementResult(state);
}

test('public prompts never expose the private key and can be reconstructed after resuming',()=>{
 const visited=new Set();
 for(let seed=0;seed<20;seed++)for(let level=0;level<5;level++){
  let state=startPlacement({seed:Math.imul(seed+1,0x9e3779b9)});
  const ids=new Set();
  for(let i=0;i<15;i++){
   const q=placementItem(state);
   assert.deepEqual(placementProgress(state),{done:i,total:15});
   assert.equal(placementResult(state),null);
   assert.deepEqual(placementItem(JSON.parse(JSON.stringify(state))),q);
   assert.deepEqual(Object.keys(q).sort(),['choices','en','id','ko','level','say','skill']);
   assert.ok(q.say&&q.ko&&q.en&&q.say.length<=160&&q.en.length<=160);
   assert.equal(q.choices.length,q.skill==='speaking'?0:3);
   assert.equal(new Set(q.choices).size,q.choices.length);
   assert.ok(!ids.has(q.id));ids.add(q.id);visited.add(q.id);
   if(q.skill==='reading')assert.ok(!q.say.includes(q.en.split('.')[0]));
   assert.equal(advancePlacement(state,placementExample(state),{mode:'voice'}).trials.at(-1).outcome,'correct');
   state=answerAt(state,level);
  }
  assert.equal(placementItem(state),null);
  assert.equal(placementExample(state),null);
  assert.equal(advancePlacement(state,'extra'),state);
 }
 assert.equal(visited.size,50);
});

test('five simulated ability profiles route correctly, including a child who has not begun reading',()=>{
 for(let level=0;level<=4;level++){
  const report=journey(s=>answerAt(s,level));
  assert.equal(report.level,level);
  for(const skill of Object.keys(report.skills))assert.equal(report.skills[skill],level);
 }
 const uneven=journey((s,q)=>['reading','phonics'].includes(q.skill)
  ?advancePlacement(s,'',{mode:'skip'}):answerAt(s,3));
 assert.equal(uneven.level,3);
 assert.deepEqual(uneven.unassessed,['phonics','reading']);
 assert.equal(uneven.skills.speaking,3);
 assert.equal(uneven.confidence,'medium');
});

test('no false high placement from aided guesses, abstention, or non-verbal runs',()=>{
 const assisted=journey(s=>advancePlacement(s,placementExample(s),{mode:'voice',helped:true}));
 assert.equal(assisted.level,0);assert.equal(assisted.confidence,'low');
 assert.equal(assisted.evidence.vocab.helped,3);assert.equal(assisted.unassessed.length,5);
 const skipped=journey(s=>advancePlacement(s,'',{mode:'skip'}));
 assert.ok(skipped.provisional);assert.equal(skipped.unassessed.length,5);
 const typed=journey(s=>answerAt(s,4,'text'));
 assert.equal(typed.confidence,'medium');assert.equal(typed.evidence.speaking.voice,0);
 assert.equal(journey(s=>answerAt(s,4)).confidence,'high');
 const silent=journey((s,q)=>q.skill==='speaking'?advancePlacement(s,null,{mode:'skip'}):answerAt(s,4));
 assert.ok(silent.level<=2);assert.equal(silent.focus,'speaking');assert.equal(silent.confidence,'low');
});

test('distinguish a short utterance from a complete sentence without guessing pronunciation',()=>{
 let s=startPlacement({seed:42});
 while(placementItem(s).skill!=='speaking')s=answerAt(s,4);
 const animal=placementExample(s);
 for(const word of [animal,"It's a "+animal+'!',animal==='cat'?'kitty':'puppy']){
  assert.equal(advancePlacement(s,word,{mode:'voice'}).trials.at(-1).outcome,'correct');
 }
 for(const word of ['cat or dog','cat and dog','Not a '+animal,'택시', 'My name is '+animal]){
  assert.equal(advancePlacement(s,word,{mode:'voice'}).trials.at(-1).outcome,'unclear');
 }
 s=answerAt(s,4);
 while(placementItem(s).skill!=='speaking')s=answerAt(s,4);
 assert.equal(advancePlacement(s,placementExample(s).split(' ').pop()).trials.at(-1).outcome,'partial');
 s=answerAt(s,4);
 while(placementItem(s).skill!=='speaking')s=answerAt(s,4);
 const snacks=placementExample(s).includes('milk')?'milk and biscuits':'a banana and toast';
 for(const request of ['Can we get '+snacks+'?', 'I’d like '+snacks, snacks+', please.']){
  assert.equal(advancePlacement(s,request,{mode:'voice'}).trials.at(-1).outcome,'correct');
 }
 assert.equal(advancePlacement(s,'I like '+snacks).trials.at(-1).outcome,'partial');
});

test('ASR noise is unscored, does not lower the next listening item, and leaves no transcript',()=>{
 const s=startPlacement({seed:42}),q=placementItem(s),key=placementExample(s);
 for(const [answer,extra] of [[key,{unclear:true}],['',{}],['...!!!',{}],['كلب',{}],['สุนัข',{}],['전화번호는 01012345678',{}],['I can hear someone in the cafe',{}]]){
  let a=advancePlacement(s,answer,{mode:'voice',...extra});
  assert.equal(a.trials[0].outcome,'unclear');
  if(answer)assert.ok(!JSON.stringify(a).includes(answer));
  while(placementItem(a).skill!=='listening')a=answerAt(a,4);
  assert.equal(placementItem(a).level,q.level);
  assert.notEqual(placementItem(a).id,q.id);
 }
 const i=q.choices.indexOf(key);
 for(const [answer,mode] of [[i,'choice'],[key,'choice'],[String(i+1),'voice'],[['첫 번째','두 번째','세 번째'][i],'voice'],[q.say.includes('dog')?'강아지':'바나나','text']]){
  assert.equal(advancePlacement(s,answer,{mode}).trials[0].outcome,'correct');
 }
});

test('one fixed button cannot earn an advanced score in 3000 full journeys',()=>{
 const levels=[0,0,0,0,0];
 for(let seed=0;seed<1000;seed++)for(let button=0;button<3;button++){
  let state=startPlacement({seed});
  for(let turn=0;turn<15;turn++){
   const q=placementItem(state);
   state=advancePlacement(state,q.choices[button],{mode:q.choices.length?'choice':'skip'});
  }
  const report=placementResult(state);
  levels[report.level]++;
  assert.equal(report.confidence,'low');
  assert.ok(Object.values(report.skills).every(x=>x<=1));
 }
 assert.equal(levels[0]+levels[1],3000);
});

test('a supported answer and an unsupported one remain different after a serialized resume',()=>{
 const [helped,unsupported]=[true,false].map(helped=>{
  const initial=startPlacement({seed:14});
  return JSON.parse(JSON.stringify(advancePlacement(initial,placementExample(initial),{mode:'choice',helped})));
 });
 assert.equal(helped.trials[0].outcome,'helped');
 assert.equal(helped.trials[0].aidedCorrect,true);
 assert.equal(unsupported.trials[0].outcome,'correct');
 const wrong=journey((s,q)=>advancePlacement(s,q.choices.find(c=>c!==placementExample(s)),{mode:q.choices.length?'choice':'skip',helped:true}));
 assert.equal(wrong.evidence.vocab.helped,3);
 assert.equal(wrong.evidence.vocab.aidedCorrect,0);
});

test('a mid-test audio failure receives an alternate item at the same difficulty',()=>{
 let s=startPlacement({seed:44});
 for(let i=0;i<5;i++)s=answerAt(s,4);
 const first=placementItem(s);
 assert.equal(first.level,3);
 s=advancePlacement(s,'',{mode:'voice',uncertain:true});
 for(let i=0;i<4;i++)s=answerAt(s,4);
 const second=placementItem(s);
 assert.equal(second.skill,first.skill);
 assert.equal(second.level,3);
 assert.notEqual(second.id,first.id);
 assert.equal(s.trials[5].outcome,'unclear');
});

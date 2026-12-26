import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spokenCard} from '../public/spoken-card.js';
import {startPlacement,placementExample,advancePlacement,placementItem} from '../public/placement.js';
import {nextPractice,recordPractice} from '../public/practice.js';
import {books} from '../public/readers.js';
import {sceneCard,sceneTurn} from '../tutor.mjs';
import {card} from '../english.mjs';

function spoken(unit){
 const before=JSON.stringify(unit);
 const text=spokenCard(unit);
 assert.equal(JSON.stringify(unit),before);
 assert.ok(text&&text.length<=160,text);
 assert.doesNotMatch(text,/[\p{Extended_Pictographic}\u200d\ufe0f_+\/]|\.\.|버튼|눌러|클릭/gu);
 return text;
}
function inOrder(text,options){
 let rest=text.toLowerCase();
 for(const option of options){
  const i=rest.indexOf(option.toLowerCase());
  assert.notEqual(i,-1,text+' / '+options.join(' '));
  rest=rest.slice(i+option.length);
 }
}

test('all 50 placement prompts allow speech without reading out the hidden passage or picture labels',()=>{
 const visited=new Set();
 for(let seed=0;seed<20;seed++)for(const level of [0,2,4]){
  let exam=startPlacement({seed});
  while(placementItem(exam)){
   const u=card({exam},{kind:'test'});
   const text=spoken(u);
   visited.add(u.id);
   assert.ok(text.includes(u.say),u.id);
   assert.equal(text.split(u.say).length,2);
   if(u.skill==='reading'){
    assert.ok(!text.includes(u.en.split('.')[0]));
    assert.match(text,/번호|number/);
   }
   if(u.skill==='listening')assert.match(text,/번호|number/);
   if(u.skill==='vocab')assert.ok(text.endsWith(u.say));
   if(u.skill==='phonics'&&u.level>=2){
    const choices=u.level===4?u.choices:u.choices.map(option=>[...option].join(' '));
    inOrder(text.split(u.say)[1],choices);
   }
   // Only the simulation knows the example answer. SpokenCard gets the public unit.
   const key=placementExample(exam);
   const wrong=u.choices.find(c=>c!==key)||key.split(' ').pop();
   const answer=u.level<=level?key:u.skill==='speaking'&&level===0?'skip':wrong;
   exam=advancePlacement(exam,answer,{mode:u.choices.length?'choice':'voice'});
  }
 }
 assert.equal(visited.size,50);
});

test('first listening directions explain how to answer by number without giving an example answer',()=>{
 const u=card({exam:startPlacement({seed:1})},{kind:'test'});
 const prompt=spoken({...u,answer:'secret',hint:'secret',notice:'secret',help:true});
 assert.match(prompt,/왼쪽부터 1번, 2번, 3번/);
 assert.ok(prompt.endsWith(u.say));
 assert.doesNotMatch(prompt,/secret/);
});

test('fresh and review cards read spoken choices in order, model a blank, and avoid repeating phonics options',()=>{
 const seen=new Set();
 for(const mode of ['vocab','phonics'])for(let level=0;level<5;level++){
  let p={level,review:{}};
  for(let turn=0;turn<100;turn++){
   const fresh=nextPractice(p,mode,turn);
   if(seen.has(fresh.id))break;
   seen.add(fresh.id);
   p=recordPractice(p,fresh,true,turn);
   const later=nextPractice(recordPractice({level,review:{}},fresh,true,turn),mode,86_400_000+turn);
   for(const item of [fresh,later])for(const help of [false,true]){
    const u=card(p,{kind:mode,item,help});
    const text=spoken(u);
    if(mode==='phonics'){
     assert.ok(text.endsWith(u.say));
     assert.equal(text.split(u.say).length,2);
    }else if(item.format==='listen'){
     assert.ok(text.includes(u.say));
     if(!help)assert.match(text,/번호/);
    }else{
     inOrder(text,u.choices);
     if(u.en.includes('___'))assert.match(text,/\bblank\b/);
    }
   }
   const review=spoken({kind:'feedback',say:fresh.example,won:true,followUp:fresh.followUp});
   assert.ok(review.endsWith(fresh.followUp));
   assert.equal(review.split(fresh.followUp).length,2);
  }
 }
 assert.equal(seen.size,136);
});

test('a story page is verbatim, its meaning is on demand, and the quiz leads straight into a spoken follow-up',()=>{
 for(const b of books){
  for(const [index,page] of b.pages.entries()){
   const unit=card({},{kind:'read',id:b.id,index});
   assert.equal(spoken(unit),page.en);
   assert.equal(spoken({...unit,help:true}),page.ko);
  }
  const quiz=card({},{kind:'check',id:b.id,index:b.pages.length-1,options:[...b.choices].reverse()});
  const question=spoken(quiz);
  assert.ok(question.startsWith(b.question));
  inOrder(question.slice(b.question.length),quiz.choices);
  const follow=spoken({kind:'feedback',mode:'read',say:b.answer,followUp:b.followUp,won:false});
  assert.ok(follow.endsWith(b.followUp));
  assert.doesNotMatch(follow,/Yes!|Correct!/);
 }
});

test('role play supplies both valid replies even when buttons are hidden and ends with an open question',()=>{
 for(const level of [0,2,4])for(let scene=0;scene<4;scene++){
  let state={scene,index:0};
  for(let i=0;i<3;i++){
   const unit=sceneCard(state,level);
   const pair=unit.hint.split(' / ');
   const text=spoken(unit);
   inOrder(text,pair);
   assert.equal((text.match(/\bor\b/gi)||[]).length,1);
   state=sceneTurn(state,pair[i%2]);
  }
  const end=sceneCard(state,level);
  assert.equal(end.final,true);
  assert.equal(spoken(end),end.en);
  assert.match(end.en,/\?$/);
 }
});

test('safety advice is understandable in Korean, with no new activity or leaked metadata',()=>{
 const care={kind:'care',en:'Tell a trusted grown-up now.',ko:'곁에 있는 어른에게 말해 줘.',stop:true};
 assert.equal(spoken(care),care.ko+' '+care.en);
 for(const unit of [null,{},...['hub','shelf','report'].map(kind=>({kind,en:'secret'}))])assert.equal(spokenCard(unit),'');
});

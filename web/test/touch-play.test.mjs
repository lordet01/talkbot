import test from 'node:test';
import assert from 'node:assert/strict';
import {pictureWords,followUp} from '../public/worksheet.js';
import {landingTurn,landingLine,vocabulary} from '../public/landing.js';
import {beginTouch,replayTouch,reviewTouch,reviewCard,chooseTouch,playOpportunity,playRequest,playWord,touchView} from '../public/touch-play.js';

test('only a supported word after a real conversational introduction can lead to a pause',()=>{
 const plan=(stage,topic='dog',turns=4,last='')=>playOpportunity({stage,topic},turns,last);
 assert.equal(plan('word','dog',3),null);
 assert.equal(plan('word','dog',10,'dog'),null);
 assert.equal(plan('phrase','bunny',9,'rabbit'),null);
 assert.equal(plan('phrase','unknown'),null);
 for(const stage of ['watch','start','called','wordAgain','chat','play','rest','restHello','quiet','invite','notice','easy','checkPlay','who','dislike','listen','bookAnimal','checkWag'])
  assert.equal(plan(stage),null);
 assert.deepEqual(plan('word'),{word:'dog',wait:7600});
 assert.deepEqual(plan('practised','bunny'),{word:'rabbit',wait:3200});
 assert.equal(playWord('bunny'),'rabbit');
 assert.equal(playWord('made up'),undefined);
 const bunny=beginTouch('bunny');
 assert.equal(bunny.target.word,'rabbit');
 assert.equal(chooseTouch(bunny,bunny.options.indexOf(bunny.target)).label,'bunny');
 for(const text of ['손으로 놀자','그림자 놀이 하자!','토키야, 터치 놀이 해 줘.','그림 짝 맞추기 할래'])assert.ok(playRequest(text));
 for(const text of ['그냥 이야기하자','놀이 싫어','그림자 놀이 안 할래','그림자 놀이 말고','그림책 읽어 줘','손으로 놀자고 말했어','그만'])assert.ok(!playRequest(text));
});

test('all workbook words have one target, reversible hints, a stable memory position, and a terminal state',()=>{
 assert.equal(beginTouch('unknown'),null);
 assert.equal(new Set(pictureWords.map(c=>c.word)).size,28);
 for(const {word} of pictureWords)for(const value of [0,.2,.5,.91,.99999]){
  const rng=()=>value;
  let game=beginTouch(word,rng);
  assert.ok(followUp(game.target.word,1));
  for(const stage of [0,1,2,3]){
   assert.equal(game.stage,stage);
   assert.equal(new Set(game.options).size,3);
   assert.equal(game.target.word,word);
   const i=game.options.indexOf(game.target);
   assert.ok(i>=0);
   assert.equal(chooseTouch(game,-1,rng),game);
   if(stage===2){
    const hidden=chooseTouch(game,'hide',rng);
    assert.deepEqual(hidden.options,game.options);
    assert.equal(chooseTouch(game,'0',rng).stage,3);
    game=hidden;continue;
   }
   const wrong=(i+1)%3;
   game=chooseTouch(game,wrong,rng);
   assert.equal(game.stage,stage);
   assert.equal(game.hint,false,'a first miss does not solve the game');
   assert.deepEqual(game.misses,[wrong]);
   assert.equal(chooseTouch(game,wrong,rng),game);
   const next=chooseTouch(game,i,rng);
   assert.equal(next.stage,stage+1);
   if(stage<2)assert.notEqual(next.options.indexOf(next.target),i);
   game=next;
  }
  assert.equal(game.stage,4);
  for(const action of ['0','1','2','hint','hide','again'])assert.equal(chooseTouch(game,action,rng),game);
 }
});

test('face-down memory cards do not leak the answer and hints do not issue speech or choices',()=>{
 const game=beginTouch('train');
 const view=g=>touchView(g,{btn:(name,text,cls,attrs)=>`<button data-do="${name}" class="${cls}" ${attrs}>${text}</button>`,esc:s=>s,sticker:()=>'*',icon:()=>'',serial:10});
 const hint=chooseTouch(game,'hint');
 assert.equal(hint.stage,0);assert.equal(hint.misses.length,0);
 assert.match(view(hint),/기차/);
 const hidden=view({...game,stage:3});
 assert.equal(hidden.match(/touch-back/g).length,3);
 assert.doesNotMatch(hidden,/기차|data-do="(?:voice|sample|play|hint)"/);
});

test('all 28 workbook pictures can follow an explicit Korean question, with or without a particle',()=>{
 const line={...landingLine(),lang:1};
 for(const {ko,word} of pictureWords){
  for(const particle of ['',(ko.charCodeAt(ko.length-1)-44032)%28?'은':'는']){
   const text=ko+particle+' 영어로 뭐야?';
   const response=landingTurn(line,text,null);
   assert.equal(playOpportunity(response?.line?.landing,4,'')?.word,word,text);
   assert.ok(!response.credit);
  }
  assert.deepEqual(playRequest(ko+' 그림 놀이 하자'),{word,route:'classic'});
 }
 assert.equal(vocabulary('우리 뭐 해?'),undefined);
 assert.equal(playRequest('딸기 그림자 놀이 하자').route,'shadow');
 assert.equal(playRequest('짝꿍 찾기').route,'pair');
 assert.equal(playRequest('돋보기 놀이 하자').route,'zoom');
 for(const decline of ['그림 놀이 안 해','안 할래','해 보지 말자','안녕','그림책 보자','딸기 놀이 싫어'])assert.equal(playRequest(decline),null);
});

test('pair requires two distinct taps, zoom retains the label, manual peek cannot submit a response',()=>{
 const rng=()=>.42;
 for(const {word} of pictureWords)for(const route of ['pair','zoom','shadow','classic']){
  let game=beginTouch(word,rng,route);
  for(let round=0;round<2;round++){
   for(let stage=0;stage<2;stage++){
    assert.equal(game.stage,stage);
    assert.equal(game.label,word);
    const ids=game.options.flatMap((c,i)=>c===game.target?[i]:[]);
    assert.equal(ids.length,game.mode==='pair'?2:1);
    if(game.mode==='pair'){
     game=chooseTouch(game,ids[0],rng);
     assert.equal(game.stage,stage);
     assert.equal(chooseTouch(game,ids[0],rng),game);
    }
    game=chooseTouch(game,ids.at(-1),rng);
    assert.equal(game.stage,stage+1);
   }
   const original=game.options;
   const index=game.options.indexOf(game.target);
   game=chooseTouch(game,'hide',rng);
   game=chooseTouch(game,(index+2)%3,rng);
   game=chooseTouch(game,'peek',rng);
   assert.equal(chooseTouch(game,index,rng),game);
   game=chooseTouch(game,'peek',rng);
   assert.equal(game.options,original);
   assert.equal(game.misses.length,1);
   game=chooseTouch(game,index,rng);
   assert.equal(game.stage,4);
   assert.equal(!!game.replay,round===1);
   game=replayTouch(game,rng);
   assert.equal(game.label,word);
   assert.ok(game.preview);
  }
 }
});

test('a past sticker can start a local uncredited review, only at the end of the set',()=>{
 const start=beginTouch('bunny');
 const done={...start,stage:4};
 const album=['rabbit','sun','star'];
 assert.equal(reviewTouch(start,album),start);
 assert.equal(reviewCard(done,['rabbit']),null);
 assert.equal(reviewCard(done,['other']),null);
 const review=reviewTouch(done,album);
 assert.equal(review.target.word,'sun');
 assert.ok(review.replay&&review.preview);
 assert.equal(reviewCard({...review,stage:4},album).word,'star');
 assert.equal(reviewCard({...beginTouch('star'),stage:4},album).word,'rabbit');
});

test('preschool pacing needs an English model, gives time to speak and never repeats a board',()=>{
 const plan=(stage,age=5,count=3,previous='')=>playOpportunity({stage,topic:'dog'},count,previous,age);
 for(const stage of ['start','meet','called','notice','invite','rest','easy','quiet'])assert.equal(plan(stage),null);
 assert.equal(plan('word',5,2),null);
 assert.equal(plan('word',7),null);
 assert.equal(plan('word',null),null);
 assert.equal(plan('phrase',5,10,'dog'),null);
 assert.deepEqual(plan('word'),{word:'dog',wait:4500});
 assert.deepEqual(plan('phrase'),{word:'dog',wait:3200});
});

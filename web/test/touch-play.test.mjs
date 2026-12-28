import test from 'node:test';
import assert from 'node:assert/strict';
import {pictureWords,followUp} from '../public/worksheet.js';
import {beginTouch,chooseTouch,playOpportunity,playRequest,playWord,touchView} from '../public/touch-play.js';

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
   assert.ok(game.hint);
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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games,gameIds,beginGame,gameView,gameInput,gameChoose,chooseGame,gameRequest,interestFromText} from '../public/picnic-games.js';
test('twelve different games have clear, unique and answerable steps',()=>{
 assert.equal(games.length,12);assert.equal(new Set(gameIds).size,12);
 for(const g of games){
  let state=beginGame(g.id),count=0;
  while(state){
   const view=gameView(state);
   assert.ok(view.prompt&&view.help&&view.options.length>=1,g.id);
   assert.equal(new Set(view.options.map(o=>o.en)).size,view.options.length,g.id);
   assert.ok(view.options.every(o=>o.icon&&o.ko&&o.en&&o.aliases.length));
   if(view.correct)assert.equal(view.options.filter(o=>o.en===view.correct).length,1);
   const i=view.correct?view.options.findIndex(o=>o.en===view.correct):0;
   const next=gameInput(state,view.options[i].en);
   assert.ok(['next','done'].includes(next.kind),g.id);
   count++;
   if(next.kind==='done'){assert.equal(next.id,g.id);assert.equal(next.word,g.word);break}
   state=next.state;
  }
  assert.equal(count,g.steps.length,g.id);
 }
});
test('unclear input never auto-answers and instructions remain reversible',()=>{
 const s=beginGame('animal');
 assert.equal(gameInput(s,'무슨 말?').kind,'unknown');
 assert.equal(gameInput(s,'잠깐만').kind,'pause');
 assert.equal(gameInput(s,'도와줘').kind,'hint');
 assert.equal(gameInput(s,'그만할래').kind,'leave');
 const wrong=gameInput(s,'cat');
 assert.equal(wrong.kind,'retry');
 assert.equal(gameInput(wrong.state,'cat').kind,'show');
 assert.equal(gameInput(s,'강아지').kind,'done');
 assert.equal(gameInput(s,'강아지요').kind,'done');
 assert.equal(gameInput(s,'나는 강아지가 좋아').kind,'done');
 assert.equal(gameInput(s,'I like dogs').kind,'done');
 assert.equal(gameInput(s,'고양이 말고 강아지').kind,'unknown');
 assert.equal(gameChoose(s,40).kind,'unknown');
});
test('fixed interests are explicit, limited and do not contain raw speech',()=>{
 assert.equal(interestFromText('나는 공룡이 좋아'), 'animals');
 assert.equal(interestFromText('I like dinosaurs'),'animals');
 assert.equal(interestFromText('공룡이 좋아?'),null);
 assert.equal(interestFromText('I like trains'), 'vehicles');
 assert.equal(interestFromText('나는 공룡이 싫어'),null);
 assert.equal(interestFromText('기차랑 강아지가 좋아'),null);
 assert.equal(interestFromText('기차는 뭐야?'),null);
 assert.equal(interestFromText('공룡 좋아, 전화번호 123456'), null);
 assert.equal(chooseGame(0,'animals'),'basket');
 assert.equal(games.find(g=>g.id===chooseGame(3,'animals')).topic,'animals');
 assert.equal(gameRequest('토키야 숨바꼭질 하자'),'hide');
 assert.equal(gameRequest('내일 공룡 놀이 갈까'),null);
});

test('review uses the last supported learning word, with a sensible fallback',()=>{
 const s=beginGame('review','dog');
 assert.match(gameView(s).prompt,/dog/);
 assert.equal(gameInput(s,'dog').kind,'done');
 assert.match(gameView(beginGame('review')).prompt,/Apple/);
 assert.match(gameView(beginGame('review','untrusted')).prompt,/Apple/);
});

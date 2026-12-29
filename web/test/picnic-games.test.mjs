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
test('repeating a picture label respects its position and a lost ordinal needs an exact name',()=>{
 const s=beginGame('toy');
 assert.deepEqual(gameInput(s,'첫 번째 기차'),gameChoose(s,0));
 assert.deepEqual(gameInput(s,'두 번째 곰 인형이요'),gameChoose(s,1));
 assert.deepEqual(gameInput(s,'1번 train'),gameChoose(s,0));
 for(const text of ['어 번째 기차.','처 번째 기차','번째 기차요']){
  assert.deepEqual(gameInput(s,text),{...gameChoose(s,0),assisted:true},text);
 }
 assert.equal(gameInput(s,'어 번째 곰 인형').kind,'retry');
 for(const text of ['두 번째 기차','1번 곰 인형','어 번째','어 번째 곰','기차 말고 곰 인형','첫 번째 기차 아니야','첫 번째 기차 두 번째 곰 인형']){
  assert.equal(gameInput(s,text).kind,'unknown',text);
 }
 assert.equal(gameInput(beginGame('animal'),'어 번째 강아지').assisted,true);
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

test('deferring a home search never completes the game, by voice, ordinal or tap',()=>{
 const home=beginGame('home');
 for(const answer of ['나중에','두 번째','아직 못 찾았어','못 찾았어요','아니','no','not yet','later','second'])
  assert.equal(gameInput(home,answer).kind,'leave',answer);
 assert.equal(gameChoose(home,1).kind,'leave');
 assert.equal(gameInput(home,'찾았어요').kind,'done');
 assert.equal(gameInput(home,'I found it!').kind,'done');
});

test('the spoken review introduction fits non-fruit words and the prompt names the actual target',()=>{
 for(const word of ['train','dog','cat','umbrella','red','sun','happy']){
  const view=gameView(beginGame('review',word));
  assert.doesNotMatch(view.intro,/과일/);
  assert.ok(view.prompt.includes(word));
  assert.equal(gameInput(beginGame('review',word),word).kind,'done');
 }
});

test('interests require a positive statement about the topic itself',()=>{
 for(const text of ['I like cartoons','I like training','I love playing cards','I like catching balls','I like scarves','I like hot dogs','Do I like cats','I don’t like trains','I dislike cats','I like dogs and trains','강아지가 안 좋아','강아지가 좋아요?'])
  assert.equal(interestFromText(text),null,text);
 for(const [text,topic] of [['I like cars.','vehicles'],['I like buses','vehicles'],['I LOVE cats','animals'],['I like strawberries','food'],['My favorite color is blue','colors'],['공룡이 좋아요','animals']])
  assert.equal(interestFromText(text),topic,text);
});

test('spoken game titles and invitations both work, without matching unrelated speech',()=>{
 for(const game of games){
  assert.equal(gameRequest(game.title),game.id,game.title);
  assert.equal(gameRequest('토키야, '+game.title+' 하자!'),game.id,game.title);
 }
 assert.equal(gameRequest('숨바꼭질 놀이 하자'),'hide');
 assert.equal(gameRequest('소풍 바구니 놀이 하자'),'basket');
 assert.equal(gameRequest('어제 소풍 바구니 놀이 했어'),null);
});

test('speaking each printed option matches tapping it, including polite Korean and short sentences',()=>{
 for(const game of games)for(const [step,question] of game.steps.entries()){
  const state={...beginGame(game.id),step};
  for(const [i,option] of question.options.entries()){
   const tap=gameChoose(state,i);
   for(const text of [option.ko,option.en,option.ko+'요'])
    assert.deepEqual(gameInput(state,text),tap,game.id+' '+text);
  }
 }
 assert.equal(gameInput(beginGame('animal'),"It's a dog!").kind,'done');
 assert.equal(gameInput(beginGame('animal'),"It's not a dog.").kind,'unknown');
 assert.equal(gameInput(beginGame('hide'),'It is under the tree.').kind,'done');
});

test('scene order, alternative activities and optional help respect child choice',async()=>{
 const {sceneGame,gamePrompt}=await import('../public/picnic-games.js');
 const covered=new Set();
 for(let complete=0;complete<6;complete++){
  const ids=[0,1,2].map(within=>sceneGame({complete,within}));
  assert.equal(new Set(ids).size,3);
  for(const id of ids)covered.add(id);
 }
 assert.equal(covered.size,12);
 const s=beginGame('basket'),v=gameView(s);
 assert.match(gamePrompt(v,0),/첫 번째/);
 assert.doesNotMatch(gamePrompt(v,3),/첫 번째/);
 assert.equal(gameInput(s,'다른 거').kind,'alternative');
 assert.equal(gameInput(s,'잘 안 들려').kind,'unknown');
 const b=gameInput(s,'banana').state;
 assert.match(gameView(b).prompt,/I want a banana/);
 assert.equal(gameInput(b,'I want a banana').learned,'banana');
 const shop=gameInput(beginGame('shop'),'사과').state;
 assert.equal(gameInput(shop,'Apple, please.').learned,'apple');
 assert.equal(gameInput(beginGame('clothes'),'우산').kind,'next');
 assert.equal(gameInput(beginGame('color'),'파란색').kind,'retry');
 assert.equal(gameInput(beginGame('hide'),'next to the box').kind,'retry');
});

test('the current game owns the answer and leftover prompts do not create a new activity',()=>{
 assert.equal(gameRequest('토끼의 가게 하자'), 'shop');
 assert.equal(gameRequest('소풍 타구니 하자'), 'basket');
 assert.equal(gameRequest('소풍 바구니 안 할래'), null);
 assert.equal(gameRequest('토끼의 가게에서 놀았어'), null);
 const hat=gameInput(beginGame('clothes'),'우산').state;
 assert.equal(gameInput(hat,'모자').learned,'hat');
 assert.equal(gameInput(hat,'모자').kind,'done');
 assert.equal(gameInput(hat,'모자 싫어').kind,'unknown');
 assert.equal(gameInput(hat,'다음에 할래').kind,'leave');
 assert.equal(gameInput(hat,'다른 거 할래').kind,'alternative');
 assert.equal(gameInput(hat,'토키야 뭐 하고 놀까').kind,'alternative');
 assert.equal(gameInput(beginGame('home'),'안 보여').kind,'leave');
});

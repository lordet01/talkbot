import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {bounces,ideaRequest} from '../public/play-ideas.js';
import {firstPlay,landingLine,landingTurn,openingHint} from '../public/landing.js';
import {playOpportunity} from '../public/touch-play.js';

const openings=[
 '안녕','안뇽 토키야','Hello','토키야','우와 토끼야','나 왔어','부끄러워','쑥스러워',
 '음...','그냥','저기','응','어','웅','뭐','뭐야','모르게써','오늘 뭐 해','심시매',
 '뭐가 재미있어','무슨 얘기 할까','어떤 주제로 얘기할까','무슨 주제를 이야기할까',
 '너가 이야기해 줘','선생님 뭐 해요','뭐 하고 놀지 모르겠어','무슨 얘기 할지 모르겠어',
 '그냥 아무거나','뭐하지','오늘은 뭘 할까','아무 생각 없어','할 말이 없어','재미있는 거 없어요',
 '뭐가 재밌을까','그냥 몰라','나도 잘 모르겠어'
];

test('preschool openings can be led with small acknowledgements and no invented answer or credit',async()=>{
 for(const opening of openings)for(const turns of [0,10])for(const ack of ['웅','네','좋아']){
  const s=begin({welcome:true,turns});
  let offer,prior=view(s).text,model=false;
  const label=[turns,opening,ack].join(' / ');
  for(let i=0;i<6&&!offer;i++){
   const result=await turn(s,i===0?opening:ack,async()=>{model=true;return {text:'넌 뭐 하고 싶어?'}});
   const {text,landing}=view(s);
   assert.ok(!model&&!result.count&&!bounces(text),label+' '+text);
   assert.notEqual(text,prior,label);
   if(!i)assert.doesNotMatch(text,/[a-z]|레벨|정답|소풍/i,label);
   prior=text;
   offer=playOpportunity(landing,i+1,'',5);
   if(offer)assert.ok(i>=2&&offer.wait>=3200);
  }
  assert.ok(offer,label);
 }
});

test('uncertain children get one example while requests to wait stay quiet',async()=>{
 const groups=[
  [['어..음 몰라','그냥 모르겠어','뭐부터 해야 돼요','먼저 해 주세요','토키가 해줘','몰라여','음 잘 모르겠어','뭐 말해','나 게임할 줄 몰라','어떻게 놀아','무슨 말을 할까','뭐라고 얘기해야 돼','할 줄 몰라','나는 잘 모르겠는데'],/토끼 귀.*쫑긋/],
  [['선생님이 먼저 말해 주세요','말해 봐','어떤 이야기부터 해볼까','아무 말이나 해 봐'],/기차 이야기.*폭폭/],
  [['어 뭐지','뭐야 이거','뭐 하는 거야'],/선생님.*먼저/],
  [['나 할 게 없어','난 아무거나 좋아','뭘 하면 좋을까','뭐할깡','뭐가 있어','우리 뭐로 놀까','뭐 할 건데요','뭐 하고 노는 거야','뭔가 재밌는 거 해 줘','토끼야 머 하까','나 심시매','뭐 하고 놀아','뭐할래','재밌게 해줘','토키 선생님 놀아주세요','우리도 놀자','모 하구 노까','나랑 놀아','재미있는 거 하자','아무거나 해 줘'],/기차.*칙칙.*폭폭/],
  [['저기요 안녕하세요'],/안녕.*선생님/],
  [['선생님은 뭘 좋아해?'],/그림책/],
  [['그냥 듣고 싶어'],/편하게 들어/],
  [['하고 싶은 게 없어','지금은 안 하고 싶어','잠깐 기다려','오늘은 졸려'],/말하고 싶을 때/]
 ];
 for(const [inputs,pattern] of groups)for(const text of inputs){
  const s=begin({welcome:true});
  let model=false;
  const result=await turn(s,text,async()=>{model=true;return {text:'뭐 할까?'}});
  assert.ok(!model&&!result.count,text);
  assert.match(view(s).text,pattern,text);
  assert.doesNotMatch(view(s).text,/[?？]/,text);
 }
 for(const text of ['지금은 안 하고 싶어','잠깐 기다려','졸려']){
  const s=begin({welcome:true});
  for(const child of ['뭐 하까','응',text])await turn(s,child);
  assert.equal(view(s).landing.stage,'quiet');
  assert.equal(playOpportunity(view(s).landing,3,'',5),null);
 }
});

test('the gesture matches the tutor and the single initial cue has no test or choice',()=>{
 for(let buddy=0;buddy<6;buddy++)for(const stage of ['start','returning']){
  const line={...landingLine(stage,'hello',buddy),buddy,lang:1};
  assert.match(firstPlay(stage,buddy),buddy===5?/토끼 귀/:/짝/);
  assert.doesNotMatch(openingHint(line),/[?？]|영어|골라|퀴즈/);
  const response=landingTurn(line,buddy===5?'까꿍':'짝짝');
  assert.equal(response.line.landing.stage,'offerWord');
  assert.equal(response.credit,false);
 }
});

test('a story has a part to play, accepts imperfect sounds and stops on a refusal',async()=>{
 const s=begin({welcome:true});
 for(const [cue,pattern] of [['오늘은 어떤 주제로 이야기할까?',/기차.*폭폭/],['칙칙 포포',/기차.*영어/],['하기 시러',/알겠어/]]){
  const result=await turn(s,cue);
  assert.match(view(s).text,pattern);
  assert.ok(!result.count);
 }
 assert.equal(view(s).landing.stage,'rest');
 assert.equal(playOpportunity(view(s).landing,6,'',5),null);
 for(const t of ['무슨 얘기할까를 영어로 뭐라 해','오늘은 뭐 해 먹을까','그냥 이야기만 할래','친구가 심심하대','이야기 말고 쉬자','나 아파'])
  assert.equal(ideaRequest(t),null,t);
 for(const [stage,turns,age,last] of [['played',2,5,''],['played',4,8,''],['played',4,5,'train'],['rest',4,5,''],['watch',4,5,'']])
  assert.equal(playOpportunity({stage,topic:'train'},turns,last,age),null);
});

test('uncertain onsets are distinct from legitimate new topics and never teach or grade',async()=>{
 const {uncertainBeginning}=await import('../public/speech-gate.js');
 const {modelCurrentPlay}=await import('../public/landing.js');
 const unsure=(transcript,...probs)=>uncertainBeginning({transcript,logprobs:probs.map(logprob=>({logprob}))});
 assert.ok(unsure('바구나도 했어.',-1.068,-.24,-2.726,-.102,-.055,0,-.02));
 assert.ok(unsure('핑크야',-1.665,-.008,-.109));
 assert.ok(unsure('보라색이야',-1.12,-1.01,-.01,0));
 assert.equal(unsure('핑크야',-.05,-.04,-.01),false);
 assert.equal(unsure('나는 오늘 집에서 기차를 그렸어',-3),false);
 assert.equal(unsure('다른 얘기'),false);
 assert.equal(unsure('Hi, dog!',-3),false);
 assert.equal(uncertainBeginning({transcript:'아이스크림',logprobs:[{token:'.',logprob:-5}]}),false);
 for(const stage of ['start','returning','notice','idea','demo','invite','offerWord','gesture']){
  const lesson=modelCurrentPlay({landing:{stage,topic:'bunny'},buddy:5});
  assert.match(lesson.text,/토끼|귀/);
  assert.doesNotMatch(lesson.text,/[?？a-z]|채점|영어/);
 }
 for(const stage of ['chat','rest','easy','quiet','watch','word','phrase','listeningOnly'])
  assert.equal(modelCurrentPlay({landing:{stage,topic:'dog'}}),null);
 const s=begin({welcome:true});
 await turn(s,'까꿍, 나도 해써');
 assert.equal(view(s).landing.stage,'offerWord');
});

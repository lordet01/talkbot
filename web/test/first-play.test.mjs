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

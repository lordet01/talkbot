import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {guideFor,renderGuide} from '../public/guide.js';
import {landingLine,landingTurn,openingHint} from '../public/landing.js';
import {lessonEvent} from '../english.mjs';
import {studyScreen} from '../public/study.js';
import {spokenCard} from '../public/spoken-card.js';
import {spokenHelp} from '../public/spoken-help.js';
import {sessionFor} from '../realtime.mjs';

function scenario(){
 const state=begin({welcome:true});
 const talk=async text=>{
  const result=await turn(state,text);
  return {...view(state),...result};
 };
 return {state,talk};
}

test('a correction, a bare animal and an explicit tutor switch are different requests',async()=>{
 const {talk}=scenario();
 assert.equal((await talk('강아지')).buddy,5);
 const change=await talk('아니 강아지 말고 고양이');
 assert.equal(change.landing.topic,'cat');
 assert.doesNotMatch(change.text,/강아지|우리말로 놀자/);
 assert.equal((await talk('공룡')).landing.topic,'dinosaur');
 assert.equal((await talk('디노 불러 줘')).buddy,0);
});

test('familiar word requests and ambiguous transcripts recover in both voice and text',async()=>{
 const {talk}=scenario();
 for(const [input,stage,pattern] of [
  ['사과','notice',/사과/],['사과는 영어로 뭐야?','word',/apple/],
  ['미끄럼틀은 영어로 뭐야?','meaning',/slide/],['Slide!','practised',/미끄럼틀/],
  ['그래 영어로 뭐야?','clarify',/낱말.*예를 들면/],['그네','meaning',/swing/],
  ['나비가 무슨 색이야?','colour',/여러 색.*노란색.*빨간색/],
  ['너는 왜 귀가 길어?','ears',/작은 소리/],['토키는 누구야','who',/토끼/]
 ]){
  const a=await talk(input);
  assert.equal(a.landing.stage,stage,input);
  assert.match(a.text,pattern);
  assert.equal(!!a.count,stage==='practised');
  assert.equal(landingLine(stage,a.landing.topic,a.buddy).text,a.text);
 }
 assert.equal(landingLine('meaning','untrusted text'),null);
 assert.equal(landingLine('colour','untrusted text'),null);
});

test('a misheard bunny is replayed without credit, then the full phrase resumes play',async()=>{
 for(const heard of ['포니','Pony.']){
  const {talk}=scenario();
  await talk('우와 토끼야');await talk('쫑긋');await talk('응');
  const retry=await talk(heard);
  assert.match(retry.text,/토끼, bunny/);
  assert.ok(!retry.count);
  assert.equal((await talk('Hi bunny!')).landing.stage,'play');
  assert.match((await talk('Yes!')).text,/Fast or slow/);
 }
});

test('preserving a noun does not excuse repetition, invented detail or a false translation',async()=>{
 for(const [input,wrong,expected] of [
  ['아까 말한 거 말고 시소 이야기해 줘','시소야! seesaw는 오버플로! 이제 시소 놀아볼까?',/시소/],
  ['그거 말고 버스 얘기하자','버스! 버스가 빨간색이야. Bus!',/버스/],
  ['오늘 코끼리 봤어','코끼리는 영어로 elephant. 코끼리, 코끼리, 코끼리.',/코끼리/],
  ['I saw a balloon.','풍선! 풍선 날아갈까 봐 놀라. 풍선 날아갈까 봐 놀라.',/풍선/],
  ['I saw a bicycle.',"자전거를 봤어? 자전거는 '바이크'라고 해.",/자전거/]
 ]){
  const {state}=scenario();
  let called=false;
  await turn(state,input,async()=>{called=true;return {text:wrong}});
  assert.ok(called);
  assert.notEqual(view(state).text,wrong);
  assert.match(view(state).text,expected);
 }
});

test('a failed model reply offers a fresh, concrete example on the same subject',async()=>{
 const {state}=scenario();
 const bad=async()=>({text:'강아지야!'});
 await turn(state,'오늘 풍선 봤어',bad);
 const first=view(state).text;
 assert.match(first,/풍선.*봤구나.*와, 풍선/);
 assert.doesNotMatch(first,/[?？]/);
 await turn(state,'나는 풍선 좋아해서 그림도 그렸어',bad);
 assert.match(view(state).text,/풍선.*그림.*별/);
 assert.doesNotMatch(view(state).text,/[?？]/);
 await turn(state,'오늘 풍선 봤어',bad);
 assert.notEqual(view(state).text,first);
 assert.match(view(state).text,/풍선/);
});

test('a hello in either language invites Korean play and only a separate yes introduces the word',async()=>{
 for(const [input,expected] of [['안녕~','meet'],['안녕 토키~','called'],['Hello','wave'],['Hi','wave'],['Hi talky','namedWave']]){
  const {talk}=scenario();
  const first=await talk(input);
  assert.equal(first.landing.stage,expected);
  assert.match(first.text,/^안녕.*토키 선생님/);
  const play=await talk('응');
  const invite=await talk('쫑긋!');
  assert.match(play.text,/두 손.*쫑긋/);
  assert.match(invite.text,/토끼를 영어로도/);
  for(const a of [first,play,invite]){
   assert.ok(!a.count&&!a.immersion);
   assert.doesNotMatch(a.text,/[a-z]/i);
   assert.equal(guideFor(null,a),null);
   assert.equal(a.text,landingLine(a.landing.stage,a.landing.topic,a.buddy).text);
  }
  assert.match(openingHint(first),/응/);
  assert.ok(!openingHint(invite));
  const word=await talk('영어로 들려 줘');
  assert.equal(word.immersion,false);
  assert.match(word.text,/토끼는 영어로 bunny/);
  assert.ok(!word.count);
  assert.equal((await talk('버니')).count,true);
 }
});

test('repeated hellos, shyness and changing the game never force a lesson',async()=>{
 const {talk}=scenario();
 await talk('Hi');
 assert.match((await talk('안녕 토키야')).text,/또 안녕/);
 assert.match((await talk('어떻게 해?')).text,/두 손/);
 assert.match((await talk('몰라')).text,/듣기만/);
 assert.match((await talk('쫑긋')).text,/토끼를 영어로/);
 assert.equal((await talk('아니')).landing.stage,'rest');
 const quiet=await talk('Hi, Talky!');
 assert.match(quiet.text,/안녕.*우리말/);
 assert.equal(quiet.landing.stage,'restHello');
 assert.ok(!openingHint(quiet));
 const other=scenario();
 await other.talk('안녕');
 const dino=await other.talk('공룡이 좋아');
 assert.equal(dino.landing.topic,'dinosaur');
 assert.doesNotMatch(dino.text,/토끼|[a-z]/i);
 assert.match((await other.talk('크앙')).text,/공룡은 영어로/);
 assert.match((await other.talk('응')).text,/dinosaur/);
});

test('a spoken hello can also finish the gesture and a new interest replaces the rabbit',async()=>{
 const {talk}=scenario();
 await talk('Hi Talky');await talk('응');
 assert.equal((await talk('안녕')).landing.stage,'offerWord');
 const offer=await talk('나비 좋아해');
 assert.match(offer.text,/나비.*팔랑/);
 assert.match((await talk('팔랑팔랑')).text,/나비.*들어 볼래/);
 assert.doesNotMatch(offer.text,/토끼|[a-z]/i);
 const answer=await talk('응');
 assert.match(answer.text,/나비는 영어로 butterfly/);
 assert.ok(!answer.count);
 assert.ok((await talk('Butterfly')).count);
});

test('asking to hear an offered word does not launch the English picnic',async()=>{
 const {talk}=scenario();
 await talk('안녕 토키야');
 await talk('강아지가 좋아');
 const word=await talk('영어로 해 줘');
 assert.equal(word.immersion,false);
 assert.match(word.text,/강아지는 영어로 dog/);
 assert.equal((await talk('영어로만 이야기해 줘')).immersion,true);
});

test('a longer story is not swallowed as a greeting, and free conversation stays in Korean',async()=>{
 const {state}=scenario();
 for(const input of ['Hi Talky, I saw a butterfly!', 'Hello, I saw a butterfly!', '오늘 나비 봤어','안녕 토키야 나비가 보여']){
  let called=false;
  await turn(state,input,async messages=>{
   called=true;
   assert.match(messages[0].content,/Respond in Korean only/);
   assert.equal(messages.at(-1).content,input);
   return {text:'나비는 영어로 butterfly야!'};
  });
  assert.ok(called);
  assert.doesNotMatch(view(state).text,/[a-z]/i);
 }
});

test('a Korean greeting and discovery are not graded, and no English sample is pushed before opting in',async()=>{
 const {state,talk}=scenario();
 assert.equal(view(state).clip,null);
 for(const line of [view(state),await talk('안녕~'),await talk('우와, 토끼야!')]){
  assert.match(line.text,/[가-힣]/);
  assert.doesNotMatch(line.text,/[a-z]/i);
  assert.equal(guideFor(null,line),null);
  assert.ok(!line.count);
 }
 const invitation=view(state);
 assert.match(invitation.text,/토끼/);
 assert.equal((await talk('다시 말해 줘')).text,invitation.text);
 const playing=await talk('응!');
 assert.doesNotMatch(playing.text,/[a-z]/i);
 assert.equal(playing.landing.stage,'invite');
 const word=await talk('응!');
 assert.match(word.text,/토끼는 영어로 bunny/);
 assert.deepEqual(guideFor(null,word).rows,[{en:'bunny',ko:'토끼'}]);
 assert.ok(!word.count);
 const phrase=await talk('버니!');
 assert.equal(phrase.count,true);
 assert.match(phrase.text,/Hi, bunny!/);
 assert.ok(!(await talk('bunny')).count);
 const play=await talk('Hi bunny!');
 assert.equal(play.count,true);
 assert.match(play.text,/같이 깡충.*Shall we hop/);
 const agree=await talk('응');
 assert.ok(!agree.count);
 assert.match(agree.text,/Yes/);
 const open=await talk('Yes!');
 assert.equal(open.count,true);
 assert.equal(open.landing.stage,'english');
 assert.match(open.text,/빠르게.*Fast or slow/);
 assert.deepEqual(guideFor(null,open).rows.map(r=>r.en),['Fast!','Slow!']);
 assert.match(spokenHelp(guideFor(null,open)).lead,/빠르게/);
 assert.ok(!guideFor(null,open).clarify);
 const fast=await talk('Fast!');
 assert.match(fast.text,/빠르다/);
 assert.doesNotMatch(fast.text,/[a-z]/i);
 assert.ok(fast.count);
 assert.equal(state.lang,1);
});

test('a request to slow down, a refusal and an unrelated Korean idea stay in Korean without credit',async()=>{
 for(const message of ['영어 못해','영어 싫어','모르겠어','안 할래','어려워요','그냥 얘기하자']){
  const {talk}=scenario();
  await talk('우와 토끼다');await talk('네');
  const response=await talk(message);
  assert.doesNotMatch(response.text,/[a-z]/i);
  assert.ok(!response.count);
  assert.equal(guideFor(null,response),null);
 }
 const {state,talk}=scenario();
 await talk('싫어');
 const answer=await turn(state,'오늘 할머니랑 놀았어',async messages=>{
  assert.match(messages[0].content,/Respond in Korean/);
  return {text:'할머니랑 뭐 하고 놀았어?',example:'숨바꼭질!'};
 });
 assert.match(view(state).text,/할머니/);
 assert.equal(view(state).landing.stage,'rest');
 assert.ok(!answer.count);
 assert.equal(guideFor(null,view(state)),null);
 assert.doesNotMatch((await talk('강아지')).text,/[a-z]/i);
 assert.match((await talk('영어로 해 줘')).text,/How are you/);
});

test('the spoken answer to every invitation works as the next text turn, including character aliases',async()=>{
 for(const [input,topic] of [['토끼야!','bunny'],['공룡이 좋아','dinosaur'],['강아지 좋아해','dog'],['야옹','cat'],
  ['기차 타자','train'],['자동차','car'],['공놀이','ball'],['사과 주세요','apple'],['바나나','banana'],['딸기 먹고 싶어','strawberry'],['인사 놀이','hello']]){
  const {talk,state}=scenario();
  const first=await talk(input);
  assert.doesNotMatch(first.text,/[a-z]/i);
  const joined=await talk('응');
  assert.equal(joined.landing.stage,'invite');
  assert.doesNotMatch(joined.text,/[a-z]/i);
  const word=await talk('응');
  assert.equal(word.samples[0].en,topic);
  const phrase=await talk(topic);
  assert.equal(phrase.landing.stage,'phrase',topic);
  assert.equal(state.buddy,5);
  const play=await talk(phrase.samples[0].en);
  assert.equal(play.landing.stage,'play');
  const playOn=await talk('Yes!');
  assert.match(playOn.text,/^[가-힣]/);
  const choice=await talk(playOn.samples[1].en);
  assert.match(choice.text,/^[가-힣]/);
  assert.ok(choice.count);
 }
 const {talk}=scenario();
 await talk('공룡 좋아');await talk('크앙');await talk('응');
 assert.equal((await talk('디노 불러 줘')).buddy,0);
 assert.equal((await talk('일본어로 하자')).lang,2);
 assert.equal(landingLine('word','constructor'),null);
 assert.equal(landingLine('arbitrary'),undefined);
});

test('safety, arithmetic and a direct English start take precedence over the welcome',async()=>{
 for(const [input,kind] of [['내 이름은 비밀','safety'],['나 무서워','care'],['4 + 7','calculation'],['I want an apple.','answer']]){
  const {talk,state}=scenario();
  if(kind==='answer')assert.equal(landingTurn(view(state),input).line.landing.stage,'snack');
  else assert.equal(landingTurn(view(state),input),null);
  const result=await talk(input);
  assert.equal(result.action,kind);
  if(kind==='care'||kind==='safety')assert.doesNotMatch(result.text,/[a-z]/i);
 }
});

test('a Korean-speaking English teacher keeps the same topic and language across practice and free conversation',async()=>{
 const {state,talk}=scenario();
 assert.match(view(state).text,/영어 선생님 토키/);
 state.english={level:4};
 const idea='나비를 봤구나!';
 const first=await turn(state,'오늘 나비 봤어',async messages=>{
  assert.match(messages[0].content,/Korean-speaking English teacher/);
  assert.match(messages[0].content,/Respond in Korean first/);
  return {text:idea+' 어디에 앉았어?'};
 });
 assert.ok(!first.count);
 assert.equal(view(state).text,idea);
 const answer=await turn(state,'Butterfly!',async messages=>{
  assert.equal(messages.at(-2).content,idea);
  assert.equal(messages.at(-1).content,'Butterfly!');
  return {text:'맞아, 나비야! 어디에 앉았어?'};
 });
 assert.ok(answer.count);
 assert.equal(view(state).text,'맞아, 나비야!');
 assert.equal(view(state).immersion,false);
 assert.equal(guideFor(null,view(state)),null);
 const comfort=await talk('I am scared');
 assert.ok(comfort.care);
 assert.doesNotMatch(comfort.text,/[a-z]/i);
});

test('English-only conversation is an explicit, session-local choice',async()=>{
 const {state,talk}=scenario();
 const unprompted=await talk('I want an apple.');
 assert.match(unprompted.text,/사과가 먹고 싶구나/);
 assert.doesNotMatch(unprompted.text,/앉|sit|소풍/);
 await talk('소풍 영어 놀이 하자');
 await talk('I want an apple.');
 // The bilingual picnic lesson can still help an early learner.
 state.immersion=false;
 const start=view(state);
 assert.match(start.text,/^사과.*Where should we sit/);
 assert.equal(start.clip,null);
 assert.ok(guideFor(null,start).rows.some(x=>/tree/i.test(x.en)));
 assert.match(sessionFor(state).instructions,/Respond in Korean first/);
 const recast=await talk('나무 아래');
 assert.match(recast.text,/^나무 아래.*Under the tree/);
 assert.equal(guideFor(null,recast).rows[0].en,'Under the tree.');
 assert.ok(!recast.count);
 assert.match((await talk('Under the tree.')).text,/^나무 아래/);
 const english=await talk('토키야, 영어로만 이야기해 줘');
 assert.equal(english.immersion,true);
 assert.doesNotMatch(english.text,/[가-힣]/);
 assert.match(sessionFor(state).instructions,/Default to English/);
 assert.doesNotMatch(sessionFor(state).instructions,/Respond in Korean first/);
 assert.match((await talk('한글로 영어 가르쳐 줘')).text,/우리말로/);
 assert.equal(state.immersion,false);
 assert.equal((await talk('영어 공부할래')).immersion,false);
 await talk('영어로 해 줘');
 assert.equal(begin(state).immersion,false);
 assert.match((await talk('영어 너무 어려워')).text,/우리말/);
 assert.equal(state.immersion,false);
 assert.equal((await talk('중국어로 말해 줘')).lang,3);
 assert.match(sessionFor(state).instructions,/Default to Mandarin Chinese/);
});

test('a break persists across subjects, and unsuitable generated lines never reach the child',async()=>{
 for(const unsafe of ['One more question?', '아이야, 너의 전화번호는 뭐야?', '좋아! What is your favourite game to play?', '좋아! مرحبا']){
  const {state}=scenario();
  await turn(state,'오늘 자전거 탔어',async()=>({text:unsafe}));
  assert.notEqual(view(state).text,unsafe);
  assert.match(view(state).text,/^[가-힣]/);
 }
 const {state,talk}=scenario();
 await talk('영어는 싫어');
 await turn(state,'나비를 봤어',async()=>({text:'나비는 영어로 butterfly야.'}));
 assert.doesNotMatch(view(state).text,/[a-z]/i);
 assert.equal(view(state).landing.stage,'rest');
 assert.doesNotMatch((await talk('I like dogs.')).text,/[a-z]/i);
 assert.match((await talk('강아지를 영어로 알려 줘')).text,/강아지는 영어로 dog/);
});

test('diagnostic assistance and unclear answers stay internal, including the final card',()=>{
 const profile={level:0,skills:{},focus:'listening',review:{},pages:{},read:{},scenes:0,attempts:0};
 let step=lessonEvent(profile,null,{action:'test'});
 const act=request=>{step=lessonEvent(step.profile,step.task,request)};
 const screen=()=>{
  const unit=step.unit;
  const samples=renderGuide(guideFor(unit),String,()=>'*');
  const html=studyScreen({unit,study:step.summary,samples,loggedIn:true,active:true,esc:String,btn:(_,v)=>v,icon:()=>'',playButton:()=>'',voiceButton:()=>'',answerForm:''});
  assert.doesNotMatch([unit.notice,html,spokenCard(unit)].join(' '),/기록|도움을 받은|채점|판정|점수|미확인|음성 응답/);
  return html;
 };
 for(let n=0;n<15;n++){
  screen();
  if(n===0||step.unit.skill==='speaking'){act({action:'hint'});screen()}
  act({action:'answer',mode:'text',input:'글쎄 잘 안 보이는데'});
  if(n<14){
   assert.equal(step.profile.exam.trials.at(-1).outcome,'unclear');
   assert.equal(step.unit.progress.done,n+1);
  }
 }
 assert.equal(step.unit.kind,'report');
 assert.match(screen(),/같이 읽기/);
 assert.ok(step.profile.result.unassessed.length);
 act({action:'report'});
 assert.ok(!step.unit.finished);
});

test('every saved language and character starts socially, including returns and restarts',async()=>{
 for(const lang of [0,1,2,3])for(let buddy=0;buddy<6;buddy++)for(const turns of [0,12]){
  const state=begin({lang,buddy,turns,welcome:true});
  for(const input of [null,'처음부터']){
   if(input)await turn(state,input);
   const line=view(state);
   assert.equal(line.lang,lang);
   assert.equal(line.buddy,buddy);
   assert.equal(line.phase,'chat');
   assert.equal(line.clip,null);
   assert.equal(guideFor(null,line),null);
   assert.doesNotMatch(line.text,/소풍|간식|먹고|picnic|野餐|ピクニック|食べたい|想吃/i);
   if(lang<=1){
    assert.match(line.text,/영어 선생님/);
    assert.equal(line.landing.stage,turns&&!input?'returning':'start');
    assert.doesNotMatch(openingHint(line),/영어|소풍|문제|퀴즈|책/);
   }
  }
 }
});

test('getting to know Talky follows the current interest before offering English',async()=>{
 for(const lang of [0,1]){
  const state=begin({lang,welcome:true});
  for(const [word,stage] of [
   ['안녕 토키','called'],['토키야 뭐해?','busy'],['친구 하자','friend'],['넌 뭐 좋아해?','favourite'],
   ['응','storySound'],['난 기차가 좋아','notice'],['칙칙폭폭','invite'],['아니 공룡이 좋아','notice'],
   ['크앙','invite'],['응','word'],['dinosaur','phrase']
  ]){
   const result=await turn(state,word);
   const line=view(state);
   assert.equal(line.landing?.stage,stage,word);
   assert.equal(!!result.count,stage==='phrase');
   assert.doesNotMatch(line.text,/소풍|뭐 먹고|어디에 앉/);
   if(!['word','phrase'].includes(stage)){
    assert.doesNotMatch(line.text,/[a-z]/i);
    assert.equal(guideFor(null,line),null);
   }
  }
 }
});

test('a language change, a snack or an off-topic generation cannot start a picnic',async()=>{
 for(const lang of [0,1]){
  const s=begin({lang,welcome:true});
  for(const word of ['나랑 얘기하자','오늘 재밌었어','I want an apple.','영어로만 해 줘','한국어로 하자','처음부터','다음','이전으로']){
   await turn(s,word,async()=>({text:'난 소풍이 좋아! 뭐 먹고 싶어?'}));
   assert.doesNotMatch(view(s).text,/소풍|뭐 먹고 싶어|picnic|sit|what would you like/i,word);
   assert.equal(view(s).phase,'chat');
  }
  await turn(s,'소풍 영어 놀이 하자');
  assert.equal(view(s).phase,'picnic');
  assert.match(view(s).text,/What would you like/);
 }
});

test('a child can ask about the teacher, check the microphone and change topics',()=>{
 const line={...landingLine('phrase','dog'),lang:1,buddy:5};
 for(const text of ['혹시 뭐 좋아해?', '혹시는 뭘 좋아해?', '뭐 좋아해?'])
  assert.equal(landingTurn(line,text)?.line?.landing.stage,'favourite',text);
 assert.equal(landingTurn(line,'목소리 잘 들려?')?.line?.landing.stage,'near');
 assert.notEqual(landingTurn(line,'혹시 강아지도 좋아해?')?.line?.landing.stage,'favourite');
});
test('Korean landing uses the short greeting input mode without altering immersion',()=>{
 const s=begin({welcome:true});
 for(const lang of [0,1,2,3]){
  const input=sessionFor({...s,lang,immersion:false}).audio.input;
  assert.equal(input.transcription.model,lang<2?'gpt-4o-transcribe':'gpt-transcribe');
  assert.equal(input.transcription.language,undefined);
  assert.equal(input.turn_detection.create_response,false);
 }
 assert.equal(sessionFor({...s,lang:1,immersion:true}).audio.input.transcription.model,'gpt-transcribe');
});

test('a repeated teacher name is a greeting and a shy child can greet without starting a lesson',()=>{
 const ask=(stage,text)=>landingTurn({...landingLine(stage),lang:1,buddy:5},text);
 for(const t of ['안녕 토키야. 토키야.','토키야. 안녕 토키 토키야.','안녕하세요? 안녕 토키야.','안녕 토키 선생님']){
  for(const stage of ['start','returning'])assert.equal(ask(stage,t)?.line?.landing.stage,'called',t);
 }
 for(const t of ['안녕 안녕 토키야! 기차 좋아해','토키야 안녕. 그만','토키야, 안녕 하지 마','안녕 엄마, 안녕 토키야'])
  assert.notEqual(ask('start',t)?.line?.landing?.stage,'called',t);
 assert.notEqual(ask('start','안녕 토키야. 토키야. 기차가 좋아')?.line?.landing.stage,'called');
 assert.equal(ask('watch','안녕')?.line?.landing.stage,'restHello');
});

test('sharing a favourite after a quiet moment stays in Korean and respects a correction',()=>{
 const ask=text=>landingTurn({...landingLine('restHello'),lang:1,buddy:5},text);
 for(const [text,topic] of [['기차 다 좋아','train'],['강아지도 정말 좋아해','dog'],['나는 토끼가 진짜 좋아','bunny']]){
  const {line,credit}=ask(text);
  assert.equal(line.landing.stage,'justPlay');
  assert.equal(line.landing.topic,topic);
  assert.doesNotMatch(line.text,/[a-z]/i);
  assert.equal(credit,false);
 }
 assert.notEqual(ask('기차는 안 좋아해')?.line?.landing.stage,'justPlay');
 assert.notEqual(ask('기차보다 강아지가 좋아')?.line?.landing.topic,'train');
});

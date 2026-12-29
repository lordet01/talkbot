import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {TALKY} from '../public/friends.js';
import {themes} from '../public/interests.js';
import {landingLine,landingTurn} from '../public/landing.js';
import {ideaRequest,bounces} from '../public/play-ideas.js';
import {lessonIntent} from '../public/voice-lesson.js';
import {beginGame,gameInput} from '../public/picnic-games.js';

const scene=(stage,topic,lang=1)=>({...landingLine(stage,topic,TALKY),buddy:TALKY,lang});
const reply=(line,text,recent)=>landingTurn(line,text,null,recent)?.line;
test('short and interrupted requests are full utterances, not substring matches',()=>{
 for(const text of ['뭐 할까?', '토키야, 우리 이제 뭐 할까?', '오늘은 뭘 하지?', '뭐 할까 뭐 할까',
  '심심해. 우리 뭐 할까?', '토키가 골라 줘', '우리 같이 모 할까?', '너가 정해', '뭐 하고 놀까요?',
  '나 너무 심심해', '놀아 줘!', '다른 거 없어?', '이번엔 다른 놀이 하자', '뭐 하면 좋을까?',
  '놀이 추천해 줘', '너가 재밌는 거 골라 줘', 'What should we do next?', 'You pick!', 'I’m bored.']){
  assert.ok(ideaRequest(text),text);
  const answer=reply(scene('start'),text);
  assert.equal(answer.landing.stage,'idea',text);
  assert.doesNotMatch(answer.text,/소풍|영어|[?？]/);
 }
 for(const text of ['뭐 해?', '토키야 뭐 하고 있어?', '뭐 먹을까?', '뭐 할까를 영어로 뭐라고 해?',
  '뭐 할까 했는데 그냥 쉬자','나 아파', '심심해도 게임은 싫어','엄마가 골라 줬어','책 읽어 줘',
  '강아지 그림 놀이 하자','기차 말고 공룡이 좋아','아무거나 먹자','그만','처음부터 다시','영어로만 얘기해 줘']){
  assert.equal(ideaRequest(text),null,text);
 }
});
test('requests for alternatives do not repeat the last few suggestions, even without a generator',async()=>{
 const state=begin({welcome:true}),last=[];
 let calls=0;
 for(let i=0;i<18;i++){
  const response=await turn(state,['뭐할까','네가 정해줘','다른 거','이제 뭐 하지?'][i%4],()=>{calls++});
  const {text,landing}=view(state);
  assert.equal(landing.stage,'idea');
  assert.ok(!last.slice(-3).includes(text),text);
  assert.ok(!response.count);
  last.push(text);
 }
 assert.equal(calls,0);
});
test('respect a topical play request, take the first turn and wait for consent to teach',async()=>{
 const s=begin({welcome:true});
 for(const [input,stage] of [['강아지가 좋아','notice'],['뭐 할까?','idea'],['응','demo'],['멍멍','invite'],['응','word']]){
  const r=await turn(s,input);
  assert.ok(!r.count,input);
  assert.deepEqual(view(s).landing,{stage,topic:'dog'});
 }
 assert.ok((await turn(s,'dog')).count);
 assert.equal(view(s).landing.stage,'phrase');
 await turn(s,'다른 거');
 assert.notEqual(view(s).landing.topic,'dog');
});
test('saved interests, pretend food and sounds use validated, replayable scripts',()=>{
 const interests=[...Object.keys(themes),'apple','strawberry','banana'];
 for(const key of interests){
  const source=scene(themes[key]?'interest':'notice',key);
  const first=reply(source,'뭐 할까?');
  const expected=key==='rabbit'?'bunny':key;
  assert.deepEqual(first,landingLine('idea',expected));
  const next=reply({...first,buddy:TALKY,lang:1},'잘 모르겠어');
  assert.deepEqual(next,landingLine('demo',expected));
  assert.notEqual(first.text,next.text);
  assert.doesNotMatch(first.text+next.text,/영어|[?？]/);
  const invite=reply({...next,buddy:TALKY,lang:1},'했어');
  assert.match(invite.text,/영어로/);
  const word=reply({...invite,buddy:TALKY,lang:1},'응');
  assert.ok(word?.text.includes(expected),key);
  const end=reply({...next,buddy:TALKY,lang:0},'했어');
  assert.equal(end.landing.stage,'played');
  assert.doesNotMatch(end.text,/영어|[a-z?？]/i);
 }
 for(const stage of ['idea','demo','played']){
  for(const topic of ['constructor','__proto__','not-a-topic',null])assert.equal(landingLine(stage,topic),null);
 }
});
test('respect refusals, topic changes, safety, repetition and specific questions',async()=>{
 const train=scene('idea','train');
 for(const word of ['아니','싫어','그냥 얘기하자']){
  const rest=reply(train,word);
  assert.equal(rest.landing.stage,'rest');
  assert.doesNotMatch(rest.text,/[?？]|다른|소풍/);
 }
 assert.equal(reply(train,'아니, 강아지가 좋아').landing.topic,'dog');
 assert.equal(reply(train,'그거 영어로 뭐야?').landing.topic,'train');
 assert.equal(landingTurn(train,'다시',{action:'play'}).replay,true);
 assert.equal(landingTurn(train,'뭐 할까?',{action:'stop'}),null);
 assert.equal(landingTurn({...train,immersion:true},'뭐 할까?'),null);
 assert.equal(landingTurn({...train,study:true},'뭐 할까?'),null);
 assert.equal(landingTurn({...train,math:{}},'뭐 할까?'),null);
 assert.equal(landingTurn({...train,care:true},'뭐 할까?'),null);
 assert.equal(landingTurn({...train,safety:true},'뭐 할까?'),null);
 const s=begin({welcome:true});
 await turn(s,'뭐 할까?');
 assert.equal((await turn(s,'4 더하기 7은 얼마야?')).action,'calculation');
});
test('even an unhelpful generic reply does not start another round of questioning',async()=>{
 for(const text of ['무슨 얘기 할까?', '좋아. 무슨 이야기를 할까?', '뭐 하고 놀까?', '넌 뭐 하고 싶어?']){
  assert.ok(bounces(text),text);
  const chat={...scene('start'),text,landing:{stage:'chat',topic:'hello'}};
  assert.equal(reply(chat,'몰라',[{child:'나 어제 공룡 봤어'}]).landing.topic,'dinosaur');
  assert.equal(landingTurn(chat,'잘 모르겠어',{action:'hint'}).line.landing.stage,'idea');
  assert.equal(reply(chat,'응').landing.stage,'idea');
 }
 assert.ok(!bounces('강아지가 무슨 색이야?'));
 const s=begin({welcome:true});
 await turn(s,'나 오늘 일찍 일어났어',async()=>({text:'무슨 얘기 할까?'}));
 assert.ok(!bounces(view(s).text));
});
test('free replies can finish with an action, without a forced question in either language',async()=>{
 for(const lang of [0,1]){
  const state={...begin({lang}),lang,step:3};
  const text=lang?'Let’s fly it together!':'우리 같이 날려 보자!';
  const child=lang?'I made a tiny spaceship.':'어제 작은 우주선을 만들었어.';
  await turn(state,child,async()=>({text,한국어뜻:'우리 같이 날려 보자!',example:lang?'Great!':'좋아!'}));
  assert.equal(view(state).text,text);
  assert.equal(view(state).ko,'우리 같이 날려 보자!');
 }
});
test('in a quiz, asking for a plan never submits an answer or accepts an offer',()=>{
 for(const kind of ['test','scene','check','vocab','phonics']){
  assert.deepEqual(lessonIntent('우리 뭐 할까?',{kind}),{action:'hint'});
  assert.deepEqual(lessonIntent("Let's play!",{kind}),{action:'answer'});
 }
 assert.equal(gameInput(beginGame('basket'),'네가 골라 줘').kind,'alternative');
 assert.equal(gameInput(beginGame('basket'),'그냥 얘기하자').kind,'leave');
 assert.equal(lessonIntent('다른 거',null,{action:'read'}).action,'alternative');
});

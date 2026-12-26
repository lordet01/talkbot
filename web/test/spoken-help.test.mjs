import assert from 'node:assert/strict';
import {test} from 'node:test';
import {begin,view} from '../lesson.mjs';
import {sceneCard,sceneTurn} from '../tutor.mjs';
import {books} from '../public/readers.js';
import {guideFor} from '../public/guide.js';
import {spokenHelp,waitForAnswer,asksForTime,asksForModel} from '../public/spoken-help.js';

const chat=text=>guideFor(null,{text,lang:1});
function check(card){
 const before=structuredClone(card);
 const response=spokenHelp(card);
 assert.deepEqual(card,before,'must not change the active question or answers');
 assert.deepEqual(spokenHelp(card),response);
 assert.ok(response,card?.question);
 const {index,lead}=response;
 assert.ok(card.rows[index]?.en);
 assert.ok(lead.length<=45,lead);
 assert.match(lead,/면.*볼까\?$/,lead);
 assert.doesNotMatch(lead,/[a-zA-Z]|정답|무조건|꼭 따라|반드시/);
 return response;
}

test('picnic starts with a conditional apple model and keeps both choices available',()=>{
 const first=guideFor(null,view(begin()));
 assert.deepEqual(check(first),{index:1,lead:'사과 먹고 싶으면 이렇게 말해 볼까?'});
 assert.equal(first.rows[1].en,'I want an apple.');
 assert.equal(first.rows[0].en,'I want strawberries.');
 assert.equal(check({...first,rows:first.rows.toReversed()}).index,0);
 assert.match(check(chat('An apple! Where should we sit?')).lead,/나무 아래에 앉고 싶으면/);
 assert.match(check(chat('Under the tree! Can I have a bite?')).lead,/나눠 주고 싶다면/);
});

test('every role-play model is a valid choice in its scene, independently of level',()=>{
 for(let scene=0;scene<4;scene++){
  for(const level of [0,2,4]){
   let task={scene,index:0};
   for(let i=0;i<3;i++){
    const p=guideFor(sceneCard(task,level));
    const {index,lead}=check(p);
    assert.doesNotMatch(lead,/“/);
    task=sceneTurn(task,p.rows[index].en);
    assert.equal(task.index,i+1);
   }
   const final=guideFor(sceneCard(task,level));
   assert.doesNotMatch(check(final).lead,/“/);
  }
 }
});

test('all story follow-ups have a specific cue, never the scored book question',()=>{
 for(const {question,followUp} of books){
  assert.equal(spokenHelp(guideFor({kind:'check',en:question})),null);
  const {lead}=check(guideFor({kind:'feedback',followUp}));
  assert.doesNotMatch(lead,/“/);
 }
 const p=chat('Can you roll a ball?');
 const {index,lead}=check(p);
 assert.equal(p.rows[index].en,'Yes, I can!');
 assert.match(lead,/공을 굴릴 수 있으면/);
 assert.match(check(chat('Can you see the tail?')).lead,/보이면/);
 assert.doesNotMatch(check(chat('Where did the ball go?')).lead,/앉/);
});

test('the Korean lead fits the suggested meaning even for the same short English answer',()=>{
 for(const [question,topic] of [
  ['Hello!',/인사/],['How do you feel today?',/기분/],['Are you hungry?',/배가 고프/],
  ['Are you thirsty?',/목이 마르/],['What color is your cat?',/하얀색/],
  ['What do you want to drink?',/물/],['Do you like dinosaurs?',/공룡/],
  ['What should we draw?',/무지개/],['How can we help?',/어른/],
  ['What makes you happy?',/친구/],['What does your cat eat?',/고양이/]
 ])assert.match(check(chat(question)).lead,topic,question);
 const odd=chat('When do you clean your teeth?');
 const {index,lead}=check(odd);
 assert.ok(lead.includes(odd.rows[index].ko));
});

test('clarification models a request for repetition without quoting the live question',()=>{
 const p=chat('What was unusual about the blue penguin?');
 assert.ok(p.clarify);
 const {index,lead}=check(p);
 assert.equal(p.rows[index].en,'Can you say it again?');
 assert.match(lead,/다시 듣고 싶으면/);
 assert.equal(check({...p,rows:p.rows.toReversed()}).index,1);
 assert.doesNotMatch(check(chat('처음 보는 질문일까?')).lead,/처음 보는/);
});

test('silent on assessments, recasts, care, and unsafe or broken cards',()=>{
 const p=chat('Hi!');
 for(const input of [
  undefined,null,{},guideFor({kind:'test',skill:'speaking',say:'Can you sing?'}),
  guideFor({kind:'test',skill:'speaking',say:'Can you sing?',samples:p.rows}),
  guideFor(null,{phase:'repeat',lang:1,text:'I want an apple.',ko:'사과 먹고 싶어.'}),
  ...['safety','care','math','locked','recast','exam'].map(flag=>({...p,[flag]:true})),
  {...p,question:'Tell me your address.'},{...p,question:'내 전화번호는?'},
  {...p,rows:[]},{...p,rows:[null]},{...p,rows:[{en:'No.',ko:'아니.'}]},
  {...p,rows:[{en:'Hi!',ko:'내 이름은 토키야.'}]}
 ])assert.equal(spokenHelp(input),null);
});

test('one invitation per question, later for more independent speakers',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const [level,delay] of [5500,7000,9500,12000].entries()){
  const heard=[];
  let visible=false;
  waitForAnswer({level,active:()=>true,pending:()=>false,reveal:()=>{visible=true},speak:()=>heard.push(visible)});
  t.mock.timers.tick(delay-1);
  assert.equal(visible,level>=2);
  assert.deepEqual(heard,[]);
  t.mock.timers.tick(1);
  t.mock.timers.tick(60000);
  assert.deepEqual(heard,[true]);
 }
});

test('defer for a pending utterance, abandon on navigation, manual choice or a stalled mic',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let open=true,receiving=true;
 const events=[];
 const opts={level:0,active:()=>open,pending:()=>receiving,reveal:()=>events.push('show'),speak:()=>events.push('say')};
 waitForAnswer(opts);
 t.mock.timers.tick(5500);
 assert.deepEqual(events,[]);
 receiving=false;
 t.mock.timers.tick(400);
 assert.deepEqual(events,['show','say']);
 const cancel=waitForAnswer({...opts,level:3});
 t.mock.timers.tick(8000);
 cancel();
 waitForAnswer(opts);
 open=false;
 t.mock.timers.tick(13000);
 open=true;receiving=true;
 waitForAnswer(opts);
 t.mock.timers.tick(5500);
 for(let i=0;i<13;i++)t.mock.timers.tick(400);
 receiving=false;
 t.mock.timers.tick(60000);
 assert.deepEqual(events,['show','say']);
 waitForAnswer({...opts,speak:null});
 t.mock.timers.tick(8200);
 assert.deepEqual(events,['show','say','show']);
});

test('requests for time or a spoken model are distinct from choices and answers',()=>{
 for(const word of ['혼자 해 볼래','토키야, 기다려 줘.','내가 해 볼게','Let me try.'])assert.ok(asksForTime(word),word);
 for(const word of ['도와줘','토키야, 힌트 좀 줘!','모르겠어','I don’t know.','Help me!'])assert.ok(asksForModel(word),word);
 for(const word of ['두 번째 들려줘','한 번 더','I want an apple.','혼자 공원에 갈래','I know.']){
  assert.ok(!asksForTime(word)&&!asksForModel(word));
 }
});

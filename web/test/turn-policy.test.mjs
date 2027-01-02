import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,view,turn} from '../lesson.mjs';
import {advanceThread,contextLine,sceneHint,touchRecap,sceneAction} from '../public/play-context.js';
import {pickIdea} from '../public/play-ideas.js';
import {waitForAnswer} from '../public/spoken-help.js';

// Exercise the shared decision path. Capture the prompt, never call a model.
function conversation(){
 const state=begin({welcome:true});
 const prompts=[];
 async function say(input){
  const result=await turn(state,input,async messages=>{
   prompts.push(messages[0].content);
   return {text:'그랬구나.'};
  });
  return {...view(state),...result};
 }
 return {state,say,prompts};
}

test('handoffs start one action and a short role correction wins even after a different suggestion',async()=>{
 for(const input of ['뭐 하까','뭐 할지 몰랑','머 하꼬','토키 맘대로','아무거나 해 줘','생각이 안 나']){
  const {say,prompts}=conversation();
  await say('안녕 토키');
  const offered=await say(input);
  assert.equal(offered.landing.stage,'idea',input);
  assert.doesNotMatch(offered.text,/[?？]|뭐 할까/);
  await say('응');await say('몰라');
  assert.equal((await say('아니 내가 칙칙!')).landing.topic,'whistle');
  assert.match((await say('칙칙')).text,/^폭폭/);
  assert.equal(prompts.length,0);
 }
});
test('a refusal outlives the recent transcript window and a specific request can override it',async()=>{
 const {say,state}=conversation();
 await say('내가 칙칙 할래');await say('안 할래');
 assert.ok(state.thread.avoid.includes('train'));
 for(let i=0;i<12;i++){
  const next=await say('다른 거');
  assert.notEqual(next.landing.topic,'train');
 }
 assert.equal((await say('내가 칙칙 할래')).landing.topic,'whistle');
 assert.equal(pickIdea({text:'새로 만든 대사'},[],'lead','train',{offers:['train','dinosaur','cat']}),'robot');
});
test('independent role, colour and position survive more than eight free turns; a correction replaces only the colour',async()=>{
 const {state,prompts,say}=conversation();
 await say('내가 칙칙 할래');await say('빨강');await say('칙칙');
 await say('아니 빨강 말고 파랑');
 for(let n=0;n<10;n++)await say('근데 날개도 달아 줘');
 assert.equal(prompts.length,10);
 assert.match(prompts.at(-1),/아이가 칙칙.*파란 기차.*터널/);
 assert.doesNotMatch(prompts.at(-1),/빨간 기차/);
 assert.match((await say('기차 무슨 색이었지')).text,/파란/);
 assert.match((await say('칙칙')).text,/다리를/);
 assert.equal(state.thread.scene.stage,'act-3');
});
test('reality suspends the active role, yes does not resume it, explicit return restores a pending problem',async()=>{
 const {state,prompts,say}=conversation();
 await say('공룡 버스 하자');await say('내가 기사야');await say('얘 못 타 너무 커');
 assert.match(sceneHint(state.thread),/아직 못 탔어/);
 await say('나 오늘 진짜 버스 탔어');
 await say('응');
 assert.equal(state.thread.scene,undefined);
 assert.equal(state.thread.held.stage,'act-narrow');
 assert.doesNotMatch(prompts.at(-1),/아이가 기사/);
 assert.match((await say('아까 버스 계속')).text,/네가 기사님.*아직 못 탔어/);
 const result=await say('뭐 할까');
 assert.equal(result.landing.stage,'act-roof');
 assert.equal(result.skipBookmark,true);
 assert.equal((await say('네가 정해 줘')).landing.stage,'act-go');
 await say('그 놀이 안 할래');
 assert.equal(state.thread.held,undefined);
});
test('picture book position survives a side story; changing games drops the old bookmark in RAM',async()=>{
 const {state,say}=conversation();
 await say('강아지 그림책 보자');await say('다음 장');
 await say('나 오늘 진짜 기차 탔어');
 assert.match((await say('아까 그림책 계속')).text,/발자국/);
 assert.match((await say('다음 장')).text,/작은 문/);
 await say('친구랑 싸웠어');
 await say('공룡 버스 하자');
 assert.equal(state.thread.held,undefined);
 assert.equal(state.thread.scene.topic,'bus');
});
test('switching language preserves the bus role without a second greeting',async()=>{
 const {say}=conversation();
 await say('공룡 버스 하자');await say('내가 기사야');
 assert.match((await say('영어로만 해 줘')).text,/You drive/);
 assert.match((await say('한국어로 얘기하자')).text,/네가 기사님/);
 assert.match((await say('누가 기사야')).text,/네가 기사님/);
});
test('help steps down to a gesture and then stops without scoring or losing a role',async()=>{
 const {say,prompts}=conversation();
 await say('내가 칙칙 할래');await say('칙칙');
 for(const stage of ['help','wave','wait']){
  const result=await say('몰라');
  assert.equal(result.landing.stage,'act-'+stage);
  assert.ok(!result.count);
 }
 assert.equal((await say('몰라')).action,'quietWait');
 assert.match((await say('칙칙')).text,/다리를/);
 assert.equal(prompts.length,0);
});
test('touch return reflects the final action, not the first offer',()=>{
 for(const [topic,beat,expected] of [['whistle','2',/다리/],['driver','narrow',/공룡이 탔네/],['driver','go',/멈췄네/],['puppy','1',/작은 문/],['ball','roll',/멈췄어/]]){
  const line=contextLine('act-'+beat,topic);
  const thread=advanceThread({},{line});
  const next=contextLine('act-'+sceneAction(line.landing)[0],topic);
  const after=advanceThread(thread,{line:next});
  assert.match(touchRecap(after.scene),expected);
  assert.equal(after.scene.topic,topic);
 }
});
test('a single quiet visual cue precedes the spoken opening; interruption cancels the pending voice',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const events=[];
 const start=()=>waitForAnswer({opening:true,active:()=>true,pending:()=>false,reveal:()=>events.push('face'),speak:()=>events.push('hint')});
 const cancel=start();
 t.mock.timers.tick(6000);cancel();t.mock.timers.tick(16000);
 assert.deepEqual(events,['face']);
 start();t.mock.timers.tick(6000);t.mock.timers.tick(4000);t.mock.timers.tick(20000);
 assert.deepEqual(events,['face','face','hint']);
});

test('a complete correction supersedes the first role and a new topic cannot restore it by accident',async()=>{
 const {say,state}=conversation();
 await say('공룡 버스 하자');
 await say('내가 기사야');
 assert.equal((await say('내가 기사 아니야 손님이야')).landing.topic,'dino');
 assert.match(sceneHint(state.thread),/아이와 선생님은 손님/);
 await say('내가 칙칙 할래');
 await say('아니 내가 칙칙 아니야 폭폭 할래');
 assert.match(sceneHint(state.thread),/아이가 폭폭/);
 await say('안 할래');
 assert.equal(sceneHint(state.thread),'');
 assert.equal((await say('아까 하던 거 하자')).landing.topic,'noRecall');
});

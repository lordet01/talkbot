import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {guideFor} from '../public/guide.js';

test('a short confirmation can keep the last pet topic, but a new idea takes priority',async()=>{
 const make=()=>({...begin(),step:3,english:{level:0},reply:{text:'Does your dog like it?',study:true,examples:[]}});
 const model=async()=>({text:'What else might happen on a sunny afternoon?',한국어뜻:'오후에는 무슨 일이 일어날까?',example:'It rains.'});
 for(const [input,topic] of [['Yes, it does!',/puppy/],['No, it doesn’t.',/puppy/],['A hospital!',/hospital/i]]){
  const s=make();
  await turn(s,input,model);
  assert.match(view(s).text,topic);
  assert.equal(guideFor(null,view(s)).clarify,false);
 }
});

test('a beginner can answer a related question even when the model has no bilingual cue',async()=>{
 const model=async()=>({text:'What might the puppy discover?',한국어뜻:'강아지가 무엇을 발견할까?',example:'A ball.'});
 for(const level of [0,3]){
  const state={...begin(),step:3,english:{level},reply:{text:'Who could join our picnic?',study:true,examples:[]}};
  await turn(state,'My puppy can come with us.',model);
  const question=view(state);
  if(level===0){
   assert.match(question.text,/puppy/);
   assert.equal(guideFor(null,question).clarify,false);
  }else assert.equal(question.text,(await model()).text);
 }
});

test('a learner asking to hear the question again keeps the same turn without credit',async()=>{
 const s={...begin(),step:3,reply:{text:'Who needs help?',study:true,examples:[]}};
 const before=structuredClone(s);
 let calls=0;
 for(const input of ['Can you say it again?', 'Could you repeat that, please?', 'Talky, say that again.']){
  assert.deepEqual(await turn(s,input,async()=>{calls++}),{action:'play'});
  assert.deepEqual(s,before);
 }
 assert.equal(calls,0);
});

test('reject a Korean ant gloss for a puppy and keep the animal in the conversation',async()=>{
 const s={...begin(),step:3,reply:{text:'Who could join our picnic?',study:true,examples:[]}};
 const reply=await turn(s,'My puppy can come with us.',async()=>({
  text:'Great! What does your puppy say?',한국어뜻:'좋아! 네 개미가 뭐라고 말해?',example:'Woof!'
 }));
 assert.equal(reply.action,'answer');
 assert.match(view(s).text,/puppy|dog/i);
 assert.match(view(s).ko,/강아지/);
 assert.doesNotMatch(view(s).ko,/개미/);
});

test('Korean recast, actual answer, no double credit, switching speakers',async()=>{
 const s=begin();
 assert.equal((await turn(s,'딸기 먹고 싶어')).count,undefined);
 assert.equal(view(s).text,'I want strawberries.');
 await turn(s,'루루랑 일본어로 이야기하자');
 assert.equal(view(s).text,'いちごが食べたい。');
 assert.equal(s.buddy,4);
 assert.equal((await turn(s,'いちごが食べたい')).count,true);
 assert.match(view(s).text,/どこ/);
 await turn(s,'중국어로 바꿔 줘');
 assert.match(view(s).text,/坐哪/);
 await turn(s,'树下');await turn(s,'한국어로 하자');
 assert.match(view(s).text,/한입/);
 await turn(s,'응');
 assert.equal(view(s).phase,'chat');
});
test('topic, context and hint translation survive switches',async()=>{
 const s=begin();
 await turn(s,'I like trains.');
 assert.match(view(s).text,/by train/);
 await turn(s,'일본어로 하자');
 assert.match(view(s).text,/電車/);
 await turn(s,'海に行こう！');
 assert.match(view(s).text,/砂で/);
 await turn(s,'중국어로 하자');
 assert.match(view(s).text,/沙子/);
 await turn(s,view(s).examples[0].answer);
 assert.match(view(s).text,/沙堡/);
 await turn(s,'한국어로 하자');
 assert.match(view(s).text,/모래성/);
 await turn(s,'다시 시작');
 assert.equal(s.history.length,0);
 assert.equal(view(s).phase,'picnic');
});
test('arbitrary free-form replies use context and reject unsafe responses',async()=>{
 const s=begin();let previous;
 const fake=async messages=>{
   previous=messages;
   if(messages.at(-1)?.content==='I am flying.')return {text:'What is flying?',한국어뜻:'뭐가 날고 있니?',example:'A kite!'};
   return {text:'What can you see?',한국어뜻:'뭐가 보여?',example:'A kite!',예문뜻:'연이 보여!'};
 };
 await turn(s,'I am flying.',fake);
 await turn(s,'A kite!',fake);
 assert.ok(previous.some(m=>m.content==='I am flying.'));
 assert.equal(previous.at(-1).content,'A kite!');
 assert.equal(view(s).ko,'뭐가 보여?');
 await turn(s,'I can see clouds.',async()=>({...await fake([]),text:'Tell me your address.'}));
 assert.doesNotMatch(view(s).text,/address/);
 await turn(s,'내 전화번호는',fake);
 assert.ok(view(s).safety);assert.deepEqual(s.history,[]);
});
test('no unrecorded clip is returned',async()=>{
 for(let buddy=0;buddy<6;buddy++){
  const s=begin({buddy,lang:1});
  for(const text of ['딸기','I want strawberries','By the flowers.','Yes!']){
   await turn(s,text);
   const clip=view(s).clip;
   assert.ok(clip===null||clip>=0&&clip<=([0,4,5].includes(buddy)?7:4));
  }
 }
});

test('Talky is the first teacher, with no reassignment of old friend IDs or animal words',async()=>{
 const s=begin();
 assert.equal(s.buddy,5);
 assert.equal(view(s).clip,0);
 await turn(s,'디노 불러 줘');
 assert.equal(s.buddy,0);
 await turn(s,'토키랑 일본어로 이야기하자');
 assert.equal(s.buddy,5);assert.equal(s.lang,2);
 await turn(s,'토키데이, 바우 불러 줘');
 assert.equal(s.buddy,3);
 await turn(s,'토끼');
 assert.equal(s.buddy,3);
 await turn(s,'Talky please');
 assert.equal(s.buddy,5);
});

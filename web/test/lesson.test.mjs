import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';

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

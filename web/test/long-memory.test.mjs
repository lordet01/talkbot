import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {playMemory} from '../play-memory.mjs';
import {begin,turn} from '../lesson.mjs';
import {eventFor} from '../public/play-recall.js';

const day=86400000,now=Date.parse('2027-01-01T14:59:55Z'),tomorrow=now+6000;
function fixture(t,single=false){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=ON;
  CREATE TABLE learners(id TEXT PRIMARY KEY);
  INSERT INTO learners VALUES('a'),('b');
  CREATE TABLE play_memory(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
   version TEXT NOT NULL,enabled INTEGER NOT NULL,scene TEXT,beat TEXT,day TEXT,source TEXT,
   session INTEGER NOT NULL DEFAULT 0,seq INTEGER NOT NULL DEFAULT 0)`);
 const store=playMemory(db,fn=>fn());
 const setup=(action,at=now,extra={})=>store.configure('a',{...store.read('a',at),action,...extra},at);
 setup(single?'on':'multi');
 let seq=0;
 function save(topic,stage,word,at=now,source='voice',session=100){
  const prior=store.read('a',at),landing={topic,stage:'act-'+stage};
  return store.record('a',prior.version,landing,session,++seq,source,at,
    {schema:1,revision:prior.revision,event:eventFor(landing,word,source)});
 }
 return {db,store,save,setup,read:(at=now)=>store.read('a',at)};
}
function conversation(memory){
 const state={...begin({welcome:true}),memory};
 return async text=>{
  const r=await turn(state,text,async()=>{throw Error('unexpected inference')});
  assert.ok(!r.count);
  return state.reply.text;
 };
}
test('legacy migration preserves the original KST deadline and does not infer a role',t=>{
 const {save,setup,read}=fixture(t,true);
 save('driver','stop','정지');
 const upgraded=setup('multi',now+10*day);
 assert.equal(upgraded.items[0].remaining,4);
 assert.equal(upgraded.items[0].role,null);
 assert.equal(read(now+14*day).items.length,0);
});
test('next morning, one grounded invitation restores role, colour and location without advancing the book',async t=>{
 const {save,read}=fixture(t);
 save('whistle','0','내가 칙칙 할래');
 save('whistle','blue','파란 기차');
 save('whistle','2','칙칙');
 save('driver','0','내가 기사야');
 save('driver','narrow','너무 커');
 const memory=read(tomorrow);
 assert.equal(memory.items[0].age,1);
 const speak=conversation({...memory,preferred:['train']});
 assert.doesNotMatch(await speak('안녕 토키'),/기차|버스/);
 assert.match(await speak('뭐 할까'),/어제.*파란 기차.*칙칙.*터널.*다리/);
 assert.match(await speak('무슨 색이야'),/파란/);
 assert.match(await speak('칙칙'),/다리/);
 assert.match(await speak('어제 버스에서 내가 뭐였지?'),/기사님.*지붕/);
 assert.match(await speak('지붕 열어줘'),/공룡이 쏙/);
 assert.match(await conversation(memory)('어제 우리 뭐 했어?'),/버스/);
 assert.match(await conversation(memory)('어제 기차는 무슨 색이었어?'),/파란 기차/);
 assert.doesNotMatch(await conversation(memory)('그제 내가 뭐였지?'),/기사님|칙칙/);
 assert.match(await conversation(memory)('어제 강아지 그림책 읽었지?'),/모르겠/);
 assert.equal(read(tomorrow).revision,memory.revision);
});
test('unconfirmed speech, replay, source mismatch and a second day never invent historical facts',async t=>{
 const {save,read}=fixture(t);
 save('driver','0','내가 기사야');
 save('driver','roof','응');
 save('whistle','0','몰라');
 save('teacher','0','토키가 먼저 해');
 save('driver','0','',now,'touch');
 save('puppy','2','다음');
 assert.equal(read().items.length,1);
 assert.equal(read().items[0].beat,'act-0');
 save('driver','stop','스톱',tomorrow);
 assert.equal(read(tomorrow).items[0].role,null);
 assert.match(await conversation(read(tomorrow))('어제 내가 기사였지?'),/모르겠/);
 assert.match(await conversation(read(tomorrow))('나도 기사였지?'),/모르겠/);
});
test('corrections replace a role, daily snooze expires, touch only updates a scene',t=>{
 const {save,read,store}=fixture(t);
 save('driver','0','내가 기사야');
 save('dino','0','아니 내가 손님이야');
 save('dino','go','',now,'touch');
 const m=read();
 assert.equal(m.items.length,1);
 assert.equal(m.items[0].role,'dino');
 store.record('a',m.version,{stage:'aside',topic:'different'},100,4,'voice',now,{schema:1,revision:m.revision,dismiss:'dinosaur'});
 assert.equal(read().items[0].paused,true);
 assert.equal(read(tomorrow).items[0].paused,false);
 assert.equal(read(now+29*day).items[0].remaining,1);
 assert.equal(read(now+30*day).items.length,0);
 store.prune(now+30*day);
 assert.equal(read().items.length,0);
});
test('capacity, stale tab, sibling, single downgrade, clear, off and cascade boundaries',t=>{
 const {db,save,store,read,setup}=fixture(t);
 save('driver','0','내가 기사야');
 save('whistle','0','내가 칙칙 할래');
 save('puppy','1','멍멍');
 save('ball','roll','',now,'touch');
 const before=read();
 assert.deepEqual(before.items.map(x=>x.id),['ball','dog','train']);
 assert.equal(store.read('b',now).enabled,false);
 const removed=setup('remove',now,{id:'dog'});
 assert.notEqual(removed.version,before.version);
 assert.throws(()=>setup('off',now,{version:before.version}),/MEMORY_CHANGED/);
 const mark={schema:1,revision:before.revision,event:'act'};
 store.record('a',before.version,{stage:'act-1',topic:'puppy'},101,1,'voice',now,mark);
 assert.deepEqual(read(),removed);
 const one=setup('on');
 assert.equal(one.key,'ball');
 assert.ok(!one.items);
 setup('multi');
 setup('clear');
 assert.equal(read().items.length,0);
 save('whistle','0','내가 칙칙 할래');
 setup('off');
 assert.equal(db.prepare('SELECT count(*) n FROM play_scenes').get().n,0);
 setup('multi');
 save('whistle','0','내가 칙칙 할래');
 db.exec("DELETE FROM learners WHERE id='a'");
 assert.equal(db.prepare('SELECT count(*) n FROM play_scenes').get().n,0);
});

test('child stories, unrelated memories, rejection and an ambiguous request to forget never pull a second scene',async t=>{
 const {save,read}=fixture(t);
 save('whistle','0','내가 칙칙 할래');
 save('driver','0','내가 기사야');
 const memory=read(tomorrow);
 const speak=conversation(memory);
 assert.match(await speak('안녕'),/다시 만나/);
 assert.match(await speak('응'),/기사님/);
 assert.match(await speak('또 버스야?'),/빗방울/);
 assert.doesNotMatch(await speak('뭐 할까?'),/버스|기사님/);
 const hesitant=conversation(memory);
 assert.match(await hesitant('그 놀이 잊어 줘'),/멈출게/);
 assert.doesNotMatch(await hesitant('어제 뭐 했지'),/기차|기사님/);
 assert.match(await conversation(memory)('어제 무슨 이야기 했어?'),/기사님/);
 assert.doesNotMatch(await conversation(memory)('어제 로봇 놀이 기억나?'),/버스|기차/);
 const state={...begin({welcome:true}),memory};
 await turn(state,'오늘 할머니랑 놀았어',async()=>({text:'할머니랑 즐거웠구나!',example:'같이 놀았어!'}));
 assert.doesNotMatch(state.reply.text,/기차|버스|어제/);
});

test('아까 only restores this call, never a bookmark from a previous call',async t=>{
 const {save,read}=fixture(t);
 save('driver','0','내가 기사야');
 const speak=conversation(read(tomorrow));
 assert.doesNotMatch(await speak('아까 하던 거'),/기사님|버스/);
 await speak('내가 칙칙 할래');
 assert.match(await speak('아까 하던 거'),/네가 칙칙/);
 assert.match(await speak('어제 하던 거 하자'),/기사님/);
});

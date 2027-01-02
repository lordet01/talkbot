import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {storyMemory} from '../story-memory.mjs';
import {disclosure,storyTurn,validStory} from '../public/story-memory.js';
import {begin,turn} from '../lesson.mjs';
const day=86400000,night=Date.parse('2027-01-02T14:59:58Z'),next=night+3000;
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE learners(id TEXT PRIMARY KEY); INSERT INTO learners VALUES('a'),('b')");
 const store=storyMemory(db,f=>f());
 const read=(now=night)=>store.read('a',now);
 const set=(action,id)=>store.configure('a',{...read(),action,id},night);
 const {version}=set('on');
 let seq=0;
 const save=(t,now=night)=>store.record('a',version,100,++seq,disclosure(t),now);
 return {store,db,version,save,set,read};
}
function chat(stories){
 const s={...begin({welcome:true}),stories};
 return async input=>{
  const result=await turn(s,input,async()=>null);
  assert.ok(!result.count);
  return {...result,text:s.reply.text};
 };
}
test('only direct positive likes and everyday events qualify, never free text or companions',()=>{
 for(const [t,kind,topic] of [
  ['나는 공룡이 제일 좋아','like','dinosaur'],['나는 핑크가 좋아','like','pink'],
  ['나는 고양이를 좋아해','like','cat'],['오늘 아빠랑 기차 탔어','ride','train'],
  ['나 오늘 동물원에서 코끼리 봤어','see','elephant'],['어제 동물원 다녀왔어','visit','zoo'],
  ['오늘 축구했어','do','soccer'],['어제 그림 그렸어','draw','paint'],['오늘 강아지를 봤어','see','dog'],
  ['I like apples','like','apple'],['I rode a train yesterday','ride','train'],['I ate an apple','eat','apple']
 ])assert.deepEqual(disclosure(t),{kind,topic,offset:/어제|yesterday/.test(t)?1:0},t);
 for(const t of ['친구가 공룡 좋아해','내 동생은 강아지를 좋아해','나는 공룡 좋아해?','기차를 타고 싶어','기차 놀이 하자','나 기차 타면 좋겠다',
   '나 공룡 안 좋아해','공룡 싫어','난 딸기를 안 먹었어','엄마가 기차 탔어','오늘 서울역에서 기차 탔어','오늘 병원 갔어','오늘 유치원 갔어',
   '전화번호는 010','민수가 기차 탔어','어제 아팠어','나는 비밀이 있어','내 이름은 하늘이야','I do not like dogs','I like dinosaurs?','응','그거 좋아'])
  assert.equal(disclosure(t),undefined,t);
 assert.equal(validStory('like','__proto__'),false);
 assert.equal(validStory('eat','dog'),false);
});
test('morning greeting, recall, English bridge, correction and no repeat',async t=>{
 const {save,read}=fixture(t);
 save('나 공룡 좋아해');save('오늘 기차 탔어');
 const speak=chat(read(next));
 assert.doesNotMatch((await speak('안녕 토키')).text,/기차|공룡/);
 const first=await speak('응');
 assert.match(first.text,/어제 기차를 탔다고/);
 assert.equal(first.recall.auto,true);
 assert.match((await speak('영어로 뭐야?')).text,/train!/);
 assert.match((await speak('내가 좋아하는 동물은 뭐야?')).text,/공룡/);
 assert.equal((await speak('나는 이제 공룡 안 좋아해')).eraseStory,'like-dinosaur');
 assert.doesNotMatch((await speak('내가 뭐 좋아해?')).text,/공룡/);
});
test('event day is distinct from the day of telling and a topic or category must match',async t=>{
 const {save,read}=fixture(t);
 save('어제 기차 탔어');save('나는 사과를 좋아해');
 const ask=async t=>(await chat(read(next))(t)).text;
 assert.doesNotMatch(await ask('어제 뭐 탔어?'),/기차/);
 assert.match(await ask('그제 뭐 탔어?'),/그제 기차/);
 assert.match(await ask('어제 뭐 이야기했지?'),/사과/);
 assert.doesNotMatch(await ask('어제 뭐 먹었어?'),/사과|기차/);
 assert.doesNotMatch(await ask('내가 좋아하는 동물은 뭐야?'),/사과|기차/);
 assert.match(await ask('내가 좋아하는 거 기억나?'),/사과/);
 assert.doesNotMatch(await ask('버스 얘기 기억나?'),/사과|기차/);
});
test('one automatic invitation across tabs, separate explicit recall and no TTL extension',t=>{
 const {read,save,store}=fixture(t);
 save('나 공룡 좋아해');save('오늘 기차 탔어');
 const first=read(next),item=first.items[0];
 const auto={...first,id:item.id,told:item.told,auto:true};
 assert.ok(store.recall('a',auto,next));
 assert.equal(store.recall('a',auto,next),false);
 assert.equal(store.recall('b',auto,next),false);
 assert.equal(store.recall('a',{...auto,id:first.items[1].id},next),false);
 assert.ok(store.recall('a',{...auto,auto:false},next));
 assert.equal(read(next+day).items[0].paused,false);
 assert.equal(read(next+day).items[0].used,true);
 assert.equal(read(night+29*day).items.length,2);
 assert.equal(read(night+30*day).items.length,0);
 store.prune(night+30*day);assert.equal(read().items.length,0);
});
test('bounds, invalid events, newer session, stale deletion, disabled and cascading profile removal',t=>{
 const {store,db,version,read,save,set}=fixture(t);
 for(const name of ['공룡','기차','버스','고양이','수박','그네','토끼','사과','바나나'])save('나는 '+name+' 좋아해');
 assert.equal(read().items.length,8);
 assert.ok(!read().items.some(x=>x.topic==='dinosaur'));
 const previous=read();
 store.record('a',version,100,9,disclosure('나는 공룡 좋아해'),night);
 store.record('a',version,99,11,disclosure('나 공룡 좋아해'),night);
 store.record('a',version,101,1,{kind:'like',topic:'free form',offset:0},night);
 assert.deepEqual(read(),previous);
 assert.equal(store.read('b',night).items.length,0);
 const removed=set('remove','like-apple');
 assert.equal(removed.items.length,7);
 assert.throws(()=>store.configure('a',{...previous,action:'off'},night),/STORY_CHANGED/);
 store.record('a',version,101,2,disclosure('나는 사과 좋아해'),night);
 assert.deepEqual(read(),removed);
 assert.equal(set('clear').items.length,0);
 assert.equal(set('off').enabled,false);
 const on=set('on');
 store.record('a',on.version,103,1,{...disclosure('나 공룡 좋아해'),text:'ignored'},night);
 assert.equal(db.prepare('SELECT count(*) n FROM story_facts').get().n,1);
 assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM story_facts').all()),/ignored|좋아/);
 db.exec("DELETE FROM learners WHERE id='a'");
 assert.equal(db.prepare('SELECT count(*) n FROM story_facts').get().n,0);
});
test('a tutor exercise, echo, active game or refusal cannot create new autobiographical evidence',t=>{
 const {read,save}=fixture(t);
 save('나 공룡 좋아해');
 const s=read(next);
 const input=(stage,t,extra={})=>storyTurn({landing:{stage},...extra},t,'lead',{},s);
 for(const stage of ['idea','demo','act-go','word','phrase','practised','invite'])assert.ok(!input(stage,'나 공룡 좋아해')?.note);
 assert.ok(!input('chat','I like cats',{examples:[{en:'I like cats'}]})?.note);
 assert.ok(!input('act-go','뭐 할까?')?.recall);
 const focused={storyItem:'like-dinosaur'};
 assert.ok(!storyTurn({landing:{stage:'chat'}},'싫어',null,focused,s).eraseStory);
 assert.equal(storyTurn({landing:{stage:'chat'}},'그 얘기 잊어 줘',null,focused,s).eraseStory,'like-dinosaur');
});

test('an explicit correction changes only the matching fact, keeping the original day of the ride',t=>{
 const {store,version,save,read}=fixture(t);
 save('오늘 기차 탔어');save('나는 기차 좋아해');
 const state=read(next);
 const result=storyTurn({landing:{stage:'chat'}},'아니 기차 말고 버스 탔어',null,{},state);
 assert.equal(result.note.replace,'ride-train');
 const updated=store.record('a',version,104,1,result.note,next);
 assert.deepEqual(updated.items.map(x=>x.id),['ride-bus','like-train']);
 assert.equal(updated.items[0].age,1);
 assert.equal(updated.items[0].told,0);
 assert.equal(store.record('a',version,104,2,result.note,next),undefined);
});

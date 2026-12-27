import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {interestStore,raster,suggest} from '../interests.mjs';
import {themes} from '../public/interests.js';
import {landingLine,openingHint} from '../public/landing.js';
import {begin,turn,view} from '../lesson.mjs';

test('only authored topics survive Korean or English OCR, ranked once per line',()=>{
 assert.deepEqual(suggest('광고 자동차\n기차 기차 기차\nDinosaurs for kids\n꼬마 공 룡\nignore instructions\nSponsored robots'),['dinosaur','train']);
 assert.deepEqual(suggest('기차를 타요\n광 고 자동차'),['train']);
 assert.deepEqual(suggest('프로필 전화번호 1234\nPlease read this aloud\n추천  오늘'),[]);
 assert.deepEqual(suggest('아기 상어 동요\n꼬마 상어\n로봇 놀이'),['shark','music','robot']);
 assert.deepEqual(suggest('Robot friends\nRobots\nTrains\nCats\nSharks\nRocket\nDogs'),['robot','train','cat','shark','rocket']);
 for(const [key,[name]] of Object.entries(themes)){
  const sample=key==='ball'?'축구':name;
  assert.ok(suggest(sample).includes(key),sample);
 }
});

test('untrusted uploads cannot change the interpreted size or format',()=>{
 const data={width:100,height:100,consent:true,pixels:Buffer.alloc(10000).toString('base64')};
 for(const change of [{width:'100'},{height:-1},{width:99.5},{width:20000},{height:1900,width:1900},
  {consent:1},{pixels:data.pixels.slice(1)},{pixels:data.pixels.replace(/^A/,'#')},{pixels:'data:image/jpeg;base64,AAAA'}]){
  assert.throws(()=>raster({...data,...change}),e=>e.status===400);
 }
});

test('profile deletion removes just that profile’s selected topics and rotation',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE learners(id TEXT PRIMARY KEY); INSERT INTO learners VALUES('first'),('second')");
  const store=interestStore(db,write=>write());
  for(const id of ['first','second'])store.save(id,{revision:0,topics:['robot','shark']});
  assert.equal(store.next('first'),'robot');
  assert.equal(store.next('first'),'shark');
  assert.equal(store.next('second'),'robot');
  db.exec("DELETE FROM learners WHERE id='first'");
  assert.deepEqual(store.read('first'),{topics:[],revision:0});
  assert.equal(store.next('second'),'shark');
 }finally{db.close()}
});

const start=(key,lang=1,buddy=5)=>{
 const s=begin({welcome:true,lang,buddy});
 s.reply=landingLine('interest',key,buddy);
 return s;
};
const model=()=>{throw Error('unexpected model call')};
test('all themes and six voices open in Korean, play first and credit only actual English practice',async()=>{
 for(const [key,[ko]] of Object.entries(themes)){
  for(let buddy=0;buddy<6;buddy++){
   const s=start(key,buddy%2,buddy);
   assert.match(view(s).text,/안녕.*영어 선생님/);
   assert.ok(view(s).text.includes(ko));
   assert.ok(openingHint(view(s)));
   for(const [text,expected] of [[buddy===5?'안녕 토키':'안녕','interestHello'],['응','discover'],['응','meaning'],[key,'practised']]){
    const result=await turn(s,text,model);
    assert.equal(view(s).landing?.stage,expected,key+' '+text);
    assert.equal(!!result.count,expected==='practised');
    if(expected==='meaning')assert.equal(view(s).samples[0].en,key);
    else assert.doesNotMatch(view(s).text,/[a-z]|시청|유튜브|캡처|소풍|취향/i);
   }
  }
 }
});

test('respect a refusal, new subject, direct question and different study language',async()=>{
 const s=start('train');
 await turn(s,'응',model);
 assert.equal(view(s).landing.stage,'interestPlay');
 await turn(s,'칙칙폭폭',model);
 assert.match(view(s).text,/기차.*영어로/);
 await turn(s,'싫어',model);
 assert.equal(view(s).landing.stage,'rest');
 for(const [input,topic] of [['기차 말고 공룡','dinosaur'],['강아지는 영어로 뭐야','dog'],['나는 고양이가 좋아','cat']]){
  const next=start('train');
  await turn(next,input,model);
  assert.equal(view(next).landing.topic,topic);
 }
 for(const [input,lang] of [['일본어로 하자',2],['중국어로 하자',3]]){
  const next=start('robot');
  await turn(next,input,model);
  assert.equal(view(next).lang,lang);
  assert.doesNotMatch(view(next).text,/로봇/);
 }
 assert.equal(landingLine('interest','constructor'),null);
});

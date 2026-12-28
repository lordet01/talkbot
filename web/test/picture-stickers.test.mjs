import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {once} from 'node:events';
import {request} from 'node:http';
import {makeApp} from '../server.mjs';
import {rewardsStore} from '../rewards.mjs';
import {pictureWords} from '../public/worksheet.js';

test('a picture sticker and worksheet credit commit once together, including on a pre-sticker database',t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=on;
 CREATE TABLE learners(id TEXT PRIMARY KEY);
 INSERT INTO learners VALUES('first'),('second');
 CREATE TABLE picnic_rewards(owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  event TEXT NOT NULL,day TEXT NOT NULL,awarded INTEGER NOT NULL,PRIMARY KEY(owner,event));
 INSERT INTO picnic_rewards VALUES('first','00000000-0000-0000-0000-000000000000:1','2026-01-05',1);`);
 const atomic=fn=>{
  db.exec('BEGIN');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 };
 const r=rewardsStore(db,atomic),time=Date.parse('2026-01-05T11:00:00+09:00');
 const key=n=>'00000000-0000-0000-0000-000000000000:'+n;
 let count=0;
 const play=(n,word,record=()=>count++)=>r.awardPicture('first',key(n),word,record,time);
 assert.deepEqual(r.read('first').stickers,[]);
 assert.equal(play(1,'dog').duplicate,true);
 assert.throws(()=>play(2,'invented'),/WORKSHEET/);
 assert.throws(()=>play(2,'dog',()=>{throw Error('abort')}),/abort/);
 assert.deepEqual(r.read('first').stickers,[]);
 assert.equal(r.read('first').attempts,1);
 const words=pictureWords.map(c=>c.word);
 for(const [i,word] of words.entries()){
  const result=play(i+2,word);
  assert.equal(result.earned,i<2);
  assert.equal(result.stickers[0],word);
  assert.equal(play(i+2,'cat').duplicate,true);
 }
 const again=play(100,words[0]);
 assert.equal(count,words.length+1);
 assert.equal(again.total,3);
 assert.equal(again.lastWord,null);
 assert.deepEqual(again.stickers,words.slice().reverse());
 assert.deepEqual(rewardsStore(db,atomic).read('first').stickers,again.stickers);
 assert.deepEqual(r.read('second').stickers,[]);
 r.awardPicture('second',key(1),'cat',()=>{});
 db.exec("DELETE FROM learners WHERE id='first'");
 assert.deepEqual(r.read('first').stickers,[]);
 assert.deepEqual(r.read('second').stickers,['cat']);
});

// Loopback only. No external identity provider, speech session or paid calls.
async function fixture(t){
 const env={PUBLIC_ORIGIN:'https://tutor.example',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'};
 const server=makeApp({env,verify:async(_,id)=>id}).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 return async account=>{
  let cookie='',tag;
  const post=async(path,data={},status=200)=>{
   const headers={host:'tutor.example',origin:env.PUBLIC_ORIGIN,cookie,'x-dorani':'web','content-type':'application/json'};
   const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/'+path,method:'POST',headers});
   req.end(JSON.stringify({tag,...data}));
   const [res]=await once(req,'response');
   res.setEncoding('utf8');
   let raw='';
   for await(const chunk of res)raw+=chunk;
   assert.equal(res.statusCode,status,path+' '+raw.slice(0,120));
   cookie=res.headers['set-cookie']?.[0]?.split(';')[0]??cookie;
   const result=JSON.parse(raw);
   if(result.historyTag)tag=result.historyTag;
   return result;
  };
  await post('session');
  await post('google',{credential:account});
  return post;
 };
}

test('only the current child’s new touch completion updates their album and worksheet count',async t=>{
 const login=await fixture(t),post=await login('family');
 const first=await post('session'),{journal}=await post('start');
 const play=(round,word,props={},status=200)=>
  post('growth/worksheet',{journal,round,word,sticker:true,...props},status);
 assert.deepEqual(first.picnic.stickers,[]);
 await play(1,'dog',{tag:'stale'},401);
 await play(1,'dog',{journal:'stale'},409);
 await play(1,'fake',{},400);
 await play(1,'dog',{sticker:'true'},400);
 await play(1,'dog',{game:'animal'},400);
 const normal=await post('growth/worksheet',{journal,round:1,word:'apple'});
 assert.deepEqual(normal.picnic.stickers,[]);
 assert.deepEqual((await play(1,'apple')).picnic.stickers,[]);
 const done=await play(3,'train');
 assert.deepEqual(done.picnic.stickers,['train']);
 assert.equal(done.growth.count,2);
 for(const round of [3,2]){
  const late=await play(round,'cat');
  assert.deepEqual(late.picnic.stickers,['train']);
  assert.equal(late.growth.count,2);
 }
 const game=await post('picnic/complete',{journal,round:4,game:'animal',choices:[0],sticker:true,word:'dog'});
 assert.deepEqual(game.picnic.stickers,['train']);
 const cap=await play(5,'ice cream');
 assert.equal(cap.picnic.earned,false);
 assert.equal(cap.picnic.lastWord,'dog');
 assert.deepEqual(cap.picnic.stickers,['ice cream','train']);
 const growth=await post('growth');
 assert.equal(growth.counts.word,3);
 assert.equal(growth.counts.talk,0);
 assert.equal(growth.weekly.games,1);
 assert.deepEqual(growth.weekly.words,['dog']);
 const other=await login('other'),tablet=await login('family');
 assert.deepEqual((await other('session')).picnic.stickers,[]);
 assert.deepEqual((await tablet('session')).picnic.stickers,cap.picnic.stickers);
 const sibling=await post('profiles/add',{name:'하늘',avatar:2});
 assert.deepEqual(sibling.picnic.stickers,[]);
 const next=await post('start');
 await play(6,'dog',{tag:first.historyTag},401);
 await play(6,'dog',{},409);
 assert.deepEqual((await play(1,'cat',{journal:next.journal})).picnic.stickers,['cat']);
 assert.deepEqual((await post('profiles/switch',{id:first.activeProfile})).picnic.stickers,cap.picnic.stickers);
});

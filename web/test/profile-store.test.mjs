import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {accounts,digest,deviceSeconds} from '../auth.mjs';

function device(){
 return {
  headers:{},
  setHeader(name,value){
   assert.equal(name,'Set-Cookie');
   this.headers.cookie=value.split(';')[0];
  }
 };
}
function memory(t){
 const users=accounts(':memory:',false);
 t.after(()=>users.close());
 return users;
}

test('legacy sessions retain their learner, switching rotates one device and preference survives restart',t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const dir=mkdtempSync(join(tmpdir(),'talkyday-family-'));
 const path=join(dir,'family.sqlite');
 const db=new DatabaseSync(path);
 db.exec(`CREATE TABLE learners(id TEXT PRIMARY KEY,lang INTEGER NOT NULL,buddy INTEGER NOT NULL,turns INTEGER NOT NULL);
  INSERT INTO learners VALUES('family',2,5,88),('other',1,1,12);
  CREATE TABLE sessions(id TEXT PRIMARY KEY,learner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
  CREATE TABLE english(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,rev TEXT NOT NULL,data TEXT NOT NULL);
  INSERT INTO english VALUES('family','old','{"level":3}')`);
 const expires=Date.now()+3600000;
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest('legacy'),'family',expires);
 db.close();
 let users=accounts(path,false);
 t.after(()=>{users.close();rmSync(dir,{recursive:true,force:true})});
 const tablet=device(),phone=device();
 tablet.headers.cookie='local_dorani=legacy';
 const old={headers:{...tablet.headers}};
 const first=users.read(tablet);
 users.renew(tablet,tablet,first);
 assert.equal(tablet.headers.cookie,old.headers.cookie);
 const renewed=users.read(tablet);
 assert.equal(renewed.expires,Date.now()+deviceSeconds*1000);
 assert.equal(renewed.id,first.id);
 assert.equal(first.account,'family');
 assert.equal(first.learner,'family');
 assert.equal(first.turns,88);
 assert.equal(users.course.read(first).profile.level,3);
 const firstId=users.profiles.active(first);
 assert.match(firstId,/^[a-f0-9-]{36}$/);
 assert.deepEqual(users.profiles.list(first),[{id:firstId,name:'첫째',avatar:0}]);
 assert.equal(users.profiles.multiple(first),false);
 const otherDevice=users.create(phone,'family');
 users.history.handle(first.learner,null,'preference',{enabled:true});
 users.growth.record(first.learner,'book');
 users.support.save(first,{seen:4,level:2,streak:1,strain:0});
 const id=users.profiles.add(first,{name:'  Ｊｏｙ  ',avatar:7});
 assert.equal(users.profiles.multiple(first),true);
 assert.equal(users.profiles.active(first),firstId);
 assert.equal(users.profiles.list(first)[1].name,'Joy');
 t.mock.timers.tick(2*3600000);
 const second=users.profiles.switch(tablet,renewed,id);
 assert.equal(second.account,first.account);
 assert.equal(second.expires,renewed.expires);
 assert.notEqual(second.id,first.id);
 assert.notEqual(second.learner,id);
 assert.notEqual(second.learner,first.learner);
 assert.equal(users.read(tablet).learner,second.learner);
 assert.equal(users.read(old),undefined);
 assert.throws(()=>users.profiles.switch(tablet,first,firstId),{status:401});
 assert.equal(users.read(phone).id,otherDevice.id);
 assert.equal(users.read(phone).learner,first.learner);
 assert.equal(second.turns,0);
 assert.equal(users.course.read(second).rev,'new');
 assert.equal(users.history.enabled(second.learner),false);
 assert.equal(users.growth.read(second.learner).total,0);
 assert.equal(users.support.read(second),null);
 const back=users.profiles.switch(tablet,second,firstId);
 assert.notEqual(back.id,first.id);
 assert.equal(users.read(old),undefined);
 assert.equal(users.course.read(back).rev,'old');
 assert.equal(users.support.read(back).level,2);
 users.profiles.switch(tablet,back,id);
 users.close();
 users=accounts(path,false);
 const again=users.create(device(),'family');
 assert.equal(again.learner,second.learner);
 assert.equal(users.profiles.active(again),id);
 assert.equal(users.profiles.active(users.read(phone)),firstId);
 assert.equal(users.profiles.active(users.read(tablet)),id);
 assert.equal(users.create(device(),'other').turns,12);
});

test('only family profiles can be selected, edited or deleted and normalized nicknames must be unique',t=>{
 const users=memory(t),p=users.profiles;
 const a=users.create(device(),'a'),b=users.create(device(),'b');
 const child={name:'Joy',avatar:2};
 const id=p.add(a,child);
 p.add(b,child);
 for(const name of [false,{},null,'','🔑','이 름','Sam1','abcdefghijk','x\u0000y']){
  assert.throws(()=>p.add(a,{...child,name}),{status:400,message:'PROFILE_NAME'});
 }
 for(const avatar of [null,'1',0.5,-1,8]){
  assert.throws(()=>p.add(a,{name:'지우',avatar}),{status:400,message:'PROFILE_AVATAR'});
 }
 assert.throws(()=>p.add(a,{...child,name:'  ＪOY '}),{status:400,message:'PROFILE_DUPLICATE'});
 assert.throws(()=>p.rename(a,{...child,id:p.active(a)}),{status:400,message:'PROFILE_DUPLICATE'});
 assert.throws(()=>p.add(users.create(device()),child),{status:403,message:'LOGIN'});
 assert.throws(()=>p.remove(a,p.active(a)),{status:400,message:'PROFILE_ACTIVE'});
 for(const foreign of [id,undefined,[],a.learner]){
  const missing={status:404,message:'PROFILE_MISSING'};
  assert.throws(()=>p.switch(device(),b,foreign),missing);
  assert.throws(()=>p.rename(b,{...child,id:foreign}),missing);
  assert.throws(()=>p.remove(b,foreign),missing);
 }
 p.rename(a,{id,name:'민아',avatar:3});
 assert.deepEqual(p.list(a)[1],{id,name:'민아',avatar:3});
 assert.equal(p.list(b)[1].name,'Joy');
 assert.equal(p.owners(a).length,2);
});

test('removing the original learner never restores it and family erase revokes all sibling sessions',t=>{
 const users=memory(t),p=users.profiles;
 const firstDevice=device(),secondDevice=device(),thirdDevice=device(),other=device();
 const first=users.create(firstDevice,'family');
 const otherFamily=users.create(other,'unrelated');
 const firstId=p.active(first);
 users.growth.record(first.learner,'talk');
 const id=p.add(first,{name:'둘째',avatar:1});
 const next=p.switch(secondDevice,users.create(secondDevice,'family'),id);
 users.growth.record(next.learner,'book');
 assert.equal(p.remove(next,firstId),first.learner);
 assert.equal(users.read(firstDevice),undefined);
 assert.equal(users.growth.read(first.learner).total,0);
 assert.equal(users.growth.read(next.learner).total,1);
 assert.throws(()=>p.remove(next,id),{status:400,message:'PROFILE_ACTIVE'});
 const again=users.create(thirdDevice,'family');
 assert.deepEqual(p.list(again),[{id,name:'둘째',avatar:1}]);
 const third=p.switch(thirdDevice,again,p.add(again,{name:'셋째',avatar:3}));
 users.history.handle(third.learner,null,'preference',{enabled:true});
 assert.deepEqual(p.owners(next),[next.learner,third.learner]);
 users.revoke(device(),next,true);
 assert.equal(users.read(secondDevice),undefined);
 assert.equal(users.read(thirdDevice),undefined);
 assert.equal(users.read(other).learner,otherFamily.learner);
 assert.equal(users.history.enabled(third.learner),false);
 assert.equal(users.growth.read(next.learner).total,0);
 const reset=users.create(device(),'family');
 assert.equal(p.list(reset).length,1);
 assert.notEqual(p.active(reset),firstId);
 assert.equal(users.growth.read(reset.learner).total,0);
});

test('averages need ten other households and each household contributes one sibling average',t=>{
 const users=memory(t),p=users.profiles,g=users.growth;
 const now=Date.parse('2026-10-01T12:00:00+09:00'),day=86400000;
 const viewer=users.create(device(),'viewer');
 const compare=()=>g.courseComparison(viewer.learner,1,1,now);
 function participate(u,full){
  g.enroll(u.learner,'6-7',now-7*day);
  g.record(u.learner,'talk',now);
  if(!full)return;
  for(let i=0;i<35;i++)g.record(u.learner,'talk',now-i%7*day);
  const {rev,profile}=users.course.read(u);
  profile.read.book=1;
  profile.review.word={stage:1};
  users.course.save(u,rev,profile);
 }
 function sibling(u){
  const id=p.add(u,{name:'둘째',avatar:1});
  return p.switch(device(),users.create(device(),u.account),id);
 }
 participate(viewer,true);
 participate(sibling(viewer),true);
 for(let i=1;i<=9;i++){
  const peer=users.create(device(),'peer-'+i);
  participate(peer,false);
  if(i===1)participate(sibling(peer),true);
 }
 assert.equal(g.read(viewer.learner,now).peer.state,'waiting');
 assert.equal(compare(),null);
 participate(users.create(device(),'peer-10'),false);
 // (35 + 1) / 2 + 9 = 27 of 350 weekly points. The viewer's two profiles never count.
 assert.deepEqual(g.read(viewer.learner,now).peer,{band:'6-7',state:'ready',average:10});
 assert.deepEqual(compare(),{books:5,words:5});
});

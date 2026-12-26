import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {growthStore,todayKey} from '../growth.mjs';
import {courses} from '../english.mjs';

const day=86400000;
const now=Date.parse('2026-01-01T12:00:00+09:00');
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON; CREATE TABLE learners(id TEXT PRIMARY KEY)');
 const add=db.prepare('INSERT INTO learners VALUES(?)');
 const peers=Array.from({length:10},(_,i)=>'learner-'+i);
 for(const id of ['me','other',...peers])add.run(id);
 return {db,peers,...growthStore(db)};
}
function many(record,id,n,when){
 for(let i=0;i<n;i++)record(id,'talk',when);
}

test('KST day boundaries, including leap day, calendar year and activity at midnight',t=>{
 const {read,badge,record}=fixture(t);
 const midnight=Date.parse('2024-02-29T15:00:00Z');
 assert.equal(todayKey(midnight-1),'2024-02-29');
 assert.equal(todayKey(midnight),'2024-03-01');
 assert.equal(todayKey(now-day),'2025-12-31');
 assert.deepEqual(badge('me',midnight-1),{today:'2024-02-29',count:0,goal:5,streak:0});
 const empty=read('me',midnight-1);
 assert.equal(empty.days.length,35);
 assert.ok(empty.days.every(d=>d.count===0));
 assert.equal(empty.totalDays+empty.total+empty.streak+empty.best+empty.weekPoints,0);
 assert.deepEqual(empty.peer,{band:null,state:'off',average:null});
 record('me','talk',midnight-1);
 assert.deepEqual(badge('me',midnight),{today:'2024-03-01',count:0,goal:5,streak:1});
 record('me','word',midnight);
 assert.deepEqual(read('me',midnight).days.slice(-2),[
  {date:'2024-02-29',count:1},{date:'2024-03-01',count:1}
 ]);
 assert.equal(read('me',midnight).streak,2);
});

test('active and best streaks survive restarts and include days beyond the 35-day calendar',t=>{
 const {db,read,badge,record}=fixture(t);
 for(let i=44;i>=39;i--)record('me','play',now-i*day);
 for(let i=2;i>0;i--)record('me','word',now-i*day);
 const before=read('me',now);
 assert.deepEqual([before.streak,before.best,before.totalDays,before.total],[2,6,8,8]);
 assert.equal(before.days[0].date,todayKey(now-34*day));
 assert.equal(before.days[34].count,0);
 assert.equal(badge('me',now).streak,2);
 assert.equal(badge('me',now+day).streak,0);
 assert.equal(read('me',now+day).streak,0);
 assert.deepEqual(growthStore(db).read('me',now),before);
 record('me','test',now+day);
 assert.equal(read('me',now+day).streak,1);
 assert.equal(read('me',now+day).best,6);
 assert.deepEqual(read('me',now),before);
});

test('every category counts, daily caps only apply to seven-day goal points',t=>{
 const {record,badge,read}=fixture(t);
 many(record,'me',8,now-7*day);
 many(record,'me',2,now-6*day);
 many(record,'me',8,now-day);
 for(const kind of ['test','word','play','book','word','talk'])record('me',kind,now);
 const d=read('me',now);
 assert.deepEqual(d.counts,{talk:19,book:1,word:2,play:1,test:1});
 assert.equal(d.total,24);
 assert.equal(d.totalDays,4);
 assert.equal(d.weekPoints,12);
 assert.deepEqual(badge('me',now),{today:d.today,count:6,goal:5,streak:2});
 assert.equal(read('other',now).total,0);
 for(const kind of ['unknown','total','constructor',null,['word']]){
  assert.throws(()=>record('me',kind,now),{status:400,message:'KIND'});
 }
 assert.deepEqual(read('me',now),d);
});

test('peer results need ten other active opt-ins, share only a rounded cohort average',t=>{
 const {record,read,enroll,peers}=fixture(t);
 const start=now-6*day;
 const band='6-7';
 const waiting={band,state:'waiting',average:null};
 for(const id of ['me',...peers])enroll(id,band,start-day);
 for(let i=0;i<7;i++){
  many(record,'me',5,start+i*day);
  for(const id of peers.slice(0,6))many(record,id,2,start+i*day);
 }
 for(const id of peers.slice(6,9))many(record,id,8,now);
 enroll('other','4-5',start);
 many(record,'other',15,now);
 many(record,peers[9],8,start-day);
 assert.deepEqual(read('me',now).peer,waiting);
 many(record,peers[9],8,now);
 // 6 * 14 + 4 * 5 = 104 of 350. The viewer's 35 points don't count.
 assert.equal(read('me',now).weekPoints,35);
 assert.deepEqual(read('me',now).peer,{band,state:'ready',average:30});
 assert.deepEqual(read('me',now+7*day).peer,waiting);
 enroll(peers[9],null,now);
 assert.deepEqual(read('me',now).peer,waiting);
 assert.deepEqual(read(peers[9],now).peer,{band:null,state:'off',average:null});
 assert.equal(read(peers[9],now).total,16);
});

test('no prior activity is shared on opt-in, opt-out or switching bands, even within one day',t=>{
 const {db,record,read,enroll,peers}=fixture(t);
 const band='8-9';
 enroll('me',band,now);
 for(const id of peers){
  many(record,id,9,now-day);
  many(record,id,5,now);
  enroll(id,band,now);
 }
 assert.equal(read('me',now).peer.state,'waiting');
 for(const id of peers)record(id,'play',now+1);
 assert.deepEqual(read('me',now+1).peer,{band,state:'ready',average:5});
 const id=peers[0];
 enroll(id,band,now+2);
 assert.equal(read('me',now+2).peer.state,'ready');
 for(const switched of [null,'10-12']){
  enroll(id,switched,now+3);
  enroll(id,band,now+4);
  assert.equal(read('me',now+4).peer.state,'waiting');
  record(id,'talk',now+5);
  assert.equal(read('me',now+5).peer.state,'ready');
 }
 for(const invalid of [false,6,'','age','6-9',['6-7'],undefined]){
  assert.throws(()=>enroll(id,invalid,now),{status:400,message:'BAND'});
 }
 assert.equal(read(id,now).peer.band,band);
 db.prepare('DELETE FROM learners WHERE id=?').run(id);
 assert.equal(read('me',now).peer.state,'waiting');
 db.prepare('INSERT INTO learners VALUES(?)').run(id);
 assert.equal(read(id,now).total,0);
 assert.equal(read(id,now).peer.state,'off');
});

test('course percentages use the same active opt-ins and include zero-progress accounts',t=>{
 const {db,peers,courseComparison,enroll,record,read}=fixture(t);
 const compare=(at=now)=>courseComparison('me',4,10,at);
 const band='6-7';
 for(const id of peers){
  enroll(id,band,now-7*day);
  record(id,'word',now-7*day);
 }
 enroll('other','4-5',now-2);
 for(const id of [...peers.slice(1),'other'])record(id,'word',now-1);
 assert.equal(compare(),null);
 enroll('me',band,now-1);
 record('me','talk',now);
 assert.equal(compare(),null);
 record(peers[0],'talk',now);
 assert.deepEqual(compare(),{books:0,words:0});
 // The production initialization order creates the curriculum table later.
 const course=courses(db,new Map());
 assert.deepEqual(compare(),{books:0,words:0});
 const save=(learner,bookCount,wordCount)=>{
  const p=course.read({learner}).profile;
  for(let i=0;i<bookCount;i++)p.read['b'+i]=9;
  for(let i=0;i<wordCount;i++)p.review['w'+i]={stage:3,right:10};
  course.save({learner},'new',p);
 };
 save('me',4,10);
 save('other',4,10);
 for(const id of peers.slice(0,7))save(id,2,3);
 // Seven profiles with multiple repetitions, three absent. Ignore the
 // viewer, another band, and repetition counts. Round 21% down to 20%.
 assert.deepEqual(compare(),{books:35,words:20});
 assert.equal(compare(now+7*day),null);
 enroll(peers[0],null,now);
 assert.equal(read('me',now).peer.state,'waiting');
 assert.equal(compare(),null);
 enroll(peers[0],band,now);
 assert.equal(compare(),null);
 record(peers[0],'book',now+1);
 assert.deepEqual(compare(now+1),{books:35,words:20});
 enroll('me',null,now+2);
 assert.equal(compare(now+2),null);
});

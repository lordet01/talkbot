import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accounts} from '../auth.mjs';
import {todayKey} from '../growth.mjs';
const res=()=>({setHeader(){}});
function talk(users,owner,now,n=5){
 for(let i=0;i<n;i++)users.growth.record(owner,'talk',now);
}
test('each Korean day needs five exchanges even with other activities and a full star badge',t=>{
 const users=accounts(':memory:',false);t.after(()=>users.close());
 const {learner}=users.create(res(),'midnight');
 const now=Date.parse('2026-04-05T00:00:00+09:00'),today=todayKey(now),prior=todayKey(now-1);
 talk(users,learner,now-1,4);
 for(const kind of ['play','word','book','test'])users.growth.record(learner,kind,now);
 talk(users,learner,now,4);
 assert.deepEqual(users.letters.read(learner,prior,now),{date:prior,ready:false,isToday:false,talk:4,minimumTalks:5});
 assert.deepEqual(users.letters.read(learner,undefined,now),{date:today,ready:false,isToday:true,talk:4,minimumTalks:5});
 talk(users,learner,now,1);
 assert.match(users.letters.read(learner,today,now).text,/영어 대화 5회/);
 talk(users,learner,now,1);
 assert.match(users.letters.read(learner,today,now).text,/영어 대화 6회/);
 assert.equal(users.letters.read(learner,prior,now).ready,false);
});
test('daily letters describe only recorded activity, with explicit uncertainty and no transcript text',t=>{
 const users=accounts(':memory:',false);t.after(()=>users.close());
 const a=users.create(res(),'family'),now=Date.now(),today=todayKey(now),yesterday=todayKey(now-86400000);
 let report=users.letters.read(a.learner,today,now);
 assert.deepEqual(report,{date:today,ready:false,isToday:true,talk:0,minimumTalks:5});
 talk(users,a.learner,now,4);
 talk(users,a.learner,now-86400000);
 users.growth.record(a.learner,'book',now-86400000);
 users.rewards.award(a.learner,'00000000-0000-0000-0000-000000000001:1',now,()=>users.growth.record(a.learner,'play',now),'animal','dog');
 users.history.handle(a.learner,null,'preference',{enabled:true});
 const chat={owner:a.learner,at:Date.now(),...users.history.begin()};
 users.history.handle(a.learner,chat,'append',{id:chat.journal,rows:[
  {seq:1,role:'user',kind:'voice',source:'transcript',text:'SecretString',ko:'',lang:1,buddy:5,time:now,usedHint:true,responseMs:1200}
 ]});
 assert.equal(users.letters.read(a.learner,today,now).ready,false);
 talk(users,a.learner,now,1);
 report=users.letters.read(a.learner,today,now);
 assert.equal(report.ready,true);
 assert.match(report.text,/표준 자료가 없어/);
 assert.equal(report.hasActivity,true);
 assert.equal(report.counts.talk,5);
 assert.equal(report.gameCount,1);
 assert.equal(report.observations.measured,1);
 assert.match(report.text,/동물 소리/);
 assert.match(report.text,/강아지 \(dog\)/);
 assert.match(report.text,/예시 도움을 사용/);
 assert.doesNotMatch(report.text,/SecretString|발달 지연|상위|하위/);
 const prior=users.letters.read(a.learner,yesterday,now);
 assert.match(prior.text,/책 내용 확인 1회/);
 assert.doesNotMatch(prior.text,/강아지 \(dog\)|동물 소리/);
 const sibling=users.profiles.switch(res(),a,users.profiles.add(a,{name:'하늘',avatar:2}));
 assert.equal(users.letters.read(sibling.learner,today,now).ready,false);
 for(const invalid of ['2026-02-30','2027-99-99','no','1900-01-01',todayKey(now+86400000)])
  assert.throws(()=>users.letters.read(sibling.learner,invalid,now),{status:400});
});
test('peer activity is only offered after opt-in and ten other families, never framed as standardized ability',t=>{
 const users=accounts(':memory:',false);t.after(()=>users.close());
 const now=Date.now(),today=todayKey(now);
 const viewer=users.create(res(),'viewer');
 users.growth.enroll(viewer.learner,'4-5',now-86400000);
 talk(users,viewer.learner,now);
 for(let i=0;i<10;i++){
  const peer=users.create(res(),'peer-'+i);
  users.growth.enroll(peer.learner,'4-5',now-86400000);
  users.growth.record(peer.learner,'talk',now);
 }
 const report=users.letters.read(viewer.learner,today,now);
 assert.equal(report.peer.state,'ready');
 assert.equal(report.peer.band,'4-5');
 assert.match(report.text,/같은 4~5세 연령대/);
 assert.match(report.text,/활동량을 비교한 수치이며/);
 assert.match(report.text,/언어 능력이나 발달 표준과 비교한 점수는 아니에요/);
 assert.doesNotMatch(report.text,/상위|하위|또래보다 빠/);
 users.growth.enroll(viewer.learner,null);
 assert.equal(users.letters.read(viewer.learner,today,now).peer.state,'off');
});
test('assessment snapshots remain on their completion date and leave unobserved skills uncertain',t=>{
 const users=accounts(':memory:',false);t.after(()=>users.close());
 const a=users.create(res(),'snapshots'),now=Date.now(),today=todayKey(now),yesterday=todayKey(now-86400000);
 const evidence=Object.fromEntries(['listening','vocab','phonics','speaking','reading'].map(skill=>[skill,{independent:0,attempted:0,helped:0}]));
 evidence.listening={independent:2,attempted:3,helped:1};
 users.letters.recordPlacement(a.learner,{focus:'reading',unassessed:['reading'],evidence},now);
 assert.equal(users.letters.read(a.learner,today,now).ready,false);
 talk(users,a.learner,now);
 talk(users,a.learner,now-86400000);
 const current=users.letters.read(a.learner,today,now);
 assert.match(current.text,/듣기 문항 2개를 도움 없이 완료/);
 assert.match(current.text,/읽기 영역은 관찰 자료가 없어/);
 assert.equal(users.letters.read(a.learner,yesterday,now).assessment,null);
});

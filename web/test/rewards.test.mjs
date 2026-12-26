import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {accounts} from '../auth.mjs';
import {rewardsStore} from '../rewards.mjs';

const response=()=>({setHeader(){}});
test('rewards are atomic, idempotent, limited per Korean day and isolated by child',t=>{
 const users=accounts(':memory:',false);
 t.after(()=>users.close());
 const one=users.create(response(),'family');
 const id=users.profiles.add(one,{name:'둘째',avatar:1});
 const two=users.profiles.switch(response(),one,id);
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=on; CREATE TABLE learners(id TEXT PRIMARY KEY); INSERT INTO learners VALUES ("a"),("b")'.replaceAll('"',"'"));
 const r=rewardsStore(db,fn=>{db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}});
 const time=Date.parse('2026-01-01T14:50:00Z'), key=n=>'00000000-0000-0000-0000-000000000000:'+n;
 assert.equal(r.award('a',key(1),time).earned,true);
 assert.equal(r.award('a',key(1),time).duplicate,true);
 assert.equal(r.award('a',key(2),time).within,2);
 assert.equal(r.award('a',key(3),time).completedScene,'소풍 준비');
 assert.equal(r.award('a',key(4),time).earned,false);
 assert.equal(r.read('a',time).total,3);
 assert.equal(r.read('a',time).attempts,4);
 assert.equal(r.read('b',time).total,0);
 assert.equal(r.award('a',key(4),time+11*60000).duplicate,true);
 assert.equal(r.award('a',key(5),time+11*60000).earned,true);
 assert.throws(()=>r.award('a','fake',time),{status:400});
 assert.throws(()=>r.award('a',key(6),time+86400000,()=>{throw Error('abort')}),/abort/);
 assert.equal(r.read('a',time+86400000).total,4);
 db.prepare('DELETE FROM learners WHERE id=?').run('a');
 assert.equal(r.read('a').total,0);
 assert.equal(users.rewards.read(two.learner).total,0);
});

test('all six scenes remain complete and never lock ordinary participation',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec("PRAGMA foreign_keys=on; CREATE TABLE learners(id TEXT PRIMARY KEY); INSERT INTO learners VALUES ('learner')");
 const r=rewardsStore(db,fn=>{db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}});
 const start=Date.parse('2026-01-01T00:00:00+09:00');
 for(let i=0;i<18;i++){
  const day=start+Math.floor(i/3)*86400000;
  const result=r.award('learner','00000000-0000-0000-0000-000000000001:'+(i+1),day);
  assert.equal(result.earned,true);
  if(i%3===2)assert.ok(result.completedScene);
 }
 assert.equal(r.read('learner',start+7*86400000).complete,6);
 assert.equal(r.read('learner',start+7*86400000).finished,true);
 assert.equal(r.award('learner','00000000-0000-0000-0000-000000000001:19',start+7*86400000).earned,false);
 assert.equal(r.read('learner',start+7*86400000).attempts,19);
 assert.equal(r.choose('learner','scarf').wear,'scarf');
 db.close();
});

test('older reward rows migrate without losing awards and weekly counts remain profile scoped',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(`PRAGMA foreign_keys=on;
 CREATE TABLE learners(id TEXT PRIMARY KEY);
 INSERT INTO learners VALUES ('a'),('b');
 CREATE TABLE growth_days(owner TEXT,day TEXT,talk INTEGER,book INTEGER,word INTEGER,play INTEGER,test INTEGER);
 CREATE TABLE picnic_rewards(owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,event TEXT NOT NULL,day TEXT NOT NULL,awarded INTEGER NOT NULL,PRIMARY KEY(owner,event));
 INSERT INTO picnic_rewards VALUES('a','00000000-0000-0000-0000-000000000000:1','2026-05-05',1);
 INSERT INTO growth_days VALUES('a','2026-05-05',3,1,2,0,0);
 INSERT INTO growth_days VALUES('b','2026-05-05',55,0,0,0,0);`);
 const atomic=fn=>{db.exec('BEGIN');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
 const r=rewardsStore(db,atomic),now=Date.parse('2026-05-05T09:00:00+09:00');
 assert.equal(r.read('a',now).total,1);
 assert.equal(r.read('a',now).lastWord,null);
 assert.equal(r.read('a',now).personal,false);
 r.award('a','00000000-0000-0000-0000-000000000000:2',now,()=>{},'basket','banana');
 assert.equal(r.read('a',now).lastWord,'banana');
 const week=r.weekly('a',now);
 assert.equal(week.talk,3);assert.equal(week.book,1);assert.equal(week.word,2);
 assert.equal(week.pieces,2);
 assert.equal(week.games,1);
 assert.deepEqual(week.activities.map(x=>({...x})),[{game:'basket',count:1}]);
 assert.throws(()=>r.award('a','00000000-0000-0000-0000-000000000000:3',now,()=>{},'basket','dog'),{message:'WORD'});
 assert.equal(r.read('a',now).total,2);
 r.setPersonal('a',true);
 r.noteInterest('a','animals',now);r.noteInterest('a','animals',now);
 assert.equal(r.read('a',now).interest,'animals');
 assert.equal(r.read('b',now).interest,null);
 assert.equal(r.read('a',now+31*86400000).interest,null);
 r.prune(now+31*86400000);
 assert.equal(db.prepare('SELECT count(*) n FROM picnic_interests').get().n,0);
 r.setPersonal('a',false);r.setPersonal('a',true);
 assert.equal(r.read('a',now).interest,null);
 db.close();
});

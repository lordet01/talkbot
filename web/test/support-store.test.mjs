import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {accounts} from '../auth.mjs';

const response={setHeader(){}};
const first={seen:4,level:1,streak:2,strain:0};
const next={seen:5,level:1,streak:0,strain:1};

test('guest support expires with its session and does not follow a login',t=>{
 const users=accounts(':memory:',false);
 t.after(()=>users.close());
 const guest=users.create(response);
 const other=users.create(response);
 assert.equal(users.support.read(guest),null);
 users.support.save(guest,{...first,text:'private sentence',audio:[123]});
 const snapshot=users.support.read(guest);
 assert.deepEqual(snapshot,first);
 snapshot.level=4;
 assert.deepEqual(users.support.read(guest),first);
 assert.equal(users.support.read(other),null);
 users.revoke(response,guest);
 assert.equal(users.support.read(guest),null);
 assert.throws(()=>users.support.save(guest,next),{status:401});
 assert.equal(users.support.read(users.create(response,'account')),null);
});

test('support is shared only within an account, persists on restart and cascades on erasure',t=>{
 const dir=mkdtempSync(join(tmpdir(),'talkyday-support-'));
 const path=join(dir,'support.sqlite');
 let users=accounts(path,false);
 t.after(()=>{users.close();rmSync(dir,{recursive:true,force:true})});
 const a=users.create(response,'a');
 const b=users.create(response,'b');
 const otherDevice=users.create(response,'a');
 const course=users.course.read(a);
 const rev=users.course.save(a,course.rev,course.profile);
 users.support.save(a,{...first,text:'private sentence',audio:[123]});
 assert.deepEqual(users.support.read(otherDevice),first);
 assert.equal(users.support.read(b),null);
 users.support.save(otherDevice,next);
 users.support.save(b,first);
 assert.deepEqual(users.course.read(a),{rev,profile:course.profile});
 users.revoke(response,a);
 users.close();
 users=accounts(path,false);
 const again=users.create(response,'a');
 assert.deepEqual(users.support.read(again),next);
 users.revoke(response,again,true);
 assert.equal(users.support.read(users.create(response,'a')),null);
 assert.deepEqual(users.support.read(users.create(response,'b')),first);
});

test('guest and account state only accept four integer counters',t=>{
 const users=accounts(':memory:',false);
 t.after(()=>users.close());
 for(const user of [users.create(response),users.create(response,'account')]){
  users.support.save(user,first);
  for(const input of [null,{}, {...next,level:'1'}, {...next,strain:0.5}, {...next,seen:Infinity}, {...next,streak:[]}]){
   assert.throws(()=>users.support.save(user,input),{status:400});
   assert.deepEqual(users.support.read(user),first);
  }
 }
});

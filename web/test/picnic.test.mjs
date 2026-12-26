import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Workbook} from '../public/worksheet.js';
import {breakDue} from '../public/break.js';
import {lessonIntent,nextOffer} from '../public/voice-lesson.js';

test('a child can accept, decline or ask for a different activity',()=>{
 const offer={action:'picnic',text:'토키랑 소풍 준비 놀이 할까?'};
 assert.equal(lessonIntent('응',null,offer).action,'picnic');
 assert.equal(lessonIntent('아니, 그냥 얘기하자',null,offer).action,'decline');
 assert.equal(lessonIntent('다른 거',null,offer).action,'alternative');
 assert.equal(lessonIntent('기차가 좋아',null,offer),null);
 const d={book:{id:'a',title:'A',page:0},review:{due:0}};
 assert.equal(nextOffer(d,null,'intro','picnic').action,'read');
});
test('the twelve supported themes produce three distinct picture options',()=>{
 const seen=new Set();
 for(let i=0;i<12;i++){
  const w=new Workbook();w.startPicnic(i);
  const r=w.round;
  assert.equal(r.mode,'picture');
  assert.equal(new Set(r.options).size,3);
  assert.ok(r.options.includes(r.card));
  seen.add(r.card.labels[1]);
  assert.equal(w.interpret(r.card.labels[1],1,null), 'won');
 }
 assert.equal(seen.size,12);
});
test('a break is suggested once at the selected time, never when disabled',()=>{
 assert.equal(breakDue(1e9,0,false),false);
 assert.equal(breakDue(5*60000-1,5,false),false);
 assert.equal(breakDue(5*60000,5,false),true);
 assert.equal(breakDue(1e9,5,true),false);
 assert.equal(breakDue(10*60000,15,false),false);
});

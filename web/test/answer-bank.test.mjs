import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessonExamples,lessonMeaning} from '../public/answer-bank.js';
import {books} from '../public/readers.js';
import {nextPractice,recordPractice} from '../public/practice.js';
import {sceneCard,sceneTurn,recover,followIdea} from '../tutor.mjs';
import {topicLine} from '../topics.mjs';
import {safetyRisk,supportive} from '../public/safety.js';

function check(question){
 const examples=lessonExamples(question);
 assert.match(lessonMeaning(question),/[가-힣]/,question);
 assert.equal(examples.length,2,question);
 assert.notEqual(examples[0].en,examples[1].en,question);
 assert.notEqual(examples[0].ko,examples[1].ko,question);
 for(const {en,ko} of examples){
  assert.match(en,/^[A-Z][a-zA-Z ’',.?!]*[.!?]$/,question);
  assert.ok(en.split(/\s+/).length<=7,en);
  assert.match(ko,/[가-힣]/,question);
  assert.equal(safetyRisk(en+' '+ko),null,question);
  assert.ok(!supportive(en),en);
 }
}

test('every book offers two speakable replies only after its scored question',()=>{
 for(const book of books){
  assert.deepEqual(lessonExamples(book.question),[],book.title);
  check(book.followUp);
  assert.deepEqual(lessonExamples(book.answer+'. '+book.followUp),lessonExamples(book.followUp));
 }
});

test('vocabulary and phonics exercises always lead to short bilingual reply pairs',()=>{
 const seen=new Set();
 for(const mode of ['vocab','phonics']){
  for(let level=0;level<5;level++){
   let p={level,review:{}};
   const cycle=new Set();
   for(let i=0;i<100;i++){
    const item=nextPractice(p,mode,i);
    if(cycle.has(item.id))break;
    cycle.add(item.id);seen.add(item.id);
    check(item.followUp);
    check(item.example+' '+item.followUp);
    p=recordPractice(p,item,true,i);
   }
  }
 }
 assert.equal(seen.size,136);
});

test('each branch of a role play matches the final question after the acknowledgement',()=>{
 for(let scene=0;scene<4;scene++){
  for(let branch=0;branch<8;branch++){
   let task={scene,index:0};
   for(let i=0;i<3;i++){
    const {choices}=sceneCard(task,0);
    task=sceneTurn(task,choices[branch>>i&1]);
   }
   const card=sceneCard(task,4);
   assert.ok(card.final);
   check(card.en);
   assert.equal(lessonMeaning(card.en),card.ko);
  }
 }
});

test('authored topics, recovery questions and two rounds of in-topic conversation have examples',()=>{
 const topics='pizza rabbit train beach castle bus dino cat dog park ball food ice rain hello';
 for(const id of topics.split(' '))check(topicLine(id,1).text);
 for(const text of ['roll a ball','moon','your foot','goodnight','join our picnic','get home','wave comes',
 'share','build','sound','tiny','clue','colour','go','who','eat','play','Can you show me','other']){
  check(recover({text}).text);
 }
 for(const word of 'teddy doctor hospital ball catch run dog cat apple train rain'.split(' ')){
  const first=followIdea(word,{text:''},[]);
  check(first.text);
  check(followIdea(word,first,[]).text);
 }
});

test('whole-question matching tolerates spelling and punctuation, with no transcript fallback',()=>{
 const question='What colour is your cat?';
 const display=lessonExamples(question);
 assert.deepEqual(lessonExamples('  What COLOR is your cat  '),display);
 assert.equal(lessonMeaning('I see a cat! What color is your cat?'),'네 고양이는 무슨 색이야?');
 display[0].en='Changed during playback';
 assert.notEqual(lessonExamples(question)[0].en,display[0].en);
 for(const input of [undefined,null,42,{},'','cat','Who stops the ball?','Do you know what colour is your cat?']){
  assert.deepEqual(lessonExamples(input),[]);
  assert.equal(lessonMeaning(input),'');
 }
});

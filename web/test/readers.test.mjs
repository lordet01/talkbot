import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {books} from '../public/readers.js';
import {safetyRisk} from '../public/safety.js';
import {extract} from '../ops/collect-readers.mjs';
import {lessonEvent,library,bridge} from '../english.mjs';

const ledger=JSON.parse(readFileSync(new URL('../../docs/talkyday/reading-provenance.json',import.meta.url),'utf8'));
const originals=books.filter(b=>b.source==='토키데이 창작');
const readingProfile=level=>({level:0,skills:{reading:level},focus:'reading',review:{},pages:{},read:{},scenes:0,attempts:0});

test('each reader has its own key, spoken text, Korean support, three target words and an unambiguous key',()=>{
 assert.equal(new Set(books.map(b=>b.id)).size,books.length);
 for(const b of books){
  assert.match(b.id,/^[a-z]+(?:-[a-z]+)*$/);
  assert.ok(Number.isInteger(b.level)&&b.level>=0&&b.level<=4,b.id);
  assert.match(b.title,/[A-Za-z]/);
  assert.match(b.ko,/[가-힣]/);
  assert.ok(b.pages.length>=3,b.id);
  for(const page of b.pages){
   assert.match(page.en,/[a-z]/i);
   assert.ok(page.en.length<=190,b.id);
   assert.match(page.ko,/[가-힣]/);
  }
  const tokens=b.pages.map(p=>p.en).join(' ').toLowerCase().split(/[^a-z]+/);
  assert.equal(b.words.length,3);
  assert.equal(new Set(b.words).size,3);
  for(const w of b.words){
   assert.match(w,/^[a-z]+$/);
   assert.ok(tokens.includes(w),b.id+' lacks '+w);
  }
  for(const q of [b.question,b.followUp])assert.match(q,/^[A-Z].+\?$/);
  assert.notEqual(b.question,b.followUp);
  assert.equal(b.choices.length,3);
  assert.equal(new Set(b.choices.map(s=>s.toLowerCase())).size,3);
  assert.ok(b.choices.includes(b.answer),b.id);
  const studentFacing=[b.title,b.ko,...b.pages.flatMap(p=>[p.en,p.ko]),...b.choices,b.question,b.followUp];
  for(const line of studentFacing){
   assert.doesNotMatch(line,/[<>]|https?:|www\./);
   assert.equal(safetyRisk(line),null,b.id+' '+line);
  }
 }
});

test('five reading levels increase original story length and each has a matching vocabulary review',()=>{
 let lastMean=0;
 for(let level=0;level<5;level++){
  const group=originals.filter(b=>b.level===level);
  assert.ok(group.length>=3);
  const mean=group.reduce((n,b)=>n+b.pages.map(p=>p.en).join(' ').split(/\s+/).length,0)/group.length;
  assert.ok(mean>lastMean);
  lastMean=mean;
  const p=readingProfile(level);
  const word=['sock','teddy','shop','beside','borrow'][level];
  p.review['vocab-'+word]={last:100,due:200,right:0,wrong:1,stage:0};
  const first=library(p,250)[0];
  assert.equal(first.level,level);
  assert.ok(first.words.includes(word),word);
 }
});

test('all imported passages have pinned editions, visible credits and exact English text checksums',()=>{
 const excerpts=books.filter(b=>!originals.includes(b));
 assert.ok(ledger.passages.length>=3);
 assert.deepEqual(excerpts.map(b=>b.id).sort(),ledger.passages.map(p=>p.id).sort());
 for(const trace of ledger.passages){
  const b=excerpts.find(b=>b.id===trace.id);
  assert.ok(b.source.includes(trace.author)&&b.source.includes(trace.work)&&b.source.includes('원문 발췌'));
  assert.match(trace.url,/^https:\/\/github\.com\/standardebooks\/[\w-]+\/blob\/[a-f0-9]{40}\/src\/epub\/text\/chapter-\d+\.xhtml$/);
  assert.match(trace.chapterSHA256,/^[a-f0-9]{64}$/);
  const en=b.pages.map(p=>p.en).join('\n');
  assert.equal(createHash('sha256').update(en).digest('hex'),trace.excerptSHA256);
  assert.equal(en.split(/\s+/).length,trace.words);
  assert.equal(b.pages.length,trace.pages);
  assert.throws(()=>extract(trace.id,Buffer.from('<p>Changed chapter.</p>')),/checksum mismatch/);
 }
 assert.throws(()=>extract('unknown',Buffer.from('Unapproved source')),/Unapproved source/);
});

test('each book can resume, replay, accept a retry, and pass its own follow-up to the conversation',()=>{
 for(const b of books){
  let state={profile:readingProfile(b.level),task:null};
  function step(action,extra={}){
   state=lessonEvent(state.profile,state.task,{action,...extra},1000);
   return state.unit;
  }
  let unit=step('read',{id:b.id});
  for(const [i,page] of b.pages.entries()){
   assert.equal(unit.say,page.en);
   assert.equal(unit.ko,page.ko);
   assert.equal(unit.source,b.source);
   assert.equal(unit.progress.done,i+1);
   if(i===1){
    step('shelf');
    assert.equal(step('read',{id:b.id}).say,page.en);
   }
   unit=step('forward');
  }
  assert.equal(unit.say,b.question);
  assert.equal(unit.answer,undefined);
  assert.equal(step('back').say,b.pages.at(-1).en);
  step('forward');
  const miss=step('answer',{mode:'choice',input:b.choices.find(c=>c!==b.answer)});
  assert.equal(miss.kind,'check',b.id);
  assert.ok(miss.notice);
  assert.equal(state.profile.read[b.id],undefined);
  const result=step('answer',{mode:'voice',input:b.answer+'!'});
  assert.equal(result.won,true,b.id);
  assert.equal(state.profile.read[b.id],1);
  assert.equal(bridge(state.profile,state.task).text,b.followUp);
 }
});

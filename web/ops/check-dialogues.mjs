// Offline audit. Use only synthetic QA logs, never a family's history.
// node web/ops/check-dialogues.mjs release.jsonl balanced.jsonl
// Omit the second argument for a clean transcript control.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {dialogue,hooks} from './dialogues.mjs';
import {review} from './voice-dialogues.mjs';
import {rejectReason} from '../public/speech-gate.js';

const lines=path=>readFileSync(path,'utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l));
const [input,audio]=process.argv.slice(2);
if(!input)throw Error('Expected a synthetic test log and optionally its ASR log');
const clips=new Map(audio?lines(audio).map(a=>[a.id,a]):[]);
const attempts=lines(input).sort((a,b)=>a.id-b.id);
assert.equal(attempts.length,hooks.length*10);
for(const [index,r] of attempts.entries()){
 const {id,opening,limit,turns,broken,streak,errors}=r;
 assert.equal(id,index+1);
 const {name,rows}=dialogue(id);
 assert.equal(name,r.name);
 assert.ok(opening);
 assert.deepEqual(errors,[]);
 assert.equal(limit,rows.length);
 assert.equal(streak,turns.length-Number(broken));
 assert.equal(broken,streak<limit);
 for(const [i,t] of turns.entries()){
  const cue=rows[i];
  assert.equal(t.n,i+1);
  assert.equal(t.said,cue.text);
  assert.equal(t.expected,cue.expect.source);
  const a=clips.get(t.clip);
  if(audio){
   assert.equal(a.utterance,t.said);
   assert.equal(a.text,t.heard);
   if(!i)assert.equal(t.clip,id);
  }else assert.equal(t.heard,t.said);
  const event={transcript:t.heard,logprobs:a?.probs?.map(logprob=>({logprob}))};
  const reject=rejectReason(event,{strong:true});
  const issues=reject?['인식 거절 '+reject]:review(cue,t.spoken,i?turns[i-1].spoken:opening);
  if(!reject&&/잘 못 들었어/.test(t.status))issues.push('응답 차단');
  assert.deepEqual(issues,t.issues,'Mismatch at '+id+'/'+t.n);
  assert.equal(issues.length>0,broken&&t.n===turns.length);
 }
}
const lengths=attempts.map(r=>r.streak);
const total=lengths.reduce((a,b)=>a+b,0);
console.log(input,JSON.stringify({sessions:attempts.length,completed:attempts.filter(r=>!r.broken).length,
 total,mean:total/attempts.length,max:Math.max(...lengths)}));

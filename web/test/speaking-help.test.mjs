import {test} from 'node:test';
import assert from 'node:assert/strict';
import {card,lessonEvent} from '../english.mjs';
import {advancePlacement,placementExample,placementItem,startPlacement} from '../public/placement.js';

test('only assisted speaking cards offer two bilingual answers, both accepted by the rubric',()=>{
 const checked=new Set();
 for(let seed=0;seed<20;seed++)for(const level of [0,2,4]){
  let exam=startPlacement({seed});
  while(placementItem(exam)){
   const q=card({exam},{kind:'test'});
   const helped=card({exam},{kind:'test',help:true});
   assert.ok(!('samples' in q));
   assert.ok(!('targets' in helped));
   if(q.skill!=='speaking')assert.ok(!('samples' in helped));
   else if(!checked.has(q.id)){
    checked.add(q.id);
    assert.equal(helped.samples.length,2);
    assert.notEqual(helped.samples[0].en,helped.samples[1].en);
    for(const {en,ko} of helped.samples){
     assert.match(en,/^[a-zA-Z][a-zA-Z ,'.?]+$/);
     assert.match(ko,/[가-힣]/);
     const trial=advancePlacement(exam,en,{mode:'voice',helped:true}).trials.at(-1);
     assert.equal(trial.outcome,'helped',en);
     assert.equal(trial.aidedCorrect,true,en);
    }
   }
   const sample=placementExample(exam);
   const answer=level===0?'skip':q.level<=level?sample:q.choices.find(c=>c!==sample)||sample.split(' ').pop();
   exam=advancePlacement(exam,answer,{mode:'voice'});
  }
 }
 assert.equal(checked.size,10);
});

test('asking for sample answers survives a resume, marks one aided trial and never stores the sentence',()=>{
 const act=({profile,task},action,payload={})=>lessonEvent(profile,task,{action,...payload});
 let step=act({profile:{level:0,skills:{},review:{},pages:{},read:{},focus:'listening'}},'test');
 while(step.unit.skill!=='speaking')step=act(step,'skip');
 assert.ok(!step.unit.samples);
 const hinted=act(step,'hint');
 const resumed=act(JSON.parse(JSON.stringify(act(hinted,'leave'))),'test');
 assert.equal(resumed.unit.help,true);
 assert.equal(resumed.unit.id,hinted.unit.id);
 assert.deepEqual(resumed.unit.samples,hinted.unit.samples);
 const input=resumed.unit.samples[1].en;
 const next=act(resumed,'answer',{mode:'voice',input,helped:false});
 const trial=next.profile.exam.trials.at(-1);
 assert.equal(trial.outcome,'helped');
 assert.equal(trial.aidedCorrect,true);
 assert.equal(next.unit.help,false);
 assert.ok(!next.unit.samples);
 assert.ok(!JSON.stringify(next.profile).includes(input));
});

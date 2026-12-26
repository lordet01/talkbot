import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialSupport,adjustSupport,picnicNext,evidence} from '../public/coaching.js';
import {guideFor,renderGuide,sampleRequest,cue,exampleClip,beats,wordAt,boundaryWord} from '../public/guide.js';
import {sceneCard,sceneTurn} from '../tutor.mjs';
import {view,begin} from '../lesson.mjs';

test('adapts gradually and preserves full prompts for a learner using audio models',()=>{
 const first=initialSupport(null);
 const run=(n,signal,seed=first)=>Array.from({length:n}).reduce(s=>adjustSupport(s,signal),seed);
 assert.deepEqual(run(2,'quick'),{level:0,seen:2,streak:2,strain:0});
 assert.equal(run(24,'read').level,1);
 assert.equal(run(24,'supported').level,0);
 assert.equal(run(24,'steady').level,0);
 assert.equal(run(1,'unknown',run(2,'quick')).level,0);
 assert.equal(run(1,'quick',run(1,'unknown',run(2,'quick'))).level,0);
 const independent=run(9,'quick');
 assert.equal(independent.level,3);
 assert.equal(run(6,'unknown',independent).level,3);
 assert.equal(run(1,'supported',independent).level,3);
 assert.equal(run(2,'supported',independent).level,2);
 assert.equal(run(6,'stuck',independent).level,0);
 assert.equal(initialSupport({skills:{speaking:4}}).level,3);
 assert.deepEqual(first,initialSupport());
});
test('a picnic allows a real choice, a topic change, and speech outside the two written options',()=>{
 const first=guideFor(null,view(begin()));
 const next=picnicNext(first.question,'I would like a banana.');
 assert.match(next.text,/banana/i);
 assert.match(picnicNext(next.text,'By the flowers!').text,/bite/);
 for(const a of ['I don’t want an apple','I like robots','I like bananas or apples','Are you a banana?'])
  assert.equal(picnicNext(first.question,a),null);
 const attempt={value:first.rows[0].en,question:first.question,examples:first.rows,elapsed:5000,spoken:true};
 assert.equal(evidence(attempt),'read');
 assert.equal(evidence({...attempt,hidden:true}),'quick');
 assert.equal(evidence({...attempt,assisted:true}),'supported');
 assert.equal(evidence({...attempt,elapsed:5200}),'steady');
});
test('all stages use the same suggestions, with a voice and visual escape hatch',()=>{
 const p=guideFor(null,view(begin()));
 assert.equal(p.rows.length,2);
 const html=display=>renderGuide({...p,display},String,()=>'*');
 assert.equal(cue(p.rows[1].en,1),'I want …');
 assert.equal(cue(p.rows[1].en,2),'apple');
 assert.match(html(0),/딸기/);
 assert.doesNotMatch(html(1),/strawberries/);
 assert.doesNotMatch(html(3),/딸기|strawberries/);
 assert.match(html(3),/예시 보기/);
 assert.doesNotMatch(html(0),/data-do="example:|data-do="reply:/);
 for(const phrase of ['예시 들려줘','도와줘.','따라 읽기','첫 번째 예시 읽어줘','Help me!'])
  assert.equal(sampleRequest(phrase).i,0,phrase);
 for(const phrase of ['두 번째 들려줘','2번 예시 읽어 줘','두 번째 천천히 들려줘','Second one, please.'])
  assert.equal(sampleRequest(phrase).i,1,phrase);
 assert.deepEqual(sampleRequest('천천히',1),{i:1,slow:true});
 for(const phrase of ['첫 번째','두 번째','Number two','I want an apple','영어책 읽어줘','그만','다른 거'])
  assert.equal(sampleRequest(phrase),null,phrase);
});
test('sample playback is timed to clip or boundary; all onset lists fit the matching audio',()=>{
 const index=JSON.parse(readFileSync(new URL('../public/story-audio/index.json',import.meta.url),'utf8'));
 const clips=Array.from({length:14},(_,i)=>index['example-'+i]);
 for(const c of clips){
  const clip=exampleClip({en:c.text},clips);
  const duration=Buffer.from(c.poses,'base64').length*1000/30;
  assert.equal(clip.starts.length,c.text.split(' ').length);
  clip.starts.forEach((s,i)=>{
   assert.ok(s>=0&&s<duration);
   assert.equal(wordAt(clip.starts,s),i);
   if(i)assert.equal(wordAt(clip.starts,s-.1),i-1);
  });
 }
 assert.equal(exampleClip({en:'Here we go!'},clips),null);
 assert.equal(boundaryWord('I want an apple.',10),3);
 assert.ok(beats('A green apple.',true).duration>beats('A green apple.').duration);
});
test('closed questions and safety never leak keys, role-play answers actually work',()=>{
 const line=view(begin());
 for(const kind of ['check','read','vocab','phonics','care','test','hub','shelf'])
  assert.equal(guideFor({kind,en:'Can you roll a ball?',skill:'listening'},line),null);
 for(const l of [{math:{}},{lang:0},{safety:true},{care:true},{text:'What is your address?'}])
  assert.equal(guideFor(null,{...line,...l}),null);
 const exam=guideFor({kind:'test',skill:'speaking',say:'What is this?'});
 assert.ok(exam.locked&&!exam.rows.length);
 for(let scene=0;scene<4;scene++)for(let index=0;index<3;index++){
  const task={kind:'scene',scene,index};
  const c=sceneCard(task,3);
  const options=guideFor(c).rows;
  assert.equal(options.length,2);
  for(const {en} of options)assert.ok(sceneTurn(task,en),en);
 }
 const feedback=guideFor({kind:'feedback',en:'a cat',followUp:'Can you roll a ball?'});
 assert.equal(feedback.rows.length,2);
 assert.match(feedback.ko,/공/);
 const unknown=guideFor(null,{lang:1,text:'Which makes a better cloud pillow?'});
 assert.ok(unknown.clarify);
 assert.ok(unknown.rows.every(x=>x.ko&&x.en));
});

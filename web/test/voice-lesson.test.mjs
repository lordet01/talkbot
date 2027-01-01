import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {lessonIntent,nextOffer,needsConfirmation} from '../public/voice-lesson.js';
import {friends,homeGreeting,careMessages,TALKY} from '../public/friends.js';
import {books} from '../public/readers.js';
import {lessonEvent} from '../english.mjs';
import {begin,view} from '../lesson.mjs';
import {sessionFor} from '../realtime.mjs';

const fresh={review:{due:0},book:{id:'red-ball',title:'Roll, Ball!',page:0}};
const placed={...fresh,result:{level:0},next:'vocab'};
const prompt=(d,u,after)=>nextOffer(d,u,after);
test('an ambiguous sound game in a picnic invitation needs confirmation, phonics stays available',()=>{
 const ask={action:'picnic',id:'animal'};
 assert.equal(lessonIntent('소리놀이하자.',null,{action:'picnic'}).action,'clarifySound');
 assert.deepEqual(lessonIntent('응',null,ask),ask);
 assert.deepEqual(lessonIntent('동물',null,ask),ask);
 assert.equal(lessonIntent('아니요',null,ask).action,'decline');
 assert.equal(lessonIntent('파닉스 하자',null,ask).action,'phonics');
 assert.equal(lessonIntent('소리 놀이 하자',null,null).action,'phonics');
});
test('a request to repeat is never treated as a quiz answer or a new conversation turn',()=>{
 const phrase='Can you say it again?';
 for(const u of [null,{kind:'test'},{kind:'read'},{kind:'feedback'}]){
  assert.equal(lessonIntent(phrase,u)?.action,'replay');
 }
 assert.equal(lessonIntent(phrase,null,prompt(fresh)).action,'offerAgain');
 assert.equal(lessonIntent('I can say it again.',null),null);
});
test('opening invitation respects diagnosis, in-progress exams, reading position and due words',()=>{
 const first=prompt(fresh);
 assert.equal(first.action,'test');
 for(const answer of ['응','네!','응 좋아','Yes, please.','좋아요','해 볼래'])assert.equal(lessonIntent(answer,null,first).action,'test',answer);
 for(const answer of ['지금은 싫어','아니요','아니, 그냥 얘기하자','No, thanks.','다음에 하자'])assert.equal(lessonIntent(answer,null,first).action,'decline',answer);
 assert.equal(lessonIntent('아무거나',null,first),null);
 assert.equal(lessonIntent('응',null,null),null);
 assert.equal(lessonIntent('다른 거',null,first).action,'alternative');
 assert.match(prompt({...placed,active:{done:3}}).text,/이어서/);
 assert.equal(prompt({...placed,review:{due:2}}).action,'review');
 assert.match(prompt({...placed,book:{...placed.book,page:2}}).text,/이어서/);
 assert.equal(lessonIntent('단어 퀴즈 내 줘',null,first).action,'vocab');
 assert.equal(lessonIntent('복습하자',null,first).action,'review');
});
test('a pause is reversible and a free response cannot confirm a new activity',()=>{
 const read={kind:'read',progress:{done:2,total:4},say:'A cat!'};
 for(const s of ['잠깐만','기다려','멈춰','pause'])assert.equal(lessonIntent(s,read).action,'pause');
 assert.equal(lessonIntent('이어서 읽어 줘',read,null,true).action,'continuous');
 assert.equal(lessonIntent('다시 읽어 줘',read).action,'replay');
 assert.equal(lessonIntent('뜻 알려줘',read).action,'hint');
 assert.equal(lessonIntent('천천히 읽어 줘',read).action,'slow');
 assert.equal(lessonIntent('앞 쪽',read).action,'back');
 for(const s of ['Yes!','아니','내 강아지가 좋아해'])assert.equal(lessonIntent(s,{kind:'feedback'}).action,'discuss');
 const shelf={kind:'shelf',books:books.slice(0,3)};
 const o=prompt(placed,shelf);
 for(const text of ['두 번째','2번','second one','Peekaboo Moon'])assert.equal(lessonIntent(text,shelf,o).id,books[1].id);
 assert.equal(lessonIntent('이 책 말고',shelf,o).action,'alternative');
 assert.equal(lessonIntent('yes',shelf,o).id,books[0].id);
 assert.equal(needsConfirmation('One',true),true);
 assert.equal(needsConfirmation('Number one.',true),false);
 assert.equal(needsConfirmation('2번이야',true),false);
});
test('after a book, use a related word and reprise that word in a new question',()=>{
 let p={level:0,skills:{},review:{},read:{},pages:{},attempts:0,scenes:0},task=null;
 function act(action,input,id){
  const event=lessonEvent(p,task,{action,mode:'voice',input,id},2000);
  p=event.profile;task=event.task;return event.unit;
 }
 const proposal=prompt(placed,{kind:'report'});
 let u=act(proposal.action,null,proposal.id);
 while(u.kind==='read')u=act('forward');
 assert.equal(u.kind,'check');
 const feedback=act('answer','A cat!');
 assert.equal(feedback.won,true);
 const quiz=prompt(placed,null,feedback.mode);
 assert.equal(quiz.action,'vocab');
 const q=act(quiz.action);
 assert.equal(task.item.word,'cat');
 const answer=act('answer','A cat!');
 assert.ok(answer.won);
 const review=prompt(placed,null,answer.mode);
 assert.equal(review.action,'review');
 const retry=act(review.action);
 assert.equal(retry.review,true);
 assert.notEqual(retry.say,q.say);
 assert.equal(task.item.word,'cat');
 assert.equal(prompt(placed,null,'review').action,'scene');
});
test('every book page and opening line matches the live teacher model, voice, words and stored file',()=>{
 const dir=new URL('../public/story-audio/',import.meta.url);
 const files=JSON.parse(readFileSync(new URL('index.json',dir),'utf8'));
 const session=sessionFor(begin());
 function check(id,text,buddy=TALKY){
  const recorded=files[id];
  assert.equal(recorded.voice,sessionFor(begin({buddy})).audio.output.voice);
  assert.equal(recorded.model,session.model);
  assert.equal(text,recorded.text);
  const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
  assert.equal(normal(text),normal(recorded.transcript));
  const data=readFileSync(new URL(id+'.m4a',dir));
  assert.equal(createHash('sha256').update(data).digest('hex'),recorded.sha256);
  assert.match(data.toString('ascii',4,8),/ftyp/);
  assert.ok(recorded.poses.length>12);
 }
 for(const [buddy,f] of friends.entries()){
  check('welcome-'+f.id,homeGreeting,buddy);
  for(const [key,text] of Object.entries(careMessages))check(key+'-'+f.id,text,buddy);
 }
 for(let i=0;i<14;i++)check('example-'+i,files['example-'+i].text);
 for(const book of books)book.pages.forEach((p,i)=>check(book.id+'-'+(i+1),p.en));
 for(const [i,last] of [null,'berries','apple','tree','flowers','yes','no','repeat'].entries()){
  const s={...begin(),step:i>4?3:i>2?2:i?1:0,last};
  if(i===7)s.pending='berries';
  check('talky-'+i,view(s).text);
 }
});

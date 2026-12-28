// Local browser test with synthetic activity. No external login, paid calls or real account data.
// Run with Chrome and Playwright. GROWTH_OUT may point to a screenshot directory.
import assert from 'node:assert/strict';
import {checkHangul} from './check-hangul.mjs';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {makeApp} from '../server.mjs';
import {growthStore} from '../growth.mjs';
import {courses} from '../english.mjs';
import {books} from '../public/readers.js';
import {startPlacement,placementExample,placementItem,advancePlacement,placementResult} from '../public/placement.js';
import {nextPractice,recordPractice} from '../public/practice.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const folder=mkdtempSync(join(tmpdir(),'talky-growth-'));
const out=process.env.GROWTH_OUT||join(folder,'screens');
mkdirSync(out,{recursive:true});
console.log('Screenshots of local fixtures:',out);
const origin='http://127.0.0.1:34928';
const env={PUBLIC_ORIGIN:origin,DB_FILE:join(folder,'local.sqlite'),GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'};
const owner='growth-qa',other='fresh-qa';
const api=makeApp({
 env,verify:async(_,credential)=>[owner,other].includes(credential)&&credential,
 transport:async()=>{throw Error('Unexpected Realtime request')},
 model:async()=>{throw Error('Unexpected model request')}
}).listen(34928,'127.0.0.1');
await once(api,'listening');
const db=new DatabaseSync(env.DB_FILE);
db.exec('PRAGMA foreign_keys=ON');
const store=growthStore(db);
const now=Date.now(),ago=n=>now-n*86400000;
const course=courses(db,new Map());
function seedCourse(learner,read,attempts){
 const user={learner};
 const {profile,rev}=course.read(user);
 let exam=startPlacement({seed:42});
 while(placementItem(exam)){
  const {level,choices}=placementItem(exam);
  const correct=placementExample(exam);
  exam=advancePlacement(exam,level>2?choices.find(v=>v!==correct)||'pass':correct);
 }
 profile.result=placementResult(exam);
 const {level,skills,focus}=profile.result;
 Object.assign(profile,{level,skills,focus,attempts,scenes:3});
 for(const book of books.slice(0,read))profile.read[book.id]=1;
 for(let i=0;i<profile.attempts;i++){
  const item=nextPractice(profile,'vocab',now);
  profile.review=recordPractice(profile,item,true,now).review;
 }
 course.save(user,rev,profile);
}
function seedLearner(){
 seedCourse(owner,7,24);
 const schedule=[2,5,3,5,5,0,3,5,0,5,4,5,5,5,3,5,5,0,0,5,5,2,5,0,4,5,5,0,4,0,5,5,2,5,2];
 const events=['test','word','book','play'].flatMap((kind,i)=>Array([15,24,7,9][i]).fill(kind));
 for(const [i,n] of schedule.entries()){
  for(let j=0;j<n;j++)store.record(owner,events.shift()||'talk',ago(34-i));
 }
 assert.equal(store.read(owner).streak,5);
}
function seedPeer(i){
 const id='peer-fixture-'+i;
 db.prepare('INSERT INTO learners(id) VALUES(?)').run(id);
 store.enroll(id,'6-7',ago(8));
 seedCourse(id,3+i%5,10+i);
 for(let day=6;day>=0;day--){
  for(let k=0;k<(i+day)%6;k++)store.record(id,'talk',ago(day));
 }
}
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[],changes=[];
 page.setDefaultTimeout(9000);
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 page.on('request',r=>{if(r.url()===origin+'/api/growth/peers')changes.push(r.postDataJSON())});
 const post=async(path,data={})=>{
  const result=await page.request.post(origin+'/api/'+path,{headers:{origin,'x-dorani':'web'},data});
  assert.equal(result.status(),200,path);
  return result.json();
 };
 const view=page.locator('.growth-view');
 const control=key=>page.locator('[data-do="'+key+'"]').first();
 const click=key=>control(key).click();
 const start=async()=>{
  await page.goto('about:blank');await page.goto(origin+'/#developer');await click('text-lab');
  await page.locator('#words').waitFor();
 };
 const login=async credential=>{
  await post('session');
  assert.ok((await post('google',{credential})).loggedIn);
 };
 const close=async()=>{
  await view.locator('[data-do="close"]').first().click();
  await view.waitFor({state:'hidden'});
 };
 const state=key=>view.locator('.peer-card[data-state="'+key+'"]').waitFor();
 const open=async key=>{
  const request=page.waitForResponse(r=>r.url()===origin+'/api/growth');
  await click('growth');
  const data=await (await request).json();
  await state(key);
  await view.locator('.growth-days').waitFor();
  return data;
 };
 const bars=section=>view.locator(section+' [role="progressbar"]').evaluateAll(nodes=>
  nodes.map(node=>Number(node.getAttribute('aria-valuenow'))));
 const snap=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  const width=page.viewportSize().width;
  const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#dialog,.growth-view,.peer-card,.growth-course')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth,el.clientWidth]));
  assert.deepEqual(over,[],name+' horizontal overflow '+JSON.stringify(over));
  await checkHangul(page,name);
  await page.screenshot({path:join(out,name+'-'+width+'.png'),animations:'disabled'});
 };
 await page.goto(origin);
 await page.locator('.sign-in #login').waitFor();
 assert.equal(await control('start').count(),0);
 assert.equal(await control('growth').count(),0);
 await snap('guest');
 await login(owner);seedLearner();await start();
 await page.locator('#words').fill('I want an apple.');
 await page.locator('#words').press('Enter');
 await page.locator('.phrase').filter({hasText:'사과가 먹고 싶구나'}).waitFor();
 await snap('chat');
 const initial=await open('off');
 assert.equal(initial.days.at(-1).count,3);
 assert.equal(initial.streak,5);
 assert.match(await view.locator('.growth-streak').innerText(),/5/);
 assert.equal(await view.locator('.growth-days .growth-stamp').count(),7);
 assert.equal(await view.locator('.growth-stars .lit').count(),3);
 assert.equal(initial.course.books,7);
 assert.equal(initial.course.words,24);
 assert.equal(initial.course.scenes,3);
 const myBooks=Math.round(700/initial.course.booksTotal),myWords=Math.round(2400/initial.course.wordsTotal);
 assert.deepEqual(await bars('.growth-course'),[myBooks,myWords]);
 assert.deepEqual(await bars('.peer-card'),[69]);
 assert.equal(await control('peer-metric:books').count(),0);
 const courseText=await view.locator('.growth-course').innerText();
 for(const n of [initial.course.books,initial.course.words])assert.ok(courseText.includes(String(n)),courseText);
 await snap('today');
 await click('growth-calendar');await view.locator('.growth-month').waitFor();
 assert.equal(await view.locator('.growth-grid button').count(),35);
 const selected=initial.days.at(-2);
 await click('growth-date:'+selected.date);
 assert.match(await view.locator('.growth-selected').innerText(),/5번 참여/);
 await snap('calendar');
 await click('growth-calendar');
 await click('peer-edit');
 const choose=async selector=>{
  const input=view.locator(selector);
  await input.locator('xpath=ancestor::label[1]').click();
  assert.ok(await input.isChecked());
 };
 await choose('input[name="peer-band"][value="6-7"]');
 assert.ok(await control('peer-save').isDisabled(),'consent must be explicit');
 await snap('opt-in');
 assert.equal(changes.length,0);
 await choose('input[name="peer-consent"]');
 await click('peer-save');await state('waiting');
 assert.deepEqual(await bars('.peer-card'),[69]);
 assert.equal(await control('peer-metric:words').count(),0);
 assert.equal(changes.at(-1).consent,true);
 assert.equal(changes.at(-1).band,'6-7');
 await view.locator('.peer-card').scrollIntoViewIfNeeded();await snap('waiting');await close();
 for(let i=0;i<10;i++)seedPeer(i);
 const ready=await open('ready');
 assert.equal(ready.peer.average,50);
 assert.deepEqual(await bars('.peer-card'),[69,50]);
 // Ten others average 5 books and 14.5 cards. Round their shares to the nearest 5%.
 const booksAvg=5*Math.round(20*5/ready.course.booksTotal);
 const wordsAvg=5*Math.round(20*14.5/ready.course.wordsTotal);
 assert.equal(ready.comparison.books,booksAvg);
 assert.equal(ready.comparison.words,wordsAvg);
 const panel=view.locator('.peer-card');
 const text=await panel.innerText();
 for(const score of [Math.round(ready.weekPoints*100/(ready.goal*7)),ready.peer.average]){
  assert.ok(text.replaceAll(' ','').includes(score+'%'),text);
 }
 for(const [width,height] of [[390,844],[320,568],[1024,768],[1440,900]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(180);
  await snap('overview');
  await panel.scrollIntoViewIfNeeded();await snap('comparison');
  for(const [metric,mine,avg] of [['books',myBooks,booksAvg],['words',myWords,wordsAvg],['week',69,50]]){
   await click('peer-metric:'+metric);
   assert.deepEqual(await bars('.peer-card'),[mine,avg],metric);
   if(width===1024&&metric==='books')await snap('books');
  }
  await close();
  await snap('header');
  await open('ready');
 }
 await click('peer-edit');await click('peer-off');await state('off');
 assert.equal(changes.at(-1).band,null);
 assert.deepEqual(await bars('.peer-card'),[69]);
 assert.equal(await control('peer-metric:books').count(),0);
 await close();
 await post('logout');await login(other);await start();
 const fresh=await open('off');
 assert.equal(fresh.total,0);assert.equal(fresh.streak,0);assert.equal(fresh.course.books,0);
 await snap('empty');await close();
 await post('logout');await login(owner);await start();
 const restored=await open('off');
 assert.deepEqual(restored,initial);
 await close();
 const input=page.locator('#words');
 const type=async text=>{await input.fill(text);await input.press('Enter')};
 await type('사과 그림 퀴즈');
 await page.locator('.quiz .tile').first().waitFor();
 const completed=page.waitForResponse(r=>r.url()===origin+'/api/growth/worksheet');
 await type('apple');
 assert.equal((await (await completed).json()).growth.count,4);
 await type('토키야, 내 성장 기록 보여 줘');
 await state('off');
 assert.equal(await view.locator('.growth-stars .lit').count(),4);
 await close();
 await click('settings');
 await page.locator('.settings-view [data-do="growth"]').click();
 await state('off');
 assert.equal(await view.locator('.growth-stars .lit').count(),4);
 await close();
 assert.deepEqual(errors,[]);
 console.log('Guest, 3/5 today, streak, calendar, course, consent, waiting, weekly/book/card comparisons, withdrawal, isolation and re-login passed.');
}finally{
 await browser?.close();db.close();api.close();
}

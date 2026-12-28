// Optional QA tool. Chrome and Playwright are development tools only.
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const output=mkdtempSync(join(tmpdir(),'talkyday-screen-'));
console.log(output);
import {makeApp} from '../server.mjs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {checkHangul} from './check-hangul.mjs';
const url=process.argv[2]||'http://127.0.0.1:32461';
const server=!process.argv[2]&&makeApp({env:{PUBLIC_ORIGIN:url}}).listen(32461,'127.0.0.1');
if(server)await once(server,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
try{
for(const [w,h] of [[390,844],[1024,768],[320,568],[740,375]]){
 const p=await browser.newPage({viewport:{width:w,height:h}});
 p.setDefaultTimeout(22000);
 const errors=[];
 p.on('pageerror',e=>{console.log('page',e);errors.push(e.message)});
 p.on('response',r=>{if(r.status()>=400)console.log(r.url(),r.status())});
 await p.addInitScript(()=>{
  window.spoken=[];
  class Utterance {constructor(text){this.text=text}}
  Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance});
  let timer;
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel:()=>clearTimeout(timer),speak(u){window.spoken.push(u.text);u.onstart?.({charIndex:0});timer=setTimeout(()=>u.onend?.(),110)}}});
 });
 await p.goto(new URL('/#developer',url).href,{waitUntil:'domcontentloaded'});
 const click=async(action)=>{
   const req=/^(learn|reader:|study:|reply:|text-lab)/.test(action)&&!action.endsWith('continuous')?p.waitForResponse(r=>r.url().endsWith(action==='text-lab'?'/api/start':'/api/english')):null;
   await p.locator('[data-do="'+action+'"]').first().click();
   if(req){const r=await req;assert.equal(r.status(),200);await r.finished()}
   await p.waitForTimeout(60);
 };
 const snap=async(title)=>{
   await checkHangul(p,title);
   await p.screenshot({path:join(output,title+w+'.jpg'),quality:83});
   const metrics=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('.studio')?.clientHeight,document.querySelector('.studio')?.scrollHeight]);
   assert.ok(metrics[0]<=w&&metrics[1]<=h+1,title+' exceeds the viewport');
   if(metrics[2]<metrics[3]-1)console.log(w,title,'scrollable panel',metrics);
 };
 await click('text-lab');await p.locator('#words').waitFor();await snap('chat');
 await click('learn');await snap('hub');await click('study:today');await snap('test');
 await click('study:hub');await click('study:shelf');await snap('shelf');
 await click('reader:red-ball');await snap('read');await click('study:continuous');
 await p.locator('.studio.check').waitFor();await snap('check');
 assert.equal(await p.evaluate(()=>window.spoken.at(-1)),'Who stops the ball?');
 await p.getByRole('button',{name:'a cat',exact:true}).click();
 await p.locator('.studio.feedback').waitFor();await click('study:talk');await snap('bridge');
 assert.match(await p.locator('#talk').innerText(),/Can you roll a ball/i);
 await p.locator('#words').fill('역할놀이 하자');await p.locator('#words').press('Enter');
 await p.locator('.studio.scene').waitFor();await snap('scene');
 for(let n=0;n<3;n++)await click('reply:0');
 await click('study:talk');assert.match(await p.locator('#talk').innerText(),/join our picnic/i);
 if(w===390||w===1024){
  await click('learn');await click('study:today');
  for(let i=0;i<15;i++){
   if(await p.locator('.learn-choice').count())await click('reply:0');
   else {await snap('speak');await click('study:skip')}
  }
  await p.locator('.studio.report').waitFor();await snap('report');await click('study:hub');await click('study:phonics');await snap('phonics');await click('study:skip');
  await click('study:hub');await click('study:vocab');await snap('vocab');
 }
 assert.equal(errors.length,0);
 console.log('passed',w);await p.close();
}
}finally{await browser.close();if(server)server.close()}

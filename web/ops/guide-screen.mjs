// Chrome + Playwright QA. Guest, recorded audio, no microphone or API key.
import {makeApp} from '../server.mjs';
import {once} from 'node:events';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=mkdtempSync(join(tmpdir(),'guide-screen-'));
console.log(dir);
const origin=process.argv[2]||'http://127.0.0.1:34876';
const server=!process.argv[2]&&makeApp({env:{PUBLIC_ORIGIN:origin}}).listen(34876,'127.0.0.1');
if(server)await once(server,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 let turns=0;
 p.on('request',r=>{if(r.url().endsWith('/api/turn'))turns++});
 await p.goto(origin+'/#developer',{waitUntil:'domcontentloaded'});
 const press=key=>p.locator('[data-do="'+key+'"]').first().click();
 await press('text-lab');
 await p.locator('.phrase').filter({hasText:'우리말로 편하게'}).waitFor();
 assert.equal(await p.locator('.sample-list').count(),0);
 await p.locator('#words').fill('소풍 영어 놀이 하자');
 await p.locator('#words').press('Enter');
 await p.locator('.sample-list').waitFor();
 await p.waitForFunction(()=>document.querySelector('#audio').ended);
 const snap=async label=>{
  const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,...['clientHeight','scrollHeight'].map(k=>document.querySelector('.live,.studio')?.[k])]);
  console.log(label,sizes);
  assert.ok(sizes[0]<=p.viewportSize().width&&sizes[1]<=p.viewportSize().height+1);
  await p.screenshot({path:join(dir,label+'.jpg'),quality:90});
 };
 await snap('start');
 await p.evaluate(()=>{
   window.steps=[];
   new MutationObserver(()=>{
    const w=document.querySelector('.singing');
    if(w)steps.push(w.closest('[data-phase]').dataset.phase+'-'+w.textContent);
   }).observe(document.querySelector('.sample-panel'),{attributes:true,subtree:true});
 });
 await press('sample:1');
 await p.waitForSelector('[data-phase=listen] .singing');
 await p.waitForTimeout(550);
 await snap('listen');
 await p.waitForSelector('[data-phase=repeat] .singing');
 await p.waitForTimeout(470);
 await snap('repeat');
 await p.waitForSelector('.sample-panel:not([data-phase])');
 console.log('words',await p.evaluate(()=>[...new Set(steps)]));
 for(const phase of ['listen','repeat']){
  const seen=await p.evaluate(phase=>[...new Set(steps.filter(s=>s.startsWith(phase)))],phase);
  assert.ok(seen.length>=3);
 }
 assert.equal(turns,1,'only the explicit English request, never a sample');
 await press('sampleToggle');
 assert.equal(await p.locator('.sample').count(),0);
 await press('sampleToggle');
 await press('sample:0');await press('sample:1');
 await p.waitForSelector('[data-phase=listen] .sample[data-do="sample:1"] .singing');
 await press('sample:1');
 assert.equal(await p.locator('.singing').count(),0);
 for(const [width,height] of [[320,568],[740,375],[1024,768],[1440,900]]){
  await p.setViewportSize({width,height});
  await p.waitForTimeout(450);
  await snap('start-'+width);
 }
 await p.setViewportSize({width:390,height:844});
 await p.locator('#words').fill('I want an apple.');
 await p.locator('#words').press('Enter');
 await p.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
 await snap('next');
 await press('learn');await press('study:scene');await p.waitForSelector('.studio.scene .sample');
 await snap('scene');
 assert.deepEqual(errors,[]);
}finally{await browser.close();if(server)server.close()}

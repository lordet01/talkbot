// Offline tablet regression. Recreate a short, unrecognised question with two
// fallback hints without microphone access or a call to a hosted model.
import {makeApp} from '../server.mjs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const out=process.env.TABLET_OUT||mkdtempSync(join(tmpdir(),'talky-tablet-'));
mkdirSync(out,{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:34947';
const env={PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'};
const server=makeApp({env,verify:async()=>'tablet-fixture',model:async()=>{throw Error('offline')}}).listen(34947,'127.0.0.1');
await once(server,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
try{
 const page=await browser.newPage({viewport:{width:1024,height:650},hasTouch:true});
 const errors=[];
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 const headers={origin,'x-dorani':'web'};
 await page.request.post(origin+'/api/session',{headers,data:{}});
 const login=await page.request.post(origin+'/api/google',{headers,data:{credential:'fixture'}});
 assert.equal(login.status(),200);
 const tap=action=>page.locator('[data-do="'+action+'"]').first().tap();
 await page.goto(origin,{waitUntil:'load'});
 await page.evaluate(()=>document.fonts.ready);
 const inspect=async(state,width,height)=>{
  await page.setViewportSize({width,height});
  await page.waitForTimeout(160);
  const dims=await page.evaluate(()=>{
   const rect=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(Math.round)};
   const app=document.querySelector('#app'),panel=document.querySelector('#talk').firstElementChild;
   const elements=['.hero','#talk','#tools','.voice-state,.start-button,#write','.art-wrap'];
   return {rects:elements.map(key=>{const el=document.querySelector(key);return el&&rect(el)}),
    scroll:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,panel.scrollWidth-panel.clientWidth,panel.scrollHeight-panel.clientHeight],layout:app.dataset.layout};
  });
  const [art,talk,tools,mic,stage]=dims.rects;
  const label=state+' '+width+'x'+height+' '+JSON.stringify(dims);
  assert.ok(Math.abs(art[2]-art[0]-art[3]+art[1])<=1,label);
  if(width>height&&['home','hello'].includes(state)){
   assert.deepEqual(stage,[0,0,width,height],label);
   assert.ok(Math.abs(art[0]+art[2]-width)<=1&&art[2]-art[0]>=Math.min(width,height*1.25)-1,label);
   assert.ok(Math.abs(talk[0]+talk[2]-width)<=1&&talk[3]>=height*.94&&talk[3]<=height,label);
   const side=art[2]-art[0];
   assert.ok(art[1]+side*.35>tools[3]&&art[1]+side*.59<talk[1],label);
  }else{
   assert.equal(dims.layout,width>height?'side':'stack',label);
   assert.ok(art[0]>=0&&art[1]>=tools[3]&&art[2]<=width&&art[3]<=height,label);
   assert.ok(dims.layout==='side'?art[2]<talk[0]:art[3]<talk[1],label);
  }
  assert.ok(dims.scroll.slice(0,3).every(px=>px<=1),label);
  if(state!=='hub'&&state!=='reader'){
   assert.ok(mic[1]>=talk[1]&&mic[3]<=talk[3]&&mic[3]<=height,label);
   assert.ok(dims.scroll[3]<=1,label);
  }
  if([658,844,1024,744,768,1133].includes(width))await page.screenshot({path:join(out,state+'-'+width+'-'+height+'.png'),animations:'disabled'});
 };
 const rotations=[[658,574],[844,390],[1024,650],[744,1024]];
 for(const [w,h] of rotations)await inspect('home',w,h);
 await tap('start');
 await page.locator('.live').waitFor();
 for(const [w,h] of rotations)await inspect('hello',w,h);
 assert.equal(await page.locator('#words,#write').count(),0);
 // Test draft handling separately in the developer text harness.
 await tap('home');await page.locator('[data-do=start]').waitFor();
 await page.goto('about:blank');await page.goto(origin+'/#developer');await tap('text-lab');
 await page.locator('#words').waitFor();
 const submit=async text=>{await page.locator('#words').fill(text);await page.locator('#words').press('Enter')};
 await submit('소풍 영어 놀이 하자');
 await page.locator('.sample-list').waitFor();
 await page.locator('#toast').waitFor({state:'hidden'});
 await inspect('english',1024,650);
 await inspect('english',744,1024);
 await page.route('**/api/turn',async route=>{
  const response=await route.fetch(),data=await response.json();
  await route.fulfill({response,json:{...data,action:'answer',heard:'괜찮지.',line:{buddy:5,lang:1,phase:'chat',clip:null,text:'A picnic, or a story?',ko:'',examples:[]}}});
 });
 await submit('괜찮지.');
 await page.locator('.phrase').filter({hasText:'A picnic, or a story?'}).waitFor();
 await page.locator('.sample').nth(1).waitFor();
 for(const [w,h] of [[1024,650],[744,1024],[1133,635],[768,905],[1024,768],[1180,720],[820,1060],[1366,935],[900,580],[1440,900]])await inspect('talk',w,h);
 await tap('settings');await tap('displaySettings');await tap('size:large');await tap('art:large');
 await page.locator('#dialog [data-do="close"]').tap();
 await page.locator('#words').fill('괜찮아');
 for(const [w,h] of [[1024,650],[744,1024],[1133,635],[768,905]])await inspect('large',w,h);
 assert.equal(await page.locator('#words').inputValue(),'괜찮아');
 await tap('history');await page.locator('#history').waitFor();
 await tap('log:close');
 await tap('learn');await page.locator('.studio.hub').waitFor();
 await inspect('hub',1024,650);await inspect('hub',744,1024);
 await tap('study:shelf');await page.locator('[data-do^="reader:"]').first().tap();
 await page.locator('.studio.read').waitFor();
 await inspect('reader',1024,650);await inspect('reader',744,1024);
 assert.deepEqual(errors,[]);
 console.log('Full-screen landscape, bottom captions, rotation, large text, history and reader passed.',out);
}finally{await browser.close();server.close()}

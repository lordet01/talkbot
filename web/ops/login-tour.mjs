// A fresh browser profile is reopened from disk. Only the provider SDK and
// identity verifier are simulated. Session cookies and SQLite are real.
import assert from 'node:assert/strict';
import {checkHangul} from './check-hangul.mjs';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {raster} from '../interests.mjs';
import {makeApp} from '../server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=mkdtempSync(join(tmpdir(),'talkyday-login-'));
const out=process.env.LOGIN_OUT||mkdtempSync(join(tmpdir(),'talkyday-login-screens-'));
mkdirSync(out,{recursive:true});
const origin='http://127.0.0.1:34953';
const env={PUBLIC_ORIGIN:origin,DB_FILE:join(dir,'parent.sqlite'),FIREBASE_PROJECT:'talky-login-fixture',FIREBASE_API_KEY:'fixture',FIREBASE_APP_ID:'fixture'};
if(process.argv.includes('--social'))Object.assign(env,{NAVER_CLIENT_ID:'test-n',NAVER_CLIENT_SECRET:'test-n-secret',
 KAKAO_CLIENT_ID:'test-k',KAKAO_CLIENT_SECRET:'test-k-secret'});
let verifications=0,sdk=0,server,ctx,page,failNetwork=true,cancelPopup=true;
const errors=[],requests=[];
async function launch(){
 server=makeApp({env,identityFetch:async url=>{
  if(url.endsWith('/token'))return Response.json({access_token:'simulated'});
  if(url.startsWith('https://kapi.kakao.com/'))return Response.json({id:721});
  if(url.startsWith('https://openapi.naver.com/'))return Response.json({resultcode:'00',response:{id:'721'}});
  throw Error('unexpected URL');
 },verify:async(config,token,nonce)=>{
  assert.equal(config.type,'firebase');assert.equal(token,'test-credential');assert.ok(nonce);
  verifications++;return 'test-parent';
 }}).listen(34953,'127.0.0.1');
 await once(server,'listening');
 ctx=await chromium.launchPersistentContext(join(dir,'chrome'),{channel:'chrome',headless:true,viewport:{width:1024,height:650},args:['--mute-audio','--disable-audio-input']});
 page=ctx.pages()[0]||await ctx.newPage();
 page.setDefaultTimeout(7000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin){
   if(url.pathname.startsWith('/api/'))requests.push(url.pathname);
   if(url.pathname==='/api/session'&&failNetwork){failNetwork=false;return route.abort()}
   return route.continue();
  }
  if(env.NAVER_CLIENT_ID&&['kauth.kakao.com','nid.naver.com'].includes(url.hostname)){
   const callback=new URL(url.searchParams.get('redirect_uri'));
   assert.equal(callback.origin,origin);
   callback.searchParams.set('state',url.searchParams.get('state'));
   callback.searchParams.set('code','offline');
   return route.fulfill({status:302,headers:{location:callback.href}});
  }
  if(url.origin!=='https://www.gstatic.com')return route.abort();
  sdk++;
  const body=url.pathname.endsWith('firebase-app.js')?
   'export const getApps=()=>[],initializeApp=()=>({});':
   `export const getAuth=()=>({}),setPersistence=async()=>{},signOut=async()=>{},inMemoryPersistence={};
    export class GoogleAuthProvider{setCustomParameters(){}}
    export async function signInWithPopup(){
     if(await window.cancelPopup())throw Error('cancelled');
     return {user:{getIdToken:async()=>'test-credential'}}
    }`;
  return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body});
 });
 await page.exposeFunction('cancelPopup',()=>{const result=cancelPopup;cancelPopup=false;return result});
}
async function close(){
 if(ctx){await ctx.close();ctx=null}
 if(server?.listening)await new Promise(r=>server.close(r));
}
// Optional end-to-end OCR. Use a synthetic history page, never a real album.
async function checkTopics(){
 const card=page.locator('.interest-card');
 const btn=key=>card.locator('[data-interest="'+key+'"]');
 await card.filter({hasText:'첫째 프로필'}).waitFor();
 for(const [width,height] of [[1024,650],[390,844],[320,568]]){
  await page.setViewportSize({width,height});
  await page.screenshot({path:join(out,'topics-'+width+'.png'),animations:'disabled'});
  assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.parentElement.scrollWidth<=el.parentElement.clientWidth+1));
 }
 await page.setViewportSize({width:390,height:844});
 if(!process.argv.includes('--interests'))return btn('leave').click();
 const sample=await ctx.newPage();
 await sample.setViewportSize({width:850,height:730});
 const upload=async (titles,dark=false)=>{
  await sample.setContent('<body style="margin:45px;font:700 32px sans-serif;background:'+(dark?'#141414;color:white':'white;color:#141414')+'">시청 기록<hr>'+
   titles.map((title,i)=>'<p style="display:flex;align-items:center;gap:22px"><i style="width:188px;height:115px;border-radius:16px;background:'+
    ['#edd198','#87cbab','#81a8db'][i]+'"></i>'+title+'</p>').join('')+'</body>');
  const before=requests.filter(p=>p.endsWith('/scan')).length;
  await card.locator('input[type=file]').setInputFiles({name:'private-sample.png',mimeType:'image/png',buffer:await sample.screenshot()});
  await btn('scan').waitFor();
  const bounds=await card.locator('canvas').boundingBox();
  const mask={x:bounds.x+25,y:bounds.y+20};
  await page.mouse.move(mask.x,mask.y);
  await page.mouse.down();await page.mouse.move(mask.x+55,mask.y);await page.mouse.up();
  assert.equal(requests.filter(p=>p.endsWith('/scan')).length,before);
  await page.screenshot({path:join(out,'preview.png'),animations:'disabled'});
  const request=page.waitForRequest(r=>r.url().endsWith('/interests/scan'));
  await btn('scan').click();
  const data=(await request).postDataJSON();
  const redacted=Buffer.from(data.pixels,'base64');
  const sampleY=Math.round(20*data.height/bounds.height),sampleX=Math.round(45*data.width/bounds.width);
  assert.equal(redacted[sampleY*data.width+sampleX],68);
  if(process.env.KEEP_SYNTHETIC_OCR)writeFileSync(join(out,dark?'dark.pgm':'light.pgm'),raster(data));
  assert.deepEqual(Object.keys(data).sort(),['consent','height','pixels','profileId','tag','width']);
  await card.locator('.topic-chip').first().waitFor({timeout:18000});
  console.log('Reviewed topics:',await card.locator('.topic-chip[aria-pressed=true]').allTextContents());
 };
 await upload(['기차 여행을 떠나요','꼬마 기차와 놀아요','Dinosaurs for kids']);
 await btn('train').and(card.locator('[aria-pressed=true]')).waitFor();
 await page.screenshot({path:join(out,'review.png'),animations:'disabled'});
 await btn('dinosaur').click();
 await btn('save').click();
 await card.waitFor({state:'hidden'});
 await click('settings');await click('interests');
 await btn('train').waitFor();
 assert.equal(await btn('dinosaur').count(),0);
 await upload(['Robot friends','우리 로봇 이야기','Robots for kids'],true);
 assert.equal(await btn('robot').getAttribute('aria-pressed'),'true');
 assert.equal(await btn('train').getAttribute('aria-pressed'),'true');
 await btn('save').click();await page.locator('.parent-menu').waitFor();await click('close');
 await sample.close();
}
const control=name=>page.locator('[data-do="'+name+'"]').first();
const wait=name=>control(name).waitFor();
const click=name=>control(name).click();
async function gated(){
 await wait('google');
 const notice=await page.locator('.sign-in').innerText();
 assert.doesNotMatch(notice,/OpenAI|대화 맥락|외부|보내요/);
 assert.match(notice,/공용 기기에서는 사용 후 로그아웃해 주세요/);
 assert.equal(await page.locator('.provider').count(),env.NAVER_CLIENT_ID?2:0);
 const labels=env.NAVER_CLIENT_ID?['구글 로그인','카카오 로그인','네이버 로그인']:['구글 로그인'];
 assert.deepEqual(await page.locator('.login-choices button').allTextContents(),labels);
 await page.locator('.google-mark').waitFor();
 if(env.NAVER_CLIENT_ID)assert.match(await control('social:naver').getAttribute('title'),/등록된 멤버/);
 for(const name of ['start','voice','settings','learn'])assert.equal(await control(name).count(),0);
 await page.keyboard.press('Escape');
 await wait('google');
 assert.equal(await page.locator('#overlay').isVisible(),false);
}
try{
 await launch();
 await page.goto(origin);
 await wait('retry-login');await click('retry-login');
 await gated();
 for(const [width,height] of [[1024,650],[744,1024],[390,844],[320,568],[667,320]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(250);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));
  assert.ok(await page.locator('.sign-in').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await checkHangul(page,'signin-'+width,{alphabet:width===1024});
  await page.screenshot({path:join(out,'signin-'+width+'.png'),animations:'disabled'});
 }
 await page.goto(origin+'/#developer');
 await click('google');await page.locator('#login button:enabled').waitFor();
 await page.getByText('Login · retry',{exact:true}).waitFor();
 await page.goto(origin);await gated();
 assert.equal(verifications,0);
 assert.ok(requests.every(p=>p==='/api/session'));
 await click('google');await wait('start');
 assert.equal(verifications,1);
 await click('family-skip');
 await checkTopics();
 await page.locator('.home-view .title').filter({hasText:'선생님'}).waitFor();
 await page.evaluate(()=>document.fonts.ready);
 // A CSS family check alone misses a fallback affecting just one syllable.
 const fonts=await ctx.newCDPSession(page);
 await fonts.send('DOM.enable');
 await fonts.send('CSS.enable');
 const {root}=await fonts.send('DOM.getDocument');
 for(const selector of ['.home-view .title','.home-view .subheading']){
  const {nodeId}=await fonts.send('DOM.querySelector',{nodeId:root.nodeId,selector});
  const result=await fonts.send('CSS.getPlatformFontsForNode',{nodeId});
  assert.deepEqual(result.fonts.map(f=>f.familyName),['Jua'],selector+' must render entirely in Jua');
 }
 await fonts.detach();
 for(const [width,height] of [[390,844],[1024,650]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(()=>{
   const box=document.querySelector('.home-view').getBoundingClientRect();
   return box.top>=-1&&box.bottom<=innerHeight+1&&box.left>=-1&&box.right<=innerWidth+1;
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await checkHangul(page,'home-'+width);
  await page.screenshot({path:join(out,'home-'+width+'.png'),animations:'disabled'});
 }
 const cookie=(await ctx.cookies(origin)).find(c=>c.name==='local_dorani');
 assert.ok(cookie.httpOnly&&cookie.expires>Date.now()/1000+390*86400);
 assert.equal(await page.evaluate(()=>document.cookie.includes('local_dorani')),false);
 assert.equal(await page.evaluate(()=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('test-credential'))),false);
 const post=async(path,data={})=>{
  const r=await page.request.post(origin+'/api/'+path,{headers:{origin,'x-dorani':'web'},data});
  assert.equal(r.status(),200);return r.json();
 };
 const acct=await post('session');
 if(process.argv.includes('--interests')){
  assert.deepEqual(acct.interests.topics,['robot','train']);
  assert.equal((await post('start')).line.landing.topic,'robot');
  await post('end');
 }
 const child=await post('profiles/add',{tag:acct.historyTag,name:'하늘',avatar:1});
 assert.notEqual(child.activeProfile,acct.activeProfile);
 assert.deepEqual(child.interests.topics,[]);
 await page.reload();await wait('start');
 await page.locator('.profile-chip').filter({hasText:'하늘'}).waitFor();
 const loaded=sdk;
 await close();await launch();
 await page.goto(origin);await wait('start');
 await page.locator('.profile-chip').filter({hasText:'하늘'}).waitFor();
 assert.equal(sdk,loaded);assert.equal(verifications,1);
 assert.equal((await post('session')).activeProfile,child.activeProfile);
 await click('settings');await click('account');await click('logout');await gated();
 await page.goto(origin+'/#records');await gated();
 await click('google');await page.locator('#history').waitFor();
 await checkHangul(page,'records');
 assert.equal(verifications,2);
 await ctx.clearCookies();await page.goto(origin+'/?fresh=1#settings');await gated();
 await click('google');await page.locator('.parent-menu').waitFor();
 await checkHangul(page,'settings');
 assert.equal(verifications,3);
 await ctx.clearCookies();
 await page.addInitScript(()=>{
  // iPadOS Safari in desktop mode identifies itself as a touch-capable Mac.
  Object.defineProperty(navigator,'platform',{value:'MacIntel'});
  Object.defineProperty(navigator,'maxTouchPoints',{value:5});
 });
 await page.goto(origin);await gated();
 await click('google');await page.locator('#overlay[data-panel="install"]').waitFor();
 await checkHangul(page,'install');
 assert.equal(verifications,4);
 if(env.NAVER_CLIENT_ID){
  await click('close');
  const seen=new Map();
  for(const provider of ['kakao','naver','kakao']){
   await click('settings');await click('account');await click('logout');await gated();
   await click('social:'+provider);
   await wait('start');
   if(!seen.has(provider)){
    if(provider==='kakao'){
     await click('family-count:1');
     await page.locator('#family-form [name=name]').fill('이준');
     await page.locator('#family-form button[type=submit]').click();
     await page.locator('#family-form [name=surname]').fill('전');
     await page.locator('#family-form button[type=submit]').click();
     await click('family-next');
     await page.locator('#family-form [name=age]').selectOption('5');
     await page.locator('#family-form button[type=submit]').click();
    }else await click('family-skip');
    await page.locator('[data-interest=leave]').click();
   }
   if(provider==='kakao')await page.locator('.home-view.named').filter({hasText:'안녕, 이준아!'}).waitFor();
   const acct=await post('session');
   assert.ok(acct.loggedIn);
   if(seen.has(provider))assert.equal(acct.activeProfile,seen.get(provider));
   seen.set(provider,acct.activeProfile);
   if(await page.locator('#overlay[data-panel=install]:visible').count())await click('close');
   assert.equal(new URL(page.url()).hash,'');
  }
  assert.notEqual(seen.get('kakao'),seen.get('naver'));
  console.log('Social redirect, first entry, repeat sign-in and provider isolation passed');
 }
 assert.ok(!requests.includes('/api/realtime'));
 assert.deepEqual(errors,[]);
 console.log('Entry, retry, cancellation, reload, browser + server restart, last child, logout, cleared cookies and deep links passed.',out);
}finally{await close();rmSync(dir,{recursive:true,force:true})}

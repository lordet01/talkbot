// A fresh browser profile is reopened from disk. Only the provider SDK and
// identity verifier are simulated. Session cookies and SQLite are real.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeApp} from '../server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=mkdtempSync(join(tmpdir(),'talkyday-login-'));
const out=process.env.LOGIN_OUT||mkdtempSync(join(tmpdir(),'talkyday-login-screens-'));
mkdirSync(out,{recursive:true});
const origin='http://127.0.0.1:34953';
const env={PUBLIC_ORIGIN:origin,DB_FILE:join(dir,'parent.sqlite'),FIREBASE_PROJECT:'talky-login-fixture',FIREBASE_API_KEY:'fixture',FIREBASE_APP_ID:'fixture'};
let verifications=0,sdk=0,server,ctx,page,failNetwork=true,cancelPopup=true;
const errors=[],requests=[];
async function launch(){
 server=makeApp({env,verify:async(config,token,nonce)=>{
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
const control=name=>page.locator('[data-do="'+name+'"]').first();
const wait=name=>control(name).waitFor();
const click=name=>control(name).click();
async function gated(){
 await wait('google');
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
 for(const [width,height] of [[1024,650],[744,1024],[390,844],[320,568]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(250);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1));
  assert.ok(await page.locator('.sign-in').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:join(out,'signin-'+width+'.png'),animations:'disabled'});
 }
 await click('google');await page.locator('#login button:enabled').waitFor();
 assert.equal(verifications,0);
 assert.ok(requests.every(p=>p==='/api/session'));
 await click('google');await wait('start');
 assert.equal(verifications,1);
 const cookie=(await ctx.cookies(origin)).find(c=>c.name==='local_dorani');
 assert.ok(cookie.httpOnly&&cookie.expires>Date.now()/1000+390*86400);
 assert.equal(await page.evaluate(()=>document.cookie.includes('local_dorani')),false);
 assert.equal(await page.evaluate(()=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('test-credential'))),false);
 const post=async(path,data={})=>{
  const r=await page.request.post(origin+'/api/'+path,{headers:{origin,'x-dorani':'web'},data});
  assert.equal(r.status(),200);return r.json();
 };
 const acct=await post('session');
 const child=await post('profiles/add',{tag:acct.historyTag,name:'하늘',avatar:1});
 assert.notEqual(child.activeProfile,acct.activeProfile);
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
 assert.equal(verifications,2);
 await ctx.clearCookies();await page.goto(origin+'/?fresh=1#settings');await gated();
 await click('google');await page.locator('.parent-menu').waitFor();
 assert.equal(verifications,3);
 await ctx.clearCookies();
 await page.addInitScript(()=>{
  // iPadOS Safari in desktop mode identifies itself as a touch-capable Mac.
  Object.defineProperty(navigator,'platform',{value:'MacIntel'});
  Object.defineProperty(navigator,'maxTouchPoints',{value:5});
 });
 await page.goto(origin);await gated();
 await click('google');await page.locator('#overlay[data-panel="install"]').waitFor();
 assert.equal(verifications,4);
 assert.ok(!requests.includes('/api/realtime'));
 assert.deepEqual(errors,[]);
 console.log('Entry, retry, cancellation, reload, browser + server restart, last child, logout, cleared cookies and deep links passed.',out);
}finally{await close();rmSync(dir,{recursive:true,force:true})}

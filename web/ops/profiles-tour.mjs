// Chrome regression with a loopback app, in-memory DB, synthetic sign-in and
// one mock mic / Realtime channel per call. No Google, model or audio traffic.
// Set PLAYWRIGHT_MODULE to playwright/index.mjs and PROFILE_OUT for screenshots.
import assert from 'node:assert/strict';
import {checkHangul} from './check-hangul.mjs';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeApp} from '../server.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.PROFILE_OUT||mkdtempSync(join(tmpdir(),'talky-profiles-'));
mkdirSync(out,{recursive:true});
console.log('Local profile screenshots:',out);
const origin='http://127.0.0.1:34929';
const env={PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture'};
let calls=0;
const api=makeApp({
 env,verify:async(_,credential)=>credential==='fixture'&&'family-qa',
 model:async()=>{throw Error('Unexpected model request')},
 transport:async url=>url.endsWith('/hangup')?new Response(''):
  new Response('v=0\r\n',{headers:{location:url+'/fixture-'+(++calls)}})
}).listen(34929,'127.0.0.1');
await once(api,'listening');

function mockVoice(){
 window.channels=[];
 window.clicks=0;
 document.addEventListener('click',()=>window.clicks++);
 // Match voice-tour: steady input is background noise to the speech gate.
 let count=0,track,foreground=false;
 navigator.mediaDevices.getUserMedia=async()=>{
  const input=track={enabled:true,stop(){this.stopped=true}};
  return {getAudioTracks:()=>[input],getTracks:()=>[input]};
 };
 window.AudioContext=class{
  state='running';currentTime=0;
  createMediaStreamSource(){return {connect(){}}}
  createBiquadFilter(){return {frequency:{},connect(){}}}
  createAnalyser(){return {getFloatTimeDomainData(wave){wave.fill(foreground ? .25 : .002)}}}
  createDelay(){return {delayTime:{},connect(){}}}
  createGain(){return {gain:{setTargetAtTime(){}},connect(){}}}
  createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[track]}}}
  async close(){}
 };
 window.say=async transcript=>{
  const channel=window.channels.at(-1),item_id='speech'+(++count);
  if(channel.readyState!=='open'||channel.track.stopped)throw Error('Mic closed');
  foreground=true;
  channel.emit('input_audio_buffer.speech_started',{item_id});
  await new Promise(resolve=>setTimeout(resolve,190));
  foreground=false;
  await new Promise(resolve=>setTimeout(resolve,440));
  channel.emit('input_audio_buffer.speech_stopped',{item_id});
  channel.emit('conversation.item.input_audio_transcription.completed',{item_id,transcript});
 };
 window.RTCPeerConnection=class{
  addTrack(){}
  close(){}
  async createOffer(){return {sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
  async setLocalDescription(){}
  async setRemoteDescription(){
   const ch=this.channel;
   ch.readyState='open';
   ch.emit('session.created',{session:{instructions:'Talky from Sydney'}});
   ch.onopen();
  }
  createDataChannel(){
   const ch=this.channel={
    track,readyState:'connecting',
    close(){this.readyState='closed'},
    emit(type,data){this.onmessage({data:JSON.stringify({type,...data})})},
    send(raw){
     const msg=JSON.parse(raw);
     if(msg.type!=='response.create')return;
     const {metadata,instructions}=msg.response;
     const id='r'+(++count),response={id,metadata,status:'completed'};
     const text=metadata?.narration?instructions.split('"').at(-2):'초록 기차가 좋구나! 어디로 떠날까?';
     setTimeout(()=>{
      if(ch.readyState!=='open')return;
      ch.emit('response.created',{response});
      ch.emit('output_audio_buffer.started',{response_id:id});
      ch.emit('response.output_audio_transcript.done',{response_id:id,transcript:text});
      ch.emit('response.done',{response});
      ch.emit('output_audio_buffer.stopped',{response_id:id});
     },25);
    }
   };
   window.channels.push(ch);
   return ch;
  }
 };
}

let browser,page;
const errors=[],progress=[],saved=[];
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
 const mobile={width:390,height:844};
 const context=await browser.newContext({viewport:mobile,reducedMotion:'reduce'});
 page=await context.newPage();
 page.setDefaultTimeout(10000);
 await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 // A slow close must not be sent with the cookie of the next profile.
 await page.route('**/api/realtime/close',async route=>{
  await page.waitForTimeout(240);
  await route.continue();
 });
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
 page.on('request',r=>{
  if(r.url()===origin+'/api/realtime/progress')progress.push(r.postDataJSON());
  if(r.url()===origin+'/api/history/append')saved.push(...r.postDataJSON().rows);
 });
 await page.addInitScript(mockVoice);
 const post=async(path,data={})=>{
  const result=await page.request.post(origin+'/api/'+path,{headers:{origin,'x-dorani':'web'},data});
  assert.equal(result.status(),200,path);
  return result.json();
 };
 const control=key=>page.locator('[data-do="'+key+'"]').first();
 const view=page.locator('.profiles-view');
 const chip=page.locator('.profile-chip[data-do="profiles"]');
 const active=async(name,id)=>{
  await chip.filter({hasText:name}).first().waitFor();
  const session=await post('session');
  assert.equal(session.activeProfile,id);
  return session;
 };
 const snap=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const width=page.viewportSize().width;
  const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
   '#tools,#dialog,.records-card,.records-dates,.profiles-view,.profiles-body,.profile-list,#profile-form,.profile-avatars'
  )].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]));
  await checkHangul(page,name);
  await page.screenshot({path:join(out,name+'-'+width+'.png'),animations:'disabled'});
  assert.deepEqual(overflow,[],name+' horizontal overflow '+JSON.stringify(overflow));
 };
 const sizes=[mobile,{width:320,height:568},{width:1024,height:768}];
 const capture=async name=>{
  for(const size of sizes){await page.setViewportSize(size);await snap(name)}
  await page.setViewportSize(mobile);
 };
 const score=async({historyTag:tag},expected)=>{
  const {counts,total,streak}=await post('growth',{tag});
  assert.deepEqual([counts.talk,total,streak],[expected,expected,expected?1:0]);
 };
 await post('session');
 assert.ok((await post('google',{credential:'fixture'})).loggedIn);
 const initial=await post('session');
 assert.deepEqual(initial.profiles.map(p=>p.name),['첫째']);
 const first=initial.profiles[0].id;
 assert.equal(initial.activeProfile,first);
 assert.ok((await post('history/preference',{tag:initial.historyTag,enabled:true})).enabled);
 await page.goto(origin+'/#records');
 await page.locator('#history .log-status').filter({hasText:'첫째'}).waitFor();
 await control('log:off').waitFor();
 assert.doesNotMatch(await page.locator('#history').innerText(),/CSV|JSONL|분석 기간/);
 await control('log:close').click();
 await control('settings').click();
 const menu=page.locator('.parent-menu');
 await menu.waitFor();
 assert.doesNotMatch(await menu.innerText(),/CSV|JSONL|분석|개발자|미리보기|iPad/);
 assert.equal(await menu.locator('[data-do=records]').count(),1);
 await capture('settings');
 for(const section of ['friends','soundSettings','displaySettings']){
  await menu.locator('[data-do="'+section+'"]').click();
  await page.locator('.pref-options').waitFor();
  await snap(section);
  await page.locator('.pref-back').click();
 }
 await page.locator('.settings-view [data-do="profiles"]').click();
 await view.locator('[data-do="profile-add"]').click();
 const nickname=view.locator('input[name=name]');
 await nickname.fill('하늘');
 await nickname.press('Enter');
 for(let i=0;i<3;i++)await control('family-next').click();
 await view.locator('input[name=avatar][value="2"]').check();
 await capture('add');
 await view.locator('#family-form [type=submit]').click();
 await page.locator('.interest-card').filter({hasText:'하늘 프로필'}).locator('[data-interest="leave"]').click();
 await view.waitFor({state:'hidden'});
 await chip.filter({hasText:'하늘'}).first().waitFor();
 const created=await post('session');
 assert.equal(created.profiles.length,2);
 const second=created.profiles.find(p=>p.name==='하늘');
 assert.equal(second.avatar,2);
 assert.notEqual(second.id,first);
 assert.equal(created.activeProfile,second.id);
 assert.equal(created.historyEnabled,false);
 await score(created,0);
 await chip.first().click();
 await view.locator('.profile-list').waitFor();
 await capture('profiles');
 await view.locator('[data-do="profile-edit:'+second.id+'"]').click();
 assert.equal(await nickname.inputValue(),'하늘');
 assert.equal(await view.locator('input[name=avatar]:checked').inputValue(),'2');
 await view.locator('[data-do="profiles"]').click();
 await view.locator('[data-do="profile-switch:'+first+'"]').click();
 await view.waitFor({state:'hidden'});
 const original=await active('첫째',first);
 assert.equal(original.historyEnabled,true);
 await score(original,0);
 console.log('One account, two profiles. Creation, edit form and manual switch passed.');

 if(await control('start').isVisible())await control('start').click();
 await page.locator('.phrase').waitFor();
 assert.equal(await page.locator('#words').count(),0);
 const opened=async n=>{
  await page.waitForFunction(n=>window.channels.length===n&&window.channels.at(-1).readyState==='open',n);
  assert.ok(await page.evaluate(()=>window.channels.slice(0,-1).every(ch=>ch.readyState==='closed'&&ch.track.stopped)));
  await page.locator('.phrase').filter({hasText:'우리말로 편하게'}).waitFor();
 };
 const say=async phrase=>{
  // Let playback finish and pass the echo guard before the next utterance.
  await page.waitForTimeout(540);
  await page.evaluate(text=>window.say(text),phrase);
 };
 const answer=async text=>{
  const [credit]=await Promise.all([
   page.waitForResponse(r=>r.url()===origin+'/api/realtime/progress'),
   page.locator('.phrase').filter({hasText:'먹고 싶구나'}).waitFor(),
   say(text)
  ]);
  assert.ok(credit.ok());
 };
 await opened(1);
 await capture('chat');
 const clicks=await page.evaluate(()=>window.clicks);
 await answer('I want an apple.');
 await score(original,1);
 await say('별빛 프로필로 바꿔 줘');
 await page.locator('#toast').filter({hasText:'못 찾았어'}).waitFor();
 await active('첫째',first);
 await say('프로필 보여 줘');
 await page.locator('#voice-profiles').getByText('하늘').waitFor();
 await snap('voice-list');
 await say('토키야, 하늘 프로필로 바꿔 줘');
 await opened(2);
 assert.equal(await page.locator('#voice-profiles').count(),0);
 const sibling=await active('하늘',second.id);
 assert.notEqual(sibling.historyTag,original.historyTag);
 assert.equal(sibling.historyEnabled,false);
 await score(sibling,0);
 assert.equal(await page.locator('.heard').count(),0);
 assert.doesNotMatch(await page.locator('#history').textContent(),/I want an apple/);
 await snap('voice-switch');
 await answer('I want strawberries.');
 await score(sibling,1);
 assert.deepEqual((await post('history/list',{tag:sibling.historyTag})).items,[]);
 await say('첫째 프로필로 바꿔 줘');
 await opened(3);
 const back=await active('첫째',first);
 assert.equal(back.historyEnabled,true);
 await score(back,1);
 assert.equal(await page.locator('.heard').count(),0);
 assert.doesNotMatch(await page.locator('#history').textContent(),/I want strawberries/);
 const tag=back.historyTag;
 const {items}=await post('history/list',{tag});
 assert.equal(items.length,1);
 const {rows}=await post('history/read',{tag,id:items[0].id});
 const replies=rows=>rows.filter(row=>row.role==='user').map(row=>row.text);
 assert.deepEqual(replies(rows),['I want an apple.']);
 assert.deepEqual(replies(saved),['I want an apple.']);
 assert.deepEqual(progress.map(p=>p.tag),[original.historyTag,sibling.historyTag]);
 assert.notEqual(progress[0].id,progress[1].id);
 assert.equal(calls,3);
 assert.equal(await page.evaluate(()=>window.clicks),clicks);
 assert.deepEqual(errors,[]);
 console.log('Two voice switches without clicks, separate channels, isolated progress, streaks and transcript consent passed.');
 // A second tab shares cookies. Its old transcript, text draft and mic must not survive a switch.
 const another=await page.context().newPage();
 await another.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await another.goto(origin+'/#developer');
 await another.locator('.profile-chip').filter({hasText:'첫째'}).waitFor();
 await another.locator('[data-do=text-lab]').click();
 await another.locator('#words').fill('never transfer this draft');
 await another.locator('[data-do=history]').click();
 await another.locator('#history .log-status').filter({hasText:'첫째'}).waitFor();
 await control('settings').click();
 await menu.waitFor();
 const [dev]=await Promise.all([context.waitForEvent('page'),page.locator('#dialog-title').click({clickCount:5})]);
 await dev.waitForURL(origin+'/#developer');
 dev.setDefaultTimeout(6000);
 const tool=key=>dev.locator('[data-do="'+key+'"]').first();
 await dev.locator('.records-owner').filter({hasText:'첫째'}).waitFor();
 await dev.locator('.records-data strong').first().waitFor();
 assert.match(await dev.locator('.records-data').innerText(),/아이 음성\s*1회/);
 await dev.screenshot({path:join(out,'developer.png')});
 await tool('records-days:1').click();
 await dev.locator('.records-data strong').first().waitFor();
 for(const format of ['jsonl','csv']){
  const [download]=await Promise.all([dev.waitForEvent('download'),tool('records-file:'+format).click()]);
  assert.ok(download.suggestedFilename().endsWith('.'+format));
  const file=readFileSync(await download.path(),'utf8');
  assert.doesNotMatch(file,/하늘|strawberries|첫째|프로필로|family-qa/);
  assert.match(file,/I want an apple/);
  if(format==='jsonl'){
   const rows=file.trim().split('\n').map(row=>JSON.parse(row));
   assert.deepEqual(rows.map(r=>r.source),['prompt','transcript','guided']);
   assert.ok(rows.every(r=>r.profile_id===first&&r.call_no===1));
  }
 }
 await dev.locator('#records-voice').uncheck();
 await dev.locator('.records-data').filter({hasText:'4줄'}).waitFor();
 await dev.close();
 await control('records').click();
 const log=page.locator('#history');
 await control('log:off').click();
 await control('log:on').waitFor();
 assert.equal((await post('session')).historyEnabled,false);
 await control('log:on').click();
 await control('log:off').waitFor();
 assert.equal((await post('session')).historyEnabled,true);
 await log.locator('.log-row').first().click();
 await log.locator('.log-bubble').filter({hasText:'I want an apple'}).waitFor();
 assert.doesNotMatch(await log.innerText(),/CSV|TXT|JSONL|분석 기간/);
 const [copy]=await Promise.all([page.waitForEvent('download'),control('log:txt').click()]);
 assert.ok(copy.suggestedFilename().endsWith('.txt'));
 assert.match(readFileSync(await copy.path(),'utf8'),/I want an apple/);
 await control('log:close').click();
 console.log('KST filters, profile-specific consent, voice-only JSONL and CSV downloads passed.');
 await control('growth').click();
 await page.locator('.growth-head h2').filter({hasText:'첫째'}).waitFor();
 await page.locator('.growth-streak').first().waitFor();
 await snap('growth');
 await control('close').click();
 await chip.first().click();
 await view.locator('[data-do="profile-switch:'+second.id+'"]').click();
 await active('하늘',second.id);
 await another.locator('.profile-chip').filter({hasText:'하늘'}).waitFor();
 assert.equal(await another.locator('#words').count(),0);
 assert.equal(await another.locator('#history').textContent(),'');
 await another.close();
 await page.locator('.phrase').waitFor();
 assert.equal(await page.locator('#words').count(),0);
 await chip.first().click();
 await view.locator('[data-do="profile-edit:'+first+'"]').click();
 await nickname.fill('바다');
 await nickname.press('Enter');
 await view.locator('.profile-list').getByText('바다').waitFor();
 await view.locator('[data-do="profile-edit:'+first+'"]').click();
 await view.locator('[data-do="profile-remove:'+first+'"]').click();
 await view.locator('[data-do="profile-confirm:'+first+'"]').click();
 await view.locator('.profile-list').waitFor();
 const only=await active('하늘',second.id);
 assert.deepEqual(only.profiles.map(p=>p.name),['하늘']);
 await score(only,1);
 assert.deepEqual(errors,[]);
 console.log('Profile chip switch, shared-cookie tab reset, rename and individual removal passed.');
 await control('close').click();
 await control('settings').click();
 await control('records').click();
 await control('log:on').click();
 await control('log:off').waitFor();
 await control('log:close').click();
 // Simulate losing the acknowledgement after SQLite has committed, then
 // dropping the next request. Neither a lost line nor a duplicate is OK.
 let writes=0;
 await page.route('**/api/history/append',async route=>{
  writes++;
  if(writes===1){await route.fetch();return route.abort()}
  if(writes===2)return route.abort();
  return route.continue();
 });
 await control('voice').click();
 await opened(4);
 await say('I love green trains.');
 await page.locator('.phrase').filter({hasText:'초록 기차가 좋구나! 어디로 떠날까?'}).waitFor();
 const opts={tag:only.historyTag,channel:'voice',format:'jsonl'};
 await assert.doesNotReject(async()=>{
  const end=Date.now()+9000;
  while(Date.now()<end){
   if(writes>=3&&(await post('history/analysis',opts)).voiceOutputs===2)return;
   await page.waitForTimeout(300);
  }
  throw Error('Voice history retry timed out');
 });
 const recovered=(await post('history/export',opts)).content.trim().split('\n').map(line=>JSON.parse(line));
 assert.deepEqual(recovered.map(r=>r.source),['prompt','transcript','realtime']);
 assert.deepEqual(recovered.slice(1).map(r=>r.text),['I love green trains.','초록 기차가 좋구나! 어디로 떠날까?']);
 assert.deepEqual(errors,[]);
 console.log('Realtime input and model output survived two network failures without duplicates.');
}catch(e){
 if(page&&!page.isClosed()){
  console.log(errors,await page.locator('body').innerText());
  await page.screenshot({path:join(out,'failure.png')});
 }
 throw e;
}finally{await browser?.close();api.close()}

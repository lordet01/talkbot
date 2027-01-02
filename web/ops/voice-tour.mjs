// Device-independent browser regression. A mock mic/data channel drives
// the real Web UI, same-origin API, scoring, SQLite and recorded books.
// No listener outside loopback, credentials, API charges, or personal audio.
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {checkHangul} from './check-hangul.mjs';
import {makeApp} from '../server.mjs';
import {books} from '../public/readers.js';
import {friends,TALKY,voiceDirection} from '../public/friends.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const playroom=process.argv.includes('--playroom');
const touch=process.argv.includes('--touch');
const ideas=process.argv.includes('--ideas');
const teacher=process.argv.includes('--teacher');
const transitions=process.argv.includes('--transitions');
const firstPlay=process.argv.includes('--first-play');
const cafeReplay=process.argv.includes('--cafe-replay');
const noisyStart=process.argv.includes('--noisy-start');
const longMemory=process.argv.includes('--long-memory');
const storyMemory=process.argv.includes('--story-memory');
const contextPlay=storyMemory||longMemory||process.argv.includes('--context');
const quietLoop=noisyStart||process.argv.includes('--quiet-loop');
const published=process.argv.includes('--published');
const familySetup=process.argv.includes('--family');
const buildInfo=familySetup||process.argv.includes('--build-info');
const upgrade=process.argv.includes('--upgrade');
const interests=process.argv.includes('--interests');
const voices=process.argv.includes('--voices');
const sessions=[];
const port=storyMemory?34927:34926;
const origin='http://127.0.0.1:'+port;
const env={PUBLIC_ORIGIN:origin,APP_RELEASE:upgrade?'vTest1':'',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture'};
if(buildInfo)Object.assign(env,{APP_RELEASE:'vExample1',APP_BUILT_AT:'2026-12-31T15:03:21Z'});
const api=makeApp({env,verify:async()=> 'guardian-test',transport:async (url,options)=>{
 if(options.body)sessions.push(JSON.parse(options.body.get('session')));
 return new Response('v=0\r\n',{headers:{location:url+'/fixture'}});
}}).listen(port,'127.0.0.1');
await once(api,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
const android=process.argv.includes('--android');
const page=await browser.newPage({serviceWorkers:published?'block':'allow',viewport:{width:390,height:844},userAgent:android?'Mozilla/5.0 (Linux; Android 14) Chrome/138.0.0.0 Mobile Safari/537.36':undefined});
if(android)await page.addInitScript(()=>localStorage.setItem('talkbot.install.v1','added'));
const failures=[];
const rapport=process.argv.includes('--rapport');
const compact=process.argv.includes('--compact');
const coached=process.argv.includes('--coached');
const welcome=process.argv.includes('--welcome');
const greetings=process.argv.includes('--greetings');
const picnic=process.argv.includes('--picnic');
const allGames=process.argv.includes('--all-games');
const gameEdges=process.argv.includes('--game-edges');
const signals=[],rows=[],submissions=[];
if(coached)page.on('request',request=>{
 const path=new URL(request.url()).pathname;
 if(path==='/api/support')signals.push(request.postDataJSON().signal);
 if(path==='/api/history/append')rows.push(...request.postDataJSON().rows);
 if(['/api/english','/api/turn','/api/realtime/progress'].includes(path)&&!request.postDataJSON().landing)submissions.push(path);
});
page.setDefaultTimeout(12000);
page.on('pageerror',e=>failures.push(e.message));
page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url())});
try{
 const headers={origin,'x-dorani':'web'};
 await page.request.post(origin+'/api/session',{headers,data:{}});
 const login=await page.request.post(origin+'/api/google',{headers,data:{credential:'fixture'}});
 const account=await login.json();
 const {historyTag:tag}=account;
 const preschool=process.argv.includes('--preschool');
 if(preschool){
  const setup=await page.request.post(origin+'/api/profiles/setup',{headers,data:{tag,version:account.profileVersion,
   children:[{surname:'전',name:'이준',age:5}]}});
  assert.ok(setup.ok());
 }
 const growth=async()=> (await page.request.post(origin+'/api/growth',{headers,data:{tag}})).json();
 if(rapport){
  // Return to a saved Korean profile with an earlier English turn, like a
  // family reopening the app. No prior transcript is needed for a welcome.
  for(const [path,data] of [['start',{}],['turn',{text:'I want an apple.'}],['turn',{text:'한국어로 하자'}],['end',{}]]){
   assert.ok((await page.request.post(origin+'/api/'+path,{headers,data:{tag,...data}})).ok());
  }
  const saved=await (await page.request.post(origin+'/api/session',{headers,data:{}})).json();
  assert.equal(saved.lang,0);assert.ok(saved.turns>0);
  await page.setViewportSize({width:658,height:574});
 }
 if(coached){
  const enabled=await page.request.post(origin+'/api/history/preference',{headers,data:{tag,enabled:true}});
  assert.ok((await enabled.json()).enabled);
 }
 await page.addInitScript(coached=>{
  window.greetings=[];window.voiceLog=[];window.clicks=0;window.practiceQuestions=[];window.directions=[];window.readings=[];
  document.addEventListener('click',()=>window.clicks++);
  // A steady tone is correctly learned as background. Give the simulated
  // VAD a short foreground burst followed by its end-of-speech delay.
  let foreground=false;
  window.AudioContext=class{
   state='running';currentTime=0;
   createMediaStreamSource(){return {connect(){}}}
   createBiquadFilter(){return {frequency:{},connect(){}}}
   createAnalyser(){return {getFloatTimeDomainData(wave){wave.fill(foreground ? .25 : .002)}}}
   createDelay(){return {delayTime:{},connect(){}}}
   createGain(){return {gain:{setTargetAtTime(){}},connect(){}}}
   createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[{stop(){},enabled:true}]}}}
   async close(){}
  };
  window.micStarts=window.micStops=0;
  const track=window.capture={stop(){window.micStops++},enabled:true};
  window.captureOptions=[];
  navigator.mediaDevices.getUserMedia=async options=>{
   window.captureOptions.push(options.audio.echoCancellation);
   window.micStarts++;
   if(window.denyMic)throw new DOMException('Denied','NotAllowedError');
   return {getAudioTracks:()=>[track],getTracks:()=>[track]};
  };
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.src.includes('/story-audio/')){
    const name=this.src.split('/').pop();
    if(name.startsWith('welcome-'))window.greetings.push(name);else window.voiceLog.push(name);
    this.playbackRate=coached&&this.src.endsWith('example-4.m4a')?1:3;
   }
   return play.call(this);
  };
  let channel,counter=0;
  function emit(type,data={}){channel.onmessage({data:JSON.stringify({type,...data})})}
  window.startSpeech=()=>{
   foreground=true;
   const item_id='speech'+(++counter);
   emit('input_audio_buffer.speech_started',{item_id});
   return item_id;
  };
  window.finishSpeech=async(item_id,text,logprobs)=>{
   await new Promise(resolve=>setTimeout(resolve,190));
   foreground=false;
   await new Promise(resolve=>setTimeout(resolve,440));
   emit('input_audio_buffer.speech_stopped',{item_id});
   emit('conversation.item.input_audio_transcription.completed',{item_id,transcript:text,logprobs});
  };
  window.say=text=>window.finishSpeech(window.startSpeech(),text);
  window.RTCPeerConnection=class{
   addTrack(track){window.rtcTrack=track} close(){}
   async createOffer(){return {sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
   async setLocalDescription(){}
   async setRemoteDescription(){
    channel.readyState='open';
    window.disconnectRTC=()=>channel.onclose();
    emit('session.created',{session:{instructions:'Talky from Sydney'}});
    channel.onopen();
   }
   createDataChannel(){
    return channel={close(){},send(raw){
     const msg=JSON.parse(raw);
     const slow=window.slowGuide;
     if(slow&&!slow.finished){
      if(msg.type==='response.cancel'&&msg.response_id===slow.id)slow.cancelled=true;
      if(msg.type==='output_audio_buffer.clear')slow.cleared=true;
     }
     if(msg.type!=='response.create')return;
     const {metadata,instructions}=msg.response;
     if(metadata?.narration)window.readings.push(instructions);
     if(!metadata?.narration&&!metadata?.worksheet)window.directions.push(instructions);
     const id='r'+(++counter),response={id,metadata,status:'completed'};
     const text=(metadata?.narration||metadata?.worksheet)?instructions.split('"').at(-2):metadata?.reaction?'Thanks for sharing!':window.practiceQuestions.shift()||'We can play together!';
     window.voiceLog.push(text);
     if(coached&&text.includes('사과 먹고 싶으면'))window.leadDelay=performance.now()-window.promptEnded;
     setTimeout(()=>{
      emit('response.created',{response});
      emit('output_audio_buffer.started',{response_id:id});
      emit('response.output_audio_transcript.done',{response_id:id,transcript:text});
      const finish=()=>{
       if(coached&&text.includes('What would you like?'))window.promptEnded=performance.now();
       emit('response.done',{response});
       emit('output_audio_buffer.stopped',{response_id:id});
      };
      if(coached&&/(나무 아래|꽃 옆).*이렇게 말해/.test(text)){
       // Late events for this cancelled response must not play a stale sample.
       const slow=window.slowGuide={id};
       setTimeout(()=>{slow.finished=true;finish()},2000);
      }else finish();
     },25);
    }};
   }
  };
 },coached);
 const say=async s=>{
  // Wait out the post-playback acoustic guard. No artificial screen events.
  await page.waitForTimeout(510);
  await page.evaluate(s=>window.say(s),s);
 };
 const wait=selector=>page.locator(selector).first().waitFor();
 // Optional live UI test. Only anonymous GET/HEAD assets leave loopback.
 // No live authentication, production writes, child records or voice API.
 if(published){
  assert.ok(playroom||contextPlay||touch||rapport||voices||interests||compact||buildInfo||ideas||teacher||transitions||picnic||firstPlay||cafeReplay||quietLoop);
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!=='https://talkyday.xyz')return route.abort();
   if(url.pathname.startsWith('/api/')){
    if(req.method()!=='POST')return route.abort();
    const local=await page.request.post(origin+url.pathname,{headers,data:req.postDataJSON()});
    return route.fulfill({status:local.status(),contentType:'application/json',body:await local.body()});
   }
   if(!['GET','HEAD'].includes(req.method()))return route.abort();
   return route.continue();
  });
 }
 let version='vTest1',loads=0;
 if(upgrade)await page.route(origin+'/',async route=>{
  const res=await route.fetch();
  if(route.request().method()==='HEAD')return route.fulfill({response:res,headers:{...res.headers(),'x-talkyday-release':version}});
  loads++;
  return route.fulfill({response:res,body:(await res.text()).replaceAll('vTest1',version)});
 });
 await page.addInitScript(()=>{
  Object.defineProperty(window,'speechSynthesis',{get(){throw Error('Unexpected device voice')}});
 });
 await page.goto((published?'https://talkyday.xyz':origin)+(familySetup?'/#welcome':'/'),{timeout:45000});
 if(published)console.log('Public UI',await page.locator('meta[name=talkyday-release]').getAttribute('content'));
 if(allGames){
  await page.locator('[data-do=settings]').click();
  await page.locator('[data-do=personal]').click();
  await page.waitForFunction(()=>document.querySelector('[data-do=personal]')?.getAttribute('aria-pressed')==='true');
  assert.equal((await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic.personal,true);
  await page.locator('[data-do=close]').first().click();
 }
 // Signing in authorizes voice but must not start the microphone by itself.
 const press=k=>page.locator('[data-do="'+k+'"]').first().click();
 if(interests){
  await press('settings');await press('interests');
  const topic=key=>page.locator('[data-interest="'+key+'"]');
  await topic('all').click();
  await topic('train').click();
  await topic('save').click();
  await wait('.parent-menu');
  await press('close');
 }
 await wait('[data-do=start]');
 assert.equal(await page.evaluate(()=>window.micStarts),0);
 if(playroom){
  const pick=key=>press('room:'+key);
  const check=async label=>{
   if(process.env.BUILD_OUT)await page.screenshot({path:process.env.BUILD_OUT+'/'+label+'.png',animations:'disabled'});
   const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('#talk button')).filter(b=>{
    const r=b.getBoundingClientRect();
    return r.width&& (r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0||r.height<43);
   }).map(b=>[b.textContent,b.getBoundingClientRect().bottom]));
   assert.deepEqual(overflow,[],label);
  };
  for(const [width,height] of [[390,844],[1024,768],[768,1024],[320,568],[844,390]]){
   await page.setViewportSize({width,height});
   await check('home-'+width);
   assert.ok(await page.locator('#portrait').evaluate(el=>el.clientWidth>100&&el.clientHeight>100));
   if(width===390)await checkHangul(page,'playroom-home');
   await pick('rain');await check('rain-'+width);
   await pick('bounce');await wait('.park-bob');
   await pick('umbrella');await pick('dress');await check('dress-'+width);
   await pick('green');await wait('.park-picture.green');
   await pick('read');await pick('next');await check('ears-'+width);
   if(width===390){
    await checkHangul(page,'playroom-story');
    await pick('home');await pick('rain');await wait('.room-label:text("2 / 3")');
   }
   await pick('prev');await pick('next');await pick('next');
   await wait('.park-picture.green');await check('end-'+width);
   await pick('home');
  }
  await page.setViewportSize({width:390,height:844});
  for(const [topic,miss,answer] of [['ball','blue','red'],['train','cat','dog']]){
   await pick(topic);await check(topic);
   await pick(miss);await pick(answer);await pick('dress');await pick('pink');await pick('read');
   await pick('next');await check(topic+'-story');await pick('next');
   await pick('again');await wait('.park-picture.pink');await pick('home');
  }
  await pick('dress');await pick('yellow');await pick('home');
  await pick('rain');await wait('[data-do="room:umbrella"]');
  await pick('shelf');await check('shelf');await pick('rain');await pick('hear');
  await pick('next');await pick('next');
  assert.ok(await page.evaluate(()=>voiceLog.includes('lost-hat-5.m4a')));
  assert.equal(await page.evaluate(()=>micStarts),0);
  assert.equal(sessions.length,0);
  await press('room-voice');await wait('.picnic-game');
  assert.match(await page.locator('.picnic-game').innerText(),/우산/);
  await press('home');await wait('[data-do=start]');
  await press('start');await wait('.voice-state');
  await page.waitForFunction(()=>micStarts===2);
  await press('home');await wait('[data-do=start]');
  assert.equal(await page.evaluate(()=>micStops),2);
  assert.deepEqual(failures,[]);
  console.log('Three touch plays, wardrobe, recorded stories, five layouts, related and ordinary voice calls passed.');
 }else if(familySetup){
  const form=page.locator('#family-form');
  await form.waitFor();
  const capture=async name=>{
   await checkHangul(page,name);
   assert.ok(await page.evaluate(()=>[document.documentElement,document.querySelector('#dialog')].every(el=>el.scrollWidth<=el.clientWidth+1)));
   if(process.env.BUILD_OUT)await page.screenshot({path:process.env.BUILD_OUT+'/'+name+'.png',animations:'disabled'});
  };
  await capture('first-child');
  const nextStep=()=>form.locator('[type=submit]').click();
  const field=k=>form.locator('[name="'+k+'"]');
  await field('count').selectOption('3');
  await press('family-back');
  await press('family-count:2');
  for(const [i,first,last,en,age] of [[0,'이준','전','','5'],[1,'서아','김','Sophie','3']]){
   for(const [k,v] of Object.entries({name:first,surname:last,englishName:en,age})){
    assert.equal(await form.getAttribute('data-step'),k);
    assert.equal(await form.locator('input,select').count(),1);
    if(k==='age')await field(k).selectOption(v);
    else await field(k).fill(v);
    if(!i&&k==='surname'){
     await press('family-back');
     assert.equal(await field('name').inputValue(),first);
     await nextStep();
     assert.equal(await field('surname').inputValue(),last);
    }
    if(!i)for(const [width,height] of [[320,568],[1024,650],[390,844]]){
     await page.setViewportSize({width,height});
     await capture(k+'-'+width);
    }
    await nextStep();
   }
  }
  const topic=key=>page.locator('[data-interest="'+key+'"]');
  for(const [name,key] of [['이준','train'],['서아','dinosaur']]){
   await page.locator('.interest-card').filter({hasText:name+' 프로필'}).waitFor();
   await capture('topics-'+key);
   await topic('all').click();await topic(key).click();await topic('save').click();
  }
  const home=page.locator('.home-view.named');
  await home.filter({hasText:'안녕, 이준아!'}).waitFor();
  await page.waitForFunction(()=>window.greetings.length===1);
  assert.deepEqual(await page.evaluate(()=>window.greetings),['welcome-talky.m4a']);
  assert.equal(await page.evaluate(()=>window.micStarts),0);
  const state=async()=> (await page.request.post(origin+'/api/session',{headers,data:{}})).json();
  const next=await state();
  assert.equal(next.profiles.length,2);
  assert.deepEqual(next.interests.topics,['train']);
  assert.equal(next.profiles[0].surname,'전');
  assert.deepEqual(next.profiles.map(c=>c.age),[5,3]);
  await capture('hello-first');
  await press('profiles');
  await press('profile-switch:'+next.profiles[1].id);
  await home.filter({hasText:'안녕, 서아야!'}).waitFor();
  assert.deepEqual((await state()).interests.topics,['dinosaur']);
  await page.reload();
  await page.waitForFunction(()=>window.greetings.length===1);
  assert.deepEqual(await page.evaluate(()=>window.greetings),['welcome-talky.m4a']);
  assert.equal(await page.evaluate(()=>window.micStarts),0);
  assert.equal(await form.count(),0);
  assert.deepEqual(failures,[]);
  await capture('hello-back');
  console.log('Family setup, per-child interests, preferred child and recorded bilingual welcome verified');
 }
 if(buildInfo){
  const version=await page.locator('meta[name=talkyday-release]').getAttribute('content');
  const stamp=await page.locator('meta[name=talkyday-built-at]').getAttribute('content');
  const expected=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(stamp)).replaceAll('-','.');
  await press('settings');
  const footer=page.locator('.parent-menu > .pref-footer:last-child');
  await footer.waitFor();
  assert.deepEqual(await footer.locator('dd').allTextContents(),[version,expected]);
  assert.equal(await footer.locator('time').getAttribute('datetime'),stamp);
  for(const [width,height] of [[320,568],[390,844],[844,390],[1024,650]]){
   await page.setViewportSize({width,height});
   await checkHangul(page,'build-info');
   await footer.scrollIntoViewIfNeeded();
   assert.ok(await footer.evaluate(el=>{
    const box=el.getBoundingClientRect(),dialog=el.closest('#dialog');
    return box.top>=dialog.querySelector('.dialog-head').getBoundingClientRect().bottom-1&&
     box.bottom<=innerHeight+1&&dialog.scrollWidth<=dialog.clientWidth+1;
   }),width+'px settings footer');
   if(process.env.BUILD_OUT)await page.screenshot({path:process.env.BUILD_OUT+'/settings-'+width+'.png',animations:'disabled'});
  }
  assert.equal(await page.evaluate(()=>window.micStarts),0);
  assert.deepEqual(failures,[]);
  console.log('Settings footer verified',version,expected,'KST');
 }else if(!playroom){
 if(preschool){
  await page.waitForFunction(()=>window.greetings.length===1);
  assert.deepEqual(await page.evaluate(()=>window.greetings),['welcome-talky.m4a']);
 }
 if(contextPlay){
  assert.ok(preschool);
  await press('settings');
  const choice=storyMemory?'story-memory:on':longMemory?'play-memory:multi':'play-memory:on';
  await press(choice);
  if(storyMemory)await wait('[data-do="story-memory:off"]');
  else await wait('[data-do="'+choice+'"][aria-pressed="true"]');
  await press('close');
 }
 const beforeStart=await page.evaluate(()=>window.clicks);
 await press('start');
 await page.waitForFunction(text=>window.voiceLog.at(-1)?.includes(text),interests?'기차 놀이':'우리말로 편하게');
 assert.equal(await page.locator('#words,#write,[data-do="voice"]:visible,.voice-button:visible').count(),0);
 await wait('.voice-state #voice-status');
 assert.doesNotMatch(await page.locator('.phrase').innerText(),/[a-z]/i);
 assert.equal(await page.locator('.sample-panel').count(),0);
 const clicks=await page.evaluate(()=>window.clicks);
 assert.equal(clicks,beforeStart+1);
 assert.equal(await page.evaluate(()=>window.micStarts),1);
 assert.equal(await page.locator('#overlay').isVisible(),false);
 if(!contextPlay&&!quietLoop&&!cafeReplay&&!firstPlay&&!transitions&&!teacher&&!ideas&&!touch&&!interests&&!voices&&!upgrade&&!rapport&&!compact&&!welcome&&!greetings&&!allGames&&!gameEdges){
  await say('소풍 영어 놀이 하자');
  await wait('.sample-panel');
  assert.match(await page.locator('.phrase').innerText(),/What would you like/);
 }
 if(contextPlay){
  const tracks=()=>page.evaluate(()=>[capture.enabled,rtcTrack.enabled]);
  const count=()=>page.evaluate(()=>voiceLog.length);
  const score=(await growth()).total;
  const speak=async(input,expected)=>{
   const before=await count();
   await say(input);
   await page.waitForFunction(n=>voiceLog.length>n,before,{timeout:5000});
   const reply=await page.evaluate(()=>voiceLog.at(-1));
   console.log(input,'→',reply);
   assert.match(reply,expected);
   await page.locator('#voice-status').filter({hasText:'듣고 있어'}).waitFor({timeout:4000});
  };
  if(storyMemory){
   await speak('나 공룡 좋아해.',/공룡.*좋아/);
   await speak('오늘 기차 탔어.',/기차.*탔/);
   await press('home');await wait('[data-do=start]');
   await press('settings');
   await page.locator('[data-do="forget-story:like-dinosaur"]').waitFor({timeout:4000});
   await wait('[data-do="forget-story:ride-train"]');
   assert.equal(await page.locator('[data-do^="forget-story:"]').count(),2);
   const clock=Date.now;
   Date.now=()=>clock()+86400000;
   await press('close');await press('start');
   await page.locator('#voice-status').filter({hasText:'듣고 있어'}).waitFor({timeout:6000});
   assert.doesNotMatch(await page.evaluate(()=>voiceLog.at(-1)),/기차|공룡/);
   await speak('뭐 할까?',/어제.*기차.*탔/);
   await speak('영어로 뭐야?',/train/i);
   await speak('내가 뭐 좋아해?',/공룡.*좋아/);
   await speak('나 이제 공룡 안 좋아해.',/멈출게/);
   await press('home');await wait('[data-do=start]');
   await press('settings');
   await wait('[data-do="forget-story:ride-train"]');
   assert.equal(await page.locator('[data-do^="forget-story:"]').count(),1);
   await press('forget-story:ride-train');
   await page.locator('[data-do="forget-story:ride-train"]').waitFor({state:'detached'});
   await press('story-memory:off');await wait('[data-do="story-memory:on"]');
   assert.deepEqual(failures,[]);
   console.log('Independent free conversation consent, next-day voice recall, correction and erasure verified.');
  }else{
  await speak('오늘은 뭘 할까? ',/기차/);
  await speak('아니 내가 칙칙 할래.',/네가 칙칙/);
  await speak('응.',/네가 먼저/);
  await speak('칙칙!',/^폭폭/);
  await speak('공룡 버스 놀이 하자.',/공룡.*버스/);
  await speak('내가 기사야.',/기사님/);
  await speak('근데 얘 못 타. 너무 커.',/지붕/);
  const before=await count();
  await press('scene-tap');await wait('[data-beat=roof]');
  assert.deepEqual(await tracks(),[false,false]);
  await page.evaluate(()=>say('어제 하던 거 하자'));
  await press('scene-tap');await wait('[data-beat=stop]');
  await press('scene-tap');await wait('[data-beat=go]');
  await press('scene-wait');
  for(const [width,height] of [[390,844],[740,360],[1024,690]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(200);
   const bounds=await page.locator('.play-strip').boundingBox();
   assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=height+1&&bounds.width<=width);
   if(process.env.CONTEXT_OUT)await page.screenshot({path:process.env.CONTEXT_OUT+'/'+width+'.png'});
  }
  await page.waitForTimeout(5100);
  assert.equal(await count(),before);
  assert.deepEqual(await tracks(),[false,false]);
  await press('scene-back');
  assert.deepEqual(await tracks(),[true,true]);
  await page.waitForFunction(n=>voiceLog.length===n+1,before);
  assert.match(await page.evaluate(()=>voiceLog.at(-1)),/버스.*출발.*Go/);
  await page.locator('#voice-status').filter({hasText:'듣고 있어'}).waitFor({timeout:4000});
  await speak('스톱!',/Stop!.*버스.*섰어/);
  assert.equal((await growth()).total,score);
  assert.equal(await page.evaluate(()=>micStarts),1);
  await press('home');await wait('[data-do=start]');
  await press('settings');await wait('[data-do="play-memory:clear"]');
  if(longMemory){
   await wait('[data-do="forget-scene:train"]');
   assert.match(await page.locator('[data-do="forget-scene:dinosaur"]').innerText(),/기사님 역할.*버스 정지/);
   assert.match(await page.locator('[data-do="forget-scene:train"]').innerText(),/칙칙 역할.*터널 통과/);
   // Shift the local fixture's calendar only. Never change the device clock.
   const originalNow=Date.now;
   Date.now=()=>originalNow()+86400000;
   await press('close');await press('start');
   await page.locator('#voice-status').filter({hasText:'듣고 있어'}).waitFor({timeout:6000});
   assert.doesNotMatch(await page.evaluate(()=>voiceLog.at(-1)),/기차|기사님/);
   await speak('뭐 할까?',/어제.*버스.*기사님.*멈췄/);
   await speak('어제 기차 놀이 기억나?',/기차.*칙칙.*터널/);
   await speak('칙칙!',/다리/);
   await press('home');await wait('[data-do=start]');
   await press('settings');await press('forget-scene:dinosaur');
   await page.locator('[data-do="forget-scene:dinosaur"]').waitFor({state:'detached'});
   await wait('[data-do="forget-scene:train"]');
   await press('play-memory:off');
   await wait('[data-do="play-memory:off"][aria-pressed="true"]');
   assert.equal(await page.locator('[data-do^="forget-scene:"]').count(),0);
   assert.deepEqual(failures,[]);
   console.log('Next-day multi-scene recall, tap/voice, selective removal and opt-out verified.');
  }else{
  assert.match(await page.locator('.parent-menu').innerText(),/공룡 버스.*아이가 기사/);
  await press('close');await press('start');
  await page.waitForFunction(()=>voiceLog.at(-1).includes('기사님'),null,{timeout:6000});
  await speak('출발!',/버스.*출발/);
  await speak('아니 안 할래.',/여기까지/);
  assert.equal(await page.locator('.play-strip').count(),0);
  assert.deepEqual(failures,[]);
  console.log('Role continuity, both muted tracks, pause, resume, scoped bookmark and opt-out verified.');
  }
  }
 }else if(quietLoop){
  assert.ok(preschool);
  const tracks=()=>page.evaluate(()=>[capture.enabled,rtcTrack.enabled]);
  const count=()=>page.evaluate(()=>voiceLog.length);
  const speech=async(text,values,expected)=>{
   await page.waitForTimeout(650);
   const before=await count();
   await page.evaluate(([text,values])=>window.finishSpeech(window.startSpeech(),text,values.map(logprob=>({logprob}))),[text,values]);
   if(!expected){
    await page.waitForTimeout(550);
    assert.equal(await count(),before);
    return;
   }
   await page.waitForFunction(n=>voiceLog.length>n,before);
   const reply=await page.evaluate(()=>voiceLog.at(-1));
   console.log('ASR',text,'→',reply);
   assert.match(reply,expected);
   assert.doesNotMatch(reply,/문어|뭐 할까|하고 싶어|다시 말해/);
  };
  const score=(await growth()).total;
  // Reuse only synthetic transcripts and acoustic confidence values from
  // the two capped calls. No microphone, account, or provider is contacted.
  if(noisyStart){
   await speech('문어하고.',[-1.247,-.055,-1.229,-.619],/토끼 귀/);
   await speech('응.',[-.009,0],/토끼를 영어로/);
   await speech('',[],null);
   assert.equal(await page.locator('.touch-play').count(),0);
   await speech('응.',[-.079,0],/영어로 bunny/);
  }else{
   await speech('응.',[-.053,-.176],/토끼 귀/);
   await speech('응.',[-.011,0],/토끼를 영어로/);
   await speech('응.',[-.016,0],/영어로 bunny/);
  }
  const before=await count();
  const play=page.locator('.touch-play'),tiles=play.locator('.touch-tile');
  const step=n=>wait('.touch-play[data-step="'+n+'"]');
  await step(0);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.equal(await play.locator('strong').innerText(),'Bunny');
  assert.deepEqual(await tracks(),[false,false]);
  assert.equal((await growth()).total,score);
  await page.waitForTimeout(5700);
  assert.equal(await count(),before,'no automatic hint or idle audio');
  const tap=async locator=>{
   await page.waitForTimeout(340);
   await locator.first().click({timeout:1800});
  };
  const target=play.locator('.touch-tile[aria-label$="토끼"]');
  await tap(target);await step(1);
  await tap(target);await step(2);
  const pos=await tiles.evaluateAll(els=>els.findIndex(e=>e.getAttribute('aria-label').endsWith('토끼')));
  await tap(play.locator('.touch-go'));await step(3);
  await tap(tiles.nth(pos));await step(4);
  await wait('.touch-wait');
  assert.equal(await count(),before);
  assert.deepEqual(await tracks(),[false,false]);
  if(process.env.LOOP_SHOT)await page.screenshot({path:process.env.LOOP_SHOT,animations:'disabled'});
  if(noisyStart){
   await tap(play.locator('.touch-wait'));
   await page.waitForTimeout(5400);
   await step(4);
   assert.equal(await count(),before);
   assert.deepEqual(await tracks(),[false,false]);
   await tap(play.locator('.touch-go'));
  }
  await page.waitForFunction(n=>voiceLog.length>n,before);
  const bridge=await page.evaluate(()=>voiceLog.at(-1));
  console.log(noisyStart?'Paused then resumed':'Automatic resume',bridge);
  assert.match(bridge,/토끼 스티커.*깡충/);
  assert.deepEqual(await tracks(),[true,true]);
  assert.equal(await play.count(),0);
  assert.equal(await count(),before+1);
  assert.equal((await growth()).total,score+1);
  if(noisyStart)await speech('몰라.',[-.02,-.01],/내가 먼저.*토끼/);
  await speech('응.',[-.003,0],/토끼.*bunny/i);
  const finished=await count();
  await page.waitForTimeout(5800);
  assert.equal(await count(),finished);
  assert.equal(await play.count(),0);
  assert.equal((await growth()).total,score+1);
  assert.equal(await page.evaluate(()=>directions.length),0);
  assert.equal(await page.evaluate(()=>window.micStarts),1);
  assert.equal(sessions.length,1);
  assert.deepEqual(failures,[]);
  console.log('No extra coaching, false credit or reconnect. Completed',noisyStart?'noisy':'quiet','start.');
  if(!noisyStart){
   await press('home');await wait('[data-do=start]');
   await press('start');
   await page.waitForFunction(()=>voiceLog.at(-1)?.includes('기차 이야기'));
   await speech('안녕',[-.02,0],/안녕.*기차.*칙칙/);
   await speech('응',[-.05],/기차.*달린다/);
   await speech('몰라',[-.02,-.01],/터널.*기차/);
   await step(0);
   assert.equal(await play.locator('strong').innerText(),'Train');
   assert.deepEqual(await tracks(),[false,false]);
   assert.equal((await growth()).total,score+1);
   assert.deepEqual(failures,[]);
   console.log('Next visit keeps the train through hello, uncertainty, movement and a new board.');
  }
 }else if(cafeReplay){
  assert.ok(preschool);
  const score=(await growth()).total;
  // Only the synthetic child's recognition events are replayed here.
  // The regression never sends audio or initiates a paid call.
  const replay=async(text,values,pattern)=>{
   await page.waitForTimeout(630);
   const before=await page.evaluate(()=>voiceLog.length);
   await page.evaluate(([text,values])=>window.finishSpeech(window.startSpeech(),text,values.map(logprob=>({logprob}))),[text,values]);
   await page.waitForFunction(n=>voiceLog.length>n,before);
   const reply=await page.evaluate(()=>voiceLog.at(-1));
   console.log(text,'→',reply);
   assert.match(reply,pattern);
   assert.doesNotMatch(reply,/다시 말해|더 말해|잘 못 들|뭐 할까|뭐 하고 싶어|콩대줘/);
   assert.equal(await page.evaluate(()=>directions.length),0);
  };
  await replay('오늘은 뭐 하고 놀까?',[0,0,0,-.475,0,0,-.004],/기차.*칙칙.*폭폭/);
  await replay('콩대줘.',[-1.771,-2.113,-1.086,-.042],/기차.*칙칙/);
  assert.equal((await growth()).total,score);
  assert.equal(await page.locator('.picnic-game,.touch-play').count(),0);
  await replay('기차 놀이 하자.',[-.001,0,-.011,0,-1.912,0,-.037],/칙칙폭폭.*기차.*곰 인형/);
  await wait('.picnic-game[data-game="toy"]');
  await replay('어 번째 기차.',[-.261,-1.799,-.089,-.019,0],/기차를 찾았네.*공원/);
  await page.locator('.picnic-game .picnic-stage-text span').filter({hasText:'2 /'}).waitFor();
  // Extra simulated choice after the four captured ASR events.
  await say('공원');
  await wait('.picnic-result');
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Cafe replay verified. One demonstration, correct train selection and a voice-only finish.');
 }else if(firstPlay){
  assert.ok(preschool);
  const spoken=()=>page.evaluate(()=>voiceLog.at(-1));
  const count=()=>page.evaluate(()=>voiceLog.length);
  const tracks=()=>page.evaluate(()=>[capture.enabled,rtcTrack.enabled]);
  const speak=async(text,pattern)=>{
   const n=await count();
   await say(text);
   await page.waitForFunction(n=>voiceLog.length>n,n);
   const answer=await spoken();
   assert.match(answer,pattern);
   assert.doesNotMatch(answer,/뭐 할까|하고 싶어|뭐가 좋아|어떤 주제/);
   console.log(text,'→',answer);
  };
  assert.match(await spoken(),/토끼 귀.*쫑긋/);
  const start=await count();
  await page.waitForFunction(n=>voiceLog.length>n,start);
  assert.match(await spoken(),/까꿍/);
  await page.waitForTimeout(6600);
  assert.equal(await count(),start+1,'no second automatic nudge');
  const score=(await growth()).total;
  // Replay short, disputed ASR fragments. Neither gets a free model
  // response, practice credit or an invented name.
  const uncertain=async(text,values,expected)=>{
   const before=await count();
   await page.evaluate(([text,values])=>window.finishSpeech(window.startSpeech(),text,values.map(logprob=>({logprob}))),[text,values]);
   await page.waitForFunction(n=>voiceLog.length>n,before);
   const reply=await spoken();
   assert.match(reply,expected);
   assert.doesNotMatch(reply,/바구나도|핑크|[?？]/);
   assert.equal(await page.evaluate(()=>directions.length),0);
   console.log('Weak ASR',text,'→',reply);
  };
  await uncertain('바구나도 했어.',[-1.068,-.24,-2.726,-.102,-.055,0,-.02],/두 손.*쫑긋/);
  await speak('아니 토끼도 했어.',/토끼를 영어로/);
  await uncertain('핑크야',[-1.665,-.008,-.109],/토끼 귀/);
  await speak('아니',/알겠어/);
  await speak('어떤 주제를 이야기할까?',/기차.*칙칙/);
  await speak('웅',/기차.*칙칙/);
  await speak('네',/기차/);
  await wait('.touch-play[data-step="0"]');
  assert.equal(await page.locator('.touch-question strong').innerText(),'Train');
  assert.deepEqual(await tracks(),[false,false]);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  const quiet=await count();
  await page.waitForTimeout(6000);
  assert.equal(await count(),quiet);
  assert.equal((await growth()).total,score);
  await page.locator('.touch-return:visible').first().click();
  await page.waitForTimeout(650);
  assert.deepEqual(await tracks(),[true,true]);
  await speak('다른 거 하자',/공룡/);
  await speak('응',/쿵쿵/);
  await speak('응',/공룡/);
  // Speak before the timer expires. This must cancel the pending board.
  await speak('하기 시러',/알겠어|들을게/);
  const ended=await count();
  await page.waitForTimeout(6000);
  assert.equal(await page.locator('.touch-play').count(),0);
  assert.equal(await count(),ended);
  assert.equal((await growth()).total,score);
  assert.deepEqual(failures,[]);
  console.log('One opening demonstration, quiet picture play, voice return and refusal verified.');
 }else if(transitions){
  // These are control utterances, never practice evidence. Check the
  // outgoing requests as well as the panel, score and stored book state.
  const actions=[];
  page.on('request',req=>{
   if(new URL(req.url()).pathname==='/api/english'&&req.method()==='POST')actions.push(req.postDataJSON().action);
  });
  const leave=async word=>{
   await say(word);
   await page.locator('.studio,.voice-proposal,.picnic-game').first().waitFor({state:'detached'});
   await wait('.live .phrase');
  };
  const first=async()=>page.locator('.studio.test .learn-head span').filter({hasText:'1 / 15'}).waitFor();
  const baseline=(await growth()).total;
  await say('레벨 테스트 하자');await first();
  await say('도와줘');await first();
  await leave('안 할래');
  await say('레벨 테스트 하자');await first();
  await say('다른 거 하자');await wait('.voice-proposal');
  assert.match(await page.locator('.voice-proposal').innerText(),/읽어/);
  await leave('지금은 싫어');
  await say('단어 퀴즈 내 줘');await wait('.studio.vocab');
  await leave('하기 싫어');
  console.log('Requests for help, to stop or to switch never advanced placement or submitted a quiz answer.');
  await say('그림책 읽어 줘');await wait('.studio.read');
  const title=()=>page.locator('.studio.read .learn-head strong').innerText();
  const firstTitle=await title();
  await page.evaluate(()=>window.say('잠깐만'));
  await say('다른 책 읽어 줘');await wait('.studio.shelf .voice-offer');
  const otherTitle=await page.locator('.learn-book').filter({hasText:'오늘의 책'}).locator('strong').innerText();
  assert.notEqual(otherTitle,firstTitle);
  await say('책 읽어 줘');await wait('.studio.read');
  assert.equal(await title(),otherTitle);
  await leave('안 읽을래');
  console.log('Continued with the selected alternative, then stopped the book.');
  await say('동물 소리 놀이');await wait('.picnic-game[data-game=animal]');
  await say('잘 모르겠어');await wait('.picnic-game[data-game=animal]');
  await leave('안 하고 싶어');
  assert.deepEqual(actions.filter(a=>['answer','skip','talk'].includes(a)),[]);
  assert.equal((await growth()).total,baseline);
  assert.equal((await growth()).weekly.games,0);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Game help and refusal preserved progress. No taps after start.');
 }else if(teacher){
  const hear=async(input,expected,selector='.phrase')=>{
   const n=await page.evaluate(()=>voiceLog.length);
   await say(input);
   await page.waitForFunction(n=>voiceLog.length>n,n);
   const text=await page.evaluate(()=>voiceLog.at(-1));
   assert.match(text,expected,input);
   assert.doesNotMatch(text,/[?？]|뭘 좋아|네가 골라|몇 번째/);
   await page.locator(selector).filter({hasText:text}).first().waitFor();
   console.log(input,'→',text);
   return text;
  };
  await hear('토키는 뭐 좋아해?',/그림책/);
  await hear('나도 그림책이 좋아',/첫 장/);
  await hear('강아지가 나오는 책이야',/멍멍/);
  await hear('강아지 이름은 콩이야',/콩아/);
  await hear('꼬리를 흔들고 있어',/살랑살랑/);
  await hear('강아지 이름이 뭐였지?',/콩/);
  await hear('파란색이 좋아',/파란색/);
  await hear('뭘 그릴까?',/파란색.*파도/);
  await hear('간식 뭐 먹을까?',/사과 주세요/);
  await hear('나비가 무슨 색이야?',/여러 색/);
  await hear('영어 단어 하나 알려줘',/나비.*butterfly/);
  await hear('뭐라고 말해?',/butterfly/);
  await hear('오늘 뭐 배워?',/나비.*팔랑/);
  await hear('응',/나비.*butterfly/);
  await hear('안 할래',/우리말/);
  const shelf='.studio.shelf .voice-offer';
  const first=await hear('책 추천해 줘',/《.+》/,shelf);
  const title=async()=>page.locator('.learn-book').filter({hasText:'오늘의 책'}).locator('span').innerText();
  assert.ok(first.includes(await title()));
  const next=await hear('다른 책',/《.+》/,shelf);
  assert.notEqual(first,next);
  assert.ok(next.includes(await title()));
  const hint=await hear('네가 골라 줘',/읽어 줘/,shelf);
  assert.ok(hint.includes(await title()));
  assert.equal((await growth()).total,0);
  assert.equal(await page.evaluate(()=>directions.length),0);
  await say('읽어 줘');
  await wait('.studio.read');
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Verified teacher-led answers, in-context samples and one ranked book at a time.');
 }else if(ideas){
  const speak=async(input,expected)=>{
   const n=await page.evaluate(()=>voiceLog.length);
   await say(input);
   await page.waitForFunction(n=>voiceLog.length>n,n);
   const answer=await page.evaluate(()=>voiceLog.at(-1));
   assert.match(answer,expected,input);
   await page.waitForFunction(t=>document.querySelector('.phrase')?.innerText===t,answer);
   assert.equal(await page.locator('.voice-proposal').count(),0);
   console.log(input,'→',answer);
   return answer;
  };
  const first=await speak('뭐 할까?',/기차.*폭폭/);
  assert.equal(await speak('다시',/기차/),first);
  await speak('뭐 할까?',/공룡.*크앙/);
  await speak('아니',/듣|들을/);
  await speak('강아지가 좋아',/강아지/);
  await speak('토키야, 우리 이제 뭐 하고 놀까?',/강아지.*멍멍/);
  await speak('응',/강아지.*멍/);
  await speak('멍멍',/강아지.*영어로/);
  await speak('다른 거',/고양이/);
  await speak('몰라',/야옹/);
  await speak('네가 골라 줘',/삐빅/);
  await speak('우리말로 얘기하자',/우리말/);
  const play=await speak('심심해',/놀이|손|변신/);
  assert.doesNotMatch(play,/[?？]|소풍|로봇/);
  await speak('했어',/^[^a-z?？]+$/i);
  assert.equal(await page.evaluate(()=>directions.length),0);
  // The generated question is deliberately bad. Catch it in the same
  // turn. The replacement is one scripted line, not another free reply.
  await page.evaluate(()=>practiceQuestions.push('넌 뭐 하고 싶어?'));
  const n=await page.evaluate(()=>voiceLog.length);
  await say('나 오늘 일찍 일어났어');
  await page.waitForFunction(n=>voiceLog.length===n+2,n);
  const repair=await page.evaluate(()=>voiceLog.at(-1));
  assert.match(repair,/기지개.*좋은 아침/);
  await page.waitForFunction(t=>document.querySelector('.phrase')?.innerText===t,repair);
  console.log('나 오늘 일찍 일어났어 →',repair);
  await speak('잘 모르겠어',/인사.*안녕/);
  const prompts=await page.evaluate(()=>directions);
  assert.equal(prompts.length,1);
  assert.match(prompts[0],/질문을 돌려주거나/);
  assert.equal((await growth()).total,0);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  await say('그만');
  await wait('[data-do=start]');
  assert.deepEqual(failures,[]);
  console.log('Voice suggestions, alternatives, decline, imitation and recovery verified with simulated RTC.');
 }else if(touch){
  const view=page.locator('.touch-play');
  const step=async n=>page.locator('.touch-play[data-step="'+n+'"]').waitFor({timeout:10500});
  const tiles=page.locator('.touch-tile');
  const responses=()=>page.evaluate(()=>voiceLog.length);
  const mic=()=>page.evaluate(()=>[capture.enabled,rtcTrack.enabled]);
  const click=async sel=>{await page.waitForTimeout(290);await sel.first().click()};
  const target=()=>page.locator('.touch-tile[aria-label$="강아지"]');
  for(const phrase of preschool?['안녕 토키야','나는 강아지가 좋아','강아지는 영어로 뭐야']:['안녕 토키야','나 부끄러워','그냥 듣고 싶어','토키야','나는 강아지가 좋아','멍멍','강아지는 영어로 뭐야','Dog']){
   await say(phrase);
   await page.waitForTimeout(100);
   assert.equal(await view.count(),0);
  }
  const count=await responses();
  await step(0);
  assert.equal(await responses(),count);
  assert.deepEqual(await mic(),[false,false]);
  assert.equal(await view.locator('strong').innerText(),'Dog');
  if(preschool){
   const log=await page.evaluate(()=>window.voiceLog);
   console.log('Preschool introduction',JSON.stringify(log));
   assert.equal(count,4);
   assert.doesNotMatch(log[0],/안녕/);
   await page.waitForTimeout(9000);
   assert.equal(await responses(),count);
   assert.deepEqual(await mic(),[false,false]);
  }
  const total=(await growth()).total;
  const screen=async (w,h,k)=>{
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(k.includes('done')?850:450);
   await checkHangul(page,k);
   if(process.env.TOUCH_SHOTS)await page.screenshot({path:process.env.TOUCH_SHOTS+'/'+k+'.png'});
   const geometry=await view.evaluate(el=>{
    const a=el.getBoundingClientRect(),controls=[...el.querySelectorAll('button')].filter(x=>x.offsetWidth>0);
    const blocks=[...el.children].filter(x=>x.offsetWidth>0).map(x=>x.getBoundingClientRect());
    const overlap=blocks.some((r,i)=>blocks.slice(i+1).some(s=>
     Math.min(r.right,s.right)-Math.max(r.left,s.left)>2&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>2));
    return {overlap,visible:a.top>=0&&a.bottom<=innerHeight+1&&a.left>=0&&a.right<=innerWidth+1,
     clipped:el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2,
     small:controls.filter(x=>x.offsetHeight<42||x.offsetWidth<42).map(x=>x.className)};
   });
   assert.deepEqual(geometry,{overlap:false,visible:true,clipped:false,small:[]},k+': '+JSON.stringify(geometry));
  };
  await screen(390,844,'phone');await screen(1024,695,'pad');
  await screen(658,574,'fold');await screen(844,390,'wide');
  await screen(320,568,'small');
  await page.evaluate(()=>window.say('그림책 읽어 줘'));
  await click(page.locator('.touch-hint'));
  const wrong=page.locator('.touch-tile:not([aria-label="강아지"])');
  await click(wrong);await step(0);
  assert.equal(await view.locator('.missed').count(),1);
  await click(target());await step(1);
  await screen(768,1024,'shadow');
  await click(target());await step(2);
  await screen(844,390,'remember');
  const dogIndex=await tiles.evaluateAll(els=>els.findIndex(el=>el.getAttribute('aria-label').endsWith('강아지')));
  assert.ok(dogIndex>=0);
  await click(view.locator('.touch-go'));await step(3);
  assert.equal(await view.locator('.covered').count(),3);
  await screen(390,844,'hidden');
  await click(tiles.nth((dogIndex+1)%3));
  assert.equal(await view.locator('.covered').count(),2);
  assert.equal(await view.locator('.lit.touch-tile').count(),0);
  await click(view.locator('.touch-hint'));
  assert.equal(await view.locator('.covered').count(),0);
  assert.equal(await view.locator('.touch-tile:enabled').count(),0);
  await click(view.locator('.touch-hint'));
  assert.equal(await view.locator('.covered').count(),2);
  await click(tiles.nth(dogIndex));await step(4);
  await click(view.locator('.touch-prize'));
  await page.waitForTimeout(500);
  await screen(390,844,'done');
  assert.equal((await growth()).total,total+1);
  await click(view.locator('.touch-again'));await step(0);
  assert.equal(await target().count(),2);
  await click(target());await step(0);
  assert.equal(await view.locator('.matched').count(),1);
  await screen(390,844,'pair');
  await click(view.locator('.touch-tile:enabled[aria-label="강아지"]'));await step(1);
  assert.equal(await view.locator('.zoomed').count(),3);
  await screen(1024,695,'zoom');
  await click(target());await step(2);
  await screen(320,568,'small-hide');
  const second=await tiles.evaluateAll(els=>els.findIndex(el=>el.getAttribute('aria-label').endsWith('강아지')));
  await click(view.locator('.touch-go'));await step(3);
  await click(tiles.nth(second));await step(4);
  assert.equal(await responses(),count);
  assert.equal((await growth()).total,total+1);
  assert.deepEqual(await mic(),[false,false]);
  await click(view.locator('.touch-go'));
  assert.deepEqual(await mic(),[true,true]);
  assert.equal(await responses(),count);
  await page.evaluate(()=>window.say('기차가 좋아'));
  await page.waitForFunction(()=>voiceLog.at(-1).includes('기차'));
  assert.equal(sessions.length,1);
  await say('터치 놀이 하자');
  await step(0);
  assert.equal(await view.locator('strong').innerText(),'Train');
  assert.equal(await view.locator('.touch-question .touch-art').count(),1);
  await page.evaluate(()=>window.disconnectRTC());
  await page.waitForTimeout(330);
  await step(0);
  assert.equal(sessions.length,1);
  await click(view.locator('.touch-return'));
  await page.waitForFunction(()=>micStarts===2);
  await wait('.voice-state #voice-status');
  await page.waitForTimeout(550);
  assert.equal(await responses(),count+1);
  await say('딸기 그림자 놀이 하자');
  await step(0);
  assert.equal(await view.getAttribute('data-mode'),'shadow');
  const berries=()=>view.locator('.touch-tile[aria-label$="딸기"]');
  await screen(390,844,'berry');
  await screen(667,320,'short');
  await click(berries());await step(1);
  await click(berries());await step(2);
  const berry=await tiles.evaluateAll(els=>els.findIndex(e=>e.getAttribute('aria-label').endsWith('딸기')));
  assert.ok(berry>=0);
  await click(view.locator('.touch-go'));await step(3);
  await click(tiles.nth(berry));await step(4);
  await screen(667,320,'short-done');
  await screen(390,844,'berry-done');
  assert.equal(await responses(),count+1);
  assert.equal((await growth()).total,total+2);
  await click(view.locator('.touch-review'));
  await step(0);
  assert.equal(await view.locator('strong').innerText(),'Dog');
  await click(target());await step(1);await click(target());await step(2);
  const reviewIndex=await tiles.evaluateAll(els=>els.findIndex(el=>el.getAttribute('aria-label').endsWith('강아지')));
  await click(view.locator('.touch-go'));await step(3);
  await click(tiles.nth(reviewIndex));await step(4);
  await page.waitForTimeout(400);
  assert.equal((await growth()).total,total+2);
  assert.equal(await responses(),count+1);
  assert.deepEqual(await mic(),[false,false]);
  await press('growth');
  await wait('.album-word');
  assert.equal(await page.locator('.album-stamp').count(),2);
  assert.equal(await page.locator('.album-word b').innerText(),'strawberry');
  await press('growth-sticker:dog');
  await page.waitForFunction(()=>document.querySelector('.album-word b')?.innerText==='dog');
  await page.locator('.picture-album').scrollIntoViewIfNeeded();
  await page.waitForTimeout(420);
  if(process.env.TOUCH_SHOTS)await page.screenshot({path:process.env.TOUCH_SHOTS+'/album.png'});
  await press('close');
  await press('settings');await press('soundSettings');
  await press('picture-sound');
  assert.equal(await page.locator('[data-do=picture-sound]').getAttribute('aria-checked'),'false');
  await press('picture-break');
  assert.equal(await page.locator('[data-do=picture-break]').getAttribute('aria-checked'),'false');
  await press('close');await press('home');await wait('[data-do=start]');
  assert.deepEqual(failures,[]);
  console.log('Touch break: 4 sets, 5 game types, gentle hint, peek, replay and sticker review, 2 stickers, 0 extra voice responses, album, live and disconnected return, settings checked.');
 }else if(interests){
  const baseline=(await growth()).total;
  for(const [word,pattern] of [['안녕 토키',/안녕.*기차 소리/],['칙칙폭폭',/기차.*영어로/],['응',/기차.*train/i],['train',/기차 타고/]]){
   const n=await page.evaluate(()=>voiceLog.length);
   await say(word);await page.waitForFunction(n=>voiceLog.length>n,n);
   const text=await page.evaluate(()=>voiceLog.at(-1));
   console.log(word,'→',text);
   assert.match(text,pattern);
   assert.doesNotMatch(text,/유튜브|시청|취향|스크린샷|소풍/);
   if(word!=='train')assert.equal((await growth()).total,baseline);
  }
  await say('그만');await wait('[data-do=start]');
  assert.equal((await growth()).total,baseline+1);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
 }else if(voices){
  await page.setViewportSize({width:844,height:390});
  const hear=async word=>{
   const n=await page.evaluate(()=>readings.length);
   await say(word);
   await page.waitForFunction(n=>readings.length>n,n);
   return page.evaluate(()=>readings.at(-1));
  };
  for(const buddy of [TALKY,0,1,2,3,4]){
   const f=friends[buddy],profile=voiceDirection(buddy);
   const first=buddy===TALKY?await page.evaluate(()=>readings.at(-1)):await hear(f.name+' 불러 줘');
   assert.ok(first.includes(profile),f.name);
   const session=sessions.at(-1);
   assert.equal(session.model,'gpt-realtime-2.1');
   assert.equal(session.reasoning.effort,'low');
   assert.equal(session.audio.output.voice,f.voice);
   assert.ok(session.instructions.includes(profile));
   for(const [command,expected] of [['영어로만 이야기해 줘',/[A-Za-z]/],['한국어로 말해 줘',/[가-힣]/]]){
    const next=await hear(command);
    assert.ok(next.includes(profile));
    assert.match(await page.evaluate(()=>voiceLog.at(-1)),expected);
    assert.equal(sessions.at(-1),session);
   }
   const face=await page.locator('.hero').boundingBox();
   const tools=await page.locator('#tools').boundingBox(),caption=await page.locator('.live').boundingBox();
   // Top eyelid and open jaw in the six individual portraits.
   const [eye,jaw]=[[.22,.60],[.33,.52],[.235,.53],[.24,.54],[.30,.51],[.35,.59]][buddy];
   assert.ok(face.y+face.height*eye>tools.y+tools.height&&face.y+face.height*jaw<caption.y,f.name);
   console.log(f.name,f.voice,'KO → EN → KO, one session');
  }
  assert.equal(sessions.length,6);
  assert.equal(await page.evaluate(()=>window.micStarts),6);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
 }else if(upgrade){
  const check=()=>page.evaluate(()=>window.dispatchEvent(new Event('online')));
  version='vTest2';
  await check();await page.waitForTimeout(300);
  assert.equal(loads,1,'a connected call must not reload');
  assert.equal(await page.evaluate(()=>window.micStops),0);
  await press('home');
  await page.waitForFunction(()=>document.querySelector('meta[name=talkyday-release]')?.content==='vTest2');
  await wait('[data-do=start]');
  assert.equal(loads,2);
  await press('settings');
  version='vTest3';
  await check();await page.waitForTimeout(250);
  assert.equal(loads,2,'settings must stay open');
  await press('close');await check();
  await page.waitForFunction(()=>document.querySelector('meta[name=talkyday-release]')?.content==='vTest3');
  await wait('[data-do=start]');
  await check();await page.waitForTimeout(300);
  assert.equal(loads,3,'no repeat reload on the same release');
  assert.deepEqual(failures,[]);
  console.log('Voice and settings protected. New release loaded on return home and reconnect. Login retained.');
 }else if(rapport){
  const expect=async(word,pattern)=>{
   const n=await page.evaluate(()=>voiceLog.length);
   await say(word);
   await page.waitForFunction(n=>voiceLog.length>n,n);
   const text=await page.evaluate(()=>voiceLog.at(-1));
   assert.match(text,pattern,word);
   assert.doesNotMatch(text,/소풍|picnic|뭐 먹고|어디에 앉|Where should we sit|What would you like/i);
   assert.equal(await page.locator('.picnic-strip,.voice-proposal,#words').count(),0);
   console.log(word,'→',text);
  };
  assert.match(await page.locator('.phrase').innerText(),/또 만났네/);
  await page.waitForFunction(()=>voiceLog.length===2);
  await page.waitForTimeout(5750);
  assert.equal(await page.evaluate(()=>voiceLog.length),2);
  assert.match(await page.evaluate(()=>voiceLog.at(-1)),/까꿍.*손으로만 해도 돼/);
  const baseline=(await growth()).total;
  await expect('안녕 토키',/토키 선생님/);
  await expect('토키야 뭐해?',/네 얘기/);
  await expect('우와 토끼야!',/토끼.*쫑긋/);
  await expect('난 기차가 좋아',/기차.*소리/);
  if(process.env.WELCOME_SCREENSHOT)await page.screenshot({path:process.env.WELCOME_SCREENSHOT,animations:'disabled'});
  await expect('칙칙폭폭',/기차.*영어로/);
  await expect('싫어',/우리말/);
  await expect('안녕',/안녕.*우리말/);
  await expect('기차는 영어로 뭐야?',/train/);
  assert.equal((await growth()).total,baseline);
  await expect('train',/A train/);
  await expect('영어로만 이야기해 줘',/A train.*Shall we ride/);
  await expect('한국어로 말해 줘',/우리말로/);
  await expect('처음부터',/영어 선생님/);
  await expect('I want an apple.',/사과.*색/);
  await expect('빨간 사과',/사과.*나눠/);
  await expect('무지개를 그렸어',/무지개.*색/);
  await expect('파란색이 좋아',/파란색/);
  await expect('회색은 영어로 뭐야?',/파란색.*회색/);
  await expect('파란색',/파란색.*blue/);
  await expect('blue',/파란색/);
  await expect('내가 무슨 색을 좋아한다고 했지?',/파란색.*좋아/);
  await expect('토키는 뭐 좋아해?',/그림책/);
  await expect('나도 그림책이 좋아',/그림책.*첫 장.*팔락/);
  await expect('강아지가 나오는 책이야',/강아지.*멍멍/);
  await expect('강아지 이름은 콩이야',/콩아.*안녕/);
  await expect('꼬리를 흔들고 있어',/꼬리/);
  await expect('강아지 이름이 뭐였지?',/콩/);
  assert.doesNotMatch(await page.evaluate(()=>voiceLog.slice(-6).join(' ')),/[?？]/);
  await expect('잠깐만 기다려',/말하고 싶을 때 불러/);
  const stoppedAt=await page.evaluate(()=>voiceLog.length);
  await page.waitForTimeout(5750);
  assert.equal(await page.evaluate(()=>voiceLog.length),stoppedAt);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Returning Korean profile, silence, interests, refusal, opt-in, switches and no implicit picnic passed.');
 }else if(compact){
  const listening=()=>page.locator('#voice-status').filter({hasText:'듣고 있어'}).waitFor();
  const noKeyboard=async()=>assert.equal(await page.locator('#talk input,#talk textarea,#write').count(),0);
  const stopped=async n=>assert.equal(await page.evaluate(()=>window.micStops),n);
  await listening();
  const landscape=[[658,574],[844,390],[568,320],[1024,650]];
  const checkScene=async(width,height,guided=false)=>{
   await page.setViewportSize({width,height});
   await page.waitForTimeout(180);
   await checkHangul(page,guided?'hint':'chat');
   const dims=await page.evaluate(()=>{
    const bubble=document.querySelector('.live');
    const rect=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
    return {scene:rect('.art-wrap'),face:rect('.hero'),caption:rect('.live'),tools:rect('#tools'),
     overflow:Math.max(bubble.scrollWidth-bubble.clientWidth,bubble.scrollHeight-bubble.clientHeight,
      document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight)};
   });
   const {scene,face,caption,tools,overflow}=dims,label=JSON.stringify(dims);
   assert.ok(caption.height<=height*(guided ? .42 : .22)&&overflow<=1,label);
   if(width>height){
    assert.ok(scene.x===0&&scene.y===0&&scene.width===width&&scene.height===height,label);
    assert.ok(Math.abs(face.x+face.width/2-width/2)<1&&face.width>=Math.min(width,height*1.2)-1,label);
    assert.ok(face.y+face.height*.35>tools.bottom&&face.y+face.height*.59<caption.y,label);
    assert.ok(caption.bottom>=height*.94&&caption.bottom<=height&&Math.abs(caption.x*2+caption.width-width)<1,label);
    if(process.env.VOICE_OUT)await page.screenshot({path:process.env.VOICE_OUT+'/'+(guided?'hint':'chat')+'-'+width+'x'+height+'.png',animations:'disabled'});
   }
   await noKeyboard();
   const status=await page.locator('#voice-status').boundingBox();
   assert.ok(status?.width>30&&status.height>10,'Listening status must be readable at '+width);
  };
  for(const [width,height] of [...landscape,[320,568],[390,740],[744,1024]])await checkScene(width,height);
  await say('소풍 영어 놀이 하자');
  await wait('.sample-list');
  for(const [width,height] of landscape)await checkScene(width,height,true);
  assert.equal(await page.evaluate(()=>window.micStarts),1,'Rotation must preserve the original microphone');
  await stopped(0);
  await press('settings');await stopped(1);await press('close');
  await wait('.rejoin');await noKeyboard();
  await page.evaluate(()=>window.denyMic=true);
  await press('voice');
  await page.locator('#voice-status').filter({hasText:'마이크 권한'}).waitFor();
  await noKeyboard();
  await page.evaluate(()=>window.denyMic=false);
  await press('voice');await listening();
  await press('home');await wait('[data-do=start]');await stopped(2);
  await press('start');await listening();
  assert.equal(await page.evaluate(()=>window.micStarts),4);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await stopped(3);await wait('.rejoin');await noKeyboard();
  assert.equal(await page.evaluate(()=>window.micStarts),4);
  await press('voice');await listening();
  assert.equal(await page.evaluate(()=>window.micStarts),5);
  assert.equal(await page.locator('#overlay').isVisible(),false);
  await press('settings');await stopped(4);await press('soundSettings');
  if(android){
   assert.deepEqual(await page.evaluate(()=>window.captureOptions),Array(5).fill({exact:false}));
   const option=page.locator('[data-do=mediaSound]');
   assert.equal(await option.getAttribute('aria-checked'),'true');
   await press('mediaSound');
   assert.equal(await option.getAttribute('aria-checked'),'false');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dorani-appearance'))[5]),false);
  }else assert.equal(await page.locator('[data-do=mediaSound]').count(),0);
  await press('manual');
  await press('close');await press('voice');await wait('.hold');
  assert.equal(await page.evaluate(()=>window.micStarts),6);
  await noKeyboard();
  assert.equal(await page.evaluate(()=>window.captureOptions.at(-1)),true);
  await press('home');await wait('[data-do=start]');await stopped(5);
  assert.deepEqual(failures,[]);
  console.log('Compact voice-only layout, one-tap voice start, microphone denial, retry, stop, restart, backgrounding and opt-in push-to-talk passed.');
 }else if(greetings){
  const hear=async(input,pattern,ko=true)=>{
   const count=await page.evaluate(()=>voiceLog.length);
   await say(input);
   await page.waitForFunction(n=>voiceLog.length>n,count);
   const reply=await page.evaluate(()=>voiceLog.at(-1));
   assert.match(reply,pattern,input);
   await page.waitForFunction(t=>document.querySelector('.phrase')?.innerText===t,reply);
   if(ko){
    assert.doesNotMatch(reply,/[a-z]/i);
    assert.equal(await page.locator('.sample-panel').count(),0);
   }
  };
  let turns=0;
  for(const input of ['안녕~','안녕 토키~','Hello','Hi','Hi Talky!']){
   await hear(input,/^안녕.*토키 선생님/);
   await hear('응',/두 손.*안녕/);
   await hear('안녕',/아기 토끼.*영어로도/);
   assert.equal((await growth()).counts.talk,turns);
   await hear('응',/토끼는 영어로 bunny/,false);
   await hear('버니',/Hi, bunny!/,false);
   turns++;
   console.log(input,'→ 한국어 인사 → 토끼 놀이 → 영어 권유 → bunny → Hi, bunny!');
  }
  await hear('안녕 토키',/안녕/);
  await hear('싫어',/우리말/);
  await hear('Hello',/안녕.*우리말/);
  assert.equal((await growth()).counts.talk,turns);
  assert.equal(await page.evaluate(()=>window.directions.length),0);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
 }else if(welcome){
  await page.waitForFunction(()=>window.voiceLog.at(-1)?.includes('그냥 안녕'));
  await page.waitForTimeout(6000);
  assert.equal(await page.evaluate(()=>voiceLog.length),2,'one Korean invitation after silence, then wait');
  assert.doesNotMatch(await page.evaluate(()=>voiceLog.join(' ')),/[a-z]/i);
  assert.equal((await growth()).total,0);
  const hear=async(input,expected,english=false)=>{
   const n=await page.evaluate(()=>voiceLog.length);
   await say(input);
   await page.waitForFunction(n=>voiceLog.length>n,n);
   const text=await page.evaluate(()=>voiceLog.at(-1));
   assert.match(text,expected,input);
   if(!english)assert.doesNotMatch(text,/[a-z]/i);
   // Generated speech updates the caption on transcript.done, after playback starts.
   await page.waitForFunction(t=>document.querySelector('.phrase')?.innerText===t,text);
   assert.equal(await page.locator('.phrase').innerText(),text);
   console.log(input,'→',text);
  };
  await hear('안녕~',/반가워/);
  await hear('우와 토끼야!',/토끼/);
  await hear('다시',/토끼/);
  await hear('쫑긋',/영어로/);
  await hear('응',/bunny/,true);
  assert.equal(await page.locator('.sample-copy b').innerText(),'bunny');
  await hear('몰라',/괜찮아/);
  await hear('공룡이 좋아',/공룡/);
  await hear('영어는 싫어',/우리말/);
  assert.equal((await growth()).total,0);
  await hear('토끼를 영어로 알려 줘',/bunny/,true);
  assert.doesNotMatch(await page.locator('#voice-status').innerText(),/두 번째/);
  if(process.env.WELCOME_SCREENSHOT)await page.screenshot({path:process.env.WELCOME_SCREENSHOT,animations:'disabled'});
  await hear('버니',/Hi, bunny/,true);
  await hear('Hi bunny!',/Shall we hop/,true);
  await hear('Yes!',/빠르게.*Fast or slow/,true);
  await hear('천천히',/천천히 가자/);
  await page.evaluate(()=>practiceQuestions.push('나비가 보이는구나! 어디에 앉았어?','나비가 꽃에 앉았네! 무슨 색이야?', '응, 꽃이 예쁘게 피었네!'));
  await hear('나비가 보여',/나비.*어디/);
  await hear('Butterfly!',/나비가 꽃에/);
  await hear('그냥 얘기하자',/우리말/);
  await hear('꽃이 있어',/꽃이 예쁘게/);
  const directions=await page.evaluate(()=>window.directions);
  assert.equal(directions.length,3);
  for(const prompt of directions){
   assert.match(prompt,/Respond in Korean first/);
   assert.match(prompt,/speak Korean only/);
   assert.doesNotMatch(prompt,/Respond ONLY in English/);
  }
  assert.match(directions.at(-1),/speak Korean only/);
  await page.waitForTimeout(400);
  assert.equal((await growth()).counts.talk,4);
  await hear('영어로만 이야기해 줘',/How are you/,true);
  await hear('한글로 영어 가르쳐줘',/우리말로/);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Korean welcome, invitation, retry, refusal, word, phrase and English play passed.');
 }else if(gameEdges){
  await say('Can you say it again?');
  await page.waitForFunction(()=>window.voiceLog.at(-1)?.includes('우리말로 편하게'));
  assert.equal((await growth()).counts.talk,0);
  await say('토키야, 소풍 바구니 놀이 하자!');
  const game=page.locator('.picnic-game[data-game=basket]');
  await game.waitFor();
  await game.locator('[data-do=picnic-hint]').waitFor();
  const before=await page.evaluate(()=>voiceLog.length);
  await page.waitForTimeout(11000);
  assert.equal(await page.evaluate(()=>voiceLog.length),before);
  await say('잠깐만');
  await game.locator('.picnic-tip').filter({hasText:'천천히'}).waitFor();
  await say('계속');
  await game.locator('.picnic-tip').filter({hasText:'말하거나'}).waitFor();
  await say('도와줘');
  await page.waitForFunction(()=>window.voiceLog.some(s=>s.includes('사과가 먹고 싶으면 I want an apple')));
  let status=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(status.attempts,0);
  const helpCount=await page.evaluate(()=>voiceLog.length);
  await say('아무말');
  assert.equal(await page.evaluate(()=>voiceLog.length),helpCount);
  assert.equal(await game.count(),1);
  await say('나는 바나나가 좋아');
  await game.locator('.picnic-stage-text span').filter({hasText:'2 /'}).waitFor();
  await say('넣어');
  await page.locator('.picnic-result').waitFor();
  status=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(status.lastWord,'banana');
  await say('소풍복습');
  await page.locator('.picnic-game[data-game=review]').waitFor();
  assert.match(await page.locator('.picnic-stage-text').innerText(),/banana/);
  await say('안할래');
  assert.equal(await page.locator('.picnic-game').count(),0);
  status=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(status.attempts,1);
  await say('동물 소리');
  await page.locator('.picnic-game[data-game=animal]').waitFor();
  await say('cat');
  await page.waitForFunction(()=>voiceLog.at(-1).includes('괜찮아'));
  const retryCount=await page.evaluate(()=>voiceLog.length);
  await say('cat');
  await page.locator('.picnic-option.picture-clue').filter({hasText:'강아지'}).waitFor();
  assert.equal(await page.evaluate(()=>voiceLog.length),retryCount);
  // The first choice records participation. Only a correct answer
  // updates the review word. Retries use the same event.
  status=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(status.attempts,2);
  assert.equal(status.lastWord,'banana');
  await say("It's a dog!");
  await page.locator('.picnic-result').waitFor();
  assert.equal((await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic.attempts,2);
  await say('집 안 탐험 하자');
  await wait('.picnic-game[data-game=home]');
  await say('아직 못 찾았어');
  await page.locator('.picnic-game').waitFor({state:'detached'});
  assert.equal((await growth()).weekly.games,2);
  assert.equal((await growth()).weekly.pieces,2);
  await say('소풍 복습');
  await wait('.picnic-game[data-game=review]');
  await page.waitForFunction(()=>window.voiceLog.at(-1).includes('dog!'));
  assert.doesNotMatch(await page.evaluate(()=>window.voiceLog.at(-1)),/과일/);
  await say('강아지');
  await wait('.picnic-result');
  assert.equal((await growth()).weekly.pieces,3);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('Spoken pause, resume, hint, unclear input, topic-aware review and refusal without reward passed.');
 }else if(allGames){
  await page.evaluate(()=>window.practiceQuestions.push('강아지가 좋구나! 같이 놀까?'));
  await say('I like dogs.');
  await page.locator('.phrase').filter({hasText:'강아지가 좋구나! 같이 놀까?'}).waitFor();
  await page.waitForFunction(async()=>{const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json','X-Dorani':'web'},body:'{}'});return (await r.json()).picnic.interest==='animals'});
  const trials=[
   ['소풍바구니','basket',['apple','put it in']],
   ['장난감여행','toy',['train','park']],
   ['동물소리놀이','animal',['dog']],
   ['비오는날놀이','clothes',['umbrella','hat']],
   ['색깔놀이','color',['red']],
   ['숨바꼭질','hide',['under the tree']],
   ['한쪽이야기','story',['cat']],
   ['소리탐험','sound',['sun']],
   ['토키의가게','shop',['banana','please']],
   ['표정놀이','feelings',['happy']],
   ['집안탐험','home',['찾았어']],
   ['소풍복습','review',['happy']]
  ];
  for(const [command,id,answers] of trials){
   await say(command);
   const game=page.locator('.picnic-game[data-game="'+id+'"]');
   await game.waitFor();
   await checkHangul(page,id);
   if(process.env.GAME_SCREENSHOT&&id==='hide')await page.screenshot({path:process.env.GAME_SCREENSHOT,animations:'disabled'});
   for(const [i,answer] of answers.entries()){
    await say(answer);
    if(i<answers.length-1)await game.locator('.picnic-stage-text span').filter({hasText:(i+2)+' /'}).waitFor();
   }
   await page.locator('.picnic-result').waitFor();
  }
  const status=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(status.total,3);
  assert.equal(status.attempts,12);
  assert.equal(status.interest,'animals');
  const report=await (await page.request.post(origin+'/api/growth',{headers,data:{tag}})).json();
  assert.equal(report.weekly.pieces,3);
  assert.equal(report.weekly.games,12);
  assert.ok(report.weekly.activities.length);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  await say('그만');await wait('[data-do=start]');
  await page.locator('[data-do=settings]').click();
  await page.locator('.settings-view [data-do=growth]').click();
  await page.locator('.weekly-card').filter({hasText:'보호자 주간 요약'}).waitFor();
  assert.match(await page.locator('.weekly-card').innerText(),/동물/);
  await checkHangul(page,'week');
  if(process.env.WEEK_SCREENSHOT){
   await page.screenshot({path:process.env.WEEK_SCREENSHOT,animations:'disabled'});
   await page.setViewportSize({width:320,height:568});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:process.env.WEEK_SCREENSHOT.replace('.png','-320.png'),animations:'disabled'});
   await page.setViewportSize({width:390,height:844});
  }
  await page.locator('[data-do=close]').first().click();
  await page.locator('[data-do=settings]').click();
  await page.locator('.settings-view [data-do=letters]').click();
  const letter=page.locator('.letter-paper');
  await letter.getByText(/4번 더 주고받으면/).waitFor();
  assert.equal(await letter.locator('progress').getAttribute('value'),'1');
  assert.doesNotMatch(await letter.innerText(),/보호자님께|소풍 놀이|진단/);
  if(process.env.LETTER_SCREENSHOT){
   await page.setViewportSize({width:320,height:568});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:process.env.LETTER_SCREENSHOT.replace('.png','-pending.png'),animations:'disabled'});
   await page.setViewportSize({width:390,height:844});
  }
  // Add text replies in a new conversation on the same profile, then revisit the date.
  const send=async(path,data={})=>{
   const r=await page.request.post(origin+'/api/'+path,{headers,data:{tag,...data}});
   assert.equal(r.status(),200);
  };
  await send('start');
  await send('turn',{text:'소풍 영어 놀이 하자'});
  for(const text of ['I want an apple.','Under the tree.','Yes, here you go!','I like cats.'])await send('turn',{text});
  await send('end');
  await page.locator('[data-do=letter-prev]').click();
  await letter.getByText(/이날은 영어 대화가/).waitFor();
  await page.locator('[data-do=letter-next]').click();
  await letter.getByText(/소풍 놀이 12회/).waitFor();
  assert.match(await letter.innerText(),/영어 대화 5회/);
  assert.match(await letter.innerText(),/보호자님께/);
  assert.match(await letter.innerText(),/표준 자료가 없어/);
  assert.match(await letter.innerText(),/진단하는 자료로 사용하지 말아/);
  await checkHangul(page,'letter');
  if(process.env.LETTER_SCREENSHOT){
   await page.screenshot({path:process.env.LETTER_SCREENSHOT,animations:'disabled'});
   await page.setViewportSize({width:320,height:568});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:process.env.LETTER_SCREENSHOT.replace('.png','-320.png'),animations:'disabled'});
   await page.setViewportSize({width:390,height:844});
  }
  await page.locator('[data-do=letter-prev]').click();
  await letter.getByText(/이날은 영어 대화가/).waitFor();
  assert.doesNotMatch(await letter.innerText(),/보호자님께|소풍 놀이|진단|더 주고받으면/);
  await page.locator('[data-do=letter-next]').click();
  await letter.getByText(/소풍 놀이 12회/).waitFor();
  await page.locator('[data-do=close]').first().click();
  await page.locator('[data-do=settings]').click();
  await page.locator('[data-do=personal]').click();
  await page.waitForFunction(()=>document.querySelector('[data-do=personal]')?.getAttribute('aria-pressed')==='false');
  const disabled=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(disabled.personal,false);assert.equal(disabled.interest,null);
  assert.deepEqual(failures,[]);
  console.log('12 spoken games, weekly report, daily letter threshold, date navigation and interest withdrawal passed.');
 }else if(picnic){
  await say('I want an apple.');
  await page.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
  await say('Under the tree.');
  await page.locator('.phrase').filter({hasText:'Can I have a bite'}).waitFor();
  await say('Yes, here you go!');
  await wait('.voice-proposal');
  assert.match(await page.locator('.voice-proposal').innerText(),/소풍 준비 놀이/);
  await say('응');
  await wait('.picnic-game');
  for(let n=1;n<=3;n++){
   const [game,answers]=[['basket',['apple','put it in']],['toy',['train','park']],['clothes',['umbrella','hat']]][n-1];
   await wait('.picnic-game[data-game="'+game+'"]');
   for(const [i,answer] of answers.entries()){
    await say(answer);
    if(i<answers.length-1)await page.locator('.picnic-stage-text span').filter({hasText:(i+2)+' /'}).waitFor();
   }
   // During the celebration the strip still shows the completed scene.
   await page.locator('.picnic-strip[aria-label^="소풍 준비 그림 조각 '+n+'/3"]').first().waitFor();
   const p=await (await page.request.post(origin+'/api/session',{headers,data:{}})).json();
   assert.equal(p.picnic.total,n);
   if(n===3){
    assert.equal(p.picnic.scene,'공원 도착');
    await page.locator('.picnic-result').filter({hasText:'소풍 준비 그림 완성'}).waitFor();
    assert.equal(await page.locator('.sample-panel').count(),0);
    const messages=await page.evaluate(()=>voiceLog.length);
    await page.waitForTimeout(8500);
    assert.equal(await page.evaluate(()=>voiceLog.length),messages,'no unsolicited English sample during a reward');
   }
   if(n<3){await say('응');await wait('.picnic-game');}
  }
  if(process.env.PICNIC_SCREENSHOT){
   await page.screenshot({path:process.env.PICNIC_SCREENSHOT,animations:'disabled'});
   await page.setViewportSize({width:320,height:568});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:process.env.PICNIC_SCREENSHOT.replace('.png','-320.png'),animations:'disabled'});
   await page.setViewportSize({width:390,height:844});
  }
  assert.equal((await page.evaluate(()=>window.voiceLog)).filter(x=>x.includes('조각을 하나')).length,2);
  assert.ok((await page.evaluate(()=>window.voiceLog)).some(x=>x.includes('모자나 목도리')));
  await say('모자');
  await page.waitForFunction(()=>window.voiceLog.some(s=>s.includes('모자 고마워')));
  assert.equal((await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic.wear,'hat');
  if(process.env.PICNIC_SCREENSHOT)await page.screenshot({path:process.env.PICNIC_SCREENSHOT.replace('.png','-hat.png'),animations:'disabled'});
  await say('목도리');
  await page.waitForFunction(()=>window.voiceLog.some(s=>s.includes('목도리 고마워')));
  assert.equal((await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic.wear,'scarf');
  if(process.env.PICNIC_SCREENSHOT)await page.screenshot({path:process.env.PICNIC_SCREENSHOT.replace('.png','-scarf.png'),animations:'disabled'});
  await say('모자');
  await page.waitForFunction(async()=>{const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json','X-Dorani':'web'},body:'{}'});return (await r.json()).picnic.wear==='hat'});
  await say('소풍놀이 하자');
  await wait('.picnic-game');
  await wait('.picnic-game[data-game=hide]');
  await say('under the tree');
  await page.locator('.picnic-result').filter({hasText:'숨바꼭질'}).waitFor();
  const capped=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(capped.total,3);
  assert.equal(capped.today,3);
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  await say('그만');
  await wait('[data-do=start]');
  const persisted=(await (await page.request.post(origin+'/api/session',{headers,data:{}})).json()).picnic;
  assert.equal(persisted.complete,1);
  assert.equal(persisted.wear,'hat');
  assert.equal(persisted.attempts,4);
  await page.locator('[data-do=settings]').click();
  await page.locator('[data-do=soundSettings]').click();
  await page.locator('[data-do="break:5"]').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('talky-break')),'5');
  assert.deepEqual(failures,[]);
  console.log('Three spoken games award one scene and let the learner choose a hat without clicks.');
 }else if(coached){
  const log=()=>page.evaluate(()=>window.voiceLog);
  const replies=()=>rows.filter(row=>row.role==='user').map(row=>row.text);
  const leads=async()=>(await log()).filter(s=>s.includes('이렇게 말해 볼까?'));
  const examples=async()=>(await log()).filter(s=>s.startsWith('example-'));
  await wait('[data-phase="listen"] .singing');
  await wait('[data-phase="repeat"] .singing');
  const delay=await page.evaluate(()=>window.leadDelay);
  assert.ok(delay>=5000&&delay<8000,'delay after first prompt: '+delay);
  assert.deepEqual(await leads(),['사과 먹고 싶으면 이렇게 말해 볼까?']);
  assert.deepEqual(await examples(),['example-1.m4a']);
  const count=(await log()).length;
  await page.waitForTimeout(6000);
  assert.equal((await log()).length,count,'silence must not trigger a second example');
  assert.match(await page.locator('.phrase').innerText(),/What would you like/);
  assert.deepEqual([signals,rows,submissions],[[],[],[]]);
  assert.equal((await growth()).total,0,'an automatic example is not attendance');
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  await say('I want an apple.');
  await page.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
  await page.waitForFunction(()=>!!window.slowGuide);
  assert.deepEqual(signals,['supported']);
  assert.deepEqual(replies(),['I want an apple.']);
  assert.deepEqual(submissions,['/api/realtime/progress']);
  console.log('one Korean lead after '+Math.round(delay)+' ms, timed model and silent repeat. No automatic answer.');
  const item=await page.evaluate(()=>window.startSpeech());
  await page.waitForFunction(()=>window.slowGuide.cancelled&&window.slowGuide.cleared&&!window.slowGuide.finished,null,{timeout:1800});
  assert.equal(signals.length,1,'a speech onset alone must not count as an answer');
  await page.evaluate(id=>window.finishSpeech(id,'Under the tree.'),item);
  await page.locator('.phrase').filter({hasText:'Can I have a bite'}).waitFor();
  await say('혼자 해 볼래');
  await page.waitForFunction(()=>window.slowGuide.finished);
  await page.waitForTimeout(6000);
  assert.match(await page.locator('.phrase').innerText(),/Can I have a bite/);
  assert.equal((await leads()).length,2);
  assert.deepEqual(await examples(),['example-1.m4a']);
  assert.equal(signals.length,2);
  assert.deepEqual(replies(),['I want an apple.','Under the tree.']);
  assert.ok(!rows.some(row=>/이렇게 말해 볼까/.test(row.text)));
  assert.deepEqual(submissions,['/api/realtime/progress','/api/realtime/progress']);
  // An explicit request can reopen help even after asking to try alone.
  await say('도와줘');
  await page.locator('[data-phase="listen"] .singing').first().waitFor({timeout:3000});
  assert.equal((await leads()).at(-1),'한입 나눠 주고 싶다면 이렇게 말해 볼까?');
  assert.deepEqual(await examples(),['example-1.m4a','example-4.m4a']);
  const overlap=await page.evaluate(()=>window.startSpeech());
  await page.waitForFunction(()=>document.getElementById('audio').paused&&!document.querySelector('[data-phase]'),null,{timeout:1000});
  await page.evaluate(id=>window.finishSpeech(id,'Yes, here you go!'),overlap);
  await page.waitForTimeout(600);
  assert.equal(signals.length,2,'speaker echo must not count');
  assert.equal((await growth()).total,2);
  await say('토키야, 오늘 별 몇 개 모았어?');
  await page.waitForFunction(()=>window.voiceLog.some(text=>text.includes('별 두 개를 모았어')));
  assert.equal((await growth()).total,2,'requesting a progress summary does not earn a star');
  assert.deepEqual(replies(),['I want an apple.','Under the tree.']);
  assert.match(await page.locator('.phrase').innerText(),/Can I have a bite/);
  await say('그만');
  await wait('[data-do=start]');
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  console.log('lead cancelled before transcription, stale clip suppressed, voice opt-out, no clicks after start.',signals);
 }else if(process.argv.includes('--adaptive')){
  await say('I would like an apple, please.');
  await page.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
  await say('On the bench.');
  await page.locator('.phrase').filter({hasText:'Can I have a bite'}).waitFor();
  await say('Yes, of course!');
  await wait('.voice-proposal');
  await say('아니, 그냥 얘기하자');
  await page.locator('.voice-proposal').waitFor({state:'detached'});
  assert.equal(await page.locator('.sample').count(),0,'no forced prompt after a refusal');
  const q=['What is your favorite animal?','What colour is your cat?','Where should we sit?',
   'What fruit do you like?','What would you like to drink?','What is your favorite animal?',
   'What colour is your cat?','Where should we sit?','What fruit do you like?'];
  await page.evaluate(list=>window.practiceQuestions=list,q);
  const turns=['I like trains.', 'I like dogs.', 'My cat is white.', 'On the bench.',
   'I like bananas.', 'Water, please.', 'I like dogs.'];
  for(const [i,answer] of turns.entries()){
   await say(answer);
   await page.locator('.phrase').filter({hasText:q[i]}).waitFor();
   if(i===0){
    await wait('.sample');
    assert.match(await page.locator('.sample-copy b').first().innerText(),/…/);
   }
   if(i===3){
    const cue=await page.locator('.sample-copy b').first().innerText();
    assert.match(cue,/^[A-Za-z’'-]+$/);
    console.log('single cue',cue);
   }
  }
  await wait('.sample-panel.folded');
  assert.equal(await page.locator('.sample').count(),0);
  assert.equal(await page.locator('.studio.test').count(),0);
  const count=await page.evaluate(()=>voiceLog.length);
  // Level 3 reveals at 8.2 s. Its spoken reminder waits until 12 s.
  await wait('.sample');
  assert.equal(await page.evaluate(()=>voiceLog.length),count,'silent help must stay silent');
  await say('My cat is white.');
  await page.locator('.phrase').filter({hasText:q[7]}).waitFor();
  await say('두 번째 들려줘');
  await wait('[data-phase="repeat"] .singing');
  await say('By the flowers.');
  await page.locator('.phrase').filter({hasText:q[8]}).waitFor();
  const cue=await page.locator('.sample-copy b').first().innerText();
  assert.match(cue,/^[A-Za-z’'-]+$/);
  await say('그만');
  await wait('[data-do=start]');
  assert.equal(await page.evaluate(()=>window.clicks),clicks);
  assert.deepEqual(failures,[]);
  assert.equal((await growth()).counts.talk,12,'early answers, completed tutor replies and recap each count once');
  console.log('full → stem → keyword → hidden → silent reveal → keyword. No clicks after start.');
 }else{
 await say('두 번째 들려줘');
 await wait('[data-phase="listen"] .singing');
 await wait('[data-phase="repeat"] .singing');
 assert.ok(await page.evaluate(()=>window.voiceLog.includes('example-1.m4a')));
 await say('I want an apple.');
 await page.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
 await say('Under the tree.');
 await page.locator('.phrase').filter({hasText:'Can I have a bite'}).waitFor();
 await say('Yes, here you go!');
 await wait('.voice-proposal');
 assert.match(await page.locator('.voice-proposal').innerText(),/소풍 준비 놀이/);
 console.log('three picnic turns, sample, echo-safe handoff and a natural game offer');
 await say('소리놀이하자.');
 await page.locator('.voice-proposal').filter({hasText:'파닉스'}).waitFor();
 assert.equal((await growth()).weekly.games,0);
 await say('응');
 await wait('.picnic-game[data-game=animal]');
 await say('나중에');
 await page.locator('.picnic-game').waitFor({state:'detached'});
 assert.equal((await growth()).weekly.games,0);
 await say('레벨 테스트 하자');
 for(let i=1;i<=15;i++){
  await page.waitForFunction(i=>document.querySelector('.studio.test .learn-head span')?.textContent===i+' / 15',i);
  assert.doesNotMatch(await page.locator('.studio.test').innerText(),/기록|채점|점수|정답률|도움을 받은/);
  if(i===1){
   await say('다시 들려줘');
   assert.equal(await page.locator('.studio.test .learn-head span').first().innerText(),'1 / 15');
   await say('첫 번째');
  }else if(i===2)await say('글쎄, 잘 안 보이는데');
  else if(i===4){
   await wait('.sample-help');
   await say('예시 들려줘');
   await wait('.sample-panel');
   const sample=await page.locator('.sample-copy b').first().innerText();
   await say(sample);
  }else await say('건너뛰기');
 }
 await wait('.studio.report .voice-offer');
 assert.doesNotMatch(await page.locator('.studio.report').innerText(),/미확인|채점|점수|음성 응답/);
 assert.doesNotMatch(await page.evaluate(()=>voiceLog.join(' ')),/기록하지|기록해요|채점|점수|도움을 받은/);
 console.log('15 trials and a personalised book offer');
 await say('그래');
 await wait('.studio.read');
 await page.waitForFunction(()=>document.querySelector('.studio.read .learn-head span')?.textContent.includes('2 / '));
 await page.waitForTimeout(160);
 await page.evaluate(()=>window.say('잠깐만'));
 await page.waitForTimeout(1200);
 assert.match(await page.locator('.studio.read .learn-head span').first().innerText(),/^2 /);
 await say('이어서 읽어 줘');
 await wait('.studio.check');
 const title=await page.locator('.studio.check .learn-head strong').innerText();
 const book=books.find(b=>b.title===title);
 assert.ok(book);
 const pages=await page.evaluate(()=>window.voiceLog.filter(s=>s?.endsWith('.m4a')));
 assert.ok(book.pages.every((_,i)=>pages.includes(book.id+'-'+(i+1)+'.m4a')));
 await say(book.answer);
 await wait('.studio.feedback');
 await say('Yes, I can!');
 await wait('.voice-proposal');
 assert.match(await page.locator('.voice-proposal').innerText(),/퀴즈/);
 console.log('pause, resume, every recorded page, comprehension and free response');
 await say('좋아');
 await wait('.studio.vocab');
 await say('힌트 줘');
 await say('잘 모르겠어');
 await wait('.studio.vocab');
 assert.equal(await page.locator('.studio.feedback').count(),0,'a request for help cannot grade the word');
 await say('다음 문제');
 await wait('.studio.feedback');
 await say('It looks nice.');
 await wait('.voice-proposal');
 assert.match(await page.locator('.voice-proposal').innerText(),/기억|한 번 더|복습/);
 await say('Yes please');
 await wait('.studio.vocab');
 assert.match(await page.locator('.studio .learn-head strong').innerText(),/복습/);
 await say('skip');await wait('.studio.feedback');await say('다음 놀이');
 await wait('.voice-proposal');await say('아니, 그냥 얘기하자');
 await wait('.live:not(:has(.voice-proposal))');
 await say('그만');
 await wait('[data-do=start]');
 assert.equal(await page.evaluate(()=>window.clicks),clicks);
 assert.deepEqual(failures,[]);
 console.log('vocabulary, hint, follow-up, review, decline, stop. No clicks after start.');
 }
 }
} catch(e){
 console.log(failures,await page.locator('#talk').innerText(),await page.evaluate(()=>window.voiceLog.slice(-8)));
 throw e;
}finally{await browser.close();api.close()}

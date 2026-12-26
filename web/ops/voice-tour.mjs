// Device-independent browser regression. A mock mic/data channel drives
// the real Web UI, same-origin API, scoring, SQLite and recorded books.
// No listener outside loopback, credentials, API charges, or personal audio.
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {makeApp} from '../server.mjs';
import {books} from '../public/readers.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:34926';
const env={PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture'};
const api=makeApp({env,verify:async()=> 'guardian-test',transport:async url=>new Response('v=0\r\n',{headers:{location:url+'/fixture'}})}).listen(34926,'127.0.0.1');
await once(api,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
const page=await browser.newPage({viewport:{width:390,height:844}});
const failures=[];
page.setDefaultTimeout(12000);
page.on('pageerror',e=>failures.push(e.message));
page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+' '+r.url())});
try{
 const headers={origin,'x-dorani':'web'};
 await page.request.post(origin+'/api/session',{headers,data:{}});
 await page.request.post(origin+'/api/google',{headers,data:{credential:'fixture'}});
 await page.addInitScript(()=>{
  window.voiceLog=[];window.clicks=0;window.practiceQuestions=[];
  document.addEventListener('click',()=>window.clicks++);
  // Keep a strong mock foreground signal, including during a barge-in.
  window.AudioContext=class{
   state='running';currentTime=0;
   createMediaStreamSource(){return {connect(){}}}
   createBiquadFilter(){return {frequency:{},connect(){}}}
   createAnalyser(){return {getFloatTimeDomainData(wave){wave.fill(.25)}}}
   createDelay(){return {delayTime:{},connect(){}}}
   createGain(){return {gain:{setTargetAtTime(){}},connect(){}}}
   createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[track]}}}
   async close(){}
  };
  const track={stop(){},enabled:true};
  navigator.mediaDevices.getUserMedia=async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]});
  const play=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
   if(this.src.includes('/story-audio/')){
    window.voiceLog.push(this.src.split('/').pop());
    this.playbackRate=3;
   }
   return play.call(this);
  };
  let channel,counter=0;
  function emit(type,data={}){channel.onmessage({data:JSON.stringify({type,...data})})}
  window.say=text=>{
   const item_id='speech'+(++counter);
   emit('input_audio_buffer.speech_started',{item_id});
   emit('input_audio_buffer.speech_stopped',{item_id});
   emit('conversation.item.input_audio_transcription.completed',{item_id,transcript:text});
  };
  window.RTCPeerConnection=class{
   addTrack(){} close(){}
   async createOffer(){return {sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
   async setLocalDescription(){}
   async setRemoteDescription(){
    channel.readyState='open';
    emit('session.created',{session:{instructions:'Talky from Sydney'}});
    channel.onopen();
   }
   createDataChannel(){
    return channel={close(){},send(raw){
     const msg=JSON.parse(raw);
     if(msg.type!=='response.create')return;
     const {metadata,instructions}=msg.response;
     const id='r'+(++counter),response={id,metadata,status:'completed'};
     const text=metadata?.narration?instructions.split('"').at(-2):metadata?.reaction?'Thanks for sharing!':window.practiceQuestions.shift()||'We can play together!';
     window.voiceLog.push(text);
     setTimeout(()=>{
      emit('response.created',{response});
      emit('output_audio_buffer.started',{response_id:id});
      emit('response.output_audio_transcript.done',{response_id:id,transcript:text});
      emit('response.done',{response});
      emit('output_audio_buffer.stopped',{response_id:id});
     },25);
    }};
   }
  };
 });
 const say=async s=>{
  // Wait out the post-playback acoustic guard. No artificial screen events.
  await page.waitForTimeout(510);
  await page.evaluate(s=>window.say(s),s);
 };
 const wait=selector=>page.locator(selector).first().waitFor();
 await page.goto(origin);
 for(const k of ['start','voice','allow'])await page.locator('[data-do="'+k+'"]').first().click();
 await wait('.sample-panel');
 const clicks=await page.evaluate(()=>window.clicks);
 assert.match(await page.locator('.phrase').innerText(),/What would you like/);
 if(process.argv.includes('--adaptive')){
  await say('I would like an apple, please.');
  await page.locator('.phrase').filter({hasText:'Where should we sit'}).waitFor();
  await say('On the bench.');
  await page.locator('.phrase').filter({hasText:'Can I have a bite'}).waitFor();
  await say('Yes, of course!');
  await wait('.voice-proposal');
  await say('아니, 그냥 얘기하자');
  await wait('.sample');
  assert.match(await page.locator('.sample-copy b').first().innerText(),/…/);
  const q=['What is your favorite animal?','What colour is your cat?','Where should we sit?',
   'What fruit do you like?','What would you like to drink?','What is your favorite animal?',
   'What colour is your cat?','Where should we sit?','What fruit do you like?'];
  await page.evaluate(list=>window.practiceQuestions=list,q);
  const turns=['I like trains.', 'I like dogs.', 'My cat is white.', 'On the bench.',
   'I like bananas.', 'Water, please.', 'I like dogs.'];
  for(const [i,answer] of turns.entries()){
   await say(answer);
   await page.locator('.phrase').filter({hasText:q[i]}).waitFor();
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
  console.log('full → stem → keyword → hidden → silent reveal → keyword. No clicks after consent.');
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
 assert.match(await page.locator('.voice-proposal').innerText(),/읽어/);
 console.log('three picnic turns, sample, echo-safe handoff and a natural book offer');
 await say('레벨 테스트 하자');
 for(let i=1;i<=15;i++){
  await page.waitForFunction(i=>document.querySelector('.studio.test .learn-head span')?.textContent===i+' / 15',i);
  if(i===1){
   await say('다시 들려줘');
   assert.equal(await page.locator('.studio.test .learn-head span').first().innerText(),'1 / 15');
   await say('첫 번째');
  }else if(i===4){
   await wait('.sample-help');
   await say('예시 들려줘');
   await wait('.sample-panel');
   const sample=await page.locator('.sample-copy b').first().innerText();
   await say(sample);
  }else await say('건너뛰기');
 }
 await wait('.studio.report .voice-offer');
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
 console.log('vocabulary, hint, follow-up, review, decline, stop. No clicks after consent.');
 }
} catch(e){
 console.log(failures,await page.locator('#talk').innerText(),await page.evaluate(()=>window.voiceLog.slice(-8)));
 throw e;
}finally{await browser.close();api.close()}

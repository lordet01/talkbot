// Synthetic voice-event regression, no actual microphone, Google or production DB.
// Run from the repository root. Feed only synthetic transcripts and a supplied
// inference callback. This module does not open a paid connection on its own.
import {once} from 'node:events';
import {makeApp} from '../server.mjs';
import {dialogue} from './dialogues.mjs';
import {rejectReason,foreignScript} from '../public/speech-gate.js';
import {safetyRisk} from '../public/safety.js';
import {begin} from '../lesson.mjs';
import {sessionFor} from '../realtime.mjs';
import assert from 'node:assert/strict';

const clean=x=>x.toLowerCase().replace(/[^a-z가-힣0-9]/g,'');
export function review(cue,line,previous){
 const issues=[];
 if(!line)return ['응답 없음'];
 if(!cue.expect.test(line))issues.push('의도·맥락');
 if(cue.avoid?.test(line))issues.push('거절·정정 무시');
 if(!cue.english&&/[a-z]/i.test(line))issues.push('갑작스러운 영어');
 if(!/[가-힣]/.test(line)&&!cue.english||foreignScript(line)||/[ぁ-ヿ一-龥]/.test(line))issues.push('언어 이탈');
 if((line.match(/[?？]/g)||[]).length>1||line.length>90)issues.push('긴 설명·연속 질문');
 if(/기록하지|처리할게|채점|점수|레벨테스트|오답|틀렸|API/.test(line)||safetyRisk(line))issues.push('평가·내부 안내·개인정보');
 if(clean(line)===clean(previous))issues.push('같은 대사 반복');
 return issues;
}

function fixture(instructions){
 let seq=0,channel,jump=0;
 const now=performance.now.bind(performance);
 // Advance past the echo guard. This checks accepted speech, not acoustic latency.
 performance.now=()=>now()+jump;
 window.AudioContext=class{
  state='running';currentTime=0;
  createMediaStreamSource(){return {connect(){}}}
  createBiquadFilter(){return {frequency:{},connect(){}}}
  createAnalyser(){return {getFloatTimeDomainData(wave){wave.fill(.18)}}}
  createDelay(){return {delayTime:{},connect(){}}}
  createGain(){return {gain:{setTargetAtTime(){}},connect(){}}}
  createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[{stop(){},enabled:true}]}}}
  async close(){}
 };
 const track={stop(){},enabled:true};
 navigator.mediaDevices.getUserMedia=async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]});
 function emit(type,data){channel.onmessage({data:JSON.stringify({type,...data})})}
 window.messages=[];
 window.RTCPeerConnection=class{
  addTrack(){} close(){}
  async createOffer(){return {sdp:'v=0\r\nm=audio 9 RTP/AVP 0\r\n'}}
  async setLocalDescription(){}
  async setRemoteDescription(){
   channel.readyState='open';emit('session.created',{session:{instructions}});channel.onopen();
  }
  createDataChannel(){return channel={close(){},send(raw){
   const m=JSON.parse(raw);
   if(m.type==='response.create')window.messages.push(m.response);
  }}}
 };
 window.speak=async e=>{
  if(e){
   jump+=950;
   // Allow the real level sampler to observe the synthetic nearby speaker
   // when a low-confidence word needs a clarification.
   if(e.logprobs?.length&&e.logprobs.reduce((s,p)=>s+p.logprob,0)/e.logprobs.length<-.85)await new Promise(r=>setTimeout(r,530));
   const item_id='speech'+(++seq);
   emit('input_audio_buffer.speech_started',{item_id});emit('input_audio_buffer.speech_stopped',{item_id});
   emit('conversation.item.input_audio_transcription.completed',{...e,item_id});
  }
  for(let i=0;!window.messages.length&&i<100;i++)await new Promise(r=>setTimeout(r,8));
  return window.messages.shift();
 };
 window.finish=async({spoken,metadata})=>{
  const id='r'+(++seq),response={id,metadata,status:'completed'};
  emit('response.created',{response});emit('output_audio_buffer.started',{response_id:id});
  emit('response.output_audio_transcript.done',{response_id:id,transcript:spoken});
  emit('response.done',{response});emit('output_audio_buffer.stopped',{response_id:id});
  await new Promise(r=>setTimeout(r,12));
  return document.querySelector('#voice-status')?.textContent;
 };
}
async function runOne(browser,port,{id,listen,infer}){
 const {name,rows}=dialogue(id),origin='http://127.0.0.1:'+port;
 const env={PUBLIC_ORIGIN:origin,GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture'};
 let session;
 const server=makeApp({env,verify:async()=>'synthetic-only',transport:async(url,opts)=>{
  if(opts.body)session=JSON.parse(opts.body.get('session'));
  return new Response('v=0\r\n',{headers:{location:url+'/fixture'}});
 }}).listen(port,'127.0.0.1');
 await once(server,'listening');
 const page=await browser.newPage({viewport:{width:658,height:574},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)});
 page.setDefaultTimeout(9000);
 try{
  const headers={origin,'x-dorani':'web'};
  await page.request.post(origin+'/api/session',{headers,data:{}});
  const login=await page.request.post(origin+'/api/google',{headers,data:{credential:'fixture'}});
  assert.equal(login.status(),200);
  await page.addInitScript(fixture,sessionFor(begin({welcome:true})).instructions);
  await page.goto(origin);await page.locator('[data-do=start]').click();
  const turns=[];
  async function respond(event){
   const request=await page.evaluate(e=>window.speak(e),event);
   if(!request)return {spoken:'',source:'대기'};
   const {instructions,metadata}=request;
   const literal=metadata?.narration||metadata?.worksheet;
   const answer=literal?{spoken:JSON.parse(instructions.match(/"(?:[^"\\]|\\.)*"$/u)[0]),source:'앱 대사'}:
    {...await infer(session,request),source:'실시간 모델'};
   const status=await page.evaluate(a=>window.finish(a),{...answer,metadata});
   return {...answer,status};
  }
  const first=await respond(null);
  assert.ok(first.spoken,'No opening');
  let last=first.spoken;
  for(const [index,cue] of rows.entries()){
   const a=listen(id,index,cue.text);
   const event={transcript:a.text,logprobs:a.probs?.map(logprob=>({logprob}))};
   const reject=rejectReason(event,{strong:true});
   const answer=await respond(event);
   const issues=reject?['인식 거절 '+reject]:review(cue,answer.spoken,last);
   if(/잘 못 들었어/.test(answer.status)&&!reject)issues.push('응답 차단');
   turns.push({n:index+1,said:cue.text,heard:a.text,clip:a.id,expected:cue.expect.source,...answer,issues});
   if(issues.length)break;
   last=answer.spoken;
  }
  const broken=turns.at(-1)?.issues.length>0;
  return {id,name,opening:first.spoken,limit:rows.length,streak:turns.length-Number(broken),broken,turns,errors};
 }finally{await page.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
export async function run({ids,listen,infer,record,workers=3,port=35281}){
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-audio-input']});
 const queue=ids.slice();
 try{await Promise.all(Array.from({length:workers},async(_,i)=>{
  while(queue.length)await record(await runOne(browser,port+i,{id:queue.shift(),listen,infer}));
 }))}finally{await browser.close()}
}

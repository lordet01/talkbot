import {shortSpeech} from './speech-repair.js';
import {roomGate} from './mic-front.js';
import {playbackGate} from './phone-audio.js';
// Only short-lived levels and item IDs live here. Never keep a recording.
const supported=/[\p{Script=Hangul}\p{Script=Latin}\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u;
const letter=/\p{L}/u;
const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'');
// The guide teaches this phrase. Match the whole command, not a mention of it.
export function asksToRepeat(text){
 return /^(?:talky|토키야)?(?:(?:can|could|would)you)?(?:please)?(?:say(?:it|that)again|repeat(?:it|that)?)(?:please)?$/.test(normal(text));
}
const boilerplate=/시청해\s*주셔서|구독과?\s*좋아요|자막\s*(?:제공|제작)|thank(?:s| you) for watching|like and subscribe|ご視聴ありがとう|感谢观看/i;
export function foreignScript(text){
 for(const char of text.normalize('NFKC')){
  if(letter.test(char)&&!supported.test(char)&&char!=='ー')return true;
 }
 return /[\u202a-\u202e\u2066-\u2069]/u.test(text);
}
// A fluent sentence ending can hide an uncertain first word. This is
// only a caution for short, unmatched replies, not a decision to reject
// an utterance or infer an answer. Exclude punctuation from the window.
export function uncertainBeginning({transcript,logprobs}){
 const text=normal(transcript||'');
 if(!/^[가-힣]{2,9}$/.test(text)||!Array.isArray(logprobs))return false;
 const start=logprobs.filter(x=>!x.token||!(/^[\p{P}\s]+$/u.test(x.token)))
  .slice(0,3).map(x=>x.logprob).filter(Number.isFinite);
 return start.some(p=>p< -1.45)||start.filter(p=>p< -.95).length>=2;
}
// One uncertain numeral can be hidden by a very confident question ending.
// Keep this signal separate from the gate used for language conversation.
export function uncertainNumber({logprobs}){
 return !!logprobs?.some(({token,logprob})=>logprob<-.6&&
  /^(?:\d+|[영일이삼사오육칠팔구십백천]+|하나|한|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|[零一二三四五六七八九十]+|zero|one|two|three|four|five|six|seven|eight|nine|ten)$/i.test(token?.trim()));
}
export function rejectReason({transcript,logprobs},signal,echo='',expectNumber=false){
 const text=transcript?.trim()||'';
 if(foreignScript(text))return 'language';
 const words=normal(text);
 const equation=/\d\s*\)*\s*[+×*÷/−-]\s*\(*\s*\d/.test(text.normalize('NFKC'));
 if(!words||/^\d+$/.test(words)&&!equation&&!/^[123]$/.test(words)&&!(expectNumber&&/^\d{1,4}$/.test(words)))return 'empty';
 if(boilerplate.test(text)||/(.{2,12})\1{3,}/u.test(words))return 'background';
 // Ignore ASR punctuation uncertainty. A doubtful word must never be
 // rescued by a high-confidence full stop (or rejected by a stray comma).
 const probs=logprobs?.filter(x=>!x.token||!(/^[\p{P}\s]+$/u.test(x.token))).map(x=>x.logprob).filter(Number.isFinite);
 if(probs?.length&&probs.reduce((a,b)=>a+b,0)/probs.length<-.85)return 'unclear';
 // A confident “in English?” suffix must not hide a badly garbled noun.
 if(probs?.slice(0,3).some(x=>x<(/영어로/.test(words)?-2:-3.5)))return 'unclear';
 if(signal?.weak)return 'distant';
 if(signal?.overlap){
  const said=normal(echo);
  if(!signal.strong||words.length>=3&&said.includes(words)||said.length>=4&&words.includes(said))return 'echo';
 }
 return null;
}

export function assess(samples,start,end,overlap){
 const window=samples.filter(x=>x.t>=start&&x.t<=end);
 if(window.length<4)return {overlap,strong:false,weak:false};
 // Reuse the actual thresholds the sender used, before gain. Require
 // sustained energy and more evidence to talk over the teacher.
 if(window.every(x=>Number.isFinite(x.limit))){
  const above=window.filter(x=>x.active&&x.db>x.limit);
  const close=above.filter(x=>x.db>=Math.max(overlap?-28:-36,x.limit+3));
  return {overlap,weak:above.length<3,strong:close.length>=4};
 }
 // Native microphone fallback without a running Web Audio gate.
 const history=samples.filter(x=>x.t<start&&x.t>start-4000).map(x=>x.db).sort((a,b)=>a-b);
 const floor=history.length>=15?history[Math.floor(history.length*.2)]:-65;
 const threshold=Math.max(-36,Math.min(-28,floor+10));
 const levels=window.map(x=>x.db).sort((a,b)=>b-a);
 const speech=levels[Math.min(4,levels.length-1)];
 return {overlap,weak:speech<threshold,strong:speech>=Math.max(-28,threshold+4)};
}

export async function monitor(stream,manual,speaker=null,onWord=null){
 let local;
 const Audio=window.AudioContext||window.webkitAudioContext;
 let context,timer,processed,worker;
 const samples=[];
 const close=()=>{
  clearInterval(timer);local?.close();
  if(worker){worker.port.onmessage=null;worker.port.close();worker.disconnect()}
  processed?.stop();context?.close().catch(()=>{});samples.length=0;
 };
 if(manual)return {close,samples};
 try{
  context=new Audio({latencyHint:'interactive'});
  const keep=(db,gate)=>{
   samples.push({t:performance.now(),db,limit:gate?.limit,active:gate?.active});
   if(samples.length>800)samples.shift();
  };
  const source=context.createMediaStreamSource(stream);
  const hp=context.createBiquadFilter();
  hp.type='highpass';hp.frequency.value=145;
  source.connect(hp);

  if(context.state==='suspended')await Promise.race([context.resume(),new Promise(r=>setTimeout(r,180))]);
  // Render on the audio thread so drawing the character or a quiz cannot
  // delay the opening edge of a quiet syllable. Older WebKit falls back to
  // the same detector driving native Web Audio nodes.
  if(context.state==='running'&&context.audioWorklet&&window.AudioWorkletNode){
   try{
    await context.audioWorklet.addModule(new URL('./mic-front.js',import.meta.url));
    worker=new window.AudioWorkletNode(context,'talky-input',{channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]});
    const out=context.createMediaStreamDestination();
    out.channelCount=1;
    local=onWord&&shortSpeech(onWord);
    worker.port.onmessage=({data})=>{
     keep(data.db,data);
     local?.frame(data,performance.now());
    };
    let filtered=true;
    worker.onprocessorerror=()=>{
     if(!filtered)return;
     filtered=false;
     local?.close();local=null;hp.disconnect();worker.disconnect();hp.connect(out);
     // Disable adaptive evidence once audio processing has failed.
     samples.length=0;clearInterval(timer);
    };
    hp.connect(worker);worker.connect(out);
    processed=out.stream.getAudioTracks()[0];
    if(speaker)timer=setInterval(()=>worker.port.postMessage(speaker.level()),20);
    return {close,samples,processed,get filtered(){return filtered},get waiting(){return local?.waiting},playing(active){
     if(filtered)worker.port.postMessage(active);
     local?.reset();
    }};
   }catch{hp.disconnect();worker?.disconnect();worker?.port.close();worker=null}
  }
  const meter=context.createAnalyser();
  meter.fftSize=1024;hp.connect(meter);
  const wave=new Float32Array(meter.fftSize);
  // Keep the native RTC track on browsers where Web Audio cannot start.
  // The short delay preserves consonants while the gate detects an onset.
  const gate=speaker?playbackGate():null;
  const adapt=roomGate();
  let volume;
  if(context.state==='running'){
   const delay=context.createDelay(.1);
   delay.delayTime.value=.09;
   volume=context.createGain();
   volume.gain.value=0;
   const out=context.createMediaStreamDestination();
   out.channelCount=1;
   hp.connect(delay);delay.connect(volume);
   // Bound unexpected peaks without compressing quiet consonants.
   if(context.createWaveShaper){
    const limiter=context.createWaveShaper();
    limiter.curve=Float32Array.from({length:2049},(_,i)=>.98*Math.tanh((i-1024)/1024/.98));
    volume.connect(limiter);limiter.connect(out);
   }else volume.connect(out);
   processed=out.stream.getAudioTracks()[0];
  }
  timer=setInterval(()=>{
   if(context.state!=='running')return;
   meter.getFloatTimeDomainData(wave);
   let sum=0;
   for(const v of wave)sum+=v*v;
   const db=10*Math.log10(sum/wave.length+1e-10);

   if(volume){
    const now=context.currentTime;
    const result=adapt(now,db,gate?.(now,db,speaker.level()));
    keep(db,result);
    volume.gain.setTargetAtTime(result.open?result.gain:0,now,result.open ? .005 : .022);
   }else keep(db);
  },20);
 }catch{close();processed=null}
 return {close,samples,processed};
}

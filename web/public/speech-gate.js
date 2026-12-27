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
 const probs=logprobs?.map(x=>x.logprob).filter(Number.isFinite);
 if(probs?.length&&probs.reduce((a,b)=>a+b,0)/probs.length<-.85)return 'unclear';
 if(signal?.weak)return 'distant';
 if(signal?.overlap){
  const said=normal(echo);
  if(!signal.strong||words.length>=3&&said.includes(words)||said.length>=4&&words.includes(said))return 'echo';
 }
 return null;
}

// Sample microphone power independently of the RTC stream. Use the quieter
// portion of recent history and require sustained speech above that floor.
export function assess(samples,start,end,overlap){
 const window=samples.filter(x=>x.t>=start&&x.t<=end);
 if(window.length<4)return {overlap,strong:false,weak:false};
 const history=samples.filter(x=>x.t<start&&x.t>start-4000).map(x=>x.db).sort((a,b)=>a-b);
 const floor=history.length>=15?history[Math.floor(history.length*.2)]:-65;
 const threshold=Math.max(-36,Math.min(-28,floor+10));
 const levels=window.map(x=>x.db).sort((a,b)=>b-a);
 const speech=levels[Math.min(4,levels.length-1)];
 return {overlap,weak:speech<threshold,strong:speech>=Math.max(-28,threshold+4)};
}

export async function monitor(stream,manual,speaker=null){
 const Audio=window.AudioContext||window.webkitAudioContext;
 let context,timer,processed;
 const samples=[];
 const close=()=>{clearInterval(timer);processed?.stop();context?.close().catch(()=>{});samples.length=0};
 if(manual)return {close,samples};
 try{
  context=new Audio({latencyHint:'interactive'});
  const source=context.createMediaStreamSource(stream);
  const hp=context.createBiquadFilter();
  hp.type='highpass';hp.frequency.value=105;
  const meter=context.createAnalyser();
  meter.fftSize=1024;
  source.connect(hp);hp.connect(meter);
  const wave=new Float32Array(meter.fftSize);
  if(context.state==='suspended')await Promise.race([context.resume(),new Promise(r=>setTimeout(r,180))]);
  // Keep the native RTC track on browsers where Web Audio cannot start.
  // The short delay preserves consonants while the gate detects an onset.
  const gate=speaker?playbackGate():null;
  let volume,until=0;
  if(context.state==='running'){
   const delay=context.createDelay(.1);
   delay.delayTime.value=.065;
   volume=context.createGain();
   volume.gain.value=0;
   const out=context.createMediaStreamDestination();
   out.channelCount=1;
   hp.connect(delay);delay.connect(volume);volume.connect(out);
   processed=out.stream.getAudioTracks()[0];
  }
  timer=setInterval(()=>{
   if(context.state!=='running')return;
   meter.getFloatTimeDomainData(wave);
   let sum=0;
   for(const v of wave)sum+=v*v;
   const db=10*Math.log10(sum/wave.length+1e-10);
   samples.push({t:performance.now(),db});
   if(volume){
    const now=context.currentTime;
    if(gate){
     const result=gate(now,db,speaker.level());
     if(result.open)until=now+(result.shield ? .09 : .32);
     else if(result.shield)until=Math.min(until,now+.025);
    }else if(db>-39)until=now+.32;
    const open=now<until;
    volume.gain.setTargetAtTime(open?1:0,now,open ? .004 : .025);
   }
   if(samples.length>800)samples.shift();
  },20);
 }catch{close();processed=null}
 return {close,samples,processed};
}

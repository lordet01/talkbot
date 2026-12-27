import {spectrum} from './speech-bands.js';
import {playbackGate} from './phone-audio.js';

// A rolling noise estimate from the unamplified mic, independent of RTC.
// 20 ms ticks. Keep levels only. No audio recordings or per-frame sorting.
export function roomGate(){
 const history=new Uint8Array(160),bins=new Uint16Array(101);
 let strong=0,pos=0,count=0,floor=-60,mask=0,until=0,peak=-100;
 return (now,db,playback)=>{
  const shield=!!playback?.shield;
  // Do not learn the device speaker as room noise.
  if(!shield){
   const slot=Math.max(0,Math.min(100,Math.round(db+100)));
   if(count===history.length)bins[history[pos]]--;else count++;
   bins[slot]++;history[pos]=slot;pos=(pos+1)%history.length;
   if(count>=12&&pos%4===0){
    let left=Math.ceil(count*.42),bin=0;
    while(bin<100&&(left-=bins[bin])>0)bin++;
    // Sustained vowels should not close the gate on the next syllable.
    const raw=bin-100;
    floor=count<=16?raw:Math.max(floor-3,Math.min(floor+(now<until ? .45 : 2),raw));
   }
  }
  const limit=count<12?-23:Math.max(-45,Math.min(-12,floor+7));
  const allowed=!shield||playback.open;
  // In a busy room a brief rise in background speech can look like a
  // second speaker. Require a clear onset or a sustained quieter vowel.
  // The 140 ms look-behind keeps its attack. Use the normal threshold
  // immediately inside a word and leave the echo/barge-in test alone.
  const busy=count>=12&&floor>-49&&!shield&&now>=until;
  strong=((strong<<1)|Number(allowed&&db>limit+3.5))&7;
  mask=((mask<<1)|Number(allowed&&db>limit+(busy?1.2:0)))&15;
  const recent=mask&7;
  const active=allowed&&(recent===3||recent>=5)&&(!busy||strong!==0||mask===15);
  if(active)until=now+(shield ? .12 : .34);
  if(!allowed){until=0;mask=strong=0}
  peak=Math.max(db,peak-.45);
  // Bring up quiet syllables only after detection. Raw dB and echo tests
  // remain unchanged by this gain. Do not boost while the speaker is loud.
  const gain=shield?1:10**(Math.min(11,Math.max(0,-17-peak))/20);
  return {open:allowed&&now<until,limit,active,gain};
 };
}

// In-memory delay is overwritten continuously. The main thread receives
// levels and short-lived spectral energies, never a recording or PCM.
export class VoiceFrames{
 constructor(rate,report,analyse=false){
  this.analyse=analyse&&rate>=12000?spectrum(rate):null;
  this.report=report;
  this.adapt=roomGate();
  this.shield=playbackGate();
  this.delay=new Float32Array(Math.round(rate*.14));
  this.interval=Math.round(rate*.02);
  this.attack=1-Math.exp(-1/(rate*.004));
  this.release=1-Math.exp(-1/(rate*.022));
  this.at=this.count=this.power=this.gain=this.target=this.frames=0;
  this.speaker=-100;
  // Emphasise consonants in the transmitted signal. A broad 1.8 kHz
  // peak leaves low voices and high-frequency clatter close to unity.
  // Keep the meter, echo gate and local recognizer on the original signal.
  const w=2*Math.PI*1800/rate,A=10**(5/40),alpha=Math.sin(w)/(2*.78);
  const norm=1/(1+alpha/A);
  this.b0=(1+alpha*A)*norm;
  this.b1=-2*Math.cos(w)*norm;
  this.b2=(1-alpha*A)*norm;
  this.a2=(1-alpha/A)*norm;
  this.z1=this.z2=0;
 }
 render(input,output){
  for(let i=0;i<output.length;i++){
   const sample=input?.[i]||0;
   const bands=this.analyse?.(sample);
   const past=this.delay[this.at];
   this.delay[this.at]=sample;
   if(++this.at===this.delay.length)this.at=0;
   this.power+=sample*sample;
   if(++this.count===this.interval){
    const db=10*Math.log10(this.power/this.count+1e-10);
    const now=++this.frames*.02;
    const shield=this.shield(now,db,this.speaker);
    // The far end can also hear a nearby cafe table while the tutor
    // speaks. Keep barge-in for close voices, without opening for a clink.
    const g=this.adapt(now,db,this.playing?{shield:true,open:shield.open&&db>-31}:shield);
    this.target=g.open?g.gain:0;
    this.report({db,limit:g.limit,active:g.active,...(bands&&!this.playing?{bands}:{})});
    this.count=this.power=0;
   }
   this.gain+=(this.target-this.gain)*(this.target>this.gain?this.attack:this.release);
   const emphasized=this.b0*past+this.z1;
   this.z1=this.b1*(past-emphasized)+this.z2;
   this.z2=this.b2*past-this.a2*emphasized;
   const v=emphasized*this.gain;
   output[i]=Math.abs(v)<=.7?v:Math.sign(v)*(.7+.28*Math.tanh((Math.abs(v)-.7)/.28));
  }
 }
}
if(typeof registerProcessor==='function'){
 registerProcessor('talky-input',class extends AudioWorkletProcessor{
  constructor(){
   super();
   this.frames=new VoiceFrames(sampleRate,data=>this.port.postMessage(data),true);
   this.port.onmessage=({data})=>{
    if(typeof data==='boolean')this.frames.playing=data;
    else this.frames.speaker=data;
   };
  }
  process(inputs,outputs){
   this.frames.render(inputs[0]?.[0],outputs[0][0]);
   return true;
  }
 });
}

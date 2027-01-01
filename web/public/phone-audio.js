// On Android a platform echo canceller can put *all* Chrome output on
// the call-volume stream. Select the capture path before opening the mic.
export function androidMedia(device=navigator){
 return device.userAgentData?.platform==='Android'||/Android/i.test(device.userAgent||'');
}
export async function microphone(devices,media){
 const normal={echoCancellation:true,noiseSuppression:true,autoGainControl:false,channelCount:1};
 if(media){
  try{
   // Chromium keeps software noise suppression available without Android's
   // voice-call effects. Do not disable the high-pass filter or speech gate.
   const stream=await devices.getUserMedia({audio:{...normal,echoCancellation:{exact:false}}});
   return {stream,media:stream.getAudioTracks()[0].getSettings?.()?.echoCancellation!==true};
  }catch(error){
   // Do not retry a denial or a missing/busy microphone.
   if(error.name!=='OverconstrainedError')throw error;
  }
 }
 return {stream:await devices.getUserMedia({audio:normal}),media:false};
}

// Nearly +6 dB for quiet speech. Round off peaks continuously instead of
// clipping loud syllables. No look-ahead, time stretching or pitch change.
export function speechCurve(){
 const curve=new Float32Array(4097);
 for(let i=0;i<curve.length;i++){
  const x=i/2048-1;
  // Keep ordinary vowels linear. Soften just the loud peaks.
  const level=2*Math.abs(x);
  curve[i]=Math.sign(x)*(level<=.5?level:.5+.429*Math.tanh((level-.5)/.429));
 }
 return curve;
}
export function speechBus(context){
 const shape=context.createWaveShaper();
 shape.curve=speechCurve();
 shape.connect(context.destination);
 return shape;
}

// A media element can only have one source node. Reuse this output graph for
// books across sessions, but never keep a microphone or RTC track in it.
let bookBus;
export function speakerSession(player){
 let bus=bookBus;
 if(!bus){
  const Audio=window.AudioContext||window.webkitAudioContext;
  let context;
  try{
   context=new Audio({latencyHint:'interactive'});
   const shape=speechBus(context);
   const meter=context.createAnalyser();
   meter.fftSize=1024;
   shape.connect(meter);
   bus={context,shape,meter,wave:new Float32Array(meter.fftSize)};
  }catch{
   context?.close().catch(()=>{});
   return null;
  }
 }
 const {context,shape,meter,wave}=bus;
 const resume=()=>{if(context.state==='suspended')context.resume().catch(()=>{})};
 const pause=()=>{if(!bus.active&&bus.player?.paused)context.suspend().catch(()=>{})};
 let source,element,closed=false;
 bus.active=true;
 resume();
 function route(){
  if(closed||!element)return;
  // Only one audible route. If Web Audio becomes unavailable, let the
  // regular audio element play the stream directly.
  element.muted=!!source&&context.state==='running';
 }
 function attach(audio,stream){
  if(closed)return;
  if(element)element.muted=false;
  element=audio;
  source?.disconnect();source=null;
  try{
   const next=context.createMediaStreamSource(stream);
   next.connect(shape);
   source=next;
  }catch{/* direct playback still works */}
  route();
  if(player&&!bus.player&&context.state==='running'){
   try{
    bus.book=context.createMediaElementSource(player);
    bus.player=player;bookBus=bus;
    player.addEventListener('play',resume);
    player.addEventListener('pause',pause);
   }catch{/* native file playback */}
  }
  if(bus.book){bus.book.disconnect();bus.book.connect(shape)}
 }
 context.addEventListener('statechange',route);
 function level(){
  if(closed||context.state!=='running')return -100;
  meter.getFloatTimeDomainData(wave);
  let power=0;
  for(const x of wave)power+=x*x;
  return 10*Math.log10(power/wave.length+1e-10);
 }
 function close(){
  if(closed)return;
  closed=true;bus.active=false;
  context.removeEventListener('statechange',route);
  source?.disconnect();source=element=null;
  if(bus.book){
   bus.book.disconnect();bus.book.connect(context.destination);
   pause();
  }else context.close().catch(()=>{});
 }
 return {attach,level,close};
}

// A short window covers speaker-to-microphone delay and reverberation.
// Suppress quieter playback leakage while leaving louder near speech open.
export function playbackGate(){
 const recent=[];
 return (now,db,out)=>{
  recent.push({now,out});
  while(recent.length&&recent[0].now<now-.16)recent.shift();
  const peak=recent.reduce((p,x)=>Math.max(p,x.out),-100);
  const shield=peak>-35;
  const threshold=shield?Math.min(-23,Math.max(-37,peak-10)):-39;
  return {open:db>threshold,shield};
 };
}

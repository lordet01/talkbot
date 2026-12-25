'use strict';
// One utterance at a time. Convert to mono PCM on-device, then release all buffers.
const Mic=(()=>{
 let ctx,stream,source,processor,silence,epoch=0,enabled=false,waiting=false;
 function reset(){
  waiting=false;
  if(processor)processor.onaudioprocess=null;
 }
 function stop(){
  epoch++;enabled=false;reset();
  for(const n of [source,processor,silence])if(n)n.disconnect();
  if(stream)stream.getTracks().forEach(t=>t.stop());
  if(ctx)ctx.close().catch(()=>{});
  source=processor=stream=ctx=silence=null;
 }
 async function start(){
  stop();
  const ticket=epoch,AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx||!navigator.mediaDevices?.getUserMedia)throw Error('unsupported');
  try{
   ctx=new AudioCtx();
   await ctx.resume();
   if(ticket!==epoch)return false;
   const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
   if(ticket!==epoch||document.hidden){input.getTracks().forEach(t=>t.stop());return false}
   stream=input;
   source=ctx.createMediaStreamSource(stream);
   processor=ctx.createScriptProcessor(2048,1,1);
   silence=ctx.createGain();silence.gain.value=0;
   source.connect(processor);processor.connect(silence);silence.connect(ctx.destination);
   input.getTracks()[0].onended=()=>{if(ticket===epoch){stop();window.dispatchEvent(new Event('mic-off'))}};
   enabled=true;return true;
  }catch(e){if(ticket===epoch)stop();throw e}
 }
 function listen(onPhrase,onIdle){
  if(!enabled||waiting)return;
  waiting=true;
  const rate=ctx.sampleRate,step=2048/rate;
  let frames=[],voiced=0,gap=0,elapsed=0,speech=0;
  processor.onaudioprocess=e=>{
    const frame=e.inputBuffer.getChannelData(0).slice();
    let sum=0;
    for(let i=0;i<frame.length;i++)sum+=frame[i]*frame[i];
    const loud=Math.sqrt(sum/frame.length)>.017;
    frames.push(frame);elapsed+=step;
    if(loud){voiced+=step;gap=0}else{gap+=step}
    if(!speech){
      if(voiced>.075)speech=step;
      else{
       if(gap>.12)voiced=0;
       if(frames.length*step>.42)frames.shift();
       if(elapsed>25){stop();onIdle()}
       return;
      }
    }
    speech+=step;
    if(gap<.64&&speech<10.8)return;
    reset();
    const ratio=rate/16000;
    const pcm=new Int16Array(Math.min(192000,Math.floor(frames.length*2048/ratio)));
    for(let i=0;i<pcm.length;i++){
     const start=Math.floor(i*ratio),end=Math.max(start+1,Math.floor((i+1)*ratio));
     let v=0;
     for(let p=start;p<end;p++)v+=frames[Math.floor(p/2048)][p%2048];
     pcm[i]=Math.round(Math.max(-1,Math.min(1,v/(end-start)))*32767);
    }
    frames=[];onPhrase(pcm);
  };
 }
 return {start,stop,listen,pause:reset,get active(){return enabled},get listening(){return waiting}};
})();

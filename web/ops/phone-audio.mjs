// Real Chromium media APIs, a loopback WebRTC peer, a synthetic microphone,
// and a checked Talky recording. No accounts, external calls or room audio.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeApp} from '../server.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const published=process.argv.includes('--published');
const origin=published?'https://talkyday.xyz':'http://127.0.0.1:34962';
const app=published?null:makeApp({env:{PUBLIC_ORIGIN:origin}}).listen(34962,'127.0.0.1');
if(app)await once(app,'listening');
const browser=await chromium.launch({channel:'chrome',headless:true,
 args:['--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
 const page=await browser.newPage({userAgent:'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 Chrome/138.0.0.0 Mobile Safari/537.36'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin||req.method()!=='GET')return route.abort();
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<button>Start</button><audio id="book"></audio>'});
  return route.continue();
 });
 await page.goto(origin);
 await page.click('button');
 const result=await page.evaluate(async()=>{
  const {Mic}=await import('/mic.js');
  const {speechBus}=await import('/phone-audio.js');
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  const settings=[],tracks=[];
  navigator.mediaDevices.getUserMedia=async options=>{
   const mic=await original(options);
   const track=mic.getAudioTracks()[0];
   settings.push(track.getSettings().echoCancellation);
   tracks.push(track);return mic;
  };
  const Peer=RTCPeerConnection;
  const book=document.querySelector('#book');
  const ctx=new AudioContext();
  await ctx.resume();
  const bytes=await (await fetch('/story-audio/talky-0.m4a')).arrayBuffer();
  const clip=await ctx.decodeAudioData(bytes);
  const offline=new OfflineAudioContext(1,clip.length,clip.sampleRate);
  const player=offline.createBufferSource();
  player.buffer=clip;player.connect(speechBus(offline));player.start();
  const processed=await offline.startRendering();
  const rms=data=>10*Math.log10(data.reduce((s,v)=>s+v*v,0)/data.length);
  const gain=rms(processed.getChannelData(0))-rms(clip.getChannelData(0));
  const peak=processed.getChannelData(0).reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  let reference,closed=[];
  const newShape=AudioContext.prototype.createWaveShaper;
  AudioContext.prototype.createWaveShaper=function(){
   const shape=newShape.call(this);
   reference=this.createAnalyser();
   shape.connect(reference);
   return shape;
  };
  const until=async test=>{
   for(let i=0;i<200;i++){if(test())return;await sleep(40)}
   throw Error('Audio timeout '+test+' '+JSON.stringify(closed));
  };
  const wave=new Float32Array(2048);
  const audible=()=>{reference.getFloatTimeDomainData(wave);return rms(wave)>-40};
  const played=[];
  for(const media of [true,true,false]){
   const incoming=new Peer();
   let client;
   window.RTCPeerConnection=class extends Peer{
    constructor(){
     super();client=this;
     const pending=[];
     this.onicecandidate=({candidate})=>{
      if(!candidate)return;
      if(incoming.remoteDescription)incoming.addIceCandidate(candidate);
      else pending.push(candidate);
     };
     incoming.onsignalingstatechange=()=>{
      if(incoming.remoteDescription)while(pending.length)incoming.addIceCandidate(pending.shift());
     };
    }
   };
   const dest=ctx.createMediaStreamDestination();
   incoming.addTrack(dest.stream.getAudioTracks()[0],dest.stream);
   const api=async(path,{sdp})=>{
    if(path!=='realtime')return {};
    await incoming.setRemoteDescription({type:'offer',sdp});
    await incoming.setLocalDescription(await incoming.createAnswer());
    await until(()=>incoming.iceGatheringState==='complete');
    return {id:'local',sdp:incoming.localDescription.sdp};
   };
   await Mic.start(api,e=>{if(e.type==='closed')closed.push(e.reason)},false,5,media,book);
   await until(()=>Mic.listening);
   const remote=document.querySelector('audio:not(#book)');
   const talk=ctx.createBufferSource();
   talk.buffer=clip;talk.connect(dest);talk.start();
   if(media)await until(audible);
   played.push({muted:remote.muted,playing:!remote.paused,connected:client.connectionState});
   talk.stop();
   await sleep(450);
   book.src='/story-audio/talky-0.m4a';
   await book.play();
   if(media)await until(audible);
   book.pause();
   Mic.stop();incoming.close();dest.stream.getTracks().forEach(t=>t.stop());
   if(document.querySelector('audio:not(#book)'))throw Error('leaked player');
  }
  await ctx.close();
  return {gain,peak,settings,played,closed,stopped:tracks.every(t=>t.readyState==='ended')};
 });
 console.log(origin,result);
 assert.deepEqual(result.settings,[false,false,true]);
 assert.ok(result.gain>4.5&&result.gain<=6.1&&result.peak<.94);
 assert.deepEqual(result.played.map(x=>x.muted),[true,true,false]);
 assert.ok(result.played.every(x=>x.playing&&x.connected==='connected'));
 assert.ok(result.stopped);
 assert.deepEqual(result.closed,[]);
 assert.deepEqual(errors,[]);
}finally{await browser.close();app?.close()}

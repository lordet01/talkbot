import test from 'node:test';
import assert from 'node:assert/strict';
import {androidMedia,microphone,playbackGate,speakerSession,speechCurve} from '../public/phone-audio.js';

test('Android avoids the platform AEC at first capture. Other devices keep their native processing',async()=>{
 const stream={getAudioTracks:()=>[{getSettings:()=>({echoCancellation:false})}]};
 const called=[];
 const devices={async getUserMedia({audio}){called.push(audio);return stream}};
 for(const device of [{userAgent:'Mozilla/5.0 (Linux; Android 10; K) Chrome/145.0.0.0 Mobile Safari'},
    {userAgentData:{platform:'Android'},userAgent:'Desktop site'}]){
  const result=await microphone(devices,androidMedia(device));
  assert.equal(result.media,true);
  assert.deepEqual(called.at(-1),{echoCancellation:{exact:false},noiseSuppression:true,autoGainControl:false,channelCount:1});
 }
 for(const device of [{userAgent:'iPhone Safari'},{userAgentData:{platform:'macOS'}},{}]){
  assert.equal((await microphone(devices,androidMedia(device))).media,false);
  assert.equal(called.at(-1).echoCancellation,true);
 }
 assert.equal(called.length,5);
});

test('only an unsupported constraint falls back, never a denied or busy microphone',async()=>{
 let n=0;
 const devices={async getUserMedia(){
  if(++n===1)throw new DOMException('unsupported','OverconstrainedError');
  return {};
 }};
 assert.equal((await microphone(devices,true)).media,false);
 assert.equal(n,2);
 for(const name of ['NotAllowedError','NotFoundError','NotReadableError']){
  let calls=0;
  await assert.rejects(microphone({async getUserMedia(){calls++;throw new DOMException('device',name)}},true),{name});
  assert.equal(calls,1);
 }
});

test('quiet syllables get close to 6 dB of gain with bounded, symmetric peaks',()=>{
 const curve=speechCurve();
 assert.equal(curve[2048],0);
 for(let i=-512;i<=512;i++)assert.equal(curve[2048+i],i/1024);
 assert.ok(curve[2176]*16>1.95&&curve[2176]*16<=2);
 for(let i=1;i<curve.length;i++){
  assert.ok(curve[i]>=curve[i-1]&&Math.abs(curve[i])<.93);
  assert.equal(curve[i]+curve[curve.length-i-1],0);
 }
});

test('playback raises the gate only during loud output and its tail, and keeps close interruptions',()=>{
 const gate=playbackGate();
 assert.equal(gate(0,-34,-100).open,true);
 assert.equal(gate(.1,-34,-15).open,false);
 assert.equal(gate(.16,-30,-90).open,false);
 assert.equal(gate(.19,-17,-15).open,true);
 assert.equal(gate(.36,-34,-100).open,true);
 assert.equal(gate(.38,-47,-100).open,false);
});

test('only one audible route during suspend, recovery, fallback and replacement, no live tracks on stop',t=>{
 const original=globalThis.window;
 t.after(()=>{if(original===undefined)delete globalThis.window;else globalThis.window=original});
 let ctx,connections=0;
 globalThis.window={AudioContext:class extends EventTarget{
  constructor(){super();ctx=this}
  state='running';destination={};
  createWaveShaper(){return {connect(){}}}
  createAnalyser(){return {getFloatTimeDomainData(wave){wave.fill(.1)}}}
  createMediaStreamSource(stream){
   if(!stream)throw Error('unsupported');
   return {connect(){connections++},disconnect(){connections--}};
  }
  async close(){this.state='closed'}
 }};
 const output=speakerSession(),element={};
 output.attach(element,{});
 assert.equal(element.muted,true);assert.equal(connections,1);
 assert.ok(Math.abs(output.level()+20)<.01);
 ctx.state='suspended';ctx.dispatchEvent(new Event('statechange'));
 assert.equal(element.muted,false);assert.equal(output.level(),-100);
 ctx.state='running';ctx.dispatchEvent(new Event('statechange'));
 assert.equal(element.muted,true);
 output.attach(element,null);
 assert.equal(element.muted,false);assert.equal(connections,0);
 output.attach(element,{});
 output.close();output.close();
 assert.equal(connections,0);assert.equal(ctx.state,'closed');
 globalThis.window={};
 assert.equal(speakerSession(),null);
});

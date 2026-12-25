import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assess,foreignScript,rejectReason} from '../public/speech-gate.js';
import {Mic} from '../public/mic.js';
import {arithmetic} from '../public/arithmetic.js';

test('unrelated scripts and low confidence never become a command or caption',()=>{
 for(const transcript of ['อะไรครับ','مرحباً','안녕 สวัสดี','Привет','...','시청해 주셔서 감사합니다','Thank you for watching']){
  assert.ok(rejectReason({transcript}),transcript);
 }
 for(const transcript of ['네','No!','두 번째','1','2번','hello 기차','チーズ','我想吃草莓。']){
  assert.equal(rejectReason({transcript}),null,transcript);
 }
 assert.equal(foreignScript('OK عربى'),true);
 assert.equal(rejectReason({transcript:'squirrel',logprobs:[{logprob:-2.5}]}),'unclear');
});

test('a click or distant dialogue is ignored, a close answer survives moderate background noise',()=>{
 const samples=Array.from({length:200},(_,i)=>({t:i*20,db:i===157?-15:-46}));
 assert.equal(assess(samples,3000,3999,false).weak,true);
 for(let i=158;i<166;i++)samples[i].db=-25;
 const signal=assess(samples,3000,3999,true);
 assert.equal(signal.weak,false);
 assert.equal(rejectReason({transcript:'Strawberry!'},signal,'A strawberry?'),'echo');
 assert.equal(rejectReason({transcript:'다른 문제'},signal,'A strawberry?'),null);
 assert.equal(rejectReason({transcript:'yes'},assess([],0,500,true)),'echo');
});

test('RTC events drop out-of-order noise and duplicates before dispatch and do not interrupt playback',async t=>{
 const sent=[],captions=[],attention=[];
 const dc={readyState:'open',close(){},send:s=>sent.push(JSON.parse(s))};
 const track={stop(){}};
 const originals=new Map();
 function stub(k,value){
  originals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
  Object.defineProperty(globalThis,k,{configurable:true,value});
 }
 t.after(()=>{
  Mic.stop();
  for(const [k,d] of originals)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
 });
 stub('window',globalThis);
 stub('document',{body:{append(){}},createElement:()=>({remove(){},pause(){},setAttribute(){}})});
 stub('navigator',{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}});
 stub('RTCPeerConnection',class {
  addTrack(){}
  createDataChannel(){return dc}
  async createOffer(){return {sdp:'offer'}}
  async setLocalDescription(){}
  async setRemoteDescription(){dc.onopen()}
  close(){}
 });
 await Mic.start(async()=>({id:'fixture',sdp:'answer'}),e=>{
  if(e.type==='attention'){attention.push(e.active);return}
  if(arithmetic(e.transcript)){
   Mic.localAnswer(e.itemIds,false);
   Mic.muteForReading(true);assert.equal(track.enabled,false);
   Mic.muteForReading(false);assert.equal(track.enabled,true);
   return;
  }
  if(e.transcript){captions.push(e.transcript);Mic.reply()}
 });
 const emit=(type,item_id,transcript)=>dc.onmessage({data:JSON.stringify({type,item_id,transcript})});
 function hear(id){
  emit('input_audio_buffer.speech_started',id);
  emit('input_audio_buffer.speech_stopped',id);
 }
 const complete=(id,text)=>emit('conversation.item.input_audio_transcription.completed',id,text);
 const settle=()=>new Promise(resolve=>setTimeout(resolve,145));
 hear('math');complete('math','사 더하기 칠');
 await settle();
 assert.deepEqual(attention,[]);
 assert.deepEqual(sent.splice(0),[{type:'conversation.item.delete',item_id:'math'}]);
 emit('input_audio_buffer.speech_started','a');
 await settle();
 assert.deepEqual(attention,[true]);
 emit('input_audio_buffer.speech_stopped','a');
 assert.deepEqual(attention,[true,false]);
 hear('b');
 complete('a','기차 타고 싶어');
 assert.equal(sent.length,0);
 complete('b','อะไรครับ');
 complete('a','기차 타고 싶어');
 assert.equal(sent.length,2);
 assert.deepEqual(sent[0],{type:'conversation.item.delete',item_id:'b'});
 assert.equal(sent[1].type,'response.create');
 emit('response.created');
 emit('output_audio_buffer.started');
 emit('input_audio_buffer.speech_started','c');
 await settle();
 assert.deepEqual(attention,[true,false]);
 emit('input_audio_buffer.speech_stopped','c');complete('c','a train');
 hear('d');emit('conversation.item.input_audio_transcription.failed','d');
 assert.deepEqual(captions,['기차 타고 싶어']);
 assert.deepEqual(sent.slice(2).map(e=>e.type),['conversation.item.delete','conversation.item.delete']);
 emit('response.output_audio_transcript.done','e','مرحبا');
 assert.deepEqual(captions,['기차 타고 싶어']);
 assert.equal(sent.at(-1).type,'output_audio_buffer.clear');
 emit('output_audio_buffer.stopped');
 await new Promise(resolve=>setTimeout(resolve,430));
 emit('input_audio_buffer.speech_started','end');
 await settle();
 Mic.stop();
 assert.deepEqual(attention,[true,false,true,false]);
});

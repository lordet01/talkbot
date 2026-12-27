import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {blinkAt,measure,pack,sample} from '../public/articulation.js';
import {clips} from '../public/poses.js';
import {remoteMeter} from '../public/face.js';
import {friendMedia} from '../public/friends.js';

test('character artwork and voice clips use the current release when deployed',t=>{
 assert.equal(friendMedia('Picnic.png'),'/media/Picnic.png');
 const saved=globalThis.document;
 t.after(()=>{if(saved)globalThis.document=saved;else delete globalThis.document});
 globalThis.document={querySelector:key=>key==='meta[name="talkyday-release"]'?{content:'vNew'}:null};
 assert.equal(friendMedia('Picnic.png'),'/media/Picnic.png?v=vNew');
 assert.equal(friendMedia('dino-0.m4a'),'/media/dino-0.m4a?v=vNew');
});

test('lids meet briefly and ease open more slowly than they close',()=>{
 assert.deepEqual([-.1,0,.38,.45,.51,1,1.1].map(blinkAt),[0,0,1,1,1,0,0]);
 assert.ok(blinkAt(.23)>blinkAt(1-.23));
 for(let i=0;i<=100;i++)assert.ok(blinkAt(i/100)>=0&&blinkAt(i/100)<=1);
});

test('silence, loudness, vowel colour and hiss produce different gestures',()=>{
 for(const hz of [12000,44100,48000]){
  const tone=(frequency,a)=>measure(Float32Array.from({length:1024},(_,i)=>a*Math.sin(2*Math.PI*frequency*i/hz)),hz);
  assert.equal(tone(340,.001)[0],0);
  assert.ok(tone(340,.02)[0]<tone(340,.18)[0]);
  assert.ok(tone(320,.15)[1]<tone(1100,.15)[1]);
  assert.ok(tone(4000,.15)[0]<tone(320,.15)[0]);
 }
});

test('every shipped voice clip has an envelope driven by the playback clock',()=>{
 const media=readdirSync(new URL('../../sites/talkbot-mini/dist/media/',import.meta.url));
 assert.deepEqual(media.filter(x=>x.endsWith('.m4a')).map(x=>x.slice(0,-4)).sort(),Object.keys(clips).sort());
 for(const encoded of Object.values(clips)){
  const track=Buffer.from(encoded,'base64');
  assert.ok(track.some(x=>x>>3));
  assert.equal(sample(track,track.length/30+.1)[0],0);
 }
 const track=[pack([0,-1]),pack([1,1])];
 assert.deepEqual(sample(track,1/60),[.5,0]);
 assert.deepEqual(sample(track,1/30),[1,1]);
});

test('the remote analyser never connects to the speaker and releases its graph',t=>{
 const original=globalThis.window;
 t.after(()=>{if(original===undefined)delete globalThis.window;else globalThis.window=original});
 const events=[],remote={};
 const meter={getFloatTimeDomainData(w){w.fill(.085)}};
 globalThis.window={AudioContext:class{
  state='running';sampleRate=48000;
  createMediaStreamSource(s){
   events.push(s);
   return {connect:n=>events.push(n),disconnect:()=>events.push('disconnect')};
  }
  createAnalyser(){return meter}
  async close(){events.push('closed')}
 }};
 const mouth=remoteMeter();
 mouth.warm();mouth.attach(remote);
 assert.ok(mouth.level()[0]>.2);
 mouth.close();assert.deepEqual(events,[remote,meter,'disconnect','closed']);
 assert.equal(mouth.level()[0],0);
 globalThis.window={};
 mouth.attach(remote,{getSynchronizationSources:()=>[{timestamp:performance.now(),audioLevel:.1}]});
 assert.ok(mouth.level()[0]>0);
 mouth.close();
});

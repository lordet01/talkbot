import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cueFor,poseAt,neutral,choreography} from '../public/reactions.js';
import {createHead,mesh} from '../public/head.js';
import {TALKY} from '../public/friends.js';

test('a partial portrait with known dimensions never replaces the fallback',()=>{
 const nativeImage=globalThis.Image,nativeDocument=globalThis.document;
 try{
  const images=[];
  let contexts=0;
  const canvas={setAttribute(){},addEventListener(){},getContext(){contexts++;return null}};
  globalThis.document={createElement:()=>canvas};
  globalThis.Image=class{constructor(){this.naturalWidth=1254;this.complete=false;images.push(this)}};
  for(const index of [TALKY,0]){
   const head=createHead({children:[],prepend(){}});
   head.select(index,{});
   const image=images.at(index===TALKY?-1:-2),before=contexts;
   head.render({},0);
   assert.equal(canvas.hidden,true);
   assert.equal(contexts,before);
   image.complete=true;
   image.naturalWidth=0;
   head.render({},0);
   assert.equal(contexts,before);
   image.naturalWidth=1254;
   head.render({},0);
   assert.equal(contexts,before+1);
  }
 }finally{
  if(nativeImage===undefined)delete globalThis.Image;else globalThis.Image=nativeImage;
  if(nativeDocument===undefined)delete globalThis.document;else globalThis.document=nativeDocument;
 }
});

test('lesson outcomes and difficult topics take priority over exclamations',()=>{
 for(const value of ['우와, 다쳤어','신나지 않아','안 좋아','I am not happy','すごいけど怖い','不开心','내 이름은 최고']){
  assert.equal(cueFor(value,'Amazing!'),'care',value);
 }
 for(const action of ['hint','retry','show','calculation']){
  assert.equal(cueFor('맞아!','Well done!',action),'gentle');
 }
 assert.equal(cueFor('','Wow!','won'),'joy');
 assert.equal(cueFor('','Happy','start'),'curious');
 assert.equal(cueFor('11'),'');
 assert.equal(cueFor('네모'),'');
});

test('short conversation cues work across four lesson languages',()=>{
 for(const word of ['응!','Yes','うん','好的'])assert.equal(cueFor(word),'nod');
 for(const word of ['기뻐','Thank you','やった','生日'])assert.equal(cueFor(word),'joy');
 for(const word of ['우와','Magic','びっくり','没想到'])assert.equal(cueFor(word),'surprise');
 assert.equal(cueFor('어떻게 해?'),'curious');
 assert.equal(cueFor('a train','Wow, that’s fast!'),'surprise');
 assert.equal(cueFor('I am sad','Happy birthday!'),'care');
});

test('a nod dips twice, a laugh lifts the cheeks and surprise leans back',()=>{
 const nod=t=>poseAt('nod',t).pitch;
 assert.ok(nod(320)>nod(700)&&nod(700)>nod(580));
 assert.ok(poseAt('joy',300).squint>.9);
 assert.ok(poseAt('surprise',240).lean<0);
 for(const cue of ['joy','care','nod','curious','surprise','gentle']){
  assert.deepEqual(poseAt(cue,0),neutral());
  assert.deepEqual(poseAt(cue,1900),neutral());
 }
});

test('interruptions blend out from the visible pose and cancel listening',()=>{
 const c=choreography();
 assert.ok(!c.active(0));
 c.set('listen',1);
 const lean=c.at(800);
 assert.ok(lean.lean>0&&lean.roll>.06);
 c.set('',800);
 assert.deepEqual(c.at(800),lean);
 const fading=c.at(850);
 c.set('joy',850);
 assert.deepEqual(c.at(850),fading);
 assert.ok(c.at(1200).smile>.95);
 c.reset();
 assert.deepEqual(c.at(1201),neutral());
 assert.ok(!c.active(1201));
});

test('all six head meshes have fixed boundaries and a raised muzzle',()=>{
 for(let index=0;index<6;index++){
  const grid=mesh(index,{eyes:[[189,170,25,25],[334,165,25,25]],lip:[270,236,0,20,30]});
  for(let i=0;i<grid.length;i+=8){
   const [x,y,z,weight]=grid.subarray(i,i+4);
   assert.ok(weight>=0&&weight<=1);
   if(x===2||y===2||x===510||y===510)assert.equal(weight,0);
   if(x===256&&y===256)assert.ok(z>120&&weight>.9);
  }
 }
});

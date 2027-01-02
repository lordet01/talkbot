import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newRoom,moveRoom,plays,panelOf,colors,roomView} from '../public/playroom.js';
import {beginGame} from '../public/picnic-games.js';

const audio=JSON.parse(readFileSync(new URL('../public/story-audio/index.json',import.meta.url),'utf8'));
const move=(s,...keys)=>keys.reduce(moveRoom,s);
const draw=s=>roomView(s,(key,text)=>'<button data-do="'+key+'">'+text+'</button>',()=>'', '');
for(const [id,p] of Object.entries(plays)){
 test(id+' • playable without voice, with one related voice game and matching story takes',()=>{
  assert.equal(beginGame(p.game).id,p.game);
  const start=moveRoom(newRoom(),id);
  assert.equal(start.step,'ask');
  const miss=p.choices.find(([key])=>key!==p.answer)[0];
  const retry=moveRoom(start,miss);
  assert.equal(retry.step,'retry');
  assert.equal(retry.topic,id);
  assert.equal(panelOf(retry).title,p.hint);
  const won=moveRoom(retry,p.answer);
  assert.equal(won.step,'won');
  const dressed=move(won,'dress','green','dress','pink');
  assert.equal(dressed.step,'worn');
  assert.equal(dressed.shade,'pink');
  let story=moveRoom(dressed,'read');
  for(let i=0;i<p.pages.length;i++){
   assert.equal(story.page,i);
   assert.equal(story.shade,'pink');
   assert.match(draw(story),/park-picture pink/);
   const {clip,en,last}=panelOf(story);
   assert.equal(audio[clip].text,en);
   assert.equal(last,i===p.pages.length-1);
   if(!last){
    assert.deepEqual(move(story,'home',id),story);
    assert.deepEqual(move(story,'next','prev'),story);
    story=moveRoom(story,'next');
   }
  }
  assert.equal(moveRoom(story,'next'),story);
  assert.equal(move(story,'home',id).step,'ask');
  assert.equal(moveRoom(story,'again').page,0);
  const direct=move(newRoom(),'shelf',id);
  assert.equal(direct.step,'story');
  assert.equal(direct.page,0);
 });
}
test('temporary wardrobe choices never modify a second profile or start a call',()=>{
 const a=newRoom(),b=newRoom();
 for(const key of Object.keys(colors)){
  const changed=move(a,'dress',key,'read');
  assert.equal(changed.shade,key);
  assert.equal(b.shade,'yellow');
  assert.ok(!draw(changed).includes('data-do="start"'));
  assert.equal(moveRoom(changed,'constructor'),changed);
  assert.equal(moveRoom(changed,'__proto__'),changed);
 }
});

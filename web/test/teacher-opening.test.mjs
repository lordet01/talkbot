import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {landingLine,landingTurn,openingHint} from '../public/landing.js';
import {bounces,nextWelcome,ideaLine} from '../public/play-ideas.js';
import {playOpportunity} from '../public/touch-play.js';
import {TALKY} from '../public/friends.js';
import {pictureWords} from '../public/worksheet.js';

const openings=['안녕','안녕 토키','Hello','선생님','부끄러워','저기요','모르게써','음','응','몰라','그냥','어…','뭐 할까','오늘은 뭘 할까','우리 뭐하까','나랑 뭐 하고 놀까','머하지','뭐 할지 모르겠어','뭐 해야 될지 몰라','나 심심해','심심','심심한데 뭐해','재밌는 게 뭐가 있어','재밌는 거 해 줘','뭐 재밌는 거 없어?','어떤 주제를 이야기할까?','오늘 주제는 뭐야?','무슨 얘기할까','우리 무슨 얘기 하지?','오늘은 무슨 얘기해?','무슨 이야기 해 줄 거야','토키야 이야기해 줘','이야기 하나만 해줘','주제 하나 골라줘','너 먼저 해','선생님이 먼저 해봐요','아무거나 하자','난 아무거나 괜찮아','뭐 말해야 되지','내가 뭐 해','나 몰랑','어떻게 놀면 돼','나 뭐 하면 돼','토키가 먼저 얘기해','난 할 말이 없는데','나 좀 놀아 줘','같이 놀자','놀아주라','음 난 잘 몰라','뭐가 재밌어'];
const follow=[['응'],['몰라'],['몰라','응'],['응','잘 모르겠어'],['음','응','네'],['웅','그래','좋아']];

const scene=(stage,topic)=>({...landingLine(stage,topic),lang:1,buddy:TALKY});
for(const topic of ['', 'train','cat','dog','dinosaur','car','bunny']){
 const states=topic?['idea','demo']:['start','returning'];
 test((topic||'welcome')+' · 50 openings × 2 starting points × 6 brief response patterns',async()=>{
 for(const opening of openings)for(const stage of states)for(const replies of follow){
  const s=begin({welcome:true,turns:stage==='returning'?10:0});
  if(topic)s.reply=ideaLine(stage,topic,true);
  const tag=[topic,opening,stage,replies].join(' / ');
  let before=view(s).text,offer;
  for(let i=0;i<6&&!offer;i++){
   const input=i?replies[(i-1)%replies.length]:opening;
   let free=false;
   const result=await turn(s,input,async()=>{free=true;return {text:'넌 뭐 할래?'}});
   const {text,landing}=view(s);
   assert.ok(!free&&!result.count&&!bounces(text),tag);
   assert.notEqual(text,before,tag);
   if(!i)assert.doesNotMatch(text,/[a-z]|소풍|레벨/i,tag);
   before=text;
   offer=playOpportunity(landing,i+1,'',5);
   if(offer)assert.ok(i>=2&&offer.wait>=3200,tag);
  }
  assert.ok(offer,tag);
  if(topic&&['안녕','부끄러워','몰라','응','저기요'].includes(opening))
   assert.equal(offer.word,topic==='bunny'?'rabbit':topic,tag);
 }
});
}
test('a bundled greeting or polite request gets a concrete first move, never an unearned pass',async()=>{
 for(const input of ['안뇽 나와따','할룽','안녀엉 토키','어 토끼다','어…저…그','무슨 놀이 할 거야?','놀아죠','토키쌤 나 심시매','몰루','모르겠는데 어떡하지','아무거나 해 봐','아무거나 해도 돼','뭐할지 모르겠는데','뭐 하면 재밌을까','나 할 거 없어요','시작해 줘','뭐 알려 줄 거야','쌤이 먼저 해 주세요','오늘 뭐 하고 싶냐구','이제 뭐 해요','선생님이 정해 주세요','어떤 이야기를 나눠 볼까요?','할 얘기가 없어요','오늘 우리 무슨 이야기 할까?','토키야 오늘은 뭘 할거야','뭐해도 돼','뭐하지 우리','무슨 얘기하고 놀까','뭐 하면서 놀지','뭐해 주면 돼','주제 추천해줘','우리 놀아요','뭐할까 뭐할까','너하고 놀래','안녕 뭐 할까','선생님 안녕 오늘은 뭐해','토키야 안녕 우리 뭐 하고 놀까','아까랑 다른 놀이 해 줘','하이 토키 심심해','난 몰라 토키가 해 줘']){
  const s=begin({welcome:true});
  let model=false;
  const r=await turn(s,input,async()=>{model=true;return {text:'뭐 할까?'}});
  const line=view(s);
  assert.ok(!model&&!r.count,input);
  assert.ok(['called','meet','notice','gesture','idea'].includes(line.landing.stage),input);
  assert.doesNotMatch(line.text,/뭐 할까|뭐 하고 싶어|어떤 주제|영어로|[a-z]/i,input);
  if(/^(?:안녕 뭐|토키야 안녕 우리|선생님 안녕|하이 토키)/.test(input))
   assert.match(line.text,/안녕.*(?:칙칙|폭폭)/,input);
 }
 for(const input of ['난 안해','영어 싫다','오늘은 좀 쉴래','기다려','말하기 싫어','놀기 싫어','지금 그만할래','쉬었다 할래','그냥 들어볼래','아무것도 안 할래']){
  const s=begin({welcome:true});await turn(s,input);
  assert.ok(['rest','quiet','listeningOnly'].includes(view(s).landing.stage),input);
  assert.equal(openingHint(view(s)),undefined,input);
 }
 for(const input of [...['장난감 이야기 하자','개구리 소리 내줘'],...['엄마가 무슨 얘기할까 물어봤어','뭐 할까 영어로 어떻게 말해','왜 공룡은 커?','우리 집에 강아지 왔어','내가 먼저 할래']]){
  const result=landingTurn(scene('start','hello'),input);
  assert.notEqual(result?.line?.landing?.stage,'idea',input);
 }
 for(const [input,topic] of [['나는 공룡이 좋앙','dinosaur'],['난 자동차가 조아','car'],['기차 하고 싶어요','train']]){
  assert.equal(landingTurn(scene('start','hello'),input).line.landing.topic,topic);
 }
});
test('the extra demonstration reduces waiting only for two real replies and the same picture',()=>{
 for(const stage of ['word','played']){
  const line={stage,topic:'bunny'};
  assert.equal(playOpportunity(line,2,'',5,'rabbit').word,'rabbit');
  for(const [n,prior,age,demo] of [[1,'',5,'rabbit'],[2,'',5,'dog'],[2,'',5,''],[2,'rabbit',5,'rabbit'],[2,'',8,'rabbit'],[2,'',null,'rabbit']])
   assert.equal(playOpportunity(line,n,prior,age,demo),null);
 }
 for(const stage of ['quiet','watch','gesture','invite','sticker','stickerWord','rest'])
  assert.equal(playOpportunity({stage,topic:'bunny'},6,'',5,'rabbit'),null);
});
test('every sticker opens a specific action and a model without scoring, repeating, or switching on silence',()=>{
 for(const key of ['bunny',...pictureWords.map(card=>card.word)]){
  const line=scene('sticker',key);
  const card=pictureWords.find(c=>c.word===(key==='bunny'?'rabbit':key));
  assert.ok(line.text.includes(card.ko+' 스티커'));
  assert.doesNotMatch(line.text,/[?？]|무엇|뭐 하고/);
  assert.equal(openingHint(line),undefined);
  const help=landingTurn(line,'몰라');
  assert.ok(!help.credit&&help.line.landing.stage==='stickerHelp');
  const echo=landingTurn({...help.line,buddy:TALKY,lang:1},'응');
  assert.ok(!echo.credit&&echo.line.landing.stage==='stickerWord');
  assert.match(echo.line.text,/[a-z]/i);
  assert.equal(landingTurn(line,'싫어').line.landing.stage,'rest');
  assert.notEqual(landingTurn(line,'다른 놀이 하자').line.landing.topic,key);
 }
 for(const topic of ['unknown','__proto__','valueOf',null])assert.equal(landingLine('sticker',topic),null);
});
test('new scenes rotate through missing cards without replacing a saved interest or a new topic',()=>{
 const album=['rabbit'],start={stage:'returning'};
 assert.equal(nextWelcome(start,5,[]),null);
 assert.equal(nextWelcome(start,7,album),null);
 assert.equal(nextWelcome({stage:'interest',topic:'dog'},5,album),null);
 for(const key of ['train','dinosaur','cat','car','dog','bunny']){
  const next=nextWelcome(start,5,album);
  assert.equal(next.landing.topic,key);
  const line={...next,buddy:TALKY,lang:1};
  assert.equal(landingTurn(line,'안녕').line.landing.topic,key);
  assert.equal(landingTurn(line,'강아지가 좋아').line.landing.topic,'dog');
  assert.equal(landingTurn(line,'싫어').line.landing.stage,'rest');
  for(const stage of ['demo','played','motion','clue']){
   const active=scene(stage,key);
   assert.equal(landingTurn(active,'쉬었다 할래').line.landing.stage,'quiet');
   assert.equal(landingTurn(active,'싫어').line.landing.stage,'rest');
   assert.equal(landingTurn(active,'강아지가 좋아').line.landing.topic,'dog');
  }
  album.unshift(key);
 }
});

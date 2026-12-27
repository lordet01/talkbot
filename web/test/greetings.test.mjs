// Follow each of the five greetings through 4 transcript variants, 5 levels
// and 6 continuations. These are routing tests, not 600 recorded voices.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {begin,turn,view} from '../lesson.mjs';
import {landingLine} from '../public/landing.js';
import {guideFor} from '../public/guide.js';
import {rejectReason} from '../public/speech-gate.js';

const hooks={
 meet:['안녕~','안녕하세요!','안뇽','안녕…'],
 called:['안녕 토키~','토키야, 안녕!','안녕하세요 토키 선생님','안녕 Talky!'],
 wave:['Hello','HELLO!','헬로','Hello~'],
 hi:['Hi','HI!','하이','Hi…'],
 namedWave:['Hi talky','Hi, Talky!','하이 토키야','Hi Talkie.']
};
for(const [stage,hooksForStage] of Object.entries(hooks)){
 test(hooksForStage[0]+' starts a Korean teacher conversation in 120 scenarios',async()=>{
  let cases=0;
  for(const hook of hooksForStage)for(let level=0;level<5;level++)for(let route=0;route<6;route++){
   const s=begin({welcome:true});
   s.english={level};
   let calls=0;
   async function say(text,expect,english=false,credit=false){
    const result=await turn(s,text,async()=>{calls++;return {text:'예상 밖의 모델 응답'}});
    const line=view(s);
    assert.equal(calls,0,text);
    assert.equal(line.landing?.stage,expect,hook+' → '+text+' → '+line.text);
    assert.equal(line.text,landingLine(expect,line.landing.topic,line.buddy).text);
    assert.equal(!!result.count,credit);
    assert.equal(line.immersion,false);
    assert.match(line.text,/^[가-힣]/);
    assert.equal(/[a-z]/i.test(line.text),english);
    if(!english)assert.equal(guideFor(null,line),null);
    return line.text;
   }
   assert.equal(rejectReason({transcript:hook,logprobs:[{logprob:-.05}]},{strong:true}),null);
   const opening=await say(hook,stage==='hi'?'wave':stage);
   assert.match(opening,/^안녕.*토키 선생님/);
   switch(route){
    case 0:
     await say(['응','어','좋아','Yes!','나도 할래'][level],'gesture');
     await say(['안녕','다 했어','쫑긋','했어','안녕 토키야'][level],'offerWord');
     assert.match(await say('응','word',true),/bunny/);
     await say('Bunny!','phrase',true,true);
     break;
    case 1:
     await say('응','gesture');await say('안녕','offerWord');
     await say('영어는 싫어','rest');await say('Hi Talky','restHello');
     break;
    case 2:
     await say(hook,'again');await say('어떻게 해?','gesture');
     await say('부끄러워','watch');await say('안녕','restHello');     await say('강아지가 좋아','justPlay');     assert.match(await say('강아지는 영어로 뭐야','word',true),/dog/);
     break;
    case 3:
     await say('나는 공룡이 좋아','notice');
     await say('크앙','invite');
     assert.match(await say('네','word',true),/dinosaur/);
     break;
    case 4:
     await say('나비 좋아해','shareTerm');
     await say('팔랑팔랑','offerTerm');
     assert.match(await say('영어로 들려 줘','meaning',true),/butterfly/);
     break;
    case 5:
     await say('어떻게 해','gesture');await say('쫑긋','offerWord');
     await say('영어로 해 줘','word',true);
     await say('포니','listen',true);
     await say('버니','phrase',true,true);
   }
   cases++;
  }
  assert.equal(cases,120);
 });
}

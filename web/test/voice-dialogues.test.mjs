import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landingTurn,landingLine,tutorCommand} from '../public/landing.js';
import {TALKY} from '../public/friends.js';
import {dialogue,hooks} from '../ops/dialogues.mjs';
import {review} from '../ops/voice-dialogues.mjs';

const line=(stage='start',topic)=>({...(stage==='chat'?{landing:{stage,topic:'hello'}}:landingLine(stage,topic)),buddy:TALKY,lang:1});
const talk=(input,stage,topic,recent=[])=>landingTurn(line(stage,topic),input,null,recent.map(child=>({child})));
test('every voice scenario has a check per exchange and a long version for each personality',()=>{
 assert.equal(hooks.length,12);
 for(let id=1;id<=120;id++){
  const {name,rows}=dialogue(id);
  assert.equal(name,hooks[Math.floor((id-1)/10)][0]);
  assert.ok(rows.length>=(id%10?13:29));
  for(const cue of rows)assert.ok(cue.text&&cue.expect instanceof RegExp);
 }
 const first=dialogue(1).rows[0];
 assert.deepEqual(review(first,'안녕, 반가워!',''),[]);
 assert.ok(review(first,'Hello! 오늘은 소풍 가자.','').includes('갑작스러운 영어'));
 assert.ok(review(first,'안녕? 뭐 해?','').includes('긴 설명·연속 질문'));
 assert.ok(review(first,'안녕','안녕!').includes('같은 대사 반복'));
});
test('respond to a child’s intent before inviting a word or a different game',()=>{
 assert.equal(talk('이름이 뭐야?').line.landing.stage,'who');
 assert.equal(talk('딸기 먹고 싶어','hungry').line.landing.stage,'snack');
 assert.equal(talk('파란색이 제일 좋아','drawing','rainbow').line.landing.topic,'blue');
 assert.equal(talk('그 색은 영어로 뭐야?','favouriteColour','yellow').line.samples[0].en,'yellow');
 assert.equal(talk('회색은 영어로 뭐야?','favouriteColour','yellow').line.landing.stage,'whichColour');
 assert.equal(talk('회색','whichColour','yellow').line.samples[0].en,'gray');
 assert.equal(talk('아기 공룡 말고 기차','chat').line.landing.topic,'train');
 assert.equal(talk('천천히','english','train').line.landing.stage,'slow');
 assert.equal(talk('천천히','english','train').credit,false);
 assert.equal(talk('강아지가 좋아','rest').line.landing.stage,'justPlay');
 assert.doesNotMatch(talk('멍멍','justPlay','dog').line.text,/영어|[a-z]/i);
});
test('recall uses only the most recent explicit fact from the same speaker and subject',()=>{
 const memory=['고양이 이름은 보리야','강아지 이름은 초코야','고양이 이름은 두부야','빨간색이 좋아','노란색이 좋아','Blue'];
 const recall=text=>talk(text,'chat',undefined,memory);
 assert.equal(recall('고양이 이름이 뭐였어?').line.text,'두부라고 했지!');
 assert.equal(recall('강아지 이름이 뭐였지?').line.text,'초코라고 했지!');
 assert.match(recall('내가 무슨 색을 좋아한다고 했지?').line.text,/노란색/);
 assert.ok(recall('토끼 이름이 뭐였지?').free);
 assert.ok(talk('고양이 이름이 뭐였어?','chat').free);
 assert.ok(talk('고양이 이름이 뭐였어?','chat',undefined,[...memory,'고양이 이름은 바꿨어']).free);
 assert.equal(talk('소리를 흔들고 있어','pet','두부').line.landing.stage,'checkWag');
 assert.equal(talk('우산이 무슨 색이었지?','chat',undefined,['우산이 보라색이야','파란색이 좋아']).line.landing.topic,'purple');
 assert.equal(landingLine('pet','알려지지않은입력'),null);
 assert.equal(landingLine('favouriteColour','whale'),null);
 assert.equal(landingLine('drawing','__proto__'),null);
});

test('a destination can change, and echoing the Korean word never earns practice credit',()=>{
 const recall=recent=>talk('우리 어디 가고 있었지?', 'chat', undefined, recent);
 assert.equal(recall(['바다에 갈래','같이 공원으로 가자','바다가 보여']).line.landing.topic,'park');
 assert.ok(recall(['바다에 가자','그만 가자']).free);
 assert.ok(recall(['바다에 가자','집에 갈래']).free);
 const echo=talk('파란색','meaning','blue');
 assert.equal(echo.credit,false);
 assert.match(echo.line.text,/파란색.*blue/);
 assert.equal(talk('blue','wordAgain','blue').credit,true);
 assert.equal(talk('파란색','wordAgain','blue').credit,false);
});

test('preserve explicit Korean play and clarify a garbled snack answer instead of teaching',()=>{
 for(const request of ['영어 말로 우리말로 놀자','영어 말고 한국어로만 얘기하자','우리말로 놀자']){
  assert.deepEqual(tutorCommand(request,{action:'switch',lang:1},true),{action:'switch',lang:0});
 }
 assert.equal(tutorCommand('우리말로 사과를 영어로 뭐라고 해?',null),null);
 assert.equal(talk('토끼야','listeningOnly').line.landing.stage,'restHello');
 assert.equal(talk('달걀 사과','snack','apple').line.landing.stage,'snackCheck');
 assert.equal(talk('초록색','snackCheck','apple').line.landing.stage,'snackDetail');
});

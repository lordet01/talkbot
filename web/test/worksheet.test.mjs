import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Workbook,followUp} from '../public/worksheet.js';
import {begin,turn,view} from '../lesson.mjs';
import voice from '../../sites/talkbot-mini/dist/speech.js';

test('all 28 cards have distinct same-topic options, clues and speech in four languages',()=>{
 for(const word of '딸기 사과 바나나 포도 피자 아이스크림 빵 치즈 나무 꽃 우산 공 기차 버스 비행기 자동차 고양이 강아지 토끼 공룡 게 파도 물고기 바닷가 달 해 별 구름'.split(' ')){
  for(let lang=0;lang<4;lang++){
   const b=new Workbook();
   b.notice(word,'');
   assert.equal(b.offer?.labels[0],word);
   b.start();
   const {options,card}=b.round;
   assert.equal(new Set(options.map(c=>c.labels[lang])).size,3);
   assert.ok(options.every(c=>c.group===card.group&&c.image!=null));
   assert.ok(b.prompt(lang).includes(card.labels[lang]));
   assert.ok(card.examples[lang]&&b.hint(lang));
   assert.equal(b.interpret(card.labels[lang],lang),'won',word);
   assert.ok(followUp(card.labels[1],lang).text);
  }
 }
 assert.equal(followUp('outside the approved list',1),undefined);
});

test('a personal interest takes precedence, with time to talk between games',()=>{
 const b=new Workbook();
 b.notice('기차 타고 싶어','Would you bring an apple?');
 assert.equal(b.offer.labels[1],'train');
 assert.equal(b.interpret('응',1,undefined,'Where shall we go?'),undefined);
 assert.equal(b.interpret('Yes!',1,undefined,'Want to find its picture?'),'start');
 assert.equal(b.round.mode,'picture');
 assert.equal(b.interpret('train',1),'won');
 assert.equal(b.nextQuestion('Where shall we go?',1),undefined);
 assert.equal(b.nextQuestion('Want to find its picture?',1).text,'Where shall we go?');
 for(let i=0;i<4;i++){b.notice('기차','');assert.equal(b.offer,null)}
 b.notice('기차','');
 b.start();
 assert.equal(b.round.mode,'word');
 assert.equal(b.interpret('기차',1),'translate');
 assert.equal(b.interpret('A train!',1),'won');
});

test('hints, wrong attempts, assisted answer and retry with spoken numbers',()=>{
 const b=new Workbook();
 b.interpret('딸기 그림 퀴즈 내 줘',1);
 assert.equal(b.interpret('힌트',1),'hint');
 const wrong=b.round.options.map((v,i)=>v===b.round.card?-1:i).filter(i=>i>=0);
 assert.equal(b.choose(wrong[0]),'retry');
 assert.equal(b.choose(wrong[0]),'retry');
 assert.equal(b.choose(wrong[1]),'show');
 assert.equal(b.reward.won,false);
 assert.equal(b.wins.size,0);
 for(const phrase of [['1번','2번','3번'],['첫 번째','두 번째','세 번째'],['number one','two','the third one'],['一番','二番','三番'],['一号','二号','三号']]){
   b.start('word');
   assert.equal(b.interpret(phrase[b.round.options.indexOf(b.round.card)],1),'won');
 }
});

test('skip, topic changes and safety have priority over the card',async()=>{
 const b=new Workbook();
 b.notice('딸기', 'I want strawberries.',false);
 assert.equal(b.offer,null);
 b.interpret('그림 퀴즈',1);
 assert.equal(b.interpret('그냥 얘기하자',1),'skip');
 b.notice('버스','');assert.equal(b.offer,null);
 b.interpret('단어 퀴즈',1);
 assert.equal(b.interpret('기차 이야기 하자',1),undefined);
 assert.equal(b.round,null);
 b.interpret('사과 그림 찾기',1);
 const text='딸기 퀴즈 내 줘. 내 전화번호는';
 assert.equal(b.interpret(text,1),undefined);
 assert.equal(b.round,null);
 const state=begin();
 assert.equal((await turn(state,text)).action,'safety');
 assert.ok(view(state).safety);
});

test('literal animal answers work alongside language and character commands',()=>{
 const b=new Workbook();
 const say=(text,lang)=>b.interpret(text,lang,voice.command(text)?.action);
 assert.equal(say('공룡 단어 맞히기',1),'start');
 assert.equal(say('루루 불러 줘',1),undefined);
 assert.equal(say('일본어로 하자',1),undefined);
 assert.equal(say('恐竜',2),'won');
 assert.equal(say('강아지 그림 퀴즈',0),'start');
 assert.equal(say('강아지',0),'won');
 assert.equal(say('기차 퀴즈 하기 싫어',0),undefined);
 assert.equal(b.round,null);
});

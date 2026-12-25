import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arithmetic} from '../public/arithmetic.js';
import {begin,turn,view} from '../lesson.mjs';
import {sessionFor} from '../realtime.mjs';
import {rejectReason,uncertainNumber} from '../public/speech-gate.js';

test('small integer facts, exact decimals, precedence and sign',()=>{
 for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
  for(const [op,want] of [['+',i+j],['-',i-j],['*',i*j]]){
   assert.equal(arithmetic(i+op+j).math.answer,String(want));
  }
  if(j)assert.equal(arithmetic((i*j)+'/'+j).math.answer,String(i));
 }
 for(const [q,answer] of [
  ['(4 + 7) × 3','33'],['4+7*3','25'],['-2×(-5)','10'],['9-4-3','2'],
  ['1/3','1/3'],['-3/4','-0.75'],['1/3+2/3','1'],['0.1 + 0.2','0.3'],
  ['9x9','81'],['２０÷４','5'],['2.5 × 0.04','0.1'],['4점5 더하기 7점1','11.6']
 ])assert.equal(arithmetic(q)?.math.answer,answer,q);
});

test('spoken numbers and questions with deliberately wrong answers',()=>{
 for(const q of ['4더하기 7','4더하기7이10이야?','사 더하기 칠은 얼마야?', '바우야, 4 더하기 7이 얼마야?',
  '4랑 7을 더해 줘', '4에 7을 더하면?', '사 더하기 칠이 십이야?', '4+7=10','4 더하기 7은 10 아니야?',
  '4 더하기 7은 10이야?', '4+7은 10이 맞아?', 'What is four plus seven?', 'Is 4+7 equal 10?',
  '四たす七は？','四加七等于多少？']){
  assert.equal(arithmetic(q)?.text,'4 + 7 = 11',q);
 }
 for(const [q,a] of [['사 더하기 이는 얼마야','6'],['사 더하기 이 더하기 사','10'],
  ['사 더하기 십이는','16'],['셋 더하기 여덟','11'],['구 곱하기 구','81'],['이십삼 빼기 육','17'],
  ['12에서 7을 빼면 얼마야?','5'],['6을 2로 나누면 얼마야?','3'],['twenty-one plus two','23'],
  ['seven times six','42'],['九かける七','63'],['三乘以四','12']]){
  assert.equal(arithmetic(q)?.math.answer,a,q);
 }
});

test('no guessing on undefined, ambiguous, malformed or oversized expressions',()=>{
 for(const q of ['3÷0','0 / (2-2)','사 나누기 영'])assert.equal(arithmetic(q).math.kind,'zero');
 for(const q of ['4+','4+?','사 더하기 십이야?', '세 더하기 칠은 얼마야?', '5+6 bananas','8**2','9 ^ 2','4+7;alert(1)','9999*9999*9999*9999*9999']){
  assert.equal(arithmetic(q)?.math.kind,'unclear',q);
 }
 for(const q of ['I went three times','기차 타고 싶어','그림 퀴즈','3-year-old dog','전화번호 4+7','일본어로 말해 줘','7']){
  assert.equal(arithmetic(q),null,q);
 }
});

test('all personas and languages use verified values without a generative turn',async()=>{
 let calls=0;
 const model=async()=>{calls++;throw Error('unexpected model call')};
 for(let buddy=0;buddy<5;buddy++)for(let lang=0;lang<4;lang++){
  const s=begin({buddy,lang});
  for(const text of ['4 더하기 7은 10이야?', '10 맞아?', '다시']){
   assert.equal((await turn(s,text,model)).action,'calculation');
   const line=view(s);
   assert.equal(line.text,'4 + 7 = 11');
   assert.ok(line.speech.includes('11')&&!line.speech.includes('10'));
   assert.equal(line.buddy,buddy);
  }
  await turn(s,'일본어로 말해 줘',model);
  assert.match(view(s).speech,/たす/);
  assert.doesNotMatch(sessionFor(s).instructions,/4 \+ 7/);
  assert.equal((await turn(s,'전화번호 4+7',model)).action,'safety');
 }
 assert.equal(calls,0);
});

test('explicit arithmetic quiz keeps the original operands until a guess',async()=>{
 const s=begin({lang:0,buddy:3});
 for(const [name,op] of [['덧셈','+'],['뺄셈','−'],['곱셈','×'],['나눗셈','÷']]){
  await turn(s,name+' 문제 내 줘');
  const {math,text}=view(s);
  assert.ok(math.expr.includes(op));
  assert.equal(text,math.expr+' = ?');
  await turn(s,'99');
  assert.equal(view(s).text,math.expr+' = '+arithmetic(math.expr).math.answer);
 }
});

test('number-only transcripts pass only for equations, choices or quiz answers',()=>{
 assert.equal(uncertainNumber({logprobs:[{token:'세',logprob:-1.51},{token:' 더',logprob:-.01}]}),true);
 assert.equal(uncertainNumber({logprobs:[{token:'구',logprob:-.47},{token:'하기',logprob:-1.8}]}),false);
 for(const transcript of ['4+7','2 × 8','6 / 2','７－３'])assert.equal(rejectReason({transcript}),null);
 assert.equal(rejectReason({transcript:'11'}),'empty');
 assert.equal(rejectReason({transcript:'11'},null,'',true),null);
 assert.equal(rejectReason({transcript:'4+7'},{weak:true}),'distant');
 assert.equal(rejectReason({transcript:'4+7',logprobs:[{logprob:-2}]}),'unclear');
});

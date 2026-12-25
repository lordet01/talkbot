'use strict';
// The same parser as the HTML. No microphone, browser profile or network.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'talkbot-mini','dist');
const voice=vm.runInNewContext(fs.readFileSync(path.join(root,'speech.js'),'utf8')+'\nDoraniVoice;');
const switched=[
 ['토비 불러 줘',1],['공룡으로 바꿔 줘',0],['수달이랑 이야기하자',2],['바우야',3],['토비 말고 루루 불러 줘',4],
 ['도란아, 루루랑 일본어로 이야기하자!',4,2],['토비야 영어로 말해줘',1,1],['중국어로 바꾸고 모모 불러줘',2,3],
 ['영어로 얘기하자',undefined,1],['일본어 공부하자',undefined,2],['중국어로 해주세요',undefined,3],
 ['한국어로 돌아가자',undefined,0],['도란아 한국말로 해줘',undefined,0]
];
for(const [text,buddy,lang] of switched){
 const result=voice.command(text);
 assert.equal(result?.action,'switch',text);assert.equal(result.buddy,buddy,text);assert.equal(result.lang,lang,text);
}
for(const text of ['영어로 하지 마','중국어로 바꾸지 마','사과는 일본어로 뭐야?','딸기','토비 부르지 마','나는 사과를 먹고 싶어','일본어는 싫어','영어 선생님이 좋아','']){
 assert.equal(voice.command(text),null,text);
}
for(const [text,action] of [['다른 친구 불러줘','friend'],['천천히 말해 줘','slow'],['한번 더','play'],['그만','stop'],['힌트','hint'],['계속','next'],['다시 소풍 가자','restart'],['마이크 꺼 줘','quiet']]){
 assert.equal(voice.command(text)?.action,action,text);
}
const steps=[['berries','apple'],['tree','flowers'],['yes','no']];
for(const [step,text,key] of [[0,'딸기 먹고 싶어','berries'],[0,'I want an apple.','apple'],[1,'나무 아래에 앉자','tree'],[1,'お花のそば','flowers'],[2,'응','yes'],[2,'不行','no']]){
 assert.equal(voice.answer(text,steps[step])?.key,key,text);
}
for(const text of ['사과 안 먹어','딸기 말고 사과','사과는 영어로 뭐야','아니','Under the tree'])assert.equal(voice.answer(text,steps[0]),null);
const page=fs.readFileSync(path.join(__dirname,'..','도란이.html'),'utf8');
for(const name of ['speech.js','app.js'])assert(page.includes(fs.readFileSync(path.join(root,name),'utf8')));
assert(!page.includes('talkbot ·'));
assert(!page.includes('data-do="lang:'));
assert.equal((page.match(/data:audio\/mp4;base64,/g)||[]).length,31);
assert.equal((page.match(/background-image:url\("data:image\/png/g)||[]).length,2);
console.log('도란이 음성 요청, 소풍 답변, 단일 HTML 검사 통과');

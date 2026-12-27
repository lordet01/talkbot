import {test} from 'node:test';
import assert from 'node:assert/strict';
import {VoiceFrames,roomGate} from '../public/mic-front.js';
import {assess,monitor,rejectReason} from '../public/speech-gate.js';
import {landingLine,landingTurn,offTrack} from '../public/landing.js';
import {TALKY} from '../public/friends.js';

function run(rate,frames,amplitude){
 const levels=[],processor=new VoiceFrames(rate,e=>levels.push({...e,t:levels.length*20}));
 const samples=new Float32Array(frames*rate/50),out=new Float32Array(samples.length);
 for(let i=0;i<samples.length;i++)samples[i]=amplitude(Math.floor(i*50/rate),i);
 for(let i=0;i<samples.length;i+=128)processor.render(samples.subarray(i,i+128),out.subarray(i,i+128));
 return {out,levels};
}

test('worklet retains the initial consonant, boosts soft speech and releases on silence at device sample rates',()=>{
 for(const rate of [16000,24000,44100,48000]){
  const {out,levels}=run(rate,160,(n,i)=>{
   const wave=Math.sin(2*Math.PI*340*i/rate);
   return (n>=81&&n<91 ? .018 : n===80 ? .006 : .001)*wave;
  });
  const slice=(a,b)=>out.slice(Math.floor(a*rate),Math.floor(b*rate));
  assert.equal(levels.length,160);
  assert.ok(slice(0,1.5).every(x=>!x));
  assert.ok(slice(1.74,1.76).some(x=>Math.abs(x)>.008));
  assert.ok(slice(1.72,1.86).some(x=>Math.abs(x)>.032));
  assert.ok(slice(2.9,3.1).every(x=>Math.abs(x)<.0001));
  assert.equal(assess(levels,1500,2000,false).weak,false);
  assert.equal(assess(levels,1500,2000,true).strong,false);
  assert.ok(levels.every(x=>Object.keys(x).sort().join(',')==='active,db,limit,t'));
 }
});

test('an isolated clink and a sustained noise floor do not open the mic, and high peaks stay bounded',()=>{
 const {out,levels}=run(24000,140,(n,i)=>((i%2)?1:-1)*(n===94 ? .7 : .014));
 assert.ok(out.every(x=>x===0));
 assert.equal(assess(levels,1600,2200,false).weak,true);
 const loud=run(24000,130,(n,i)=>((i%2)?1:-1)*(n>80?1:.001));
 assert.ok(loud.out.every(x=>Math.abs(x)<1));
 assert.ok(loud.out.some(x=>x>.9));
});

test('background adaptation is per call, shields speaker spill and keeps near interruptions',()=>{
 const gate=roomGate(),quiet=roomGate();
 let busy,soft;
 for(let i=0;i<120;i++){
  busy=gate(i/50,-33);soft=quiet(i/50,-60);
 }
 assert.ok(busy.limit>soft.limit+10);
 for(let i=120;i<126;i++){
  assert.equal(gate(i/50,-27,{shield:true,open:false}).open,false);
  soft=quiet(i/50,-39);
 }
 assert.ok(soft.open);
 for(let i=126;i<130;i++)busy=gate(i/50,-18,{shield:true,open:true});
 assert.ok(busy.open);
});

test('a short rise in cafe noise does not trigger a turn but a quiet sustained vowel does',()=>{
 const gate=roomGate();
 let tick=0;
 const next=db=>gate(++tick*.02,db);
 for(let i=0;i<180;i++)next(-38);
 // A pair of raised background frames would open a two-tick gate.
 for(const db of [-29,-29,-38,-38,-38])assert.equal(next(db).open,false);
 for(let i=0;i<3;i++)assert.equal(next(-29).open,false);
 assert.equal(next(-29).active,true);
 assert.equal(next(-30).active,true);
 for(let i=0;i<30;i++)next(-38);
 assert.equal(next(-26).open,false);
 assert.equal(next(-29).active,true);
});

test('confidence belongs to words, and echo and language checks still precede any dialogue action',()=>{
 const prob=(word,p,q)=>({transcript:word+'.',logprobs:[{token:word,logprob:p},{token:'.',logprob:q}]});
 assert.equal(rejectReason(prob('Blue',-.15,-7)) ,null);
 assert.equal(rejectReason(prob('Blue',-1.3,0)), 'unclear');
 assert.equal(rejectReason(prob('Blue',-.1,-7),{weak:true}),'distant');
 assert.equal(rejectReason(prob('Blue',-.1,-7),{overlap:true,strong:true},'Blue!'),'echo');
 assert.equal(rejectReason(prob('مرحبا',0,0)),'language');
});

test('soft Korean consonants can start play without changing profiles or awarding an answer',()=>{
 const line={...landingLine('start'),buddy:TALKY,lang:1};
 for(const [text,topic] of [['강아디가 조아','dog'],['공뇽이 조아','dinosaur'],['기차는 영어로 모야','train']]){
  const result=landingTurn(line,text);
  assert.equal(result.line.landing.topic,topic);
  assert.equal(result.credit,false);
 }
 assert.equal(landingTurn(line,'영어는 시러').line.landing.stage,'rest');
 assert.equal(landingTurn(line,'내 이름은 강아디야'),null);
 assert.equal(landingTurn(line,'강아디가 조아',{action:'stop'}),null);
});

test('an unavailable Web Audio engine leaves the native stream alone, including manual mode',async t=>{
 const original=globalThis.window;
 t.after(()=>{if(original===undefined)delete globalThis.window;else globalThis.window=original});
 globalThis.window={};
 for(const manual of [true,false]){
  const m=await monitor({},manual);
  assert.ok(!m.processed);assert.deepEqual(m.samples,[]);m.close();
 }
});

test('WebKit fallback still gates the delayed track when the worklet module cannot load',async t=>{
 const original=globalThis.window;
 t.after(()=>{if(original===undefined)delete globalThis.window;else globalThis.window=original});
 t.mock.timers.enable({apis:['setInterval']});
 let samples=.002,delay,stopped=false,closed=false,worklet=false;
 const levels=[];
 const node=()=>({connect(){},disconnect(){}});
 const track={stop(){stopped=true}};
 globalThis.window={AudioWorkletNode:class{},webkitAudioContext:class{
  state='running';currentTime=1;
  audioWorklet={async addModule(){worklet=true;throw Error('module unavailable')}};
  createMediaStreamSource(){return node()}
  createBiquadFilter(){return {...node(),frequency:{}}}
  createAnalyser(){return {...node(),getFloatTimeDomainData(w){w.fill(samples)}}}
  createDelay(){delay={};return {...node(),delayTime:delay}}
  createGain(){return {...node(),gain:{setTargetAtTime(level){levels.push(level)}}}}
  createWaveShaper(){return node()}
  createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[track]}}}
  async close(){closed=true}
 }};
 const m=await monitor({},false);
 t.after(m.close);
 assert.equal(m.processed,track);
 assert.ok(worklet);
 assert.equal(delay.value,.09);
 t.mock.timers.tick(900);
 assert.ok(levels.length&&levels.every(x=>x===0));
 samples=.025;
 t.mock.timers.tick(160);
 assert.ok(levels.at(-1)>1);
 m.close();
 assert.ok(stopped&&closed);
 t.mock.timers.tick(500);
 assert.equal(m.samples.length,0);
});

test('a confident question ending cannot conceal an uncertain Korean noun',()=>{
 const words=logprob=>({transcript:'다나진행 영어로 뭐야?',logprobs:[logprob,0,-.01,0,0,0,0].map(logprob=>({logprob}))});
 assert.equal(rejectReason(words(-4.3),{}),'unclear');
 assert.equal(rejectReason(words(-.1),{}),null);
 assert.equal(rejectReason({transcript:'이름이 뭐야?',logprobs:words(-2.1).logprobs},{}),null);
});

test('translation questions preserve demonstratives, uncertain words, and real changes of subject',()=>{
 const line={...landingLine('justSound','dog'),lang:1,buddy:TALKY};
 const ask=s=>landingTurn(line,s);
 for(const text of ['하나지는 영어로 뭐야','바나지는 영어로 뭐야']){
  const answer=ask(text);
  assert.equal(answer.line.landing.stage,'clarify');
  assert.equal(answer.credit,false);
  assert.doesNotMatch(answer.line.text,/banana|dog|one/i);
 }
 for(const q of ['그거 영어로 뭐야?','이거는 영어로 뭐야?','이건 영어로 뭐야?'])
  assert.equal(ask(q).line.landing.topic,'dog',q);
 assert.equal(ask('바나나는 영어로 뭐야?').line.landing.topic,'banana');
 assert.notEqual(ask('오렌지는 영어로 뭐야?')?.line?.landing?.stage,'clarify');
 assert.ok(!ask('아니, 기차가 좋아')?.credit);
});

test('free play does not turn a garbled animal into a different translation after an unfamiliar pet name',()=>{
 const chat={lang:1,buddy:TALKY,landing:{stage:'chat',topic:'hello'}};
 const recent=['강아지 이름은 콤이야','꼬리를 흔들고 있어','강아지 이름이 뭐였지?'].map(child=>({child}));
 const reply=landingTurn(chat,'가나지는 영어로 뭐야?',null,recent);
 assert.equal(reply.line.landing.stage,'clarify');
 assert.equal(reply.credit,false);
 assert.equal(landingTurn(chat,'바나나는 영어로 뭐야?',null,recent).line.landing.topic,'banana');
 assert.equal(rejectReason({transcript:'트니암스도 싶어.',logprobs:[-4.25,-.2,-.1,0,0,0,0].map(logprob=>({logprob}))},{}),'unclear');
});

test('a phonetic Talky greeting stays in the teacher role, without overwriting a story',()=>{
 const start={...landingLine('start'),lang:1,buddy:TALKY};
 for(const name of ['톡이야','토기야','토퀴야']){
  const reply=landingTurn(start,'안녕, '+name+'!');
  assert.equal(reply.line.landing.stage,'called');
  assert.match(reply.line.text,/토키 선생님/);
  assert.equal(reply.credit,false);
 }
 assert.notEqual(landingTurn(start,'안녕, 토기야. 기차가 좋아.')?.line?.landing?.stage,'called');
 assert.ok(offTrack('안녕, 자기야.'));
 assert.ok(offTrack('여보, 안녕.'));
 assert.equal(offTrack('우리 오빠랑 놀았구나!'),false);
 assert.equal(offTrack('여보세요? 잘 들려!'),false);
});

test('local speech repair abstains on safety, control and conflicts, including noise outside sound play',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const match={text:'나 부끄러워',cost:.09,ratio:.9,margin:.045};
 assert.equal(recoverWord(match,'','watch'),match.text);
 for(const raw of ['그만','꺼 줘 그만','안 할래','싫어','내 이름은','엄마','프로필 바꿔','비밀번호','2','dog','위험해 아파'])
  assert.equal(recoverWord(match,raw,'watch'),null,raw);
 assert.equal(recoverWord({...match,cost:.7},'','watch'),null);
 assert.equal(recoverWord({...match,text:'멍멍'},'','start'),null);
 assert.equal(recoverWord({...match,text:'멍멍'},'','justPlay','기차'),null);
 assert.equal(recoverWord({...match,text:'멍멍'},'','justPlay','강아지'),'멍멍');
 assert.equal(recoverWord({...match,text:'강아지는 영어로 뭐야'},'그만','justSound'),null);
});

test('a short click during local classification does not discard the previous word or block the next turn',async t=>{
 const {shortSpeech}=await import('../public/speech-repair.js');
 let worker;
 const old=globalThis.Worker;
 t.after(()=>{if(old)globalThis.Worker=old;else delete globalThis.Worker});
 globalThis.Worker=class{
  constructor(){worker=this}
  postMessage(packet){this.packet=packet}
  terminate(){}
 };
 const accepted=[];
 const decoder=shortSpeech(x=>accepted.push(x.text));
 let now=0;
 function add(active,n){
  while(n-->0)decoder.frame({bands:[1],active,db:active?-15:-45,limit:-32},now+=20);
 }
 add(true,12);add(false,17);
 const word={epoch:worker.packet.epoch,text:'안녕'};
 add(true,2);add(false,17);
 worker.onmessage({data:word});
 assert.deepEqual(accepted,['안녕']);
 assert.equal(decoder.waiting,false);
 add(true,12);add(false,17);
 decoder.reset();
 worker.onmessage({data:{epoch:worker.packet.epoch,text:'다시'}});
 assert.deepEqual(accepted,['안녕']);
 decoder.close();
});

test('name endings apply only to a whole greeting and listening repair respects the requested subject',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const start={...landingLine('start'),lang:1,buddy:TALKY};
 assert.equal(landingTurn(start,'안녕 토키얌!').line.landing.stage,'called');
 assert.notEqual(landingTurn(start,'안녕, 토키야 어제 기차 탔어')?.line?.landing?.stage,'called');
 const acoustic={text:'그냥 듣고 싶어',cost:.105,margin:.035,ratio:.93};
 assert.equal(recoverWord(acoustic,'','chat'),acoustic.text);
 for(const text of ['싫어','동화 듣고 싶어','영어 말고','그만','엄마'])
  assert.equal(recoverWord(acoustic,text,'watch'),null);
});

test('short sound hypotheses never override clear questions and unrelated speech',async()=>{
 const {recoverWord,soundFragment}=await import('../public/speech-repair.js');
 const hit={text:'강아지는 영어로 뭐야',start:40,end:1870,cost:.09,margin:.026,ratio:.94};
 for(const lang of ['중국어','우리말','일본어','한국어'])
  assert.equal(recoverWord(hit,'강아지는 '+lang+'로 뭐야','invite','강아지'),null);
 assert.ok(soundFragment(hit,'멍멍.','justSound','강아지'));
 for(const raw of ['싫어','그만','야옹','멍멍 싫어','나는 고양이','나는 고양이야','엄마','멍멍 안 해'])
  assert.equal(soundFragment(hit,raw,'justSound','강아지'),false);
 assert.equal(soundFragment({...hit,end:500},'멍멍','justSound','강아지'),false);
 assert.equal(soundFragment(hit,'멍멍','justSound','기차'),false);
 assert.equal(soundFragment(hit,'멍멍','chat','강아지'),false);
 for(const raw of ['뭐 먹을까','오늘 뭐 해','안녕 친구야'])
  assert.equal(recoverWord({...hit,text:'멍멍'},raw,'notice','강아지'),null);
 assert.equal(recoverWord({...hit,text:'안녕 토키야'},'나비야 나비야','start'),null);
});
test('a near match must be an unambiguous question on the current subject',async()=>{
 const {contextQuestion:q}=await import('../public/speech-repair.js');
 assert.equal(q('안아지는 영어로 뭐야?','invite','강아지'),'강아지는 영어로 뭐야');
 assert.equal(q('기차는 영어로 뭐야','justSound','기차',true),'기차는 영어로 뭐야');
 for(const text of ['강아지는 영어로 뭐야?','고양이는 영어로 뭐야','기차는 영어로 뭐야','오렌지는 영어로 뭐야','바가지는 영어로 뭐야','싫어','강아지 말고','엄마 이름은 뭐야','그만'])
  assert.equal(q(text,'invite','강아지'),null,text);
 for(const stage of ['start','word','pet','chat','game',undefined])
  assert.equal(q('안아지는 영어로 뭐야?',stage,'강아지'),null);
});

test('ambiguous short sounds abstain and an uncertain syllable never implies a command',async()=>{
 const {playSound,recoverWord}=await import('../public/speech-repair.js');
 const hit={text:'멍멍',cost:.09,margin:.065,ratio:.9,start:0,end:760};
 assert.equal(playSound(hit,'낑낑.','justPlay','강아지'),'멍멍');
 for(const raw of ['그만','싫어','뽀뽀 싫어','엄마','도와줘','멈춰','아파','안 돼','stop','help','기차','야옹 해줘','no'])
  assert.equal(playSound(hit,raw,'notice','강아지'),null,raw);
 assert.equal(playSound(hit,'낑낑','notice','고양이'),null);
 assert.equal(playSound(hit,'낑낑','word','강아지'),null);
 assert.equal(recoverWord({...hit,cost:.128,margin:.035},'','notice','강아지'),null);
 assert.equal(recoverWord({...hit,text:'안녕 토키야',margin:.009},'','start'),null);
});


test('a close runner-up never changes the subject of a clear translation question',async()=>{
 const {recoverWord,contextQuestion}=await import('../public/speech-repair.js');
 const hit={text:'토끼는 영어로 뭐야',cost:.12,margin:.02,ratio:1,questions:['토끼','강아지']};
 assert.equal(recoverWord(hit,'하나지는 영어로 뭐야?','justSound','강아지'),null);
 assert.equal(contextQuestion('하나지는 영어로 뭐야?','justSound','강아지'),'강아지는 영어로 뭐야');
 assert.equal(contextQuestion('소나지는 영어로 뭐야?','invite','강아지',false,hit),'강아지는 영어로 뭐야');
 assert.equal(contextQuestion('소나지는 영어로 뭐야?','invite','강아지'),null);
 for(const raw of ['강아지는 일본어로 뭐야','고양이는 영어로 뭐야','오렌지는 영어로 뭐야','토끼는 영어로 뭐야','소나기는 영어로 뭐야','나는 피자가 좋아']){
  assert.equal(contextQuestion(raw,'invite','강아지',true,hit),null);
 }
 assert.equal(recoverWord({...hit,text:'기차가 좋아'},'피자가 좋아','phrase','강아지'),null);
});
test('a clear play sound recovers the subject while a correction and an unrelated question win',()=>{
 const ask=(stage,topic,text)=>landingTurn({...landingLine(stage,topic),lang:1,buddy:TALKY},text);
 for(const [sound,topic] of [['칙칙폭폭','train'],['야옹','cat'],['부릉부릉','car'],['멍멍','dog']]){
  const step=ask('restHello','hello',sound);
  assert.equal(step.line.landing.topic,topic);
  assert.equal(step.credit,false);
  const reply=ask('justSound',topic,'영어로 뭐야?');
  assert.equal(reply.line.landing.topic,topic);
  assert.equal(reply.line.landing.stage,'word');
  assert.equal(reply.credit,false);
 }
 assert.notEqual(ask('justSound','dog','멍멍 하지 마')?.line?.landing.stage,'justSound');
 assert.equal(ask('justSound','dog','고양이는 영어로 뭐야?').line.landing.topic,'cat');
 assert.equal(ask('invite','dog','이 단어 영어로 뭐야?').line.landing.topic,'dog');
 assert.equal(ask('invite','train','이것은 영어로 뭐야?').line.landing.topic,'train');
});

test('repeated play sounds and a softly spoken teacher name keep their meaning',()=>{
 const start={...landingLine('start'),lang:1,buddy:TALKY};
 for(const text of ['포키는 뭐 좋아해?', '또 혹시는 뭐 좋아해?'])
  assert.equal(landingTurn(start,text).line.landing.stage,'favourite');
 const train={...landingLine('justPlay','train'),lang:1,buddy:TALKY};
 assert.equal(landingTurn(train,'칙칙폭폭. 칙칙폭폭.')?.line?.landing.stage,'justSound');
 assert.notEqual(landingTurn(train,'칙칙폭폭 말고 다른 거')?.line?.landing.stage,'justSound');
});

test('transmit EQ improves consonant audibility without biasing level decisions',()=>{
 for(const rate of [16000,24000,44100,48000]){
  function tone(freq){
   const {out,levels}=run(rate,120,(n,i)=>(n<50?.0005:.08)*Math.sin(2*Math.PI*freq*i/rate));
   const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
   return {db:mean(levels.slice(60,90).map(x=>x.db)),rms:Math.sqrt(mean(out.slice(Math.round(1.4*rate),Math.round(1.8*rate)).map(x=>x*x)))};
  }
  const low=tone(250),mid=tone(1800),high=tone(6500);
  assert.ok(Math.abs(low.db-mid.db)<.03);
  assert.ok(mid.rms>1.5*low.rms&&mid.rms<1.9*low.rms);
  assert.ok(high.rms<1.25*low.rms);
 }
});

test('the fast-speech fallback cannot mutate the microphone evidence or manufacture a silent turn',async()=>{
 const {recognize}=await import('../public/speech-decoder.js');
 const {bandCentres}=await import('../public/speech-bands.js');
 assert.equal(bandCentres.length,18);
 const rows=Array.from({length:50},(_,i)=>Object.freeze({
  db:-20,limit:-38,bands:Object.freeze(bandCentres.map((v,b)=>.0003*(1+Math.sin(i+b))))
 }));
 assert.equal(recognize(rows.map(x=>({...x,db:-90}))),null);
 const first=recognize(rows);
 assert.deepEqual(recognize(rows),first);
 if(first)assert.ok(first.questions.length<=3);
});

test('competing everyday utterances and uncertain local matches cannot supply a preference',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const x={text:'기차가 좋아',cost:.1,margin:.062,ratio:.98};
 const hear=(raw,patch={})=>recoverWord({...x,...patch},raw,'restHello');
 assert.equal(hear(''),x.text);
 assert.equal(hear('',{cost:.15,margin:.016,ratio:.94}),x.text);
 assert.equal(hear('',{cost:.15,margin:.016,ratio:.85}),null);
 for(const alt of ['오늘 비가 와','지금 눈이 온다','기차보다 나비가 좋아','나비가 나비가 좋아','나는 피자가 좋아']){
  assert.equal(hear(alt),null,alt);
  assert.equal(hear('',{text:alt}),null,alt);
 }
 for(const raw of ['나는 쿠키가 좋아','소방차는 더 좋아요','나 병아리가 조아'])
  assert.equal(hear(raw),null,raw);
 for(const patch of [{ratio:.81},{cost:.15,margin:.03,ratio:.85},{margin:.005},{cost:.17,margin:.027}])
  assert.equal(hear('',patch),null);
});

test('a child may decline English or ask the teacher a personal question without a forced exercise',()=>{
 const line={...landingLine('start'),lang:1,buddy:TALKY};
 const stage=raw=>landingTurn(line,raw)?.line?.landing.stage;
 for(const raw of ['영어 시러','영어랜 시러','영어가 시러요','영어를 시러'])
  assert.equal(stage(raw),'rest',raw);
 for(const raw of ['호키는 뭐 좋아해?','혹시 넌 뭐 좋아해?','혹시 너는 뭘 좋아해요?'])
  assert.equal(stage(raw),'favourite',raw);
 assert.notEqual(stage('동생은 뭐 좋아해?'),'favourite');
 assert.notEqual(stage('영어 실력이 좋아'),'rest');
});

test('a second acoustic pace can back up a lost consonant but never replace an unrelated subject',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const first={text:'나 고양이가 좋아',cost:.09,margin:.029,ratio:.84};
 const both={...first,check:{...first,ratio:.97}};
 const hear=(raw,hit=both)=>recoverWord(hit,raw,'phrase','기차');
 assert.equal(hear('나 보양이가 좋아'),both.text);
 assert.equal(hear('나 보양이가 좋아',first),null);
 assert.equal(hear('나 보양이가 좋아',{...first,check:{...first,text:'강아지가 좋아'}}),null);
 for(const raw of ['나 고양이 말고 사자가 좋아','나 강아지가 좋아','나는 오이가 좋아','나는 쿠키가 좋아','나는 피자가 좋아','나는 기차가 좋아','그만','이름은 보양이'])
  assert.equal(hear(raw),null,raw);
 const wish={text:'그냥 듣고 싶어',cost:.105,margin:.01,ratio:.95};
 assert.equal(hear('그냥 듣고 싶어',{...wish,check:{...wish,text:'그냥 먹고 싶어',margin:.05}}),null);
 assert.equal(recoverWord({...wish,check:{...wish,text:'그냥 먹고 싶어',margin:.05}},'','watch'),null);
 const noisy={text:'기차가 좋아',ratio:.92,cost:.2,margin:.052};
 assert.equal(hear('',noisy),null);
 assert.equal(hear('',{...noisy,check:{text:'버스가 좋아',cost:.18,margin:.008,ratio:.85}}),null);
 assert.equal(hear('나는 피자가 좋아',{...noisy,check:{text:'버스가 좋아',cost:.18,margin:.008,ratio:.85}}),null);
});

test('a missing initial consonant requires three matching vowel sequences and no known competing noun',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const hit={text:'기차가 좋아',cost:.13,margin:.06,ratio:.9,check:{text:'기사가 좋아',margin:.009,cost:.12,ratio:.89}};
 assert.equal(recoverWord(hit,'이파가 좋아','restHello'),hit.text);
 for(const raw of ['비파가 좋아','치타가 좋아','기타가 좋아','피파가 좋아','이 차가 좋아','이 사과가 좋아','아기가 좋아','기사가 좋아','친구 이파가 좋아','이파가 더 좋아','이파가 싫어'])
  assert.equal(recoverWord(hit,raw,'restHello'),null,raw);
 assert.equal(recoverWord({...hit,check:{...hit.check,text:'토끼가 좋아'}},'이파가 좋아','restHello'),null);
});

test('a vocative can complete a split greeting, but a mixed command must not disappear',async()=>{
 const {greetingFragment}=await import('../public/speech-repair.js');
 const hit={text:'안뇽 토키야',cost:.093,margin:.03};
 for(const raw of ['Hello, 선생님. 토키야.','네 토키야','안녕. 토키야!'])
  assert.equal(greetingFragment(hit,'start',raw,'토키야.'),true,raw);
 for(const raw of ['그만 토키야','네 아파 토키야','친구랑 놀자 토키야','123 토키야','잘 가 토키야'])
  assert.equal(greetingFragment(hit,'start',raw,'토키야'),false,raw);
 assert.equal(greetingFragment(hit,'phrase','yes 토키야','토키야'),false);
 assert.equal(greetingFragment({...hit,margin:.01},'start','yes 토키야','토키야'),false);
});

test('short nouns and brief acknowledgements cannot trigger a long inferred turn',async()=>{
 const {recoverWord}=await import('../public/speech-repair.js');
 const hit={text:'기차가 좋아',cost:.128,ratio:.86,margin:.06,
  check:{text:'기사가 좋아',margin:.009,cost:.11,ratio:.85},distances:{'기타':.06,'비파':.135}};
 const recover=raw=>recoverWord(hit,raw,'restHello');
 assert.equal(recover('기타가 좋아'),null);
 assert.equal(recover(''),null);
 assert.equal(recover('비파가 좋아'),hit.text);
 assert.equal(recover('그만 비파가 좋아'),null);
 const wish={text:'그냥 듣고 싶어',start:0,end:1750,cost:.085,ratio:.94,margin:.016};
 wish.check={...wish,margin:.012};
 assert.equal(recoverWord(wish,'네.','watch'),wish.text);
 assert.equal(recoverWord({...wish,end:600},'네.','watch'),null);
 assert.equal(recoverWord(wish,'응','word'),null);
 assert.equal(recoverWord({...wish,check:null},'네','watch'),null);
});

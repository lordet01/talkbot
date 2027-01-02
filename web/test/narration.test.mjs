import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Mic} from '../public/mic.js';
import {sessionFor} from '../realtime.mjs';
import {begin} from '../lesson.mjs';
import {friends,TALKY,readingInput,voiceDirection} from '../public/friends.js';

// No microphone, sockets or timers outside this fixture. The data channel is
// ordered, but model completion and playout are independent state transitions.
async function fixture(t,manual=false,buddy=TALKY,filtered=false){
 const sent=[],events=[],apiCalls=[];
 const dc={readyState:'open',close(){this.readyState='closed'},send(data){sent.push(JSON.parse(data))}};
 const track={stop(){}};
 let clock=1000;
 const originals=new Map();
 function stub(key,value){
  originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,value});
 }
 t.mock.timers.enable({apis:['setTimeout']});
 t.after(()=>{
  Mic.stop();
  for(const [key,original] of originals)if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];
 });
 stub('window',globalThis);
 let processor;
 if(filtered){
  const node={connect(){},disconnect(){}};
  stub('AudioContext',class {
   state='running';
   audioWorklet={async addModule(){}};
   createMediaStreamSource(){return node}
   createBiquadFilter(){return {...node,frequency:{}}}
   createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[track]}}}
   async close(){}
  });
  stub('AudioWorkletNode',class{
   constructor(){processor=this}
   connect(){}
   disconnect(){}
   port={postMessage(){},close(){}};
  });
 }
 stub('document',{body:{append(){}},createElement:()=>({remove(){},pause(){},setAttribute(){}})});
 stub('navigator',{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}});
 stub('performance',{now:()=>clock});
 stub('RTCPeerConnection',class {
  addTrack(){}
  createDataChannel(){return dc}
  async createOffer(){return {sdp:'offer'}}
  async setLocalDescription(){}
  async setRemoteDescription(){dc.onopen()}
  close(){}
 });
 await Mic.start(async path=>{apiCalls.push(path);return {id:'same-call',sdp:'answer',buddy}},e=>events.push(e),manual,buddy);
 const emit=(type,data={})=>dc.onmessage({data:JSON.stringify({type,...data})});
 emit('session.created',{session:{instructions:'Talky, an Australian rabbit. Sydney accent. Last question: Unrelated history.'}});
 function create(id,metadata=sent.at(-1)?.response?.metadata){
  emit('response.created',{response:{id,metadata}});
 }
 function audio(action,id){emit('output_audio_buffer.'+action,{response_id:id})}
 function done(id,status='completed'){emit('response.done',{response:{id,status}})}
 function transcript(id,text){emit('response.output_audio_transcript.done',{response_id:id,transcript:text})}
 function hear(item_id,transcript){
  emit('input_audio_buffer.speech_started',{item_id});emit('input_audio_buffer.speech_stopped',{item_id});
  emit('conversation.item.input_audio_transcription.completed',{item_id,transcript});
 }
 function tick(ms){clock+=ms;t.mock.timers.tick(ms)}
 return {dc,sent,track,processor,events,apiCalls,emit,create,audio,done,transcript,hear,tick};
}
test('production playback never invokes a device voice or legacy character sound',()=>{
 for(const path of ['live','friends','mic']){
  const code=readFileSync(new URL('../public/'+path+'.js',import.meta.url),'utf8');
  assert.doesNotMatch(code,/speechSynthesis|SpeechSynthesisUtterance|deviceVoice|speakLocally/);
  if(path==='live')assert.doesNotMatch(code,/friendMedia\(/);
 }
});
test('each teacher has a distinct preset independent of the chosen language',()=>{
 assert.equal(new Set(friends.map(f=>f.voice)).size,friends.length);
 for(const [buddy,f] of friends.entries())for(const lang of [0,1,2,3]){
  const session=sessionFor(begin({buddy,lang,welcome:true}));
  assert.equal(session.audio.output.voice,f.voice);
  assert.ok(session.instructions.includes(voiceDirection(buddy)));
  assert.equal(session.instructions.includes('Sydney'),buddy===TALKY);
 }
});
for(const [buddy,friend] of friends.entries())test(friend.name+' keeps the same speaker through bilingual prompts, stories, chat and games',async t=>{
 const {sent,apiCalls,emit,create,audio,done}=await fixture(t,false,buddy);
 const check=()=>{
  const r=sent.at(-1).response;
  assert.equal(r.instructions.split(voiceDirection(buddy)).length,2);
  assert.equal(r.voice,undefined);
  assert.equal(r.audio,undefined);
  assert.equal(r.instructions.includes('Sydney'),buddy===TALKY);
 };
 // The first utterance can be queued before session.created, or after an
 // older character's name appeared in a conversation. Neither selects a voice.
 for(const [i,text] of ['같이 놀자! Let’s play!','I like apples. 사과가 좋아!','The cat is sleeping.'].entries()){
  const task=Mic.narrate(text,i===2);
  check();
  const id='read'+i;
  create(id);audio('started',id);done(id);audio('stopped',id);
  assert.equal(await task,true);
 }
 emit('session.created',{session:sessionFor(begin({buddy,welcome:true}))});
 const turn={teacher:'뭐가 좋아?',child:'나비가 좋아'};
 for(const [i,args] of [[null,0,'',false,'','id','teacher',turn],[null,1],[null,1,'',true],['그림을 골라 줘. Pick one!'],[null,0]].entries()){
  Mic.reply(...args);check();create('reply'+i);done('reply'+i);
 }
 assert.deepEqual(apiCalls,['realtime']);
 // Leaving the first greeting for chat changes the recognizer only.
 const switches=sent.filter(e=>e.type==='session.update');
 assert.equal(switches.length,1);
 assert.deepEqual(Object.keys(switches[0].session),['type','audio']);
 assert.deepEqual(Object.keys(switches[0].session.audio),['input']);
 assert.equal(switches[0].session.audio.input.transcription.model,'gpt-transcribe');
});
async function unsettled(promise){
 const pending=Symbol();
 assert.equal(await Promise.race([promise,Promise.resolve(pending)]),pending);
}

test('one live call switches between Korean teaching, an explicit English conversation and a break',async t=>{
 const {sent,emit,create,done}=await fixture(t);
 emit('session.created',{session:sessionFor(begin({welcome:true}))});
 const ask=(id,mode,answerId,recap=false)=>{
  Mic.reply(null,1,'',recap,'',answerId,mode,{teacher:'뭐가 보여?',child:'나비가 보여'});
  const response=sent.at(-1).response;
  create(id);done(id);
  return response;
 };
 const normal=ask('guided','teacher','word');
 assert.match(normal.instructions,/Australian rabbit/);
 assert.equal(normal.conversation,'none');
 assert.equal(normal.input[0].role,'user');
 assert.equal(normal.input[0].content.at(-1).text,'지금 아이가 한 말 "나비가 보여"');
 assert.doesNotMatch(normal.instructions,/나비가 보여/);
 assert.match(normal.instructions,/아이의 소재는 나비야/);
 assert.match(normal.instructions,/Ignore other speakers/);
 assert.equal(normal.instructions.match(/Respond in Korean first/g).length,1);
 assert.doesNotMatch(normal.instructions,/ONLY in English|Default to English/);
 assert.ok(!normal.metadata.welcome);
 const english=ask('explicit','','answer');
 assert.match(english.instructions,/Respond ONLY in English/);
 assert.doesNotMatch(english.instructions,/Respond in Korean first/);
 const pause=ask('pause','rest');
 assert.match(pause.instructions,/speak Korean only/);
 assert.equal(pause.metadata.welcome,'1');
 const recap=ask('recap','teacher',undefined,true);
 assert.match(recap.instructions,/질문 없이/);
 assert.equal(recap.metadata.reaction,'1');
 assert.equal(recap.metadata.welcome,'1');
});

test('guided chat includes only bounded recent exchanges and the latest accepted transcript as data',async t=>{
 const {sent}=await fixture(t);
 for(let i=0;i<12;i++)Mic.remember('아이'+i,'선생님'+i);
 Mic.reply(null,1,'',false,'','id','teacher',{child:'나비가 보여',teacher:'뭐가 보여?'});
 const {input,instructions,conversation}=sent.at(-1).response;
 assert.equal(conversation,'none');
 const [history,latest]=input[0].content;
 const {recent,teacher}=JSON.parse(history.text.replace('앞 대화 (참고용) ',''));
 assert.equal(teacher,'뭐가 보여?');
 assert.equal(recent.length,8);
 assert.equal(recent[0].child,'아이4');
 assert.equal(recent[7].teacher,'선생님11');
 assert.equal(latest.text,'지금 아이가 한 말 "나비가 보여"');
 assert.doesNotMatch(instructions,/아이4|선생님11|나비가 보여/);
});

test('three ordinary turns and an English greeting never grant permission to switch languages',async t=>{
 const {sent,create,done}=await fixture(t);
 for(const child of ['안녕','Hi Talky','나비가 보여','나비가 영어로 뭐야?']){
  Mic.reply(null,1,'',false,'',undefined,'teacher',{child,teacher:'네 이야기 듣고 있어.'});
  const r=sent.at(-1).response;
  const requested=child.includes('영어로');
  assert.equal(r.metadata.koreanOnly==='1',!requested);
  assert.equal(r.instructions.includes('speak Korean only'),!requested);
  create(child);done(child);
 }
});

test('a streamed planning question is cancelled before completion and never earns credit',async t=>{
 const {emit,sent,events,create,audio,done,transcript}=await fixture(t);
 Mic.reply(null,1,'',false,'','answer','teacher',{child:'오늘 일찍 일어났어',teacher:'안녕!'});
 create('bad');audio('started','bad');
 emit('response.output_audio_transcript.delta',{response_id:'bad',delta:'넌 뭐 '});
 assert.equal(events.some(e=>e.redirect),false);
 emit('response.output_audio_transcript.delta',{response_id:'bad',delta:'하고 싶어?'});
 transcript('bad','넌 뭐 하고 싶어?');
 done('bad');audio('cleared','bad');
 assert.equal(events.filter(e=>e.type==='blocked'&&e.redirect).length,1);
 for(const type of ['response.cancel','output_audio_buffer.clear'])assert.equal(sent.filter(e=>e.type===type).length,1);
 assert.ok(!events.some(e=>e.answerId||e.type==='response.output_audio_transcript.done'));
});

test('a streamed lecture or unwanted language is cancelled without completing learner credit',async t=>{
 const {sent,create,audio,done,transcript,events}=await fixture(t);
 for(const [id,mode,bad] of [['a','teacher','또 다른 표현을 알아보자'],['b','rest','좋아, hello!'],['c','teacher','하나'.repeat(46)]]){
  Mic.reply(null,1,'',false,'',id,mode,{child:'나비가 보여',teacher:'뭐가 보여?'});
  create(id);audio('started',id);transcript(id,bad);
  done(id,'cancelled');audio('cleared',id);
 }
 assert.equal(events.filter(e=>e.type==='blocked').length,3);
 assert.equal(sent.filter(e=>e.type==='response.cancel').length,3);
 assert.ok(!events.some(e=>e.answerId));
 Mic.reply(null,1,'',false,'','valid','teacher',{child:'나비야',teacher:'뭐가 보여?'});
 create('d');audio('started','d');transcript('d','나비가 날아가네!');done('d');audio('stopped','d');
 assert.ok(events.some(e=>e.answerId==='valid'));
});

test('narration reuses the current voice without conversation input or history, and waits for audio drain',async t=>{
 assert.equal(await Mic.narrate('Hello!'),false);
 const {sent,events,track,apiCalls,create,audio,done,transcript}=await fixture(t);
 for(const invalid of ['','  ',undefined,'مرحبا'])assert.equal(await Mic.narrate(invalid),false);
 const text='“Can you see it?” 토끼가 물었어요.';
 const result=Mic.narrate(text);
 assert.deepEqual(apiCalls,['realtime']);
 assert.equal(Mic.id,'same-call');
 assert.equal(sent.length,1);
 const {type,response}=sent[0];
 assert.equal(type,'response.create');
 assert.equal(response.conversation,'none');
 assert.deepEqual(response.input,readingInput(text));
 assert.deepEqual(response.reasoning,{effort:'minimal'});
 assert.equal(response.audio,undefined);
 assert.equal(response.voice,undefined);
 assert.equal(response.metadata.worksheet,'1');
 assert.ok(response.metadata.narration);
 assert.ok(response.instructions.includes(JSON.stringify(text)));
 assert.match(response.instructions,/Sydney/);
 assert.match(response.instructions,/bilingual/);
 assert.match(response.instructions,/no translation/i);
 assert.doesNotMatch(response.instructions,/Unrelated history/);
 create('page');
 audio('started','page');
 assert.ok(Mic.speaking&&track.enabled);
 transcript('page',text);
 done('page');
 await unsettled(result);
 audio('stopped','other');
 await unsettled(result);
 assert.ok(Mic.speaking);
 audio('stopped','page');
 assert.equal(await result,true);
 assert.equal(Mic.speaking,false);
 assert.equal(events.some(e=>e.type.startsWith('response.')),false);
 assert.equal(events.filter(e=>e.type==='output_audio_buffer.stopped').length,1);
 assert.equal(sent.length,1);
});

test('matching model completion is mandatory even if playout ends first',async t=>{
 const {create,audio,done}=await fixture(t);
 const result=Mic.narrate('It is blue.');
 create('page');audio('started','page');audio('stopped','page');
 done('another');await unsettled(result);
 done('page');
 assert.equal(await result,true);
});

test('cancelled, incomplete, failed, cleared or blocked audio cannot complete a page',async t=>{
 const {create,audio,done,transcript,sent,events}=await fixture(t);
 for(const id of ['cancelled','incomplete','failed','cleared','blocked']){
  const result=Mic.narrate('A red ball.');
  create(id);audio('started',id);
  if(id==='blocked')transcript(id,'อะไรครับ');
  else if(id==='cleared')audio('cleared',id);
  else done(id,id);
  audio('stopped',id);done(id);
  assert.equal(await result,false,id);
  assert.equal(Mic.speaking,false);
  assert.ok(Mic.listening);
 }
 assert.equal(events.filter(e=>e.type==='blocked').length,1);
 assert.equal(sent.some(e=>e.type==='conversation.item.delete'),false);
 assert.equal(sent.filter(e=>e.type==='response.create').length,5);
});

test('rapid requests cancel by ID and late events never finish or silence a newer page',async t=>{
 const {create,audio,done,transcript,sent,events}=await fixture(t);
 const first=Mic.narrate('One.');
 const meta=sent.at(-1).response.metadata;
 const second=Mic.narrate('Two.');
 const meta2=sent.at(-1).response.metadata;
 assert.equal(await first,false);
 assert.notEqual(meta.narration,meta2.narration);
 create('old',meta);
 assert.deepEqual(sent.at(-1),{type:'response.cancel',response_id:'old'});
 create('new',meta2);audio('started','new');
 transcript('old','مرحبا');audio('cleared','old');audio('stopped','old');done('old');
 assert.ok(Mic.speaking);
 await unsettled(second);
 const third=Mic.narrate('Three.');
 assert.equal(await second,false);
 assert.deepEqual(sent.slice(-3,-1),[{type:'response.cancel',response_id:'new'},{type:'output_audio_buffer.clear'}]);
 create('final');audio('started','final');done('final');
 done('new');audio('stopped','new');
 await unsettled(third);
 audio('stopped','final');
 assert.equal(await third,true);
 assert.equal(sent.filter(e=>e.type==='response.create').length,3);
 assert.equal(events.some(e=>e.type==='blocked'),false);
});

test('local answers, hold-to-talk, stopping a call and disconnects settle outstanding reads',async t=>{
 const {create,audio,done,track,dc}=await fixture(t,true);
 const local=Mic.narrate('One.');
 create('one');audio('started','one');done('one');
 Mic.localAnswer(['answer'],false);
 assert.equal(await local,false);
 const held=Mic.narrate('Two.');
 create('two');audio('started','two');
 Mic.hold(true);
 assert.equal(await held,false);
 assert.equal(await Mic.narrate('While speaking'),false);
 assert.equal(track.enabled,true);
 Mic.hold(false);
 assert.equal(track.enabled,false);
 const disconnected=Mic.narrate('Three.');
 dc.onclose();
 assert.equal(await disconnected,false);
 assert.equal(Mic.active,false);
});
test('stop resolves outstanding narration and cannot be undone by late events',async t=>{
 const {create,audio,done}=await fixture(t);
 const result=Mic.narrate('Hello.');
 create('hello');audio('started','hello');
 Mic.stop();
 done('hello');audio('stopped','hello');
 assert.equal(await result,false);
 assert.equal(Mic.speaking,false);
});

test('missing start, drain, correlation, or completion times out safely, then normal reading resumes',async t=>{
 const {tick,create,audio,done,events}=await fixture(t);
 for(const id of ['no-start','no-stop','no-done','no-id']){
  const result=Mic.narrate(id);
  if(id!=='no-id')create(id);
  if(id!=='no-start')audio('started',id);
  if(id!=='no-stop')audio('stopped',id);
  if(id!=='no-done')done(id);
  tick(30000);
  assert.equal(await result,false);
  assert.equal(Mic.speaking,false);
  assert.ok(Mic.listening);
 }
 const next=Mic.narrate('Another line.');
 create('next');audio('started','next');done('next');audio('stopped','next');
 assert.equal(await next,true);
 tick(91000);
 assert.equal(Mic.active,false);
 assert.equal(events.at(-1).reason,'IDLE');
});

test('a normal conversation can interrupt reading and a page can interrupt conversation',async t=>{
 const {create,audio,done,transcript,sent,events}=await fixture(t);
 Mic.reply(null,1);create('chat');audio('started','chat');
 const result=Mic.narrate('A green bus.');
 create('page');audio('started','page');
 done('chat','cancelled');audio('cleared','chat');
 assert.ok(Mic.speaking);
 Mic.reply(null,1);
 assert.equal(await result,false);
 create('chat2');audio('started','chat2');
 done('page');audio('stopped','page');transcript('page','Never show this.');
 transcript('chat2','A bus?');done('chat2');audio('stopped','chat2');
 assert.equal(sent.filter(e=>e.type==='response.create').length,3);
 assert.deepEqual(events.filter(e=>e.transcript).map(e=>e.transcript),['A bus?']);
 assert.ok(Mic.listening&&!Mic.speaking);
});

test('local clips gate speaker echoes through the tail without muting the microphone',async t=>{
 const {track,events,hear,tick,sent}=await fixture(t);
 Mic.clipEcho('Where is my sock?');
 assert.ok(track.enabled);
 hear('clip','Where is my sock?');
 Mic.clipEcho('');
 tick(300);hear('tail','my sock');
 tick(150);hear('child','In my hat!');
 assert.deepEqual(sent.map(e=>e.item_id),['clip','tail']);
 assert.deepEqual(events.filter(e=>!!e.transcript).map(e=>e.transcript),['In my hat!']);
 assert.ok(track.enabled);
});

test('a missing chat cancellation acknowledgement cannot strand later speech or trigger duplicate responses',async t=>{
 const {create,audio,done,tick,sent,events,transcript}=await fixture(t);
 Mic.reply(null,1);create('chat');audio('started','chat');
 const result=Mic.narrate('A tiny rabbit.');
 create('page');audio('started','page');done('page');audio('stopped','page');
 assert.equal(await result,true);
 Mic.reply(null,1);
 tick(5000);
 assert.equal(sent.filter(e=>e.type==='response.create').length,3);
 create('actual');audio('started','actual');
 done('chat','cancelled');audio('cleared','chat');
 assert.equal(Mic.speaking,true);
 transcript('actual','What colour?');done('actual');audio('stopped','actual');
 assert.equal(events.filter(e=>e.transcript).length,1);
 assert.equal(sent.filter(e=>e.type==='response.create').length,3);
});

test('progress remains paired with the completed answer when voice replies are interrupted or replaced',async t=>{
 const {sent,events,create,done}=await fixture(t);
 const reply=id=>Mic.reply(null,1,'',false,'',id);
 reply('learner-first');create('old');
 reply('learner-second');done('old','cancelled');
 create('new');done('new');
 reply('learner-interrupted');create('short');done('short','incomplete');
 Mic.reply('Here we go!');create('quiz');done('quiz');
 assert.deepEqual(events.filter(e=>e.answerId).map(e=>[e.response.id,e.answerId]),[['new','learner-second']]);
 assert.doesNotMatch(JSON.stringify(sent),/learner-first|learner-second|learner-interrupted/);
});

test('a guided line cancels a stray preamble and ignores the old buffer on its single retry',async t=>{
 const {sent,emit,create,audio,done,transcript}=await fixture(t);
 const line='기차다! 영어로는 A train!';
 const result=Mic.narrate(line,false,null,null,true);
 create('wrong');audio('started','wrong');
 emit('response.output_audio_transcript.delta',{response_id:'wrong',delta:'키보드가 보여?'});
 await unsettled(result);
 assert.ok(sent.some(e=>e.type==='response.cancel'&&e.response_id==='wrong'));
 assert.ok(sent.some(e=>e.type==='output_audio_buffer.clear'));
 assert.equal(sent.filter(e=>e.type==='response.create').length,2);
 create('retry');audio('started','retry');
 audio('cleared','wrong');done('wrong','cancelled');
 transcript('retry','“기차다. 영어로는 A Train.”');done('retry');audio('stopped','retry');
 assert.equal(await result,true);
});
test('a second off-script introduction cannot create a narration loop',async t=>{
 const {sent,create,transcript}=await fixture(t);
 const result=Mic.narrate('같이 놀자!',false,null,null,true);
 create('first');transcript('first','이상한 이야기');
 await unsettled(result);
 create('second');transcript('second','오늘은 무슨 날일까?');
 assert.equal(await result,false);
 assert.equal(sent.filter(e=>e.type==='response.create').length,2);
 assert.equal(Mic.pending,false);
});

test('ASR context follows the current authored subject without assuming an answer or leaking a name',async t=>{
 const {sent,emit}=await fixture(t);
 Mic.subject({landing:{stage:'pet',topic:'콩이'}});
 assert.equal(sent.length,0);
 Mic.subject({landing:{stage:'notice',topic:'dog'}});
 const first=sent.at(-1);
 assert.equal(first.type,'session.update');
 const input=first.session.audio.input;
 assert.equal(input.transcription.model,'gpt-4o-transcribe');
 assert.deepEqual(Object.keys(input),['noise_reduction','transcription']);
 assert.equal(input.noise_reduction.type,'far_field');
 assert.match(input.transcription.prompt,/^현재 화제는 강아지 \(dog\)/);
 assert.doesNotMatch(input.transcription.prompt,/콩이/);
 Mic.subject({landing:{stage:'justSound',topic:'dog'}});
 const question=sent.at(-1).session.audio.input;
 assert.equal(sent.length,2);
 assert.equal(question.transcription.model,'gpt-4o-transcribe');
 assert.equal(question.noise_reduction.type,'far_field');
 assert.equal(question.transcription.language,'ko');
 assert.doesNotMatch(question.transcription.prompt,/놀이 소리도 들린/);
 assert.match(question.transcription.prompt,/영어 낱말/);
 assert.doesNotMatch(question.transcription.prompt,/영어로 뭐야|영어로 모야/);
 Mic.subject({landing:{stage:'word',topic:'dog'}});
 const term=sent.at(-1).session.audio.input;
 assert.equal(sent.length,3);
 assert.equal(term.transcription.model,'gpt-transcribe');
 assert.equal(term.noise_reduction.type,'near_field');
 assert.equal(term.transcription.language,undefined);
 assert.match(term.transcription.prompt,/현재 화제는 강아지/);
 assert.match(term.transcription.prompt,/short learner/);
 Mic.subject({landing:{stage:'phrase',topic:'dog'}});
 assert.equal(sent.length,4);
 assert.doesNotMatch(sent.at(-1).session.audio.input.transcription.prompt,/short learner/);
 Mic.subject({landing:{stage:'word',topic:'train'}});
 assert.match(sent.at(-1).session.audio.input.transcription.prompt,/^현재 화제는 기차 \(train\)/);
 Mic.subject({landing:{stage:'rest',topic:'train'}});
 assert.doesNotMatch(sent.at(-1).session.audio.input.transcription.prompt,/현재 화제는/);
 assert.equal(sent.length,6);
 emit('error',{error:{event_id:sent.at(-1).event_id,code:'invalid_event'}});
 assert.equal(sent.at(-1).event_id,'asr-reset');
 assert.equal(sent.at(-1).session.audio.input.transcription.model,'gpt-transcribe');
 emit('error',{error:{event_id:'asr-reset',code:'invalid_event'}});
 Mic.subject({landing:{stage:'notice',topic:'dog'}});
 assert.ok(Mic.listening);
 assert.equal(sent.length,7);
});

test('the same connection keeps a story animal through recall, clears after a subject change and never sends the name',async t=>{
 const {sent}=await fixture(t);
 Mic.remember('강아지 이름은 콩이야','콩이구나!');
 for(const stage of ['pet','wag','petRecall'])Mic.subject({landing:{stage,topic:'콩이'}});
 assert.equal(sent.length,1);
 assert.match(sent[0].session.audio.input.transcription.prompt,/강아지/);
 assert.doesNotMatch(JSON.stringify(sent),/콩이|이름은/);
 Mic.subject(null);
 assert.doesNotMatch(sent[1].session.audio.input.transcription.prompt,/강아지/);
 Mic.subject({landing:{stage:'listeningOnly'}});
 assert.equal(sent[2].session.audio.input.transcription.model,'gpt-4o-transcribe');
 Mic.subject(null);
 assert.equal(sent[3].session.audio.input.transcription.model,'gpt-transcribe');
 assert.equal(new Set(sent.map(m=>m.event_id)).size,4);
 assert.equal(sent.some(m=>m.type!=='session.update'),false);
});

test('game vocabulary updates both alternatives and clears when the game closes',async t=>{
 const {sent}=await fixture(t);
 const activityOptions='신발 (shoes), 모자 (hat)';
 Mic.subject({activityOptions});
 Mic.subject({activityOptions});
 assert.equal(sent.length,1);
 const prompt=sent.at(-1).session.audio.input.transcription.prompt;
 assert.ok(prompt.includes(activityOptions));
 Mic.subject({landing:{stage:'chat'}});
 assert.equal(sent.length,2);
 assert.ok(!sent.at(-1).session.audio.input.transcription.prompt.includes(activityOptions));
});

test('no premature clarification when the remaining VAD fragment is still pending',async t=>{
 const {events,emit,tick}=await fixture(t);
 for(const item_id of ['a','b']){
  emit('input_audio_buffer.speech_started',{item_id});
  emit('input_audio_buffer.speech_stopped',{item_id});
 }
 emit('conversation.item.input_audio_transcription.failed',{item_id:'a'});
 tick(550);
 assert.ok(!events.some(e=>e.type==='weak'));
 emit('conversation.item.input_audio_transcription.completed',{item_id:'b',transcript:'안녕'});
 tick(550);
 assert.ok(!events.some(e=>e.type==='weak'));
 assert.ok(events.some(e=>e.transcript==='안녕'));
});

test('the learner can call the teacher after listening and then return to bilingual speech',async t=>{
 const {sent}=await fixture(t);
 Mic.subject({landing:{stage:'listeningOnly'}});
 assert.equal(sent.at(-1).session.audio.input.transcription.language,'ko');
 Mic.subject({landing:{stage:'word',topic:'train'}});
 assert.equal(sent.at(-1).session.audio.input.transcription.language,undefined);
 assert.match(sent.at(-1).session.audio.input.transcription.prompt,/기차/);
});

test('first hello, open play, translation and recall update the existing receiver only as needed',async t=>{
 const {sent}=await fixture(t);
 const stage=(stage,topic)=>{Mic.subject({landing:{stage,topic}});return sent.at(-1).session.audio.input.transcription};
 assert.equal(stage('start').model,'gpt-4o-transcribe');
 assert.equal(stage('called').model,'gpt-transcribe');
 assert.equal(stage('notice','cat').model,'gpt-4o-transcribe');
 assert.equal(stage('invite','cat').model,'gpt-4o-transcribe');
 const n=sent.length;
 stage('invite','cat');assert.equal(sent.length,n);
 assert.equal(stage('word','cat').language,undefined);
 const name=stage('bookAnimal','cat');
 assert.equal(name.model,'gpt-transcribe');
 assert.equal(name.language,undefined);
 const prompt=name.prompt;
 assert.match(prompt,/받침/);
 assert.doesNotMatch(prompt,/코미|이름은/);
 assert.match(prompt,/두부.*초코.*쿠키/);
 stage('chat');Mic.remember('우리 강아지 이름은 해님이야','해님이구나!');
 assert.equal(stage('bookAnimal','해님이').prompt,prompt);
 assert.equal(stage('word','cat').language,undefined);
 assert.equal(stage('phrase','cat').model,'gpt-transcribe');
 assert.ok(sent.every(e=>e.type==='session.update'));
});

test('a weak fragment starting before the first guided audio cannot take over the greeting',async t=>{
 const {emit,events,sent,create,audio,transcript,done,tick,hear}=await fixture(t);
 const text='안녕! 난 토키야.';
 const task=Mic.narrate(text,false,null,null,true);
 create('greet');
 const item_id='room';
 emit('input_audio_buffer.speech_started',{item_id});
 audio('started','greet');
 emit('input_audio_buffer.speech_stopped',{item_id});
 const type='conversation.item.input_audio_transcription.completed';
 emit(type,{item_id,transcript:'좋아.'});
 assert.ok(sent.some(e=>e.type==='conversation.item.delete'&&e.item_id===item_id));
 assert.equal(events.some(e=>e.type===type),false);
 transcript('greet',text);done('greet');audio('stopped','greet');
 assert.equal(await task,true);
 tick(600);hear('child','안녕!');
 assert.deepEqual(events.filter(e=>e.type===type).map(e=>e.transcript),['안녕!']);
});

test('a new interest after a phrase has no noun list, previous lesson answer or language lock',async t=>{
 const {sent}=await fixture(t);
 const hear=(stage,topic)=>{
  Mic.subject({landing:{stage,topic}});
  return sent.at(-1).session.audio.input;
 };
 for(const stage of ['restHello','phrase']){
  const asked=hear('justSound','cat');
  assert.equal(asked.transcription.language,'ko');
  const next=hear(stage,'cat');
  assert.equal(next.transcription.language,undefined);
  assert.equal(next.noise_reduction.type,'near_field');
  assert.equal(next.transcription.model,'gpt-transcribe');
  assert.doesNotMatch(next.transcription.prompt,/고양이|기차|강아지|토끼|cat|dog|train/);
  assert.match(next.transcription.prompt,/영어/);
  assert.equal(hear('word','cat').noise_reduction.type,'near_field');
 }
});

test('only a working microphone filter replaces server suppression during a topic change',async t=>{
 const {sent,processor}=await fixture(t,false,TALKY,true);
 const stage=stage=>{
  Mic.subject({landing:{stage,topic:'dog'}});
  return sent.at(-1).session.audio.input.noise_reduction;
 };
 assert.equal(stage('restHello'),null);
 assert.equal(stage('justSound').type,'far_field');
 assert.equal(stage('word').type,'near_field');
 assert.equal(stage('phrase'),null);
 processor.onprocessorerror();
 assert.equal(stage('phrase').type,'near_field');
});

test('shy listeners can speak softly before returning to bilingual word practice',async t=>{
 const {sent}=await fixture(t);
 Mic.subject({landing:{stage:'watch'}});
 let input=sent.at(-1).session.audio.input;
 assert.match(input.transcription.prompt,/수줍/);
 assert.equal(input.transcription.language,undefined);
 assert.equal(input.noise_reduction.type,'near_field');
 Mic.subject({landing:{stage:'word',topic:'dog'}});
 input=sent.at(-1).session.audio.input;
 assert.equal(input.transcription.language,undefined);
 assert.equal(input.noise_reduction.type,'near_field');
});

test('a low confidence isolated repetition only models the authored word on a single close turn',async t=>{
 const {processor,emit,events,tick}=await fixture(t,false,TALKY,true);
 Mic.subject({landing:{stage:'word',topic:'dog'}});
 function send(item_id,transcript,near=true){
  tick(1250);
  emit('input_audio_buffer.speech_started',{item_id});
  for(let i=0;i<12;i++){
   tick(20);
   processor.port.onmessage({data:{db:near?-19:-62,limit:-40,active:near}});
  }
  tick(510);
  emit('input_audio_buffer.speech_stopped',{item_id});
  emit('conversation.item.input_audio_transcription.completed',{item_id,transcript,logprobs:[{token:transcript,logprob:-2}]});
 }
 send('wrong','cat.');
 send('more','dog food');
 send('far','dog.',false);
 assert.equal(events.some(e=>e.modelOnly),false);
 send('same','Dog.');
 const matches=events.filter(e=>e.modelOnly);
 assert.equal(matches.length,1);
 assert.equal(matches[0].local,true);
 assert.deepEqual(matches[0].itemIds,[]);
 assert.equal(matches[0].transcript,'Dog.');
});

test('a new topic in Korean follows the preceding language while English practice stays bilingual',async t=>{
 const {sent}=await fixture(t);
 const hear=stage=>{
  Mic.subject({landing:{stage,topic:'dog'}});
  return sent.at(-1).session.audio.input.transcription;
 };
 Mic.remember('토키야','안녕');
 Mic.remember('조금 수줍어','괜찮아.');
 assert.equal(hear('restHello').language,'ko');
 assert.equal(hear('word').language,undefined);
 Mic.remember('Dog','강아지!');
 assert.equal(hear('phrase').language,'ko');
 assert.doesNotMatch(hear('phrase').prompt,/수줍어|토키야|Dog/);
 Mic.remember('How are you?','');
 Mic.remember('I like birds','정말?');
 assert.equal(hear('phrase').language,undefined);
});

test('only a single fresh nearby utterance can contribute tone, with one text retry before playout',async t=>{
 const {processor,emit,sent,events,tick,create,audio,done}=await fixture(t,false,TALKY,true);
 const child='우리 강아지가 잠들었어.';
 function speak(item_id,active=true){
  tick(1300);
  emit('input_audio_buffer.speech_started',{item_id});
  for(let i=0;i<12;i++){
   tick(20);
   processor.port.onmessage({data:{db:active?-18:-61,limit:-40,active}});
  }
  tick(510);
  emit('input_audio_buffer.speech_stopped',{item_id});
  emit('conversation.item.input_audio_transcription.completed',{item_id,transcript:child,logprobs:[{token:child,logprob:-.01}]});
 }
 const reply=(voiceItem,text=child)=>{
  Mic.reply(null,1,'',false,'',undefined,'teacher',{child:text,teacher:'토키도 옆에 있을게.',voiceItem});
  return sent.at(-1);
 };
 speak('far',false);
 assert.ok(sent.some(x=>x.item_id==='far'&&x.type==='conversation.item.delete'));
 speak('near');
 const turn=events.find(e=>e.transcript===child);
 assert.equal(turn.voiceItem,'near');
 const request=reply(turn.voiceItem);
 assert.equal(request.response.conversation,'none');
 assert.deepEqual(request.response.input.at(-1),{type:'item_reference',id:'near'});
 assert.match(request.response.instructions,/억양을 들으며/);
 assert.ok(!JSON.stringify(Mic.recent).includes('near'));
 emit('error',{error:{event_id:request.event_id,code:'invalid_item_reference'}});
 const retry=sent.at(-1);
 assert.equal(request.response.reasoning.effort,'minimal');
 assert.ok(!JSON.stringify(request).includes(child),'never send the latest line twice');
 assert.equal(retry.response.input.length,1);
 assert.deepEqual(retry.response.input[0].content[0],request.response.input[0].content[0]);
 assert.equal(retry.response.input[0].content[1].text,'지금 아이가 한 말 '+JSON.stringify(child));
 assert.doesNotMatch(retry.response.instructions,/억양을 들으며/);
 create('a');audio('started','a');done('a');audio('stopped','a');
 assert.equal(reply('near').response.input.length,1);
 create('b');done('b');
 speak('corrected');
 assert.equal(reply('corrected','우리 강아지가 놀고 있어.').response.input.length,1);
 create('c');done('c');
 speak('game');
 assert.ok(Mic.gamePause(true));Mic.gamePause(false);
 assert.equal(reply('game').response.input.length,1);
});

test('a computed exercise is read separately and a two-digit reply is still accepted',async t=>{
 const {hear,events,sent,create,audio,done,tick}=await fixture(t);
 const text='4 더하기 7. 정답이 뭘까?';
 const task=Mic.narrate(text,false,null,null,false,true);
 assert.deepEqual(sent.at(-1).response.input,readingInput(text));
 assert.equal(sent.at(-1).response.conversation,'none');
 create('equation');audio('started','equation');done('equation');audio('stopped','equation');
 assert.equal(await task,true);
 tick(550); // Outside the loudspeaker echo tail.
 hear('answer','11');
 assert.ok(events.some(e=>e.transcript==='11'));
});

test('close speech during playback can interrupt, but mixed audio never conditions the reply',async t=>{
 const {processor,emit,sent,events,tick,create,audio,done}=await fixture(t,false,TALKY,true);
 const task=Mic.narrate('나는 기차를 타고 갈게.');
 create('teacher');audio('started','teacher');
 emit('input_audio_buffer.speech_started',{item_id:'overlap'});
 for(let i=0;i<12;i++){
  tick(20);processor.port.onmessage({data:{db:-17,limit:-37,active:true}});
 }
 tick(510);
 emit('input_audio_buffer.speech_stopped',{item_id:'overlap'});
 emit('conversation.item.input_audio_transcription.completed',{item_id:'overlap',transcript:'난 버스가 좋아.'});
 const turn=events.find(e=>e.itemIds?.includes('overlap'));
 assert.ok(turn);assert.equal(turn.voiceItem,undefined);
 Mic.reply(null,1,'',false,'',undefined,'teacher',{child:turn.transcript,teacher:'나는 기차를 타고 갈게.',voiceItem:'overlap'});
 assert.equal(await task,false);
 assert.ok(sent.some(x=>x.type==='output_audio_buffer.clear'));
 assert.equal(sent.at(-1).response.input.length,1);
 done('teacher','cancelled');
});

test('a late response after the cancel timeout cannot steal the new turn, caption, or credit',async t=>{
 const {sent,events,create,done,transcript,tick}=await fixture(t);
 Mic.reply(null,1,'',false,'','first');
 const old=sent.at(-1).response.metadata;
 Mic.reply(null,1,'',false,'','second');
 tick(4100);
 const fresh=sent.at(-1).response.metadata;
 assert.notEqual(old.turn,fresh.turn);
 create('old',old);transcript('old','stale');done('old');
 create('new',fresh);transcript('new','current');done('new');done('new');
 assert.ok(sent.some(x=>x.type==='response.cancel'&&x.response_id==='old'));
 assert.deepEqual(events.filter(e=>e.transcript).map(e=>e.transcript),['current']);
 assert.deepEqual(events.filter(e=>e.answerId).map(e=>e.answerId),['second']);
});

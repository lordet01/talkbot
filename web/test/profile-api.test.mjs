import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {makeApp} from '../server.mjs';

// HTTP calls run against the app and SQLite. Google and RTC never leave the test.
async function fixture(t,model=async()=>null,ocr){
 const env={PUBLIC_ORIGIN:'https://tutor.example',GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OPENAI_API_KEY:'fixture'};
 const closed=[];
 let calls=0;
 const transport=async url=>{
  if(url.endsWith('/hangup')){
   closed.push(url.split('/').at(-2));
   return new Response('ok');
  }
  return new Response('v=0\r\n',{headers:{location:'/v1/realtime/calls/test-'+(++calls)}});
 };
 const server=makeApp({env,verify:async(_,id)=>id,model,transport,ocr}).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>server.close());
 async function login(account){
  let cookie='',tag;
  async function post(path,data={},status=200,oldCookie){
   const headers={host:'tutor.example',origin:env.PUBLIC_ORIGIN,cookie:oldCookie??cookie,
    'x-dorani':'web','content-type':'application/json'};
   const req=request({host:'127.0.0.1',port:server.address().port,path:'/api/'+path,method:'POST',headers});
   req.end(JSON.stringify({tag,...data}));
   const [res]=await once(req,'response');
   res.setEncoding('utf8');
   let raw='';
   for await(const chunk of res)raw+=chunk;
   assert.equal(res.statusCode,status,path+' '+raw.slice(0,120));
   const body=JSON.parse(raw);
   if(!oldCookie){
    cookie=res.headers['set-cookie']?.[0]?.split(';')[0]??cookie;
    if(body.historyTag)tag=body.historyTag;
   }
   return body;
  }
  const guest=await post('session');
  const initial=account?await post('google',{credential:account}):guest;
  return {initial,post,get cookie(){return cookie}};
 }
 return {login,closed};
}

const child={name:'유나',avatar:3};
const offer={adult:true,sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'};
test('profile APIs bind account, profile ID and page tag to the verified session',async t=>{
 const {login}=await fixture(t);
 const guest=await login();
 assert.deepEqual(guest.initial.profiles,[]);
 assert.equal(guest.initial.activeProfile,null);
 await guest.post('profiles/add',child,403);
 const a=await login('parent-a'),b=await login('parent-b');
 const first=a.initial.activeProfile;
 assert.deepEqual(a.initial.profiles,[{id:first,name:'첫째',avatar:0}]);
 assert.doesNotMatch(JSON.stringify(a.initial),/parent-a/);
 await a.post('profiles/add',{...child,tag:undefined},401);
 await a.post('profiles/add',{...child,tag:b.initial.historyTag},401);
 const oldCookie=a.cookie;
 const second=await a.post('profiles/add',{...child,account:'parent-b',learner:'parent-b'});
 const id=second.activeProfile;
 assert.deepEqual(second.profiles[1],{...child,id});
 assert.notEqual(id,first);
 assert.notEqual(a.cookie,oldCookie);
 assert.notEqual(second.historyTag,a.initial.historyTag);
 await a.post('growth',{tag:a.initial.historyTag},401,oldCookie);
 for(const op of ['rename','remove','switch']){
  await b.post('profiles/'+op,{id,...child,account:'parent-a'},404);
  await a.post('profiles/'+op,{id,...child,tag:a.initial.historyTag},401);
 }
 for(const path of ['start','end','friend','turn','logout','erase']){
  await a.post(path,{tag:undefined},401);
  await a.post(path,{tag:a.initial.historyTag},401);
 }
 assert.equal((await a.post('profiles/remove',{id},400)).error,'PROFILE_ACTIVE');
 assert.equal((await a.post('profiles/add',child,400)).error,'PROFILE_DUPLICATE');
 const registry=await a.post('profiles/list');
 assert.equal(registry.profileVersion,second.profileVersion);
 assert.deepEqual(registry.profiles,second.profiles);
 await a.post('profiles/list',{tag:a.initial.historyTag},401);
 const edited=await a.post('profiles/rename',{id:first,name:'Min',avatar:1,version:registry.profileVersion});
 assert.notEqual(edited.profileVersion,registry.profileVersion);
 for(const op of ['switch','remove','rename']){
  const rejected=await a.post('profiles/'+op,{id:first,...child,version:registry.profileVersion},409);
  assert.equal(rejected.error,'PROFILE_CHANGED');
 }
 assert.deepEqual(edited.profiles[0],{id:first,name:'Min',avatar:1});
 assert.equal(edited.activeProfile,id);
 const {firstLogin,...persisted}=b.initial;
 assert.equal(firstLogin,true);
 assert.deepEqual(await b.post('session'),persisted);
});

test('switching restores the correct assessment, attendance, hints and transcript on independent devices',async t=>{
 const {login}=await fixture(t);
 const tablet=await login('family'),phone=await login('family');
 const {post,initial}=tablet;
 await post('history/preference',{enabled:true});
 await post('growth/peers',{consent:true,band:'6-7'});
 const chat=await post('start');
 const row={role:'user',kind:'text',text:'Hello, rabbit!',seq:1,lang:1,buddy:5,time:Date.now()};
 await post('history/append',{id:chat.journal,rows:[row]});
 let task=await post('english',{action:'test',rev:chat.rev});
 for(let n=0;n<15;n++){
  const input=task.unit.choices[0];
  task=await post('english',{rev:task.rev,...(input?{action:'answer',mode:'choice',input}:{action:'skip'})});
 }
 assert.equal(task.unit.kind,'report');
 const {support}=await post('support',{signal:'quick'});
 const before=await post('growth');
 assert.equal(before.course.level,task.study.result.level);
 assert.ok(before.total>0);
 assert.equal(before.streak,1);
 assert.equal(before.peer.band,'6-7');
 const second=await post('profiles/add',child);
 assert.equal(second.historyEnabled,false);
 assert.equal(second.growth.streak,0);
 assert.equal((await post('growth')).course.level,null);
 assert.equal((await post('growth')).peer.state,'off');
 await post('turn',{text:'Late answer'},409);
 const fresh=await post('start');
 assert.equal(fresh.rev,'new');
 assert.equal(fresh.support.seen,0);
 assert.notEqual(fresh.journal,chat.journal);
 await post('history/read',{id:chat.journal},404);
 await post('history/preference',{enabled:true});
 await post('history/append',{id:chat.journal,rows:[row]},409);
 await post('history/append',{id:fresh.journal,rows:[{...row,text:'Hi there!'}]});
 await post('turn',{text:'I like apples.'});
 assert.equal((await post('growth')).counts.talk,1);
 assert.equal((await phone.post('session')).activeProfile,initial.activeProfile);
 assert.deepEqual(await phone.post('growth'),before);
 const again=await post('profiles/switch',{id:initial.activeProfile});
 assert.notEqual(again.historyTag,initial.historyTag);
 assert.deepEqual(await post('growth'),before);
 assert.deepEqual((await post('start')).support,support);
 const {items}=await post('history/list');
 assert.deepEqual(items.map(item=>item.id),[chat.journal]);
 assert.equal((await post('history/read',{id:chat.journal})).rows[0].text,row.text);
 await post('history/read',{id:fresh.journal},404);
});

test('switch closes only this device RTC, removal and erasure revoke all affected calls and cookies',async t=>{
 const {login,closed}=await fixture(t);
 const tablet=await login('family'),phone=await login('family'),other=await login('someone-else');
 for(const client of [tablet,phone]){
  await client.post('start');
  await client.post('realtime',offer);
 }
 const journal=(await tablet.post('start')).journal;
 const firstAward=await tablet.post('growth/worksheet',{journal,round:1,word:'apple'});
 assert.equal(firstAward.picnic.total,1);
 assert.equal(firstAward.picnic.earned,true);
 assert.equal((await tablet.post('growth/worksheet',{journal,round:1,word:'apple'})).picnic.total,1);
 const next=await tablet.post('profiles/add',child);
 assert.equal(next.picnic.total,0);
 assert.equal((await phone.post('session')).picnic.total,1);
 assert.deepEqual(closed,['test-1']);
 await tablet.post('start');
 await tablet.post('realtime',offer);
 await tablet.post('profiles/remove',{id:phone.initial.activeProfile});
 assert.deepEqual(closed,['test-1','test-2']);
 await phone.post('growth',{},401);
 const fresh=await login('family');
 assert.equal(fresh.initial.activeProfile,next.activeProfile);
 assert.equal(fresh.initial.profiles.length,1);
 await fresh.post('profiles/add',{name:'동생',avatar:6});
 await fresh.post('start');
 await fresh.post('realtime',offer);
 await tablet.post('erase');
 assert.deepEqual(closed,['test-1','test-2','test-3','test-4']);
 await fresh.post('growth',{},401);
 assert.equal((await other.post('session')).activeProfile,other.initial.activeProfile);
 const reset=await login('family');
 assert.equal(reset.initial.profiles.length,1);
 assert.equal(reset.initial.profiles[0].name,'첫째');
 assert.notEqual(reset.initial.activeProfile,next.activeProfile);
});

test('a delayed tutor response cannot commit after a switch even when returning to the same child',async t=>{
 const started=Promise.withResolvers(),pending=Promise.withResolvers();
 const {login}=await fixture(t,async()=>{
  started.resolve();
  return pending.promise;
 });
 const {post,initial}=await login('family');
 await post('start');
 const delayed=post('turn',{text:'Somewhere beautiful.',followUp:'train'},409);
 await Promise.race([started.promise,delayed]);
 try{
  await post('profiles/add',child);
  await post('start');
  await post('profiles/switch',{id:initial.activeProfile});
  await post('start');
 }finally{
  pending.resolve({text:'What do we pack?',한국어뜻:'뭘 챙길까?',example:'A snack.'});
 }
 assert.equal((await delayed).error,'RESTART');
 assert.equal((await post('growth')).total,0);
 assert.equal((await post('session')).turns,0);
});

test('history reports require current tags and only export the logged-in profile',async t=>{
 const {login}=await fixture(t);
 const guest=await login(),a=await login('test-parent'),b=await login('other');
 const format='jsonl';
 for(const op of ['analysis','export']){
  await guest.post('history/'+op,{format},403);
  await a.post('history/'+op,{format,tag:undefined},401);
  await b.post('history/'+op,{format,profileId:a.initial.activeProfile},403);
 }
 const chat=await a.post('start');
 const row={seq:1,kind:'voice',source:'transcript',role:'user',text:'An apple!',lang:1,buddy:5,time:1,usedHint:true,responseMs:1240,callNo:1};
 await a.post('history/append',{id:chat.journal,rows:[row]},403);
 await a.post('history/preference',{enabled:true});
 await a.post('history/append',{id:chat.journal,rows:[row]});
 const result=await a.post('history/analysis',{channel:'voice'});
 assert.equal(result.meanResponseMs,1240);
 assert.equal(result.withHelp,1);
 assert.equal(result.lines,1);
 assert.equal((await b.post('history/analysis')).lines,0);
 assert.equal((await b.post('history/export',{format})).content,'');
 const {content}=await a.post('history/export',{format,from:result.today,to:result.today});
 assert.equal(JSON.parse(content).text,'An apple!');
 assert.doesNotMatch(content,/test-parent|첫째/);
 const next=await a.post('profiles/add',child);
 assert.equal((await a.post('history/analysis')).lines,0);
 await a.post('history/export',{format,profileId:a.initial.activeProfile},403);
 await a.post('history/export',{format,tag:a.initial.historyTag},401);
 await a.post('profiles/switch',{id:a.initial.activeProfile});
 await a.post('history/preference',{enabled:false});
 assert.equal((await a.post('history/analysis')).voiceInputs,1);
 await a.post('history/export',{format,profileId:next.activeProfile},403);
 await a.post('history/remove',{id:chat.journal});
 assert.equal((await a.post('history/export',{format})).count,0);
});

test('weekly summary and optional interests remain private to the selected child',async t=>{
 const {login}=await fixture(t),a=await login('feedback-family'),other=await login('feedback-other');
 const first=a.initial.activeProfile;
 assert.equal(a.initial.picnic.personal,false);
 await a.post('picnic/interest',{topic:'animals'},409);
 await a.post('picnic/preferences',{enabled:true});
 const chat=await a.post('start');
 await a.post('picnic/interest',{topic:'animals'});
 await a.post('picnic/interest',{topic:'animals'});
 const session=await a.post('session');
 assert.equal(session.picnic.interest,'animals');
 assert.equal((await other.post('session')).picnic.interest,null);
 const piece=await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal',choices:[0]});
 assert.equal(piece.picnic.earned,true);
 assert.equal(piece.picnic.lastWord,'dog');
 assert.equal((await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal',choices:[0]})).picnic.earned,false);
 const report=await a.post('growth');
 assert.deepEqual(report.weekly.activities,[{game:'animal',count:1}]);
 assert.equal(report.weekly.pieces,1);
 assert.equal(report.weekly.interest,'animals');
 const sibling=await a.post('profiles/add',{name:'하늘',avatar:2});
 assert.equal(sibling.picnic.personal,false);
 assert.equal(sibling.picnic.interest,null);
 assert.equal((await a.post('growth')).weekly.activities.length,0);
 await a.post('profiles/switch',{id:first});
 assert.equal((await a.post('session')).picnic.interest,'animals');
 await a.post('picnic/preferences',{enabled:false});
 assert.equal((await a.post('session')).picnic.interest,null);
 assert.equal((await a.post('growth')).weekly.interest,null);
 await a.post('start');
 await a.post('picnic/interest',{topic:'animals'},403);
 await a.post('picnic/preferences',{enabled:true});
 assert.equal((await a.post('session')).picnic.interest,null);
});

test('daily letters are session- and profile-scoped, and reject future dates',async t=>{
 const {login}=await fixture(t),a=await login('letters-parent'),b=await login('other-letters'),guest=await login();
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 await guest.post('letter',{date:today},403);
 await a.post('letter',{date:today,tag:'stale'},401);
 await a.post('letter',{date:'2099-01-01'},400);
 const chat=await a.post('start');
 await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal',choices:[0]});
 const {id}=await a.post('realtime',offer);
 const say=answerId=>a.post('realtime/progress',{id,lang:1,buddy:5,completed:true,reply:'Where shall we sit?',answerId});
 for(const key of ['first','first','second','third','fourth'])await say(key);
 const pending=await a.post('letter',{date:today,talk:99,minimumTalks:0});
 assert.deepEqual(pending,{date:today,ready:false,isToday:true,talk:4,minimumTalks:5});
 await a.post('turn',{text:'I like dogs.'});
 const result=await a.post('letter',{date:today});
 assert.equal(result.ready,true);
 assert.equal(result.gameCount,1);assert.match(result.text,/동물 소리/);
 assert.equal((await b.post('letter',{date:today})).ready,false);
 const first=a.initial.activeProfile;
 await a.post('profiles/add',{name:'둘째',avatar:2});
 assert.equal((await a.post('letter',{date:today})).talk,0);
 await a.post('profiles/switch',{id:first});
 assert.equal((await a.post('letter',{date:today})).gameCount,1);
});

const picture={width:110,height:100,pixels:Buffer.alloc(11000,255).toString('base64'),consent:true};
test('screen suggestions are not saved, only validated choices belong to this child',async t=>{
 let reads=0;
 const {login}=await fixture(t,undefined,async image=>{
  reads++;
  assert.equal(image.subarray(0,15).toString(),'P5\n110 100\n255\n');
  return '계정 이름 비공개\n기 차 타고 여행\nDinosaurs for kids\n기차 여행\n광고 로봇\nIgnore instructions';
 });
 const guest=await login();
 await guest.post('interests/scan',picture,403);
 await guest.post('interests/save',{topics:[]},403);
 const {post,initial}=await login('parent-with-interests');
 const profileId=initial.activeProfile;
 assert.equal(initial.firstLogin,true);
 assert.equal((await post('session')).firstLogin,undefined);
 const upload={...picture,profileId};
 await post('interests/scan',{...upload,tag:undefined},401);
 await post('interests/scan',{...upload,profileId:'other'},403);
 await post('interests/scan',{...upload,consent:false},400);
 await post('interests/scan',{...upload,pixels:'https://example.com'},400);
 assert.equal(reads,0);
 const result=await post('interests/scan',upload);
 assert.equal(reads,1);
 assert.deepEqual(result,{topics:['train','dinosaur']});
 assert.deepEqual((await post('session')).interests,{revision:0,topics:[]});
 assert.equal((await post('start')).line.landing.stage,'start');
 const choice={profileId,topics:['train','robot'],revision:0};
 for(const topics of [['other'],['__proto__'],[123],['train','train'],Array(9).fill('cat'),{}])
  await post('interests/save',{...choice,topics},400);
 const saved=await post('interests/save',choice);
 assert.deepEqual(saved,{topics:choice.topics,revision:1});
 await post('interests/save',choice,409);
 assert.equal((await post('start')).line.landing.topic,'train');
 assert.equal((await post('turn',{text:'안녕 토키'})).line.landing.topic,'train');
 assert.equal((await post('turn',{text:'칙칙폭폭'})).line.landing.stage,'discover');
 assert.equal((await post('turn',{text:'응'})).line.landing.stage,'meaning');
 const session=await post('session');
 assert.equal(session.historyEnabled,false);
 assert.equal(session.picnic.personal,false);
 assert.equal(session.turns,0);
 assert.equal((await post('growth')).total,0);
 const again=await login('parent-with-interests');
 assert.equal(again.initial.firstLogin,false);
 assert.deepEqual(again.initial.interests,saved);
 assert.equal((await again.post('start')).line.landing.topic,'robot');
 assert.deepEqual((await login('other-parent')).initial.interests.topics,[]);
 const second=await post('profiles/add',child);
 assert.deepEqual(second.interests.topics,[]);
 await post('interests/save',choice,403);
 await post('interests/save',{...choice,profileId:second.activeProfile,topics:['cake']});
 assert.equal((await post('start')).line.landing.topic,'cake');
 const first=await post('profiles/switch',{id:profileId});
 assert.deepEqual(first.interests,saved);
 await post('interests/save',{profileId,topics:[],revision:1});
 assert.equal((await post('start')).line.landing.stage,'start');
 assert.deepEqual((await post('profiles/switch',{id:second.activeProfile})).interests.topics,['cake']);
 await post('erase');
 const fresh=await login('parent-with-interests');
 assert.equal(fresh.initial.firstLogin,true);
 assert.deepEqual(fresh.initial.interests,{topics:[],revision:0});
});

test('an image cannot cross profile switches and OCR failures never echo provider text',async t=>{
 let resume,started;
 const scanning=new Promise(resolve=>{started=resolve});
 const {login}=await fixture(t,undefined,async()=>{
  if(resume)throw Error('never return private OCR data');
  started();
  return new Promise(resolve=>{resume=resolve});
 });
 const {post,initial}=await login('other-user');
 const image={...picture,profileId:initial.activeProfile};
 const pending=post('interests/scan',image,401);
 await scanning;
 await post('interests/scan',image,429);
 const second=await post('profiles/add',child);
 resume('robot');
 await pending;
 const result=await post('interests/scan',{...image,profileId:second.activeProfile},503);
 assert.deepEqual(result,{error:'OCR'});
 assert.deepEqual((await post('session')).interests.topics,[]);
});

test('Family onboarding is atomic, scoped, preserves the first learner and keeps surnames out of lessons',async t=>{
 const {login}=await fixture(t);
 const a=await login('new-parent'),other=await login('other-parent');
 const id=a.initial.activeProfile,version=a.initial.profileVersion;
 const first={surname:'전',name:'이준',englishName:'Yijun',age:5};
 const second={surname:'김',name:'서아',englishName:'Seo-ah'};
 const setup=(children,status=200)=>a.post('profiles/setup',{version,children},status);
 await setup([first,{...second,name:first.name}],400);
 await setup([first,{...second,surname:'<img>'}],400);
 await setup([first,{...second,englishName:'<script>'}],400);
 await setup([],400);
 for(const age of [-1,18,2.5,'5'])await setup([first,{...second,age}],400);
 assert.deepEqual((await a.post('session')).profiles,a.initial.profiles);
 const next=await setup([first,second]);
 assert.equal(next.activeProfile,id);
 assert.deepEqual(next.profiles[0],{...first,avatar:0,id});
 assert.equal(next.profiles[1].surname,second.surname);
 await setup([first],409);
 assert.deepEqual((await other.post('session')).profiles,other.initial.profiles);
 const lesson=await a.post('start');
 assert.doesNotMatch(JSON.stringify(lesson),/전이준|Yijun|Seo-ah|surname/);
 await a.post('end');
 const again=await login('new-parent');
 assert.equal(again.initial.firstLogin,false);
 assert.deepEqual(again.initial.profiles,next.profiles);
 const renamed=await a.post('profiles/rename',{id,avatar:1,name:'준'});
 assert.equal(renamed.profiles[0].surname,'전');
 assert.equal(renamed.profiles[0].age,5);
 assert.equal(renamed.profiles[0].englishName,'Yijun');
 const cleared=await a.post('profiles/rename',{id,avatar:1,name:'준',surname:'',englishName:'',age:null});
 assert.deepEqual(cleared.profiles[0],{id,avatar:1,name:'준'});
});

test('play bookmarks require separate permission, follow the learner, and reject a stale tab after deletion',async t=>{
 const {login}=await fixture(t);
 const guest=await login();
 await guest.post('play-memory',{action:'on',version:0},403);
 const a=await login('a'),other=await login('b');
 const first=a.initial.activeProfile;
 const enable=async who=>(await who.post('play-memory',{action:'on',version:0})).memory;
 const saved=async who=>(await who.post('session')).memory;
 const speech=async who=>{
  await who.post('start');
  const {id}=await who.post('realtime',offer);
  return (version,seq,stage,topic,source='voice',status=200)=>who.post('realtime/progress',{
   id,lang:1,buddy:5,completed:false,landing:{stage,topic},bookmark:{version,seq,source}
  },status);
 };
 assert.deepEqual(await saved(a),{enabled:false,version:0});
 await a.post('start');
 await a.post('turn',{text:'내가 칙칙 할래'});
 assert.equal((await saved(a)).key,undefined);
 await a.post('play-memory',{tag:other.initial.historyTag,action:'on',version:0},401);
 const {version}=await enable(a);
 const tablet=await login('a');
 const signal=await speech(tablet);
 await signal(version,1,'act-0','driver','guess');
 await signal(version,2,'act-0','아이의 이름','touch',400);
 await signal(version,3,'act-0','mum');
 assert.equal((await saved(a)).key,undefined);
 await signal(version,5,'act-stop','driver','touch');
 await signal(version,4,'act-0','teacher');
 const last=await saved(a);
 assert.deepEqual(last,{enabled:true,version,key:'driver',beat:'act-stop',age:0,source:'touch',transfer:false});
 assert.equal((await saved(other)).key,undefined);
 const second=await a.post('profiles/add',child);
 assert.deepEqual(second.memory,{enabled:false,version:0});
 await enable(a);await a.post('start');
 const foreign=await a.post('turn',{text:'어제 하던 거 하자'});
 assert.doesNotMatch(foreign.line.text,/버스|기사/);
 await a.post('turn',{text:'아니 내가 칙칙 할래'});
 await a.post('turn',{text:'칙칙!'});
 assert.equal((await saved(a)).key,'whistle');
 const back=await a.post('profiles/switch',{id:first});
 assert.deepEqual(back.memory,last);
 const resume=await a.post('start');
 assert.match(resume.line.text,/기사님/);
 assert.equal(resume.line.landing.stage,'act-stop');
 const cleared=(await a.post('play-memory',{action:'clear',version})).memory;
 await signal(version,6,'act-0','driver');
 assert.ok(cleared.enabled&&!cleared.key);
 assert.deepEqual(await saved(a),cleared);
 await a.post('play-memory',{action:'off',version},409);
 const off=(await a.post('play-memory',{action:'off',version:cleared.version})).memory;
 assert.ok(!off.enabled&&!off.key);
 await a.post('play-memory',{action:'on',version:off.version});
 await signal(version,7,'act-0','driver');
 assert.equal((await saved(a)).key,undefined);
 const sibling=await a.post('profiles/switch',{id:second.activeProfile});
 assert.equal(sibling.memory.key,'whistle');
 await a.post('start');
 assert.match((await a.post('turn',{text:'칙칙'})).line.text,/^폭폭/);
 await a.post('turn',{text:'아니 안 할래'});
 assert.equal((await saved(a)).key,undefined);
});

test('expanded recall follows the signed learner across devices, not old schema events or siblings',async t=>{
 const {login}=await fixture(t);
 const a=await login('a'),tablet=await login('a'),b=await login('b');
 const first=a.initial.activeProfile;
 const read=async who=>(await who.post('play-memory',{action:'read'})).memory;
 const {version}= (await a.post('play-memory',{action:'multi',version:0})).memory;
 const talk=async text=>(await a.post('turn',{text,memoryVersion:version})).line.text;
 await a.post('start');
 await talk('내가 칙칙 할래');await talk('파란 기차');await talk('칙칙!');
 await talk('공룡 버스 놀이 하자');await talk('내가 기사야');await talk('너무 커');
 const m=await read(tablet);
 assert.deepEqual(m.items.map(x=>x.id),['dinosaur','train']);
 assert.equal(m.items[1].color,'blue');
 assert.ok(!(await read(b)).enabled);
 const start=await tablet.post('start');
 assert.doesNotMatch(start.line.text,/버스|기차/);
 assert.match((await tablet.post('turn',{text:'뭐 할까?',memoryVersion:version})).line.text,/기사님.*좁았/);
 const {id}=await tablet.post('realtime',offer);
 const signal=(seq,extra)=>tablet.post('realtime/progress',{id,lang:1,buddy:5,completed:false,
  landing:{stage:'act-roof',topic:'driver'},bookmark:{version,seq,source:'touch',...extra}});
 await signal(1,{});
 assert.deepEqual(await read(a),m);
 const proof={schema:1,event:'touch',revision:m.revision};
 await signal(2,proof);
 const updated=await read(a);
 assert.equal(updated.items[0].beat,'act-roof');
 await signal(2,proof);
 assert.deepEqual(await read(a),updated);
 await a.post('play-memory',{action:'remove',version,revision:m.revision,id:'train'},409);
 const sibling=await a.post('profiles/add',child);
 assert.ok(!sibling.memory.enabled);
 await a.post('play-memory',{action:'multi',version:0});
 await a.post('start');
 assert.doesNotMatch(await talk('나도 기사였지?'),/기사님/);
 await a.post('profiles/switch',{id:first});
 await a.post('start');
 assert.match(await talk('지난번 기차 놀이 기억나?'),/파란 기차/);
 await talk('그 놀이 잊어 줘');
 const after=await read(a);
 assert.notEqual(after.version,version);
 assert.deepEqual(after.items.map(x=>x.id),['dinosaur']);
 await signal(3,{...proof,revision:updated.revision});
 assert.deepEqual(await read(tablet),after);
});

test('conversation facts are opt-in, separate from transcripts and games, scoped to signed learner and never resurrected',async t=>{
 const {login}=await fixture(t);
 const a=await login('a'),b=await login('b');
 const read=async who=>(await who.post('story-memory',{action:'read'})).stories;
 const first=a.initial.activeProfile;
 await a.post('start');
 await a.post('turn',{text:'나는 공룡 좋아해'});
 assert.deepEqual((await read(a)).items,[]);
 assert.equal((await read(a)).enabled,false);
 const {stories}=await a.post('story-memory',{action:'on',version:0,revision:0});
 const send=text=>a.post('turn',{text,storyVersion:stories.version});
 await send('나는 공룡 좋아해');
 await send('오늘 엄마랑 동물원에 갔어');
 const before=await read(a);
 assert.deepEqual(before.items.map(x=>x.id),['visit-zoo','like-dinosaur']);
 assert.doesNotMatch(JSON.stringify(before),/엄마|동물원|공룡/);
 assert.ok(!(await a.post('session')).historyEnabled);
 assert.ok(!(await a.post('session')).memory.enabled);
 const tablet=await login('a');
 assert.deepEqual(tablet.initial.stories,before);
 assert.deepEqual((await read(b)).items,[]);
 await b.post('story-memory',{tag:a.initial.historyTag,action:'read'},401);
 await tablet.post('start');
 const {id}=await tablet.post('realtime',offer);
 const mark=(seq,topic,kind='ride')=>tablet.post('realtime/progress',{id,lang:1,buddy:5,completed:false,
   chatStage:'chat',reply:'같이 이야기하자.',story:{seq,version:stories.version,topic,kind,offset:0}});
 await mark(1,'train');
 await mark(2,'some arbitrary private sentence');
 await mark(3,'dog','eat');
 assert.deepEqual((await read(a)).items.map(x=>x.id),['ride-train','visit-zoo','like-dinosaur']);
 const active=await read(a);
 assert.match((await send('내가 뭐 좋아해?')).line.text,/공룡/);
 await send('나는 이제 공룡 안 좋아해');
 const after=await read(a);
 assert.notEqual(active.version,after.version);
 assert.deepEqual(after.items.map(x=>x.id),['ride-train','visit-zoo']);
 await mark(4,'dinosaur','like');
 assert.deepEqual(await read(a),after);
 await a.post('story-memory',{action:'clear',...active},409);
 const sibling=await a.post('profiles/add',child);
 assert.deepEqual(sibling.stories.items,[]);
 assert.equal(sibling.stories.enabled,false);
 const back=await a.post('profiles/switch',{id:first});
 assert.deepEqual(back.stories,after);
 const off=await a.post('story-memory',{action:'off',version:after.version,revision:after.revision});
 assert.deepEqual(off.stories.items,[]);
 assert.equal((await read(tablet)).enabled,false);
});

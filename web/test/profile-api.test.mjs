import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {makeApp} from '../server.mjs';

// HTTP calls run against the app and SQLite. Google and RTC never leave the test.
async function fixture(t,model=async()=>null){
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
 const server=makeApp({env,verify:async(_,id)=>id,model,transport}).listen(0,'127.0.0.1');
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
 assert.deepEqual(await b.post('session'),b.initial);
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
 const piece=await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal',learned:'dog'});
 assert.equal(piece.picnic.earned,true);
 assert.equal(piece.picnic.lastWord,'dog');
 assert.equal((await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal'})).picnic.earned,false);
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
 await a.post('picnic/complete',{journal:chat.journal,round:1,game:'animal',learned:'dog'});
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

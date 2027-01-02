import {plays,moveRoom,newRoom,playMenu,roomView,panelOf} from './playroom.js';
import {advanceThread,pauseScene,sceneHint,switchScene,touchRecap,sceneOf,sceneAction,contextLine,pictureScene} from './play-context.js';
import {initialSupport,adjustSupport,evidence,difficulty,picnicNext} from './coaching.js';
import {ideaRequest,playingIdea,nextWelcome} from './play-ideas.js';
import {eventFor} from './play-recall.js';
import {englishConversation,entryLine,welcoming,guided,landingLine,landingTurn,openingHint,firstPlay,modelCurrentPlay,repairQuestion,resting,spokenPrompt,tutorCommand} from './landing.js';
import {guideFor,renderGuide,sampleRequest,exampleClip,tracking} from './guide.js';
import {TALKY,friends as roster} from './friends.js';
import {growthBadge,makeGrowth,growthIntent,spokenGrowth} from './growth.js';
import {mountInterests} from './interest-card.js';
import {parentSettings,settingsArrow} from './settings.js';
import {profileChip,profileView,childGreeting,familyDraft,advanceFamily,previewName} from './profiles.js';
import {profileIntent} from './profile-command.js';
import {breakDue} from './break.js';
import {picnicStrip,picnicScene,outfitMarkup} from './picnic.js';
import {sceneGame,gamePrompt,gameIds,beginGame,gameView,gameInput,gameChoose,gameRequest,interestFromText} from './picnic-games.js';
import {letterCard,mountLetter} from './letters.js';
import {recordsCard,mountRecords} from './records.js';
import {makeHistory} from './history.js';
import {androidMedia} from './phone-audio.js';
import {Mic} from './mic.js';
import {asksToRepeat} from './speech-gate.js';
import {spokenHelp,waitForAnswer,asksForTime,asksForModel} from './spoken-help.js';
import {playOpportunity,playWord,playRequest,beginTouch,chooseTouch,replayTouch,reviewTouch,touchView,makeTouchEffects} from './touch-play.js';
import { Workbook } from './worksheet.js';
import { safetyRisk,supportive } from './safety.js';
import { arithmetic, mathLine } from './arithmetic.js';
import { makeFace } from './face.js';
import { cueFor } from './reactions.js';
import { homeInstall,installContent } from './install.js';
import {lessonIntent,nextOffer,needsConfirmation} from './voice-lesson.js';
import {spokenCard} from './spoken-card.js';
import {studyScreen,studyCommand,bookIcon} from './study.js';
let book=new Workbook();
let activity=null,picnicAgain=false,picnicGame=null,picnicResult=null,picnicTimer=null,picnicPaused=false;
(() => {
const byId = id => document.getElementById(id);
const languages = [
 ['ko','한국어','한국어'], ['en','English','영어'], ['ja','日本語','일본어'], ['zh','中文','중국어']
];
const buddies = [
 ['아기 공룡','안녕, 난 디노야!','나랑 크앙 하고 인사해 볼까?'],
 ['라디오 로봇','삐빅, 토비 출동!','삐빅 하고 불러 줘!'],
 ['수달','반가워, 난 모모야!','두 손으로 살짝 인사할까?'],
 ['구조견','멍멍! 바우 왔어!','나랑 멍멍 하고 인사할까?'],
 ['별빛 요정','안녕, 난 루루야!','반짝반짝, 루루를 불러 줘!'],
 ['호주 토끼 선생님','안녕, 토키 선생님이야!','우리말로 놀면서 영어도 배워 보자!']
].map((copy,i)=>[roster[i].id,roster[i].name,...copy]);
const s={lang:1,immersion:false,buddy:TALKY,hint:0,caption:0,show:false,home:true,skin:'cream',size:'normal',art:'normal',auto:true,manual:false,mediaSound:true};
const hero=byId('portrait'), talk=byId('talk'), audio=byId('audio'), dialog=byId('dialog'), overlay=byId('overlay');
const face=makeFace(hero.querySelector('.hero'),audio);
const icon=(name,cl='')=>`<svg class="ico ${cl}" aria-hidden="true"><use href="#${name}"></use></svg>`;
const sticker=pic=>typeof pic==='number'?`<span aria-hidden="true" class="sticker pos${pic}"></span>`:`<span class="pretty-icon ${pic}" aria-hidden="true">${icon(pic==='yes'?'heart':'hand')}</span>`;
const btn=(action,body,cl='',props='')=>`<button type="button" class="${cl}" data-do="${action}" ${props}>${body}</button>`;
const captionLabel=(t)=>`aria-label="${t}" title="${t}"`;
const current=()=>buddies[s.buddy];
let toastTimer;
function toast(text,profileNotice=false){
 const el=byId('toast');
 el.classList.toggle('profile-notice',profileNotice); clearTimeout(toastTimer);el.textContent=text;el.hidden=false;
 toastTimer=setTimeout(()=>el.hidden=true,2600);
}
let playSeq=0,playing='';
const stage=byId('app');
// The caption can gain several lines during a single spoken turn.
function frameFace(){
 const height=talk.offsetHeight+'px';
 if(stage.style.getPropertyValue('--reply-height')!==height)stage.style.setProperty('--reply-height',height);
}
if(window.ResizeObserver)new ResizeObserver(frameFace).observe(talk);
else window.addEventListener('resize',frameFace);
function speakingState(){
 face.speaking(Mic.speaking);
 const active=!!(playing||Mic.speaking);
 stage.classList.toggle('speaking-now',active);
}
function updatePlayer(){
 const loop=talk.querySelector('[data-do="study:continuous"]');
 if(loop)loop.textContent=playing==='study'&&(story?.continuous||narrator?.continuous)?'멈추기':'쭉 읽기';
 document.querySelectorAll('[data-play]').forEach(el=>{
  const active=el.dataset.play===playing;
  el.innerHTML=active?icon('stop')+'멈추기':icon(el.dataset.play==='slow'?'turtle':'volume')+el.dataset.label;
  el.setAttribute('aria-pressed',String(active));
 });
}

function playButton(which,label,style){
 return btn('play:'+which,icon(which==='slow'?'turtle':'volume')+label,style,`data-play="${which}" data-label="${label}"`);
}
function accent(text,key){
 if(!key||!text.includes(key))return text;
 const stroke='<svg viewBox="0 0 120 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q44 1 114 9" fill="none" stroke="#ffcf70" stroke-width="8" stroke-linecap="round"/></svg>';
 return text.replace(key,'<mark>'+key+stroke+'</mark>');
}
const brand=stage.querySelector('.brand'),logo=brand.innerHTML;
const activeChild=()=>profile?.profiles?.find(p=>p.id===profile.activeProfile);
function drawHeader(){
 const child=activeChild(),chip=profileChip(child,btn,esc);
 brand.classList.toggle('child-brand',!!child&&!s.home);
 brand.innerHTML=child&&!s.home?chip:logo;
 brand.setAttribute('aria-label',child&&!s.home?'현재 프로필':'토키데이 TalkyDay');
 byId('app').classList.toggle('welcome',s.home);
 if(s.home&&needsAccount()){byId('tools').replaceChildren();return}
 byId('tools').innerHTML=(s.home?(profile?.profiles?.length>1?chip:''):growthBadge(profile?.growth,btn)+btn('learn',bookIcon+'<span>오늘의 영어</span>','learn-open',captionLabel('오늘의 영어'))+btn('history',icon('bubble')+'<span>대화 기록</span>','log-toggle','aria-label="대화 기록" aria-controls="history" aria-expanded="'+journal.open+'"'))+
    btn('settings',icon('settings'),'round settings-button',captionLabel('설정'))+
    (s.home?'':btn('home',icon('stop')+'그만','finish',captionLabel('그만')));
}
function drawBuddy(){
 hero.dataset.friend=current()[0];
 if(hero.children.length===1)hero.prepend(document.createElement('div'));
 hero.firstElementChild.className='scenery sheet pos'+s.buddy;
 hero.lastElementChild.className='hero sheet pos'+s.buddy;
 const figure=hero.lastElementChild,wear=s.buddy===TALKY?profile?.picnic?.wear||'':'';
 if(figure.dataset.wear!==wear){
  figure.querySelector('.picnic-wear')?.remove();
  figure.dataset.wear=wear;
  if(wear)figure.insertAdjacentHTML('beforeend',outfitMarkup(wear));
 }
 face.select(s.buddy);
 hero.setAttribute('aria-label',current()[2]+' '+current()[1]);
}
function friends(){
 const order=[TALKY,...Array.from(buddies.keys()).filter(id=>id!==TALKY)];
 return '<div class="friends">'+order.map(i=>{
  const b=buddies[i];
  const mark=s.buddy===i?'<span class="tick">'+icon('tick')+'</span>':'';
  const photo='<span class="friend-picture"><span class="sheet pos'+i+'"></span>'+mark+'</span>';
  return radio('buddy:'+i,photo+'<span>'+b[1]+'</span>',s.buddy===i,'friend',captionLabel(b[2]+' '+b[1]));
 }).join('')+'</div>';
}
const invite='같이 놀자!';
function invitation(){
 return icon('twinkle','spark left-spark')+icon('happy-mic','happy-mic')+'<span>'+invite+'</span><small>보호자 음성</small>'+icon('twinkle','spark right-spark');
}
// Only a stopped/failed call needs a resume action. Normal conversation
// shows a passive status, and the existing "그만" stops the entire call.
function voiceStatus(){
 if(textLab)return '';
 return '<div class="voice-state"><span class="voice-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'+
  '<span id="voice-status" role="status"></span>'+
  (s.manual?btn('hold','꾹 눌러 말하기','voice-button hold','hidden'):'')+
  btn('voice','다시 연결','rejoin','hidden')+'</div>';
}
// The name stays on screen. The same public take is reused for every child.
// A denied autoplay must not delay starting the microphone on a tap.
let greetingJob=null,greetedChild=null;
function cancelGreeting(){greetingJob?.finish()}
function greetHome(){
 const child=activeChild(),clip=profile?.welcomes?.[s.buddy];
 if(room.step!=='home'||!clip?.url||!childGreeting(child)||!s.auto||panel||!s.home||document.hidden||
    Mic.active||child.id===greetedChild)return;
 if(greetingJob)return greetingJob.done;
 let resolve,timer;
 const job=greetingJob={done:new Promise(r=>resolve=r),finish(){
  if(job!==greetingJob)return;
  clearTimeout(timer);
  greetingJob=null;audio.onplaying=audio.onerror=null;
  audio.pause();face.clip(null);resolve();
 }};
 audio.src=clip.url;audio.playbackRate=1;
 audio.onplaying=()=>{
  if(job!==greetingJob)return;
  if(child.id!==profile?.activeProfile||!s.home||panel||document.hidden||Mic.active)return job.finish();
  greetedChild=child.id;face.react('joy');face.clip(null,clip.poses);
 };
 audio.onerror=job.finish;
 timer=setTimeout(job.finish,6000);
 audio.play().catch(job.finish);
 return job.done;
}

// Room progress is transient. No profile writes, recording or lesson credit.
let room=newRoom(),roomOwner=null,roomSound=null,spokenGame=null;
function silenceRoom(){
 if(!roomSound)return;
 roomSound.pause();
 roomSound=null;
}
function hearRoom(){
 const clip=panelOf(room)?.clip;
 if(!clip||!s.home||panel||document.hidden||Mic.active)return;
 silenceRoom();
 const take=roomSound=new Audio('/story-audio/'+clip+'.m4a');
 take.play().catch(()=>{if(roomSound===take)toast('영어 듣기를 다시 눌러 줘.')});
}
function enterRoom(key){
 if(lock||!s.home||panel||needsAccount()||Mic.active)return;
 if(key==='hear')return hearRoom();
 const next=moveRoom(room,key);
 if(next===room)return;
 const keyboard=document.activeElement?.matches(':focus-visible');
 cancelGreeting();silenceRoom();room=next;draw();
 if(keyboard)talk.querySelector('.room-options button,.room-rack button')?.focus({preventScroll:true});
 if(s.auto&&['ask','story'].includes(room.step))hearRoom();
}
function home(){
 if(needsAccount())return welcomeAccount();
 if(room.step!=='home'){
  const related=room.step==='story'&&panelOf(room).last&&profile.loggedIn&&s.lang<=1;
  const voice=btn(related?'room-voice':'start',icon('mic')+(related?'말로 이어 놀기':'음성 대화'),'room-voice',
   captionLabel(related?'보호자와 말로 이어 놀기':'보호자 음성 대화 시작'));
  return roomView(room,btn,icon,voice);
 }
 const b=current();
 const child=activeChild(),hello=childGreeting(child);
 const title=hello?accent(esc(hello.ko),esc(child.name)):b[3].replace(b[1],accent(b[1],b[1]));
 return `<div class="home-view${hello?' named':''}">
  <div class="greeting"><h1 class="title">${title}</h1><p class="subheading"${hello?' lang="en"':''}>${hello?esc(hello.en):b[4]}</p></div>
  ${playMenu(room,btn,icon)}
  <div class="call-row">${btn('start',invitation(),'main-btn start-button invite', 'aria-label="같이 놀자! 보호자 음성 대화 시작"')}</div>
 </div>`;
}
let panel='',returnTo=null;
const install=homeInstall(window,()=>{
 if(panel==='install')renderPanel();
},()=>{
 if(panel==='install')shut();
 else if(panel==='settings')renderPanel();
});
function radio(action,label,selected,cl='',props=''){
 return btn(action,label,cl,'aria-pressed="'+selected+'" '+props);
}
function choices(field,items){
 return '<div class="segments">'+items.map(([id,label])=>radio(field+':'+id,label,s[field]===id)).join('')+'</div>';
}
function applyLook(){
 for(const key of ['skin','size','art'])document.documentElement.dataset[key]=s[key];
}
function settings(){
 return parentSettings({profile,child:activeChild(),friend:current()[1],buddy:s.buddy,
  release:loadedRelease,builtAt:document.querySelector('meta[name="talkyday-built-at"]')?.content,
  install:install.mobile&&!install.standalone(),chatting:!s.home,btn,esc});
}
function options(content){
 return '<div class="pref-options">'+content+btn('settings',settingsArrow+'설정으로','pref-back')+'</div>';
}
function soundSettings(){
 return options(
  (profile?.loggedIn?'<div>'+btn('picture-break','대화 사이 그림 놀이 <span class="switch"></span>','auto',`role="switch" aria-checked="${pictureBreaks()}"`)+
   '<small>낱말을 배운 뒤 그림 놀이가 열려요. 누를 때까지 마이크가 쉬어요. 소풍 놀이 힌트는 원할 때만 들어요.</small></div>':'')+
  (profile?.loggedIn?btn('picture-sound','그림 놀이 효과음 <span class="switch"></span>','auto',`role="switch" aria-checked="${pictureSounds()}"`):'')+
  btn('auto','대사 자동 재생 <span class="switch"></span>','auto',`role="switch" aria-checked="${s.auto}"`)+
  (androidMedia()?'<div>'+btn('mediaSound','미디어 음량으로 듣기 <span class="switch"></span>','auto',`role="switch" aria-checked="${s.mediaSound}"`)+
   '<small>토키가 자기 목소리에 대답하면 이 기능을 꺼 주세요.</small></div>':'')+
  btn('manual','시끄러운 곳에서 눌러 말하기 <span class="switch"></span>','auto',`role="switch" aria-checked="${s.manual}"`)+
  '<div><h3>함께 쉬기 알림</h3><div class="segments">'+[[0,'끄기'],[5,'5분'],[10,'10분'],[15,'15분']].map(([n,label])=>radio('break:'+n,label,breakMinutes===n)).join('')+'</div></div>');
}
function displaySettings(){
 const colors=[['cream','크림','#fff4d9'],['mint','민트','#afe4d0'],['sky','하늘','#aedbfb'],['lilac','라일락','#deccfb']];
 return options(
  (profile?.picnic?.complete?'<div><h3>토키의 소품</h3><div class="segments">'+
   radio('outfit:hat','모자',profile.picnic.wear==='hat')+radio('outfit:scarf','목도리',profile.picnic.wear==='scarf')+'</div></div>':'')+
  '<div><h3>배경색</h3><div class="colors">'+colors.map(([id,name,hex])=>radio('skin:'+id,`<span style="background:${hex}">${s.skin===id?icon('tick'):''}</span>${name}`,s.skin===id)).join('')+'</div></div>'+
  '<div><h3>대화 글씨</h3>'+choices('size',[['normal','기본'],['large','크게']])+'</div>'+
  '<div><h3>친구 그림</h3>'+choices('art',[['small','작게'],['normal','기본'],['large','크게']])+'</div>'+
  (document.fullscreenEnabled?btn('fullscreen',document.fullscreenElement?'전체 화면 종료':'전체 화면','tertiary'):'')+
  btn('restore','화면 설정 초기화','text-only'));
}
function developer(){
 const preview=btn('tablet','<span class="pad-icon" aria-hidden="true"></span>'+(tablet?'미리보기 종료':'iPad mini 가로 미리보기'),'tertiary');
 return '<div class="screen-buttons">'+preview+btn('text-lab','글 대화 테스트','tertiary')+'</div>'+(profile?.loggedIn?
  recordsCard(activeChild()?.name,btn,esc):'<p>이 브라우저에서 보호자 계정에 로그인하면 해당 프로필의 분석 도구가 열립니다.</p>'+
  (profile?.auth?btn('account','보호자 로그인','pill'):''));
}
let tablet=false;
// Rotate the scene without recreating the microphone, animated face or lesson.
function layoutScene(){
 const width=tablet?1024:innerWidth,height=tablet?768:innerHeight;
 const playHome=stage.classList.contains('play-home');
 const landscape=!playHome&&width>height&&!!talk.querySelector('.voice-scene,.start-button');
 stage.classList.toggle('landscape-chat',landscape);
 const pad=!playHome&&!landscape&&width>=680&&height>=500;
 if(pad)stage.dataset.layout=width>height?'side':'stack';
 else delete stage.dataset.layout;
 if(!CSS.supports('height','100dvh')&&!tablet&&(pad||landscape))stage.style.setProperty('--vh',height/100+'px');
 else stage.style.removeProperty('--vh');
 byId('toast').classList.toggle('tablet-notice',pad);
 const strip=stage.querySelector('.picnic-strip');
 if(!strip)return;
 const top=stage.querySelector('.top');
 if(pad&&strip.parentNode!==top)top.insertBefore(strip,byId('tools'));
 if(!pad&&strip.parentNode===top)(talk.querySelector('.voice-line')||talk.querySelector('.prompt'))?.append(strip);
}
function placeTablet(){
 layoutScene();
 if(!window.ResizeObserver)frameFace();
 if(!tablet)return;
 const fit=Math.min((innerWidth-18)/1024,(innerHeight-74)/768,1.42);
 document.documentElement.style.setProperty('--scale',Math.max(.1,fit));
}
function toggleTablet(){
 shut();tablet=!tablet;
 byId('responsive').media=tablet?'not all':'all';
 byId('tablet-bar').hidden=!tablet;
 document.documentElement.classList.toggle('tablet',tablet);
 placeTablet();window.scrollTo(0,0);
}
window.addEventListener('resize',placeTablet);
function editLook(key,value){
 if(key==='restore')Object.assign(s,{skin:'cream',size:'normal',art:'normal'});
 else if(key==='auto'||key==='manual'||key==='mediaSound')s[key]=!s[key];
 else s[key]=value;
 applyLook();saveLook();renderPanel();
}
document.addEventListener('fullscreenchange',()=>{if(panel==='displaySettings')renderPanel()});

let study=null,unit=null,rev=null,guide='';
let proposal=null,paused=false,recap=null,story=null,narrator=null,clarified=null;
let thread={},sceneGameState=null,markSeq=0,storySeq=0,voiceTurn=0;
let profile=null,line=null,heard='',problem='',busy=false,lock=false,sending=0,ready=null;
const journal=makeHistory({api,profile:()=>profile,state:s,names:buddies,langs:languages,esc:t=>esc(t),btn,icon,toast,
 login:()=>openPanel('account'),expired:refreshAccount});
const growth=makeGrowth({api,profile:()=>profile,dialog,btn,esc:t=>esc(t),expired:refreshAccount,updateBadge});
let worksheetId,worksheetRound=0;
function updateBadge(data,celebrate=true){
 if(!profile?.loggedIn||!data)return;
 const previous=profile.growth;
 if(previous&&(previous.today>data.today||previous.today===data.today&&previous.count>data.count))return;
 profile.growth=data;
 const badge=byId('tools').querySelector('.growth-badge');
 if(!badge)return;
 const changed=previous?.today!==data.today||previous?.count!==data.count;
 if(!changed)return;
 const focused=badge===document.activeElement;
 badge.outerHTML=growthBadge(data,btn);
 const next=byId('tools').querySelector('.growth-badge');
 if(focused)next.focus({preventScroll:true});
 if(!celebrate)return;
 if(panel==='growth'){growth.refresh();return}
 if(panel||document.hidden)return;
 if(data.count===1||data.count===data.goal){
  next.classList.add('earned');
  toast(data.count===1?'오늘도 출석! 첫 별을 모았어.':'오늘의 별을 다 모았어!');
 }
}
async function creditWorksheet(word,attempt=null,sticker=false){
 const owner=profile;
 if((s.lang!==1&&!attempt)||!owner?.loggedIn||!worksheetId)return;
 try{
  const endpoint=attempt?'picnic/complete':'growth/worksheet';
  const payload={tag:owner.historyTag,journal:worksheetId,round:attempt?.round??++worksheetRound,word,...(sticker?{sticker:true}:{}),
   ...(attempt?{game:attempt.id,choices:attempt.choices.slice(),assisted:attempt.assisted}:{})};
  const data=await api(endpoint,payload).catch(err=>{
   // A lost receipt retries the same event. Never mint a new round.
   if(worksheetId!==payload.journal||owner!==profile||!['TypeError','AbortError'].includes(err.name))throw err;
   return api(endpoint,payload);
  });
  if(profile!==owner||worksheetId!==payload.journal)return;
  owner.picnic=data.picnic;updateBadge(data.growth);
  return data.picnic;
 }catch(e){if(profile===owner&&e.message==='SESSION')refreshAccount()}
}
function refreshAccount(){
 profile=null;resetView();ready=connect().catch(()=>{});
 toast('계정이나 프로필이 바뀌었어요. 다시 시작해 주세요.');
}
function notifyTabs(){try{localStorage.setItem('dorani-account-change',String(Date.now()))}catch{}}
window.addEventListener('storage',e=>{if(e.key==='dorani-account-change')refreshAccount()});
window.addEventListener('pageshow',e=>{if(e.persisted){loginPending=false;refreshAccount()}});
let loginReady=null,loginPending=false,connectionError=false,textLab=false;
const needsAccount=()=>!profile||(!profile.loggedIn&&(profile.loginRequired||!!profile.auth));
function welcomeAccount(){
 const loading=!profile&&!connectionError;
 const unavailable=!profile?.auth;
 const enabled=profile?.auth?.providers||[];
 const google=profile?.auth?.type!=='social'?'<div id="login" role="status">구글 로그인 연결 중…</div>':'';
 const social=(id,title,icon)=>enabled.includes(id)?btn('social:'+id,icon+title,'provider '+id,
  id==='naver'&&profile.auth.naverMembersOnly?'title="현재 네이버에 등록된 멤버만 로그인할 수 있어요."':''):'';
 const choices=google+social('kakao','카카오 로그인','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2C6 2 1 5.8 1 10.5c0 3 2 5.7 5.4 7.2l-1.1 4.1q-.2.8.6.4l4.9-3.3L12 19c6 0 11-3.8 11-8.5S18 2 12 2Z"/></svg>')+
  social('naver','네이버 로그인','<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="white" d="M2 2h7l6 9V2h7v20h-7L9 13v9H2Z"/></svg>');
 return '<div class="home-view sign-in"><div class="greeting">'+
  '<h1 class="title">'+(loading?'토키데이':'보호자 로그인')+'</h1>'+
  (!loading&&unavailable?'<p>연결을 확인하고 다시 시도해 주세요.</p>':'')+'</div>'+
  (loading?'<span role="status">로그인 확인 중…</span>':unavailable?btn('retry-login','다시 시도','google'):
   '<div class="login-choices">'+choices+'</div><small>공용 기기에서는 사용 후 로그아웃해 주세요.</small>')+'</div>';
}
let breakMinutes=0,breakTimer=null,connectedAt=null,priorTalkMs=0,breakShown=false;
function playedMs(){return priorTalkMs+(connectedAt===null?0:performance.now()-connectedAt)}
try{const n=Number(localStorage.getItem('talky-break'));if([5,10,15].includes(n))breakMinutes=n}catch{}
const esc=t=>String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function saveLook(){try{localStorage.setItem('dorani-appearance',JSON.stringify([s.skin,s.size,s.art,s.auto,s.manual,s.mediaSound]))}catch{}}
function restoreLook(){
 try{
  const [skin,size,art,auto,manual,mediaSound]=JSON.parse(localStorage.getItem('dorani-appearance'));
  if(['cream','mint','sky','lilac'].includes(skin)&&['normal','large'].includes(size)&&['small','normal','large'].includes(art)&&typeof auto==='boolean')Object.assign(s,{skin,size,art,auto,manual:manual===true,mediaSound:mediaSound!==false});
 }catch{}
 applyLook();
}
// Keep the old call open just long enough to finish crediting its last answer.
const credits=new Set(),closingCalls=new Set();
function api(path,data={}){
 if(path==='realtime/close'){
  // Stop tracks immediately, credit the last answer, then close under the old session.
  const closing=credits.size?Promise.allSettled([...credits]).then(()=>request(path,data)):request(path,data);
  closingCalls.add(closing);
  const done=()=>closingCalls.delete(closing);
  closing.then(done,done);
  return closing;
 }
 const pending=request(path,data);
 if(path==='realtime/progress'||path==='growth/worksheet'||path==='picnic/complete'||path==='history/preference'){
  credits.add(pending);
  const done=()=>credits.delete(pending);
  pending.then(done,done);
 }
 return pending;
}
async function request(path,data){
 if(path!=='session'&&profile?.historyTag)data={tag:profile.historyTag,...data};

 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),path==='story-recall'||['story-memory','play-memory'].includes(path)&&data.action==='read'?1400:21000);
 try{
   const r=await fetch('/api/'+path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Dorani':'web'},signal:controller.signal,
       body:JSON.stringify(data),keepalive:path==='realtime/close'||path==='history/append'});
   const result=await r.json();
   if(!r.ok)throw Error(result.error);
   return result;
 }finally{clearTimeout(timer)}
}
let connection=0,lastCheck=0;
async function connect(){
 const requestId=++connection;
 connectionError=false;
 let next;
 try{next=await api('session')}catch{
  if(requestId===connection){profile=null;connectionError=true;if(s.home)draw()}
  return;
 }
 if(requestId!==connection)return;
 profile=next;lastCheck=Date.now();
 s.buddy=profile.buddy;s.lang=profile.lang;
 if(s.home)draw();
 if(panel==='settings')renderPanel();
 if(panel==='growth'){growth.init();renderPanel();growth.load()}
}
function account(){
 const note='<p>실시간 음성과 대화 맥락은 OpenAI로 전송되며 API 사용료가 발생해요. 한 번에 최대 10분까지 대화할 수 있어요. “그만”이라고 말하거나 화면 위의 그만을 누르면 마이크가 꺼져요.</p><p>대화 기록에서 저장을 켜면 대화 글과 음성 인식문, 퀴즈가 해당 프로필에 남아요. 녹음 파일은 보관하지 않아요. 보호자만 직접 체험하고 아동의 음성이나 개인정보는 보내지 마세요.</p>';
 if(profile?.loggedIn)return '<div class="information"><p>'+esc(activeChild()?.name)+' 프로필에서 친구와 '+profile.turns+'번 주고받았어요. 친구와 언어, 학습 진도와 출석을 다음에도 기억할게요.</p>'+note+btn('logout','로그아웃','pill')+btn('eraseConfirm','모든 프로필과 학습 기록 삭제','text-only')+'</div>';
 return '<div class="information"><p>로그인 없이 둘러보는 중이에요. 이 기기에서는 학습 기록을 저장하지 않아요.</p>'+btn('close','확인','pill')+'</div>';
}
async function showLogin(){
 const target=byId('login');
 loginReady=null;
 if(!target||!profile?.auth)return;
 const owner=profile;
 const current=()=>owner===profile&&target.isConnected;
 try{
  if(profile.auth.type==='firebase'){
   const base='https://www.gstatic.com/firebasejs/13.5.1/';
   const [app,auth]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
   const fb=app.getApps().length?app.getApp():app.initializeApp(profile.auth.firebase);
   const client=auth.getAuth(fb);
   await auth.setPersistence(client,auth.inMemoryPersistence);
   if(!current())return;
   loginReady=async()=>{
     if(!current())return;
     const provider=new auth.GoogleAuthProvider();
     provider.setCustomParameters({prompt:'select_account'});
     const cred=await auth.signInWithPopup(client,provider);
     try{const token=await cred.user.getIdToken();if(owner===profile)await signIn(token)}finally{await auth.signOut(client)}
   };
   target.innerHTML=btn('google','<span class="google-mark" aria-hidden="true"></span>구글 로그인','google');
  }else{
   if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
    const js=document.createElement('script');js.src='https://accounts.google.com/gsi/client';js.onload=resolve;js.onerror=reject;document.head.append(js);
   });
   if(!current())return;
   target.textContent='';
   google.accounts.id.initialize({client_id:profile.auth.clientId,nonce:profile.nonce,auto_select:false,callback:r=>{if(current())signIn(r.credential).catch(loginError)}});
   google.accounts.id.renderButton(target,{type:'standard',theme:'outline',size:'large',locale:'ko'});
  }
 }catch{if(current())target.innerHTML='<p>구글에 연결하지 못했어요.</p>'+btn('retry-login','다시 시도','google')}
}
async function signIn(credential){
 if(profile?.loggedIn||!profile?.auth)return;
 const owner=profile,next=await api('google',{credential});
 if(owner!==profile||!next.loggedIn)return;
 profile=next;lastCheck=Date.now();loginReady=null;notifyTabs();
 resetView();
 if(next.firstLogin)showProfiles('setup');
 else openEntry();
}
async function loginError(error){
 if(profile?.loggedIn)return;
 // In the developer view only, expose a short SDK code, never provider
 // messages, authorization URLs, credentials or account information.
 const code=/^auth\/[a-z-]{1,60}$/.test(error?.code)?error.code:
   ['GOOGLE','SESSION','ORIGIN'].includes(error?.message)?error.message:'retry';
 toast('로그인을 마치지 못했어요. 다시 시도해 주세요.');
 await connect();
 if(profile?.loggedIn)openEntry();
 else if(location.hash==='#developer'&&byId('login')){
  const status=document.createElement('span');
  status.textContent='Login · '+code;
  byId('login').parentElement.append(status);
 }
}
function help(){
 return `<div class="information"><p>“같이 놀자!”를 누르고 “안녕” 하고 말을 걸어 봐. 그만하려면 “그만”이라고 말해 줘.</p>
 <ul><li>“토키야, 두 번째 프로필로 바꿔 줘.” “하늘 프로필로 바꿔 줘.”</li><li>“오늘 별 몇 개 모았어?”, “내 성장 기록 보여 줘”</li><li>“레벨 테스트”, “영어책 읽어 줘”, “파닉스 하자”, “단어 복습”, “역할놀이”</li><li>“토키 불러 줘.” “루루랑 일본어로 이야기하자.”</li><li>“영어로 해 줘.” “한국어로 돌아가자.”</li><li>“중국어로 바꿔 줘.”</li><li>“딸기 먹고 싶어.” “힌트.” “계속.”</li><li>“기차 그림 퀴즈 내 줘.” “단어 맞히기 하자.”</li><li>낱말이나 번호로 답해 봐. “그냥 얘기하자”도 좋아!</li></ul>
 <p>보호자가 로그인하면 네 언어로 실시간 음성 대화를 체험할 수 있어요. AI가 말을 잘못 알아듣거나 틀린 답을 할 수 있어요.</p>`+btn('settings','설정으로','pill')+'</div>';
}
let recordAction,letterAction;
const interestSheet=['우리 아이 관심사',()=>'<div class="interest-card"></div>'];
const sheets={interests:interestSheet,firstInterests:interestSheet,letters:['토키의 하루 편지',()=>letterCard(activeChild()?.name,btn,esc)],developer:['개발자 도구',developer],settings:['설정',settings],
 friends:['이야기 친구',()=>options(friends())],soundSettings:['소리와 쉬는 시간',soundSettings],displaySettings:['화면 꾸미기',displaySettings],help:['이렇게 말해 봐',help],account:['보호자 계정',account],
 install:['토키데이를 홈 화면에',()=>installContent(install,btn)],
 eraseConfirm:['모든 프로필을 지울까요?',()=>'<div class="information"><p>이 계정에 연결된 모든 아이의 프로필, 관심사, 출석과 성장 기록, 또래 비교 설정, 진단·복습·독서 기록, 대화 원문과 횟수, 친구, 언어를 지우고 모든 기기에서 로그아웃해요. 되돌릴 수 없어요.</p>'+btn('erase','모든 프로필 삭제','pill')+btn('close','취소','tertiary')+'</div>']};
function renderPanel(){
 if(panel==='profiles'){
  dialog.innerHTML=profileView({profiles:profile.profiles,activeProfile:profile.activeProfile,mode:profileMode,id:profileTarget,draft:familyQuestions},btn,esc);
  return;
 }
 if(panel==='growth'){dialog.innerHTML=growth.render();return}
 let [title,body]=sheets[panel];
 if(panel==='firstInterests'&&familyOrder?.length>1)title='우리 아이 관심사 · '+(familyOrder.indexOf(profile.activeProfile)+1)+' / '+familyOrder.length;
 const focus=dialog.contains(document.activeElement)?document.activeElement.dataset.do:null;
 const badge=panel==='install'?'<div class="app-badge"><img width="80" height="80" src="/icon-180.png" alt=""></div>':'';
 dialog.innerHTML=`<div class="dialog-head">${badge}<h2 id="dialog-title">${title}</h2>${btn('close',icon('close'),'round',captionLabel('닫기'))}</div>`+body();
 if(focus)dialog.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
 if(panel==='interests'||panel==='firstInterests'){
  const first=panel==='firstInterests';
  mountInterests({root:dialog.querySelector('.interest-card'),owner:profile,child:activeChild(),first,
   current:()=>profile,api,esc,expired:message=>{refreshAccount();if(message)toast(message)},
   finish:saved=>{
    if(first)return nextInterest();
    openPanel('settings');
    if(saved)toast(profile.interests.topics.length?'다음 대화부터 고른 주제로 시작해요.':'저장한 주제를 지웠어요.');
   }});
 }
 if(panel==='letters')letterAction=mountLetter({root:dialog.querySelector('.letter-card'),owner:profile,current:()=>profile,api,expired:refreshAccount});
 if(panel==='developer'&&profile?.loggedIn)recordAction=mountRecords({root:dialog.querySelector('.records-card'),owner:profile,current:()=>profile,api,journal,expired:refreshAccount});
}
function openPanel(which){
 clearTimeout(toastTimer);byId('toast').hidden=true;
 if(!panel)returnTo=document.activeElement;
 if(panel==='growth')growth.close();
 stopVoice();stopAudio();
 if(which==='growth')growth.init();
 panel=which;overlay.hidden=false;overlay.dataset.panel=which;
 byId('app').setAttribute('inert','');byId('tablet-bar').setAttribute('inert','');
 renderPanel();dialog.scrollTop=0;dialog.focus({preventScroll:true});
 if(which==='growth')growth.load();
}
function dismissPanel(){
 if(profileSaving)return;
 const welcome=panel==='firstInterests';
 shut();
 if(welcome)greetHome();
}
function shut(){
 if(panel==='growth')growth.close();
 if(panel==='developer')recordAction=null;
 if(panel==='letters')letterAction=null;
 if(!panel)return;
 if(panel==='firstInterests')familyOrder=null;
 if(panel==='profiles')familyQuestions=null;
 if(panel==='install'){install.later();queueMicrotask(()=>greetHome())}
 byId('app').removeAttribute('inert');byId('tablet-bar').removeAttribute('inert');
 panel='';overlay.hidden=true;dialog.innerHTML='';
 if(returnTo?.isConnected)returnTo.focus({preventScroll:true});
 else if(returnTo?.dataset.do==='growth')byId('tools').querySelector('.growth-badge')?.focus({preventScroll:true});
 returnTo=null;
}


const artKeys={berries:0,apple:1,tree:3,flowers:4,yes:'yes',no:'no'};
function playingControls(){
 if((line.landing||line.practiceQuestion)&&!Mic.active)return '<div class="line-buttons">'+playButton('welcome','다시 듣기','pill')+'</div>';
 if(line.study||line.care)return '<div class="line-buttons">'+playButton('study','다시 듣기','pill')+'</div>';
 if(line.math)return '<div class="line-buttons">'+playButton('math','다시 듣기','pill')+'</div>';
 if(Mic.active)return "";
 return line.clip===null?'':`<div class="line-buttons">${playButton('line','다시 듣기','pill')}${playButton('slow','천천히','slow')}</div>`;
}
const answerForm=`<form id="write" autocomplete="off"><input type="text" id="words" aria-label="글로 대답하기" maxlength="200" placeholder="글로 대답하기" autocapitalize="sentences" enterkeyhint="send"><button type="submit" aria-label="보내기" class="send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 11 7-7 7 7m-7-7v16" stroke="currentColor" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form>`;
function art(card){
 return typeof card.image==='number'?sticker(card.image):'<span class="emoji" aria-hidden="true">'+card.image+'</span>';
}
function offer(){
 const picture=book.kind(book.offer)==='picture';
 return btn('workbook',icon('bubble')+(picture?book.offer.labels[0]+' 그림 찾아볼까?':'그림 보고 낱말 맞혀 볼까?')+icon('chev','chev'),'try-game');
}
function discovery(){
 const {card,won}=book.reward;
 const word=card.labels[s.lang];
 const picnic=profile?.picnic;
 const award=picnic?(picnic.completedScene?picnic.completedScene+' 그림 완성!':picnic.finished?'소풍 그림을 다 완성했어!':picnic.scene+' · 그림 조각 '+picnic.within+' / 3'):'';
 return `<div class="discovery" role="status"><span class="found-art">${art(card)}</span>
 <div><b>${won?'찾았다!':'같이 읽자!'} ${word}${s.lang?' · '+card.labels[0]:''}</b>
 <span lang="${languages[s.lang][0]}">${card.examples[s.lang]}</span>${award?'<small class="picnic-progress">'+esc(award)+'</small>':''}</div></div>`;
}
function worksheetPrompt(){
 if(!guided(s))return book.prompt(s.lang);
 const {mode,card}=book.round;
 return mode==='picture'?'“'+card.labels[1]+'” 그림을 찾아볼까?':'이걸 영어로 뭐라고 할까?';
}
function worksheet(){
 const {card,options,mode,misses,hint,translate}=book.round;
 const picture=mode==='picture',lang=languages[s.lang][0];
 const tiles=options.map((c,i)=>btn('pick:'+i,
   '<span class="num">'+(i+1)+'</span>'+(picture?art(c):'<span lang="'+lang+'">'+c.labels[s.lang]+'</span>'),
   'tile',captionLabel((i+1)+'번 '+c.labels[picture?0:s.lang])+(misses.includes(i)?' disabled':''))).join('');
 return `<div class="talk-view live quiz ${mode}">
  <div class="speech">
   <div class="scene-top"><span class="place">${icon('bubble')}${picture?'그림 찾기':'낱말 맞히기'}</span>${btn('leaveQuiz','다음에 할래','captions')}</div>
   <div class="exercise">
    <div class="riddle">${picture?'':'<div class="target" role="img" aria-label="'+card.labels[0]+'">'+art(card)+'</div>'}
     <h1 class="phrase" lang="${guided(s)?'ko':lang}">${worksheetPrompt()}</h1></div>
    <div class="tiles">${tiles}</div>
    <div class="coach">${hint?'<span role="status">'+(translate?'맞아! '+languages[s.lang][2]+'로도 찾아볼까? ':misses.length?'다시 볼까? ':'')+book.hint(s.lang)+'</span>':
     '<span>말하거나 꾹 눌러 봐!</span>'+btn('clue',icon('bulb')+'힌트','hint')}</div>
   </div>
  </div>
  <div class="answers">${textLab?answerForm:voiceStatus()}</div>
 </div>`;
}
async function teach(result){
 if(!result)return;
 stopAudio();s.hint=0;thinking=false;problem='';
 let phrase,picnic;
 const call=Mic.id,owner=profile;
 if(book.round){
   book.round.translate=result==='translate';
   phrase=book.round.hint?(book.round.translate?'맞아! '+languages[s.lang][2]+'로 찾아볼까? ':'')+book.hint(s.lang):worksheetPrompt();
 }else if(book.reward){
   const {card,won}=book.reward;
   if(result==='won'||result==='show')picnic=await creditWorksheet(card.labels[1]);
   if(owner!==profile||call!==Mic.id||s.home)return;
   const next=book.nextQuestion(line.text,s.lang);
   if(next){
     line={...(guided(s)?spokenPrompt(next):next),buddy:s.buddy,lang:s.lang,phase:'chat',clip:null,followUp:card.labels[1]};
     s.caption=0;
   }
   phrase=(won?['찾았다!','You found it!','できたね！','找到了！']:['같이 읽자!','Let’s read together!','一緒に読もう！','一起读吧！'])[guided(s)?0:s.lang]+' '+card.labels[s.lang]+'. '+(next?(guided(s)?next.ko:next.text):card.examples[s.lang]);
 }else phrase=['좋아, 계속 얘기하자.','Okay, let’s keep talking!','うん、お話ししよう！','好，我们继续聊吧！'][guided(s)?0:s.lang];
 if(picnic?.earned){
  picnicAgain=picnic.today<picnic.limit&&!picnic.completedScene;
  phrase+=picnic.completedScene?(picnic.complete===1?' 소풍 그림이 완성됐어! 모자나 목도리를 골라 줄래?':' 소풍 그림이 완성됐어! 함께 해줘서 고마워.'):' 소풍 그림 조각을 하나 모았어!';
  if(picnicAgain)phrase+=' 다른 그림도 찾아볼까?';
 }
 draw();
 face.react(cueFor('',phrase,result));
 journal.add('assistant',phrase,Mic.listening?'voice':'quiz','',{source:'worksheet'});
 Mic.reply(phrase);
}
function practice(value,cmd){
 const result=book.interpret(value,s.lang,cmd?.action,line.text);
 if(result){if(!Mic.listening)journal.add('user',value,'quiz');teach(result);return true}
 return false;
}

// An example belongs to one visible question. Listening, copying or opening
// a hint is never a submitted answer or a transcript.
let support=initialSupport(),clips=[],prompt=null,lessonTrack=null,cancelWait=()=>{},saveQueue=Promise.resolve();
function preparePrompt(){
 const owner=s.home||puzzle||proposal||book.round||recap||picnicGame||picnicResult?null:unit||line;
 if(prompt?.owner===owner&&owner){if(lessonTrack)endSample();return}
 cancelWait();
 if(lessonTrack)endSample();
 const info=owner?guideFor(unit,line):null;
 prompt=info?{...info,owner,display:info.exam||info.clarify||info.recast||info.landing?0:support.level,at:performance.now(),last:-1}:null;
}
function allowThinking(afterAudio=false){
 // An active call is paced by playout, never by a transcript or repaint.
 if(!afterAudio&&Mic.active)return;
 cancelWait();
 const p=prompt,call=Mic.id;
 if(!p||p.used||p.exam||p.manual||p.played||lessonTrack||playing||paused||thinking||Mic.speaking||panel||s.home||document.hidden)return;
 const suggestion=afterAudio&&Mic.listening&&s.auto&&!s.manual&&s.lang===1&&spokenHelp(p);
 if(!p.display&&!suggestion)return;
 cancelWait=waitForAnswer({
  level:support.level,
  active:()=>p===prompt&&call===Mic.id&&!p.manual&&!p.played&&!p.used&&!panel&&!journal.open&&!s.home&&
   !document.hidden&&!paused&&!lessonTrack&&!playing&&!thinking&&!busy&&!lock&&!Mic.speaking&&!Mic.held&&
   document.activeElement!==byId('words')&&(!suggestion||Mic.listening),
  pending:()=>Mic.receiving||Mic.pending,
  reveal:()=>{if(p.display){p.display=0;p.assisted=true;redrawGuide()}},
  speak:suggestion?()=>playSample(suggestion.index,false,true,suggestion.lead):null
 });
}
function redrawGuide(){
 const el=talk.querySelector('.sample-panel');
 if(!el||!prompt)return;
 el.outerHTML=renderGuide(prompt,esc,icon);
}
function readyToAnswer(){
 if(puzzle)return;
 if(lessonTrack||playing||Mic.speaking)return;
 if(!prompt){
  // An invitation is not an English exercise. Give a non-reader one
  // spoken way in, without starting a timer loop or submitting an answer.
  const hint=openingHint(line);
  if(!hint||thread.talkOnly||thread.personal||unit||proposal||book.round||picnicGame||
     !s.auto||s.manual||!Mic.listening||line.invited)return;
  const owner=line,call=Mic.id;
  cancelWait();
  cancelWait=waitForAnswer({
   level:0,opening:true,active:()=>line===owner&&Mic.id===call&&Mic.listening&&!owner.invited&&
    !unit&&!proposal&&!book.round&&!picnicGame&&!panel&&!journal.open&&!document.hidden&&
    !s.home&&!paused&&!busy&&!playing&&!thinking&&!Mic.speaking&&document.activeElement!==byId('words'),
   pending:()=>Mic.receiving||Mic.pending,reveal:()=>face.react('curious'),
   speak:()=>{
    owner.invited=true;
    if(owner.landing?.stage==='idea'){
     const demo=modelCurrentPlay(owner);
     if(demo){
      setLine({...owner,...demo,invited:true});
      draw();
     }
    }
    sayTeacher(hint,false,false,'prompt');
   }
  });
  return;
 }
 if(prompt.used)return;
 prompt.at=performance.now();
 allowThinking(true);
}
function observe(value,e){
 const p=prompt;
 if(!p||p.used||e?.uncertainNumber||p.exam||p.clarify||p.recast||safetyRisk(value)||supportive(value))return false;
 p.used=true;
 cancelWait();
 const signal=evidence({question:p.question,examples:p.rows,value,assisted:p.assisted,
  spoken:!!e,elapsed:(e?.speechAt??performance.now())-p.at,hidden:p.display!==0});
 const warming=support.seen<3;
 support=adjustSupport(support,signal);
 const tag=profile.historyTag,session=profile;
 // Only a category crosses the wire. Do not block speech on persistence.
 saveQueue=saveQueue.catch(()=>{}).then(async()=>{
  if(profile!==session)return;
  const data=await api('support',{signal,tag});
  if(profile===session&&study&&data.book&&!unit)study.book=data.book;
 }).catch(()=>{});
 return warming&&support.seen===3&&!study.result&&!study.active;
}
function endSample(){
 const t=lessonTrack;
 if(!t)return;
 lessonTrack=null;
 clearTimeout(t.timeout);t.track.clear();
 if(t.media){audio.pause();face.clip(null);audio.onplaying=audio.onerror=null;Mic.clipEcho('')}
 if(t.live&&Mic.id===t.call&&playing==='sample')Mic.localAnswer([],false);
 if(playing==='sample')playing='';
 updatePlayer();paint();
}
function handOff(t){
 if(!t||lessonTrack!==t||playing!=='sample')return;
 clearTimeout(t.timeout);
 if(t.media){audio.onplaying=audio.onerror=null;face.clip(null);Mic.clipEcho('');t.media=false}
 t.track.again();
 playing='';updatePlayer();paint();
}
async function playSample(index,slow=false,viaVoice=false,lead=''){
 if(!prompt||busy||lock||s.home||panel||document.hidden||Mic.held)return;
 clearTimeout(boardTimer);
 if(lessonTrack?.index===index&&!viaVoice&&playing==='sample'){endSample();return}
 stopAudio();
 if(prompt?.locked){
  if(!await studyAction('hint',{},false,true)||!prompt?.exam||prompt.locked||panel)return;
 }
 const p=prompt;
 if(!p?.rows?.[index])return;
 cancelWait();
 p.last=index;p.assisted=true;p.played=true;
 if(p.display){p.display=0;redrawGuide()}
 const el=talk.querySelector('.sample-panel');
 if(!el)return;
 const text=p.rows[index].en;
 const track=tracking(el,index,text,slow,()=>{if(lessonTrack===t)endSample()});
 const t=lessonTrack={index,track,call:Mic.id};
 const onSpeech=lead?()=>{if(lessonTrack===t&&playing==='sample')endSample()}:null;
 const tile=el.querySelector('[aria-pressed=true]');
 const scroll=tile.closest('.studio,.live');
 if(scroll&&tile.getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)
  scroll.scrollTop+=tile.getBoundingClientRect().bottom-scroll.getBoundingClientRect().bottom+10;
 if(Mic.listening)Mic.localAnswer([],false);
 problem='';thinking=false;playing='sample';paint();
 const failed=()=>{
  if(t!==lessonTrack)return;
  endSample();toast('소리가 안 들리면 문장을 보며 말해 봐.');
 };
 if(lead){
  t.live=true;el.querySelector('.sample-title').textContent=lead;
  t.timeout=setTimeout(failed,12000);
  const ok=await Mic.narrate(lead,false,null,onSpeech);
  if(lessonTrack!==t)return;
  clearTimeout(t.timeout);t.live=false;
  if(!ok||p!==prompt||Mic.id!==t.call||!Mic.listening||Mic.receiving||Mic.pending||
     panel||journal.open||document.hidden||s.home||paused||busy||Mic.held){endSample();return}
 }
 t.timeout=setTimeout(failed,15500);
 const speak=async()=>{
  if(t!==lessonTrack||t.live)return;
  if(t.media){t.media=false;audio.onplaying=audio.onerror=null;audio.pause();face.clip(null);Mic.clipEcho('')}
  if(!Mic.listening){endSample();reconnectForVoice();return}
  t.live=true;
  const ok=await Mic.narrate(text,slow,()=>track.start(),onSpeech);
  if(t!==lessonTrack)return;
  t.live=false;
  if(ok)handOff(t);else failed();
 };
 const clip=s.buddy===TALKY&&exampleClip(p.rows[index],clips);
 if(!clip?.url)return speak();
 t.media=true;
 Mic.clipEcho(text,onSpeech);
 audio.src=clip.url;audio.playbackRate=slow?.73:1;
 face.clip(null,clip.poses);
 audio.onplaying=()=>{if(lessonTrack===t)track.start(audio,clip.starts)};
 audio.onerror=()=>speak();
 audio.play().catch(speak);
}
function handleSample(value,e){
 if(!prompt||busy||panel||safetyRisk(value)||supportive(value))return false;
 const help=e&&asksForModel(value)&&spokenHelp(prompt);
 if(help){
  Mic.localAnswer(e.itemIds,false);
  playSample(help.index,false,true,help.lead);
  return true;
 }
 const request=sampleRequest(value,prompt.last);
 if(request&&request.i>=prompt.rows.length&&!prompt.locked)request.i=0;
 if(!request)return false;
 if(e)Mic.localAnswer(e.itemIds,false);
 else if(byId('words')){byId('words').value='';byId('words').blur()}
 playSample(request.i,request.slow,true);
 return true;
}
function warmConversation(){
 return s.lang===1&&!study?.active&&!study?.result&&!study?.review?.due&&support.seen<3;
}
function demonstratePlayCue(demo){
 cancelWait();heard='';problem='';
 setLine({...demo,invited:true,buddy:s.buddy,lang:s.lang,clip:null,phase:'chat'});
 // Remember only a known activity, never the disputed word. There
 // must still be two new confirmed turns and a matching modelled word.
 if(boardTurns===0)demonstrated=playWord(line.landing?.topic)||'';
 clarified=line.landing;
 draw();sayTeacher(line.text,false,false,'prompt');
}
function memoryView(){
 const m=profile?.stories?.enabled?{...profile.memory,stories:profile.stories}:profile?.memory;
 return m?.mode==='multi'?{...m,preferred:profile.interests?.topics||[]}:m;
}
// Revalidate only before a cross-call reference, never on every word.
// Discard the pending reply if the speaker, call, consent or turn changed.
async function refreshMemory(owner){
 const prior=owner.memory;
 try{
  const {memory}=await api('play-memory',{action:'read',tag:owner.historyTag});
  if(owner!==profile||prior!==owner.memory)return false;
  if(prior.version===memory.version&&JSON.stringify(prior)===JSON.stringify(memory))return true;
  owner.memory=memory;
  if(prior.version!==memory.version){
   thread={noRecall:true};
   if(!s.home&&sceneOf(line?.landing))setLine({...entryLine(s.lang,s.buddy),lang:s.lang,buddy:s.buddy,phase:'chat',clip:null});
   if(panel==='settings')renderPanel();
   return false;
  }
  if(panel==='settings')renderPanel();
  return true;
 }catch(err){
  if(profile===owner&&err.message==='SESSION')refreshAccount();
  return false;
 }
}
async function refreshStories(owner){
 const prior=owner.stories;
 if(!prior)return;
 try{
  const {stories}=await api('story-memory',{action:'read',tag:owner.historyTag});
  if(profile!==owner||owner.stories!==prior)return;
  if(prior.version!==stories.version&&thread.storyItem)thread={storyMuted:true};
  owner.stories=stories;
  if(panel==='settings'&&JSON.stringify(stories)!==JSON.stringify(prior))renderPanel();
 }catch(err){if(profile===owner&&err.message==='SESSION')refreshAccount()}
}
async function recallVoice(word,e,cmd){
 const owner=profile,call=Mic.id,turn=voiceTurn,was=line;
 if(!owner.memory?.enabled&&!owner.stories?.enabled||unit||book.round||!welcoming(s)||busy)return false;
 const r=landingTurn(line,word,cmd,Mic.recent,thread,memoryView());
 const current=()=>owner===profile&&call===Mic.id&&turn===voiceTurn&&was===line&&!document.hidden&&!panel&&!s.home;
 if(r?.unavailable)return welcomeVoice(word,e,cmd,memoryView(),r);
 if(r?.recall||r?.eraseStory){
  const {version,revision,items}=owner.stories;
  let ok=false;
  try{
   const base={version,revision,tag:owner.historyTag};
   const res=r.recall?await api('story-recall',{...base,id:call,item:r.recall.id,auto:r.recall.auto,
    told:items.find(x=>x.id===r.recall.id)?.told}):
    e.voiceItem?await api('story-memory',{...base,action:'remove',id:r.eraseStory}):null;
   if(!current())return true;
   if(res&&owner.stories.version===version){
    owner.stories=res.stories;ok=res.ok;
    if(r.eraseStory)notifyTabs();
   }
  }catch(err){if(err.message==='SESSION'&&owner===profile)refreshAccount()}
  if(!current())return true;
  if(ok||r.eraseStory)return welcomeVoice(word,e,cmd,memoryView(),r);
  // An offline, superseded or already used suggestion must not be narrated.
  const fallback=r.recall.auto?null:{resume:true,muteStory:true,line:{text:'그건 잘 모르겠어. 지금 네 얘기를 듣고 있어.',ko:'',examples:[],landing:{stage:'chat',topic:'hello'}}};
  return welcomeVoice(word,e,cmd,null,fallback);
 }
 if(!owner.memory?.enabled||!r?.past&&!Object.hasOwn(r||{},'forget')&&!(r?.resume&&/지난번/.test(r.line?.text)))return false;
 const fresh=await refreshMemory(owner);
 if(!current())return true;
 if(!fresh&&Object.hasOwn(r,'forget')){
  // No stale deletion on network failure. Still honour the request to
  // stop recalling the scene in this call without forwarding it to a model.
  return welcomeVoice(word,e,cmd,{enabled:true,mode:'multi',items:[]});
 }
 if(fresh&&r.forget&&owner.memory.items?.some(x=>x.id===r.forget)){
  const {version,revision}=owner.memory;
  try{
   const data=await api('play-memory',{version,revision,action:'remove',id:r.forget,tag:owner.historyTag});
   if(owner===profile){owner.memory=data.memory;notifyTabs()}
  }catch{if(owner===profile)await refreshMemory(owner)}
  if(!current())return true;
 }
 return welcomeVoice(word,e,cmd,fresh?owner.memory:null);
}
function welcomeVoice(word,e,cmd,memory=memoryView(),checked=null){
 if(unit||book.round||busy||arithmetic(word,s.lang,line.math)||studyCommand(word,null)||
    /퀴즈|그림\s*찾|문제\s*내|quiz/i.test(word))return false;
 if(proposal&&lessonIntent(word,null,proposal)&&ideaRequest(word)!=='lead')return false;
 if(!line.math&&(cmd?.action==='restart'||cmd?.action==='switch'&&cmd.lang!=null&&cmd.buddy==null)){
  Mic.localAnswer(e.itemIds,false);
  stopAudio();proposal=null;paused=false;heard='';guide='';
  if(cmd.action==='switch'&&playingIdea(line.landing?.stage))Mic.remember(word,line.text);
  const lang=cmd.lang??s.lang;
  const stage=cmd.picnic?'picnic':cmd.guided?(cmd.stage||'together'):cmd.lang===1?'englishChat':cmd.lang===0?'korean':null;
  const next=switchScene(thread,cmd)||(stage==='englishChat'?englishConversation(line.landing,s.buddy):stage?landingLine(stage,undefined,s.buddy):entryLine(lang,s.buddy));
  setLine({...next,lang,immersion:cmd.lang===1&&!cmd.guided,buddy:s.buddy,clip:null,phase:cmd.picnic?'picnic':'chat'});
  draw();sayTeacher(line.text,false,false,'prompt');progress(false,null,'',undefined,next.landing||{stage});return true;
 }
 if(!welcoming(s))return false;
 const result=checked||landingTurn(line,word,cmd,Mic.recent,thread,memory);
 if(!result)return false;
 proposal=null;recap=null;paused=false;
 stopAudio();guide='';spokenLine='';thinking=false;
 if(result.silent){
  Mic.localAnswer(e.itemIds,false);face.react('gentle');draw();return true;
 }
 if(result.replay){
  Mic.localAnswer(e.itemIds,false);
  sayTeacher(line.text,false,cmd?.action==='slow');return true;
 }
 if(!e.local)thread=advanceThread(thread,result);
 learnerSpeech(word,e);heard=word;
 if(result.free){
  thinking=true;
  Mic.reply(null,1,'',false,'',undefined,resting(line.landing?.stage)?'rest':'teacher',{child:word,voiceItem:e.voiceItem,teacher:line.text,hint:sceneHint(thread),story:result.story});
  draw();return true;
 }
 Mic.localAnswer(e.itemIds,false);
 Mic.remember(word,line.text);
 if(result.credit)observe(word,e);
 setLine({...result.line,buddy:s.buddy,lang:result.line.samples?.length||result.credit?1:s.lang,clip:null,phase:'chat'});
 draw();face.react(line.landing?.stage==='rest'||line.landing?.stage==='easy'?'gentle':cueFor(word,line.text)||'joy');
 const next=line.landing;
 const story=result.note&&e.voiceItem&&!e.local&&!e.uncertainStart&&!e.uncertainNumber&&
  !prompt?.assisted&&!unit&&!book.round&&!picnicGame&&profile.stories?.enabled?
  {...result.note,version:profile.stories.version,seq:++storySeq}:undefined;
 const answerId=result.credit?e.itemIds[0]:undefined;
 const spoken=line,call=Mic.id,turn=voiceTurn;
 sayTeacher(line.text,false,false,'guided').then(ok=>{
  if(ok&&call===Mic.id&&line===spoken&&turn===voiceTurn){
   if(result.storyItem||result.muteStory||result.unavailable||Object.hasOwn(result,'eraseStory')){
    progress(false,null,spoken.text,undefined,undefined,'chat',undefined,undefined,story);
    return;
   }
   progress(!!answerId,null,spoken.text,answerId,next,undefined,e.local||e.uncertainStart||result.assist||result.resume&&!result.dismiss?null:'voice',result.dismiss?{dismiss:result.dismiss}:{event:eventFor(next,word,'voice')});
   if(!e.local)offerBoard(spoken,call);
  }
 });
 return true;
}
function noteInterest(word){
 const owner=profile,topic=interestFromText(word);
 if(!owner?.loggedIn||!owner.picnic?.personal||!topic)return;
 api('picnic/interest',{tag:owner.historyTag,topic}).then(data=>{
  if(profile===owner&&owner.picnic?.personal){owner.picnic.personal=data.picnic.personal;owner.picnic.interest=data.picnic.interest;}
 }).catch(()=>{});
}
function learnerSpeech(word,e){
 // An acoustic guess is useful to keep chatting but isn't a verbatim
 // transcript or evidence for reports, interests, or pronunciation.
 if(e?.local)return;
 if(!puzzle&&!unit&&!book.round&&!picnicGame&&!proposal)boardTurns++;
 if(!picnicGame&&!e?.uncertainStart)noteInterest(word);
 const elapsed=prompt&&e.speechAt-prompt.at;
 const measured=prompt&&!prompt.exam&&!prompt.used&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=120000;
 journal.add('user',word,'voice','',{usedHint:prompt&&!prompt.exam&&!prompt.used?!!prompt.assisted:null,
  responseMs:measured?Math.round(elapsed):null});
}
function earlyResponse(word,e){
 if(unit||proposal||book.round||!warmConversation()||safetyRisk(word)||supportive(word)||/[가-힣]/.test(word))return false;
 if(line.phase!=='picnic'||!prompt)return false;
 const next=picnicNext(prompt.question,word);
 if(!next||support.seen>=2)return false;
 learnerSpeech(word,e);
 observe(word,e);
 Mic.localAnswer(e.itemIds,false);
 heard=word;
 stopAudio();guide='';spokenLine='';thinking=false;
 line={...(guided(s)?spokenPrompt(next):next),buddy:s.buddy,lang:1,clip:null,examples:[],phase:'picnic'};
 journal.add('assistant',line.text,'voice',line.ko,{source:'guided'});
 draw();face.react('joy');sayTeacher(line.text);
 progress(true,null,line.text,e.itemIds[0]);
 return true;
}


function renderPicnicGame(){
 const view=gameView(picnicGame);
 if(!view)return '';
 const quiet=pictureBreaks();
 const reveal=quiet&&picnicGame.tries>=2&&!picnicPaused;
 const options=view.options.map((option,index)=>btn('picnic-pick:'+index,
  '<span class="picnic-number">'+(index+1)+'</span><span class="picnic-option-art" aria-hidden="true">'+esc(option.icon)+'</span><span class="picnic-option-label">'+esc(option.ko)+'</span>',
  'picnic-option'+(reveal&&option.en===view.correct?' picture-clue':''),'aria-label="'+(index+1)+'번 '+esc(option.ko)+'"')).join('');
 return '<div class="talk-view live quiz picnic-game" data-game="'+esc(view.id)+'"><div class="speech">'+
  '<div class="scene-top"><span class="place">'+icon('bubble')+esc(view.title)+'</span>'+btn('picnic-leave','다음에 할래','captions')+'</div>'+
  '<div class="picnic-stage">'+picnicScene(profile?.picnic)+'<div class="picnic-stage-text"><span>토키와 함께 · '+(view.step+1)+' / '+view.total+'</span>'+
  '<h1 class="phrase">'+esc(view.prompt)+'</h1></div></div>'+
  '<div class="picnic-options">'+options+'</div><p class="picnic-tip">'+(picnicPaused?'천천히 생각해도 돼. “계속”이라고 말해 줘.':reveal?'반짝이는 그림을 눌러 볼까?':'말하거나 그림을 눌러 줘.')+'</p>'+
  (!picnicPaused&&quiet?btn('picnic-hint',icon('bulb')+' 힌트 듣기','hint'):'')+
  '</div><div class="answers">'+(textLab?answerForm:voiceStatus())+'</div></div>';
}
function renderPicnicResult(){
 const result=picnicResult;
 if(!result)return '';
 return '<div class="picnic-result">'+picnicScene({...profile?.picnic,complete:result.sceneIndex,completedScene:null},true)+(result.fruit?'<span class="basket-drop" aria-hidden="true"><span>'+result.fruit+'</span>🧺</span>':'')+'<div><b>'+esc(result.title)+'</b><span>'+esc(result.label)+'</span></div></div>'+
  (result.chooseOutfit?'<div class="segments">'+btn('outfit:hat','👒 모자','pill')+btn('outfit:scarf','🧣 목도리','pill')+'</div>':'');
}
async function askPicnic(prefix=''){
 const current=picnicGame,view=gameView(current),call=Mic.id;
 clearTimeout(picnicTimer);
 if(!view||!Mic.listening||picnicPaused)return;
 const level=support.level;
 // Both pictured alternatives, without the correct index or a learner's data.
 Mic.subject({activityOptions:view.options.map(o=>o.ko+' ('+o.en+')').join(', ')});
 await sayTeacher(prefix+gamePrompt(view,level),false,false,'worksheet');
 if(pictureBreaks()||current!==picnicGame||call!==Mic.id||!Mic.listening||picnicPaused||panel||document.hidden)return;
 picnicTimer=setTimeout(()=>{
  if(current!==picnicGame||call!==Mic.id||!Mic.listening||picnicPaused||panel||document.hidden||Mic.receiving||Mic.pending||Mic.speaking||playing)return;
  if(activity?.assisted)return;
  if(activity)activity.assisted=true;
  sayTeacher(view.help,false,false,'worksheet');
 },current.id==='home'?25000:7000+1000*level);
}
async function startPicnic(id){
 if(!profile?.loggedIn||!Mic.listening||busy)return;
 thread={};
 cancelWait();clearTimeout(picnicTimer);stopAudio();proposal=null;recap=null;unit=null;guide='';
 picnicAgain=false;picnicResult=null;picnicPaused=false;book=new Workbook();
 Mic.subject(null);
 picnicGame=beginGame(id||sceneGame(profile.picnic),profile.picnic?.lastWord);
 activity=picnicGame?{id:picnicGame.id,choices:[],round:++worksheetRound,assisted:false,receipt:null}:null;
 if(!picnicGame)return;
 draw();face.react('curious');await askPicnic();
}
async function handlePicnic(result,e){
 const state=picnicGame,view=gameView(state),call=Mic.id,owner=profile;
 if(!view||!result||busy||!activity)return;
 clearTimeout(picnicTimer);
 if(e)Mic.localAnswer(e.itemIds,false);
 if(result.kind==='leave'||result.kind==='alternative'){
  stopAudio();activity=null;picnicGame=null;picnicPaused=false;picnicAgain=false;
  const text='놀이는 여기까지! 네 얘기를 듣고 있을게.';
  setLine({buddy:s.buddy,lang:s.lang,clip:null,phase:'chat',text,ko:'',examples:[],landing:{stage:'chat',topic:'hello'}});
  if(result.kind==='alternative'){
   const id=gameIds[(gameIds.indexOf(state.id)+1)%gameIds.length];
   proposal={action:'picnic',id,text:gameView(beginGame(id)).title+' 놀이 해 볼까?'};
   draw();return sayTeacher(proposal.text,false,false,'prompt');
  }
  draw();return sayTeacher(text,false,false,'worksheet');
 }
 if(result.kind==='pause'){
  picnicPaused=true;stopAudio();draw();
  return sayTeacher('천천히 생각해도 돼. 이어서 하려면 계속이라고 말해 줘.');
 }
 if(picnicPaused){
  if(result.kind==='resume'){picnicPaused=false;draw();return askPicnic()}
  return;
 }
 if(result.kind==='resume'||result.kind==='repeat'){draw();return askPicnic()}
 if(result.kind==='hint'||result.kind==='unknown'){
  activity.assisted=true;
  if(pictureBreaks()&&result.kind==='unknown'&&activity.helpStep===state.step){
   face.react('gentle');return;
  }
  activity.helpStep=state.step;
  return sayTeacher(result.kind==='hint'?view.help:'잘 못 들었어. '+view.help,false,false,'worksheet');
 }
 if(e)learnerSpeech(e.transcript,e);
 else if(result.kind!=='unknown')journal.add('user',view.options[result.index]?.ko||'그림 선택','quiz');
 // Lock both tap and voice until the first valid choice is acknowledged.
 // A second guess or an additional step reuses the same server event.
 const attempt=activity;
 if(!Number.isInteger(result.index)||attempt.choices.length>=5)return;
 if(attempt.choices.length>=3&&['show','retry'].includes(result.kind)){
  if(pictureBreaks()){picnicGame=result.state;face.react('gentle');draw();return}
  return sayTeacher(result.say,false,false,'worksheet');
 }
 attempt.choices.push(result.index);
 if(result.assisted||result.kind==='retry'||result.kind==='show')attempt.assisted=true;
 busy=true;stopAudio();paint();
 const fresh=await creditWorksheet(view.word,attempt);
 if(owner!==profile||call!==Mic.id||s.home||attempt!==activity){busy=false;return}
 busy=false;
 if(fresh?.earned)attempt.receipt=fresh;
 if(!fresh)toast('놀이 기록을 확인하지 못했어. 다시 연결하면 모은 조각을 확인해 줘.');
 // Once the child has heard help, show a cue instead of speaking on
 // every miss. A deliberate request for help always remains available.
 if(pictureBreaks()&&(result.kind==='show'||result.kind==='retry'&&attempt.helpStep===state.step)){
  picnicGame=result.state;face.react('gentle');draw();return;
 }
 if(result.kind==='show'&&attempt.choices.length>=3){
  picnicGame=result.state;draw();
  return sayTeacher(result.say+' 다른 놀이를 해도 좋아.',false,false,'worksheet');
 }
 if(result.kind==='retry'||result.kind==='show'){
  attempt.helpStep=state.step;
  picnicGame=result.state;face.react('gentle');draw();
  return sayTeacher(result.say,false,false,'worksheet');
 }
 if(result.kind==='next'){
  picnicGame=result.state;face.react('joy');draw();
  await askPicnic(result.say+' ');return;
 }
 if(result.kind!=='done')return;
 const receipt=attempt.receipt||fresh;
 activity=null;picnicGame=null;picnicPaused=false;
 let phrase=result.say;
 if(receipt?.earned){
  phrase+=receipt.completedScene?(receipt.complete===1?' 소풍 그림이 완성됐어! 모자나 목도리를 골라 줄래?':' 소풍 그림이 완성됐어! 함께 해줘서 고마워.'):' 소풍 그림 조각을 하나 모았어!';
  picnicAgain=receipt.today<receipt.limit&&!receipt.completedScene;
  if(picnicAgain)phrase+=' 다른 놀이도 해 볼까?';
 }
 if(!picnicAgain&&!receipt?.completedScene){
  if(state.id==='story')phrase+=' 내가 공을 살짝 굴려 줄게. 데굴데굴!';
  if(state.id==='toy')phrase+=' 내가 기차표를 끊어 줄게. 찰칵!';
 }
 setLine({buddy:s.buddy,lang:s.lang,clip:null,phase:'chat',examples:[],text:phrase,ko:'',
   ...(guided(s)?{landing:{stage:'chat',topic:'hello'}}:{})});
 picnicResult={title:view.title,completedScene:receipt?.completedScene,chooseOutfit:receipt?.complete===1&&!!receipt.completedScene,fruit:state.id==='basket'?(state.choice==='banana'?'🍌':'🍎'):'',sceneIndex:receipt?.completedScene?Math.max(0,receipt.complete-1):receipt?.complete||0,
  label:receipt?.completedScene?receipt.completedScene+' 그림 완성!':receipt?.earned?'소풍 그림 조각을 모았어!':'함께 놀아서 즐거웠어!'};
 draw();face.react('joy');journal.add('assistant',phrase,'voice','',{source:'worksheet'});
 if(Mic.listening)await sayTeacher(phrase);
}


// Keep the board in the current lesson. A long pause can outlive the
// transport, but cannot reopen it without an explicit return tap.
let puzzle=null,boardSerial=0,boardTurns=0,previousPicture='',returningToLine=null;
let boardTimer,pressedAt=-Infinity,demonstrated='',prizeTimer=null;
let offeredGame=false;
function cancelPrizeReturn(){
 clearInterval(prizeTimer);prizeTimer=null;
 offeredGame=false;
}
function startPrizeReturn(game){
 if(!offeredGame||game.replay||!Mic.listening||!s.auto||s.manual)return;
 const call=Mic.id,owner=profile,deadline=performance.now()+5000;
 const tick=()=>{
  if(puzzle!==game||call!==Mic.id||owner!==profile||!Mic.listening||s.home||panel||journal.open||
    !s.auto||s.manual||!pictureBreaks()||profileSaving||switching||document.hidden){
   cancelPrizeReturn();return;
  }
  const remaining=Math.ceil((deadline-performance.now())/1000);
  if(remaining<=0){
   cancelPrizeReturn();
   if(!busy&&!paused&&!Mic.held)leaveBoard(true);
   else draw();
   return;
  }
  const counter=talk.querySelector('[data-resume-count]');
  if(counter)counter.textContent=String(remaining);
 };
 prizeTimer=setInterval(tick,250);
}
const boardEffects=makeTouchEffects();
function pictureSounds(){
 if(!profile?.loggedIn)return false;
 try{return localStorage.getItem(puzzleKey()+'.sounds')!=='off'}catch{return false}
}
function puzzleKey(){
 return 'talky.picture-break.'+profile.activeProfile;
}
function pictureBreaks(){
 if(!profile?.loggedIn)return false;
 try{return localStorage.getItem(puzzleKey())!=='off'}catch{return true}
}
function forgetBoard(){
 cancelPrizeReturn();demonstrated='';
 boardEffects.close();
 clearTimeout(boardTimer);puzzle=null;returningToLine=null;
 boardTurns=0;previousPicture='';boardSerial++;
}
function canPlayHere(){
 return !sceneGameState&&profile?.loggedIn&&guided(s)&&!unit&&!book.round&&!picnicGame&&!proposal&&!recap&&
  !s.home&&!document.hidden&&!panel&&!journal.open&&!paused&&!s.manual&&!textLab&&
  !busy&&!lock&&!profileSaving&&!switching&&!thinking&&!playing&&!lessonTrack&&
  Mic.listening&&!Mic.speaking&&!Mic.pending&&!Mic.receiving&&!Mic.held;
}
function openBoard(word,preview=false,route='classic',offered=false){
 const game=beginTouch(word,Math.random,route);
 if(!game||puzzle||!canPlayHere()||!Mic.gamePause(true))return false;
 clearTimeout(boardTimer);cancelWait();clearTimeout(picnicTimer);
 demonstrated='';offeredGame=offered;
 puzzle={...game,preview};boardSerial++;previousPicture=game.target.word;boardTurns=0;
 problem='';pressedAt=-Infinity;
 face.attention(false);face.react('curious');draw();return true;
}
function offerBoard(spoken,call){
 if(thread.talkOnly||sceneGameState||!pictureBreaks()||!s.auto||s.manual||!guided(s)||!call)return;
 const age=activeChild()?.age;
 const offer=playOpportunity(spoken.landing,boardTurns,previousPicture,age,demonstrated);
 if(!offer)return;
 // This particular idle window replaces the automatic spoken hint.
 // An early reply, navigation or any other lesson takes precedence.
 clearTimeout(boardTimer);
 cancelWait();
 boardTimer=setTimeout(()=>{
  if(line===spoken&&Mic.id===call&&puzzle===null)openBoard(spoken.landing.topic,spoken.landing.stage==='practised'||support.level===0||age<=6,'classic',Number.isInteger(age)&&age<=6);
 },offer.wait);
}
function finishSceneTouch(resume){
 if(!sceneGameState)return;
 clearTimeout(sceneGameState.timer);
 sceneGameState=null;
 if(resume&&Mic.gamePause(false)){
  const recapText=touchRecap(line.landing);
  if(recapText&&!panel&&!document.hidden&&!s.home&&Mic.listening&&!Mic.receiving){
   setLine({...line,text:recapText,invited:true});
   draw();sayTeacher(recapText,false,false,'guided');
  }else draw();
 }
}
function touchScene(){
 if(!line||panel||document.hidden||s.home||busy||puzzle||!Mic.listening)return;
 const action=sceneAction(line.landing);
 if(!action)return;
 if(!sceneGameState){
  if(!canPlayHere()||!Mic.gamePause(true))return;
  cancelWait();clearTimeout(boardTimer);
  sceneGameState={steps:0};
 }
 const game=sceneGameState;
 clearTimeout(game.timer);
 if(game.steps>=3)game.steps=0;
 const next=contextLine('act-'+action[0],line.landing.topic);
 if(!next){finishSceneTouch(true);return}
 setLine({...next,buddy:s.buddy,lang:s.lang,clip:null,phase:'chat'});
 thread=advanceThread(thread,{line});
 heard='';guide='';
 if(pictureSounds())boardEffects.play(action[1]==='책장 넘기기'?'flip':'soft');
 // Purely local feedback. Synchronize the bookmark without starting
 // a model response or counting the action as an English answer.
 progress(false,null,'',undefined,line.landing,undefined,'touch',{event:eventFor(line.landing,'','touch')});
 game.auto=++game.steps===3;
 if(game.auto)game.timer=setTimeout(()=>{
  if(sceneGameState===game&&game.auto&&!panel&&!document.hidden&&!s.home)finishSceneTouch(true);
 },5000);
 face.react('joy');draw();
}
function tapBoard(value){
 if(!puzzle||panel||document.hidden||busy)return;
 const [seq,key]=value.split('-');
 if(Number(seq)!==boardSerial||performance.now()-pressedAt<240)return;
 if(puzzle.stage===4&&prizeTimer!==null){
  cancelPrizeReturn();
  if(key==='wait'||key==='prize')draw();
  if(key==='wait')return;
 }
 if(puzzle.stage===4&&key==='prize'){
  pressedAt=performance.now();
  if(pictureSounds())boardEffects.play('pop');
  face.react('joy');
  const prize=talk.querySelector('.touch-prize');
  if(prize){
   prize.classList.remove('bounce');void prize.offsetWidth;prize.classList.add('bounce');
  }
  return;
 }
 const replay=puzzle.stage===4&&(key==='again'||key==='review');
 const next=key==='review'?reviewTouch(puzzle,profile?.picnic?.stickers):
  replay?replayTouch(puzzle):chooseTouch(puzzle,key);
 if(!next||next===puzzle)return;
 pressedAt=performance.now();boardSerial++;
 const hiding=next.stage===3;
 const correct=next.stage>puzzle.stage||next.found.length>puzzle.found.length;
 const missed=next.misses.length>puzzle.misses.length;
 puzzle=next;
 if(pictureSounds())boardEffects.play(hiding&&!missed?'flip':correct||replay?'pop':'soft');
 face.react(missed?'gentle':hiding?'surprise':replay?'curious':correct?'joy':'nod');
 if(next.stage===4&&!next.replay){
  startPrizeReturn(next);
  // One worksheet event for the complete set. No microphone transcript,
  // pronunciation credit, repeated reward on replay, or per-tap network.
  void creditWorksheet(next.target.word,null,true).then(receipt=>{
   if(puzzle!==next||receipt?.stickers?.includes(next.target.word))return;
   toast('스티커를 저장하지 못했어요.');
  });
 }
 draw();
 const board=talk.querySelector('.touch-play');
 if(correct&&!hiding)board?.classList.add('collected');
 if(missed)board?.querySelectorAll('.touch-tile')[Number(key)]?.classList.add('try-again');
}
function leaveBoard(resume){
 if(!puzzle)return;
 // No auto-reconnect, new call or audio during the game. A replay or
 // early exit simply restores the previous conversation.
 const complete=resume&&puzzle.stage===4&&!puzzle.replay&&Mic.listening&&guided(s)&&s.auto&&!s.manual;
 const reward=complete&&landingLine('sticker',puzzle.label,s.buddy);
 cancelPrizeReturn();boardEffects.close();puzzle=null;boardSerial++;cancelWait();
 if(resume&&Mic.listening)Mic.gamePause(false);
 else if(!resume&&Mic.active)stopVoice();
 problem='';
 if(reward&&!panel&&!document.hidden&&!s.home&&!Mic.held){
  setLine({...reward,buddy:s.buddy,lang:s.lang,clip:null,phase:'chat'});
  heard='';guide='';draw();
  const spoken=line,call=Mic.id;
  sayTeacher(line.text,false,false,'prompt').then(ok=>{
   if(ok&&Mic.id===call&&line===spoken)progress(false,null,'',undefined,reward.landing);
  });
  return;
 }
 draw();
 // A response after seeing the answer isn't an unaided fast recall.
 if(prompt)prompt.assisted=true;
 if(resume&&!Mic.active){
  returningToLine=line;
  return startVoice();
 }
 if(prompt)prompt.at=performance.now();
}

function conversation(){
 if(puzzle)return touchView(puzzle,{btn,icon,esc,serial:boardSerial,stickers:profile?.picnic?.stickers,returning:prizeTimer!==null});
 if(picnicGame)return renderPicnicGame();
 if(book.round)return worksheet();
 const showPicnic=line.phase==='picnic'||picnicResult||proposal?.action==='picnic';
 // While celebrating the last piece, show the completed picture. Start
 // the new one at zero only after the next activity begins.
 const strip=picnicResult?.completedScene&&!profile?.picnic?.finished?
  {...profile.picnic,scene:picnicResult.completedScene,within:3,complete:picnicResult.sceneIndex}:profile?.picnic;
 const header='<div class="voice-line"><span class="speaker">'+icon('bubble')+current()[1]+'</span>'+voiceStatus()+(showPicnic?picnicStrip(strip):'')+'</div>';
 if(proposal)return `<div class="talk-view live voice-scene">${header}
   <div class="prompt"><h1 class="phrase voice-proposal">${esc(proposal.text)}</h1>
   <p class="meaning">“응” 또는 “다른 거”라고 말해 봐.</p></div></div>`;
 const repeat=line.phase==='repeat';
 const top=s.lang===1&&(line.clip===0||line.landing?.stage==='start')&&!Mic.active&&study&&!warmConversation()?
  btn('learn',bookIcon+(study.active?'레벨 찾기 계속':study.result?'오늘의 영어':'영어 레벨 찾기'),'place find-level'):
  `<span class="place">${icon('bubble')}${current()[1]} · ${line.landing?'우리 이야기':line.math?'같이 계산해요':repeat?'이렇게 말해 봐':languages[s.lang][2]}</span>`;
 const controls=Mic.active?'<span class="rt-status">AI 음성 대화</span>':btn('captions',icon('bubble')+(['전체 자막','뜻 숨김','소리만'][s.caption])+icon('chev','chev'),'captions');
 const gloss=!line.practiceQuestion&&(line.ko||prompt?.ko);
 const translated=!!gloss&&s.lang!==0&&(s.caption===0||s.hint||repeat);
 const masked=!Mic.active&&s.caption===2&&line.clip!==null&&!s.hint&&!repeat;
 const cooked=esc(line.text);
 const key=['like?','sit?','bite?'].find(x=>cooked.endsWith(x));
 const heading=masked?btn('play:line',icon('volume')+'귀 기울여 들어 봐.','listening'):
   `<h1 class="phrase ${line.text.length>55||line.landing&&line.text.length>24?'longer':''}" lang="${/[가-힣]/.test(line.text)?'ko':languages[s.lang][0]}">${accent(cooked,key)}</h1>`;
 if(!textLab){
  const guide=renderGuide(prompt,esc,icon);
  return `<div class="talk-view live voice-scene${guide?' guided':''}">${header}
   <div class="prompt">
    ${picnicResult?renderPicnicResult():book.reward?discovery():''}
    ${heading}
    ${Mic.listening&&!s.manual&&guided(s)?pictureScene(line.landing,sceneGameState,btn):''}
    ${translated?'<p class="meaning">'+esc(gloss)+'</p>':''}
   </div>
   ${book.offer&&!warmConversation()?offer():''}${guide}
  </div>`;
 }
 const hints=!prompt&&s.hint?`<div class="suggestions">${line.examples.map((x,i)=>btn('example:'+i,
   (x.key&&x.key in artKeys?sticker(artKeys[x.key]):'')+'<span>'+esc(x.answer)+(s.lang?'<small>'+esc(x.ko)+'</small>':'')+'</span>','suggest')).join('')}</div>`:'';
 const controlsForAudio=playingControls();
 const assist=Mic.active?'':repeat?btn('continue','계속'+icon('chev'),'hint'):!prompt&&line.examples.length?btn('hint',icon(s.hint?'close':'bulb')+(s.hint?'접기':'힌트'),'hint'):'';
 return `<div class="talk-view live${!controlsForAudio?' no-audio':''}${s.hint?' assisted':''}${prompt?' guided':''}">
  <div class="speech">
   <div class="scene-top">${top}${controls}</div>
   <div class="prompt">
    ${picnicResult?renderPicnicResult():book.reward?discovery():''}
    ${heading}
    ${translated?'<p class="meaning">'+esc(gloss)+'</p>':''}
    ${showPicnic?picnicStrip(strip):''}
   </div>
   <div class="actions">${controlsForAudio}${assist}</div>
  </div>
  <div class="answers">
   ${!book.reward&&heard?'<p class="heard"><b>나</b> '+esc(heard)+'</p>':''}
   ${book.offer&&!warmConversation()?offer():''}
   ${hints}
   ${renderGuide(prompt,esc,icon)}
   ${answerForm}
  </div>
 </div>`;
}
function draw(){
 if(roomOwner!==profile){silenceRoom();room=newRoom();roomOwner=profile}
 const playHome=s.home&&!needsAccount();
 stage.classList.toggle('play-home',playHome);
 stage.classList.toggle('in-room',playHome&&room.step!=='home');
 talk.setAttribute('aria-label',playHome?'토키와 놀이 고르기':'친구와 이야기하기');
 preparePrompt();
 stage.querySelector('.top>.picnic-strip')?.remove();
 drawHeader();drawBuddy();
 const oldWords=byId('words')?.value;
 stage.classList.toggle('studying',!!unit);
 stage.classList.toggle('push-to-talk',s.manual&&Mic.active);
 talk.innerHTML=s.home?home():unit?studyScreen({unit,study,samples:renderGuide(prompt,esc,icon),gloss:prompt?.ko,btn,esc,icon,playButton,voiceStatus,answerForm:textLab?answerForm:'',offer:proposal}):conversation();
 if(s.home&&needsAccount())showLogin();
 layoutScene();
 if(!window.ResizeObserver)frameFace();
 if(!s.home&&oldWords&&byId('words'))byId('words').value=oldWords;
 byId('announcement').textContent=puzzle?talk.querySelector('.touch-question').innerText:s.home?(talk.querySelector(".greeting,.room-copy,.shelf h1")?.innerText||current()[3]):proposal?proposal.text:unit?unit.en||'오늘의 영어':picnicGame?gameView(picnicGame)?.prompt:book.round?book.prompt(s.lang):line.text;
 updatePlayer();paint();allowThinking();
}
function paint(){
 speakingState();
 talk.querySelectorAll('.studio button:not(.voice-button)').forEach(el=>el.disabled=busy);
 const status=byId('voice-status');
 const listening=!sceneGameState&&Mic.listening&&(!s.manual||Mic.held)&&!Mic.speaking&&!playing&&!thinking;
 stage.classList.toggle('listening-now',!!status&&listening);
 if(status){
  const box=status.parentElement;
  const pausedCall=!Mic.active&&!busy;
  const hold=box.querySelector('.hold'),resume=box.querySelector('.rejoin');
  const label=pausedCall?'잠시 멈춤':!Mic.listening?'연결 중…':Mic.speaking||playing?'말하는 중':
   thinking||busy?'생각 중…':listening?'듣고 있어':'';
  const message=sceneGameState?(sceneGameState.auto?'잠시 뒤 이야기 계속':'마이크 쉬는 중'):problem||label;
  if(status.textContent!==message)status.textContent=message;
  box.classList.toggle('paused',pausedCall);
  box.classList.toggle('important',!!problem);
  resume.hidden=!pausedCall;
  if(hold){
   hold.hidden=!Mic.listening;
   hold.setAttribute('aria-pressed',String(Mic.held));
   hold.disabled=busy;
  }
 }
 document.querySelectorAll('#write button, .suggest, .sample, .sample-more, .sample-help, [data-do="continue"], .try-game, .quiz .captions, .quiz .hint').forEach(el=>el.disabled=busy);
}
function stopVoice(){
 spokenGame=null;voiceTurn++;
 finishSceneTouch(false);
 cancelPrizeReturn();demonstrated='';
 boardEffects.close();
 returningToLine=null;clearTimeout(boardTimer);
 clearTimeout(picnicTimer);picnicTimer=null;
 picnicAgain=false;
 priorTalkMs=playedMs();connectedAt=null;
 clearInterval(breakTimer);breakTimer=null;
 profileGreeting=false;hideVoiceProfiles();
 cancelWait();
 proposal=null;recap=null;paused=false;
 if(story||narrator||lessonTrack)stopAudio();
 voiceCue=null;
 const was=Mic.active;
 journal.disconnected();Mic.stop();thinking=false;
 face.disconnect();
 if(was&&line&&!s.home){
   draw();
 }
 paint();
}
function reconnectForVoice(){
 if(!textLab&&!Mic.active&&!panel&&!document.hidden)toast('다시 연결을 누르면 내 목소리로 들려줄게.');
}
function readMath(){
 if(!line?.math||Mic.held)return;
 if(!Mic.listening)return reconnectForVoice();
 // The calculator supplies the full result. Only read the verified words.
 return sayTeacher(line.speech,false,false,'math');
}
function playCare(card){
 if(!card||panel||document.hidden||Mic.active)return;
 const text=card.ko||card.text;
 const key=/이름|주소|연락처/.test(text)?'private':/믿을 만한 어른/.test(text)?'urgent':'pause';
 stopAudio();
 const seq=playSeq;
 audio.src='/story-audio/'+key+'-'+roster[s.buddy].id+'.m4a';
 audio.playbackRate=1;
 playing='study';updatePlayer();paint();
 audio.play().catch(()=>{if(seq===playSeq)stopAudio()});
}
function stopAudio(){
 silenceRoom();cancelGreeting();
 clearTimeout(boardTimer);cancelWait();
 endSample();
 if(narrator){narrator=null;Mic.localAnswer([],false)}
 if(story){story=null;Mic.clipEcho('')}
 playSeq++;audio.pause();face.clip(null);playing='';updatePlayer();paint();
}
let thinking=false,spokenLine='',switching=false,beforeSpeech=null,voiceCue=null;
async function progress(completed=false,math=null,answer=spokenLine,answerId,landing,chatStage,source,proof,story){
 const id=Mic.id,owner=profile;
 if(!id)return;
 try{
  const calculation=math?{expr:math.expr,ask:math.kind==='ask',kind:math.kind}:undefined;
  const multi=owner.memory?.mode==='multi';
  const bookmark=source&&owner.memory?.enabled&&(!multi||proof?.event||proof?.dismiss)?
   {version:owner.memory.version,source,seq:++markSeq,...(multi?{schema:1,revision:owner.memory.revision,...proof}:{})}:undefined;
  const r=await api('realtime/progress',{id,answerId,bookmark,story,landing,chatStage,immersion:s.immersion,tag:owner.historyTag,buddy:s.buddy,lang:s.lang,completed,calculation,reply:(completed||chatStage)&&!math?answer:''});
  if(profile===owner&&id===Mic.id&&r.stories&&owner.stories?.version===r.stories.version&&
    r.stories.revision>=owner.stories.revision)owner.stories=r.stories;
  if(profile===owner&&id===Mic.id&&r.memory&&bookmark?.seq===markSeq&&owner.memory?.version===r.memory.version)owner.memory=r.memory;
  if(profile===owner&&Mic.id===id&&r.turns>=owner.turns){owner.turns=r.turns;updateBadge(r.growth)}
 }catch(e){if(Mic.id===id&&e.message==='SESSION'){stopVoice();toast('다시 로그인해 주세요.')}}
}
// A single proposal may wait for a reply. Silence never starts a lesson.
function suggest(after='',alternative=false){
 if(!Mic.listening||panel||s.home||document.hidden)return;
 recap=null;paused=false;
 const choice=after==='picnicPractice'&&!alternative&&profile?.loggedIn?
  {action:'picnic',text:'토키랑 소풍 준비 놀이 할까? 그림을 같이 찾아보자!'}:
  nextOffer({...study,settled:support.seen>=3},unit,after==='picnicPractice'?'intro':after,alternative);
 if(!choice)return;
 proposal={...choice,after};
 draw();
 sayTeacher(proposal.text,false,false,'prompt');
}
function afterLesson(u){
 return u?.review?'review':u?.kind==='scene'?'scene':u?.mode;
}
async function sayTeacher(text,continuous=false,slow=false,source=null){
 if(sceneGameState||puzzle||!text||!Mic.listening||panel||document.hidden)return;
 stopAudio();
 if(profileGreeting){text='프로필을 바꿨어. '+(profile.historyEnabled?'이 프로필은 대화를 저장해. ':'')+text;profileGreeting=false}
 const task=narrator={continuous,call:Mic.id,unit};
 const math=source==='math';
 playing=math?'math':'study';updatePlayer();paint();
 const completed=await Mic.narrate(text,slow,null,null,source==='guided',math&&line.math?.kind==='ask');
 if(narrator!==task||task.call!==Mic.id||task.unit!==unit)return;
 narrator=null;playing='';updatePlayer();paint();
 if(completed&&source&&!math&&unit?.kind!=='test')journal.add('assistant',text,'voice','',{source});
 if(completed)readyToAnswer();
 if(!completed){
  if(!document.hidden&&!paused&&!panel)toast('다시 듣고 싶으면 “다시”라고 말해 줘.');
  return;
 }
 if(continuous&&unit?.kind==='read'&&!panel&&!document.hidden&&!paused)studyAction('forward',{},true);
 return true;
}
function playLesson({continuous=false,slow=false,translate=false}={}){
 if(panel||s.home||document.hidden||Mic.held)return;
 paused=false;
 const read=unit?.kind==='read';
 if(read&&unit.recording&&!translate&&s.buddy===TALKY){
  stopAudio();
  const task=story={unit,continuous,call:Mic.id};
  Mic.clipEcho(unit.en);
  audio.src=unit.recording.url;
  audio.playbackRate=slow?.8:1;
  face.clip(null,unit.recording.poses);
  playing='study';updatePlayer();paint();
  audio.play().catch(()=>{
   if(story!==task)return;
   stopAudio();
   if(Mic.listening)sayTeacher(task.unit.en,continuous,false,'book');
   else toast('책 소리를 불러오지 못했어. 다시 듣기를 눌러 줘.');
  });
  return;
 }
 if(Mic.listening){
  const prompt=unit?read&&!translate?unit.en:spokenCard(unit):line?.text;
  const notice=unit?.notice?unit.notice+' ':'';
  return sayTeacher(notice+prompt,continuous&&read,slow,unit?(read?'book':'lesson'):null);
 }
 if(unit?.kind==='care'||line?.care||line?.safety)return playCare(unit||line);
 reconnectForVoice();
}
function finishRecap(){
 if(!recap?.done||!recap.stopped||!recap.started)return;
 const saved=recap;recap=null;
 if(Mic.id===saved.call&&Mic.listening&&!unit&&!panel&&!document.hidden&&!busy)suggest(saved.after);
}
async function handleLessonVoice(word,e,cmd){
 const request=lessonIntent(word,unit,proposal,paused);
 const act=request?.action;
 if(cmd?.action==='quiet'&&act!=='pause'){stopVoice();return true}
 if(safetyRisk(word)||(!unit&&s.lang===1&&supportive(word))){
  Mic.localAnswer(e.itemIds,false);stopVoice();await send(word);return true;
 }
 if(busy){Mic.localAnswer(e.itemIds,false);return true}
 if(cmd?.action==='switch'||cmd?.action==='friend'){
  if(act!=='hub'){
   proposal=null;stopAudio();
   if(!unit)return false;
   Mic.localAnswer(e.itemIds,false);stopVoice();await send(word);return true;
  }
 }
 // Let spontaneous conversation take priority over a yes/no invitation.
 if(proposal&&!act&&!unit&&word.trim().length>=4){
  stopAudio();proposal=null;guide='The learner chose their own topic. Follow their lead.';
  return false;
 }
 // Only the direct answer to an open question goes to the conversation model.
 // Commands and scored answers are removed from that context.
 if(act!=='discuss'&&(act||unit||proposal))Mic.localAnswer(e.itemIds,false);
 if(act==='pause'){
  stopAudio();paused=true;problem='잠깐 쉴게. “계속”이라고 말해 줘.';paint();return true;
 }
 if(act==='offerAgain'){paused=false;sayTeacher(proposal.text);return true}
 if(act==='clarifySound'){
  paused=false;
  proposal={...proposal,id:'animal',text:'동물 소리 놀이 할까? 영어 소리 놀이가 좋으면 파닉스라고 말해 줘.'};
  draw();sayTeacher(proposal.text,false,false,'prompt');return true;
 }
 if(act==='alternative'){suggest(proposal.after,proposal.action==='shelf'?proposal.id:proposal.action);return true}
 if(act==='bookModel'){
  const pick=unit.books.find(b=>b.id===proposal.id);
  if(!pick)return true;
  const text='내가 고른 책은 《'+(pick.ko||pick.title)+'》이야. “읽어 줘” 한마디면 돼.';
  proposal={...proposal,text};paused=false;draw();
  sayTeacher(text,false,false,'prompt');return true;
 }
 if(act==='decline'){
  if(proposal&&unit?.kind!=='test')learnerSpeech(word,e);
  stopAudio();proposal=null;paused=false;
  if(unit&&!(await studyAction('leave',{},false,true)))return true;
  if(!Mic.listening)return true;
  setLine({lang:s.lang,buddy:s.buddy,phase:'chat',clip:null,examples:[],...(s.immersion?
   {text:'Okay, I’m listening.',ko:'응, 듣고 있어.'}:landingLine('rest'))});
  guide='Respect the decline. Listen without proposing another lesson or asking for a topic.';
  draw();sayTeacher(line.text,false,false,'prompt');return true;
 }
 if(act==='changeActivity'){
  // Leave without submitting, scoring or accepting the suggested replacement.
  const from=unit.kind==='check'?'read':unit.review?'review':unit.kind;
  if(await studyAction('leave',{},false,true))suggest('',from);
  return true;
 }
 if(act==='nextOffer'){
  const after=afterLesson(unit);
  if(await studyAction('leave',{},false,true))suggest(after);
  return true;
 }
 if(request){
  if((act==='answer'||act==='discuss'||proposal)&&unit?.kind!=='test')learnerSpeech(word,e);
  proposal=null;paused=false;
  await routeStudy(request,word,e);return true;
 }
 if(proposal){
  sayTeacher('같이 하고 싶으면 “응” 한마디면 돼. 천천히 기다릴게.');
  return true;
 }
 if(unit){
  if(unit.kind==='read')sayTeacher('다음 장을 읽고 싶으면 “계속” 한마디면 돼.');
  else suggest();
  return true;
 }
 return false;
}

async function voiceEvent(e){
 if((puzzle||sceneGameState)&&e.type!=='closed')return;
 if(e.type==='conversation.item.input_audio_transcription.completed'||e.type==='attention'&&e.active){
  clearTimeout(boardTimer);cancelWait();
 }
 if(profileSaving&&e.type==='conversation.item.input_audio_transcription.completed')return;
 if(e.type.startsWith('response.')&&(unit||book.round||picnicGame||e.worksheet))return;
 switch(e.type){
  case 'attention':
   if(e.active){voiceCue=null;voiceTurn++}
   face.attention(e.active);return;
  case 'remote-audio':face.attach(e.stream,e.receiver);return;
  case 'closed':
   stopVoice();if(line&&!s.home)draw();
   if(e.reason==='SESSION'||e.reason==='RESTART'){resetView();profile=null;ready=connect().catch(()=>{});toast('다시 시작해 주세요.');return}
   problem=({IDLE:'잠깐 쉬자. 다시 누르면 이어갈게!',LIMIT:'10분 동안 이야기했어. 잠깐 쉬자!',CALL_LIMIT:'잠시 쉬었다가 다시 시작해 주세요.',PARENT:'보호자 계정으로 로그인해 주세요.',DEVICE:'마이크 권한을 확인해 주세요.',PLAYBACK:'이 브라우저에서 소리를 재생할 수 없어요.',UNSUPPORTED:'마이크를 지원하는 브라우저에서 열어 주세요.'})[e.reason]||'음성 연결이 끊겼어요.';
   break;
  case 'ready':{
   Mic.subject(line);
   journal.connected();
   clearInterval(breakTimer);
   connectedAt=performance.now();
   const call=Mic.id;
   breakTimer=setInterval(()=>{
    if(call!==Mic.id||!Mic.listening||panel||s.home||document.hidden)return;
    if(puzzle||sceneGameState||!breakDue(playedMs(),breakMinutes,breakShown)||picnicPaused||paused||Mic.speaking||thinking||playing||busy||Mic.pending||Mic.receiving)return;
    breakShown=true;cancelWait();clearTimeout(picnicTimer);
    if(picnicGame){picnicPaused=true;draw()}
    sayTeacher('여기서 잠깐 쉬어 갈까? 계속할지는 보호자와 정해 줘.'+(picnicGame?' 이어서 하려면 계속이라고 말해 줘.':''));
   },1000);
   beforeSpeech=null;problem='';s.hint=0;
   if(spokenGame&&spokenGame.line===line&&!panel&&!document.hidden){
    const game=spokenGame.id;spokenGame=null;
    return startPicnic(game);
   }
   if(returningToLine===line){
    returningToLine=null;draw();if(prompt)prompt.at=performance.now();break;
   }
   returningToLine=null;
   if(picnicGame){draw();if(!picnicPaused)askPicnic()}
   else if(book.round)teach('start');
   else if(unit){
    draw();
    if(['hub','shelf','report'].includes(unit.kind))suggest();
    else playLesson({continuous:unit.kind==='read'});
   }
   else if(line.landing||line.phase==='picnic'){
    proposal=null;paused=false;draw();sayTeacher(line.text,false,false,'prompt');
   }
   else{
    if(line.math?.kind==='ask')Mic.localAnswer([],true);
    draw();if(profileGreeting)sayTeacher(line.text);else readyToAnswer();
   }
   break;
  }
  case 'weak':
   if(!Mic.speaking&&!thinking&&!playing){
    problem='목소리가 작게 들려. 조금 가까이에서 말해 줘.';
    const question=proposal||unit||(welcoming(s)&&!book.round&&line?.landing);
    if(e.near&&question&&question!==clarified&&!paused&&!busy){
     clarified=question;
     // If a nearby child hesitates, demonstrate the action once. A
     // rejected transcript cannot choose a game, add a turn or earn credit.
     if(question===line?.landing&&!picnicGame&&!puzzle&&!panel&&!s.home&&!document.hidden){
      const demo=modelCurrentPlay(line);
      if(demo){demonstratePlayCue(demo);return}
     }
     // An unclear sound earns no credit. Model the current word once,
     // without advancing the activity or inventing the child's answer.
     const sample=['meaning','wordAgain','word','listen','phrase'].includes(question.stage)&&line.samples?.[0];
     sayTeacher(sample?'같이 천천히 해 보자. '+sample.en:'한 번만 더 말해 줄래?',false,!!sample);
    }
   }
   break;
  case 'blocked':
   voiceCue=null;face.react('gentle');
   thinking=false;spokenLine='';problem='잠깐만, 다시 귀 기울일게.';
   if(beforeSpeech){line=beforeSpeech;draw()}
   if(e.redirect&&welcoming(s)&&!recap&&!unit&&!proposal&&!s.home&&!panel&&
      !document.hidden&&!Mic.receiving&&Mic.listening){
    const fix=repairQuestion(Mic.recent.at(-1)?.child||'',beforeSpeech?.landing);
    const call=Mic.id;
    problem='';
    setLine({...fix,buddy:s.buddy,lang:s.lang,phase:'chat',clip:null});
    draw();
    const spoken=line;
    sayTeacher(spoken.text,false,false,'guided').then(ok=>{
     if(ok&&call===Mic.id&&line===spoken)progress(false,null,'',undefined,fix.landing);
    });
   }
   break;
  case 'conversation.item.input_audio_transcription.completed':{
    voiceTurn++;
    const word=e.transcript.trim().slice(0,200);
    if(e.local){
     // A low-confidence echo can only model the word in context.
     // Never let a keyword change profiles, consent, game answers or scores.
     const step=line?.landing&&welcoming(s)&&!unit&&!book.round&&!picnicGame&&!proposal&&
      !panel&&!paused&&!busy&&!s.home&&!document.hidden&&landingTurn(line,word,null,Mic.recent);
     if(e.modelOnly){
      Mic.localAnswer([],false);
      if(line?.landing?.stage==='word'&&step?.line?.landing?.stage==='phrase'&&
         step.line.landing.topic===line.landing.topic&&step.credit){
       cancelWait();voiceCue=null;problem='';heard='';guide='';
       const next=step.line;
       setLine({...next,buddy:s.buddy,lang:1,phase:'chat',clip:null});
       draw();sayTeacher(line.text,false,false,'guided');
      }
      return;
     }
     if(step?.line&&!step.credit&&!sceneOf(step.line.landing)&&step.line.landing?.stage!=='aside'&&!playingIdea(step.line.landing?.stage)){
      cancelWait();voiceCue=null;problem='';
      if(welcomeVoice(word,e,null))return;
     }
     Mic.localAnswer(e.itemIds,false);
     return;
    }
    cancelWait();
    voiceCue=null;
    problem='';
    const cmd=tutorCommand(word,DoraniVoice.command(word),s.immersion,line.landing?.stage);
    if(cmd?.action==='stop'){await action('home');return}
    // An unsure first word must not change roles, switch profiles, start a
    // game or enter the journal. Keep stop, safety and arithmetic handling.
    if(e.uncertainStart&&!safetyRisk(word)&&!supportive(word)&&cmd?.action!=='quiet'&&
       !arithmetic(word,s.lang,line.math)&&!line.math){
     // A garbled ordinal with an exact, unique picture label is already
     // validated by gameInput. Only allow that assisted choice here.
     const choice=picnicGame&&gameInput(picnicGame,word);
     if(choice?.assisted)return handlePicnic(choice,{...e,local:true});
     Mic.localAnswer(e.itemIds,false);
     const focus=proposal||unit||line.landing||line;
     if(clarified!==focus){
      clarified=focus;
      const demo=!unit&&!proposal&&!book.round&&!picnicGame&&!paused&&welcoming(s)&&modelCurrentPlay(line);
      if(demo){demonstratePlayCue(demo);return}
      problem='잘 못 들었어. 한 번만 더 말해 줄래?';paint();
      if(!paused&&(!picnicGame||!picnicPaused))sayTeacher(problem);
     }
     return;
    }
    if(cmd?.action==='restart'||safetyRisk(word)||supportive(word)||
       (cmd?.action==='switch'||cmd?.action==='friend')&&!switchScene(thread,cmd))thread={};
    if(cmd?.action==='quiet'&&!unit&&!book.round&&!picnicGame&&!proposal){
     const pausedScene=pauseScene(line.landing,word);
     if(pausedScene)setLine({...line,...pausedScene});
     stopVoice();return;
    }
    const gameIntent=playRequest(word);
    if(gameIntent&&canPlayHere()){
     const topic=line.landing?.topic;
     // A requested game can come before a spoken example. Show a
     // matching picture for pre-readers without giving away its position.
     const key=gameIntent.word||(playWord(topic)?topic:previousPicture||'bunny');
     if(openBoard(key,true,gameIntent.route)){
      Mic.localAnswer(e.itemIds,false);
      learnerSpeech(word,e);
      return;
     }
    }
    hideVoiceProfiles();
    if(!picnicGame&&!book.round&&!unit&&/^(?:토[키끼]야[, ]*)?(?:모자|목도리)(?:\s*(?:줘|해줘|골라줘|씌워줘|입혀줘|할래))?[.!? ]*$/i.test(word)){
     Mic.localAnswer(e.itemIds,false);
     const owner=profile,call=Mic.id;
     try{
      const r=await api('picnic/outfit',{tag:owner.historyTag,wear:word.includes('목도리')?'scarf':'hat'});
      if(owner===profile&&call===Mic.id){owner.picnic=r.picnic;draw();sayTeacher(word.includes('목도리')?'목도리 고마워!':'모자 고마워!');}
     }catch(err){if(owner===profile&&call===Mic.id)sayTeacher(err.message==='LOCKED'?'먼저 소풍 그림을 함께 완성해 보자!':'조금 뒤에 다시 골라 줄래?')}
     return;
    }
    // A first request to play trains can be pretend play. Do not launch
    // the English choice game before the child has even met the teacher.
    const compact=word.replace(/[ .!?~]/g,'');
    if(!picnicGame&&!unit&&!book.round&&profile?.loggedIn&&guided(s)&&
      /^(?:우리|토키야)?(?:같이)?(?:지난놀이이어서|이어서놀자|그림놀이하자)$/.test(compact)){
     Mic.localAnswer(e.itemIds,false);
     const id=sceneGame(profile.picnic),game=gameView(beginGame(id));
     const lead=profile.picnic.within?profile.picnic.scene+' 그림을 이어서 만들어 보자. ':'';
     proposal={action:'picnic',id,text:lead+game.title+' 놀이 해 볼까?',after:'intro'};
     draw();return sayTeacher(proposal.text,false,false,'prompt');
    }
    const namedGame=line.landing&&['start','returning'].includes(line.landing.stage)&&/^(?:토키야)?기차놀이(?:하자|할래|해줘)?$/.test(word.replace(/[\s.!?]/g,''))?null:gameRequest(word);
    if(namedGame&&namedGame===picnicGame?.id){
     // Repeating the name is not a new paid round.
     Mic.localAnswer(e.itemIds,false);
     if(!picnicPaused)await askPicnic();
     return;
    }
    if(namedGame){
     Mic.localAnswer(e.itemIds,false);proposal=null;
     await routeStudy({action:'picnic',id:namedGame},word,e);return;
    }
    if(/^(?:토키야[, ]*)?(?:소풍|소풍놀이|소풍준비)(?:\s*(?:하자|할래|해줘))?[.!? ]*$/i.test(word)){
     Mic.localAnswer(e.itemIds,false);proposal=null;
     await routeStudy({action:'picnic'},word,e);return;
    }
    if(/^(?:토키야[, ]*)?(?:내\s*)?(?:소풍\s*그림|소[풍품]\s*조각)(?:\s*(?:보여줘|몇\s*개야|어디까지야))?[.!? ]*$/i.test(word)){
     Mic.localAnswer(e.itemIds,false);
     const p=profile?.picnic;
     if(p)sayTeacher(p.finished?'우리 소풍 그림을 모두 완성했어!':(p.complete?'그림 '+p.complete+'개를 완성했고, ':'')+p.scene+' 그림 조각은 '+p.within+'개야.');
     return;
    }
    // The reward belongs to the completed game, not to the next chat.
    if(picnicResult){picnicResult=null;draw()}
    const childRequest=profileIntent(word,profile?.profiles,profile?.activeProfile);
    if(childRequest){
     Mic.localAnswer(e.itemIds,false);
     await handleProfile(childRequest,true,word);
     return;
    }
    const intent=growthIntent(word);
    if(intent){
     Mic.localAnswer(e.itemIds,false);
     if(intent==='open')openPanel('growth');
     else{
      const stats=profile.growth;
      if(stats)sayTeacher(spokenGrowth(stats,intent));
     }
     return;
    }
    if(picnicGame){
     const studyRequest=lessonIntent(word,null,null);
     if(studyRequest&&['read','shelf','review','vocab','test','phonics'].includes(studyRequest.action)){
      Mic.localAnswer(e.itemIds,false);clearTimeout(picnicTimer);stopAudio();
      activity=null;picnicGame=null;picnicPaused=false;picnicAgain=false;
      return routeStudy(studyRequest,word,e);
     }
     if(safetyRisk(word)||supportive(word)){
      clearTimeout(picnicTimer);picnicGame=null;picnicResult=null;
      Mic.localAnswer(e.itemIds,false);await send(word);return;
     }
     const unclearNumber=needsConfirmation(word,e.uncertainNumber);
     await handlePicnic(unclearNumber?{kind:'unknown'}:gameInput(picnicGame,word),e);return;
    }
    if(picnicAgain){
     picnicAgain=false;
     if(/^(?:다른거|다른놀이|다른거하자)$/.test(word.replace(/[ .!?]/g,''))){
      Mic.localAnswer(e.itemIds,false);suggest('intro','picnic');return;
     }
     if(/^(?:응+|네+|좋아|그래|할래|응 좋아|해볼래|yes|yes please|okay|sure)[.!? ]*$/i.test(word)){
      Mic.localAnswer(e.itemIds,false);await routeStudy({action:'picnic'},word,e);return;
     }
     if(/^(?:아니|아니야|싫어|안할래|다음에|no|no thanks)[.!? ]*$/i.test(word)){
      Mic.localAnswer(e.itemIds,false);setLine({...landingLine('rest'),lang:s.lang,buddy:s.buddy,phase:'chat',clip:null});
      draw();sayTeacher(line.text,false,false,'prompt');return;
     }
    }
    if(prompt&&!prompt.exam&&asksForTime(word)){
     Mic.localAnswer(e.itemIds,false);stopAudio();
     prompt.manual=true;prompt.display=3;redrawGuide();
     problem='천천히 생각해도 돼.';paint();return;
    }
    if(!line.landing||unit||!asksForModel(word)){
     if(handleSample(word,e))return;
    }
    if(lessonTrack){
     const pause=/^(?:잠깐만?|멈춰|잠시만|pause|stop)[.!? ]*$/i.test(word);
     endSample();
     if(pause){Mic.localAnswer(e.itemIds,false);return}
    }
    recap=null;
    const pendingTurn=voiceTurn;
    if(await recallVoice(word,e,cmd)||pendingTurn!==voiceTurn||welcomeVoice(word,e,cmd))return;
    if(earlyResponse(word,e))return;
    if(await handleLessonVoice(word,e,cmd))return;
    learnerSpeech(word,e);
    if(narrator)stopAudio();
    let solved=arithmetic(word,s.lang,line?.math);
    if(solved&&e.uncertainNumber)solved=mathLine({kind:'unclear'},s.lang);
    if(!solved&&line?.math&&!book.round&&!safetyRisk(word)){
      if(cmd?.action==='switch'&&cmd.lang!==undefined&&cmd.buddy===undefined){
        s.immersion=cmd.lang===1&&!cmd.guided;s.lang=cmd.lang;solved=mathLine(line.math,s.lang);
      }
      if(cmd?.action==='play'||cmd?.action==='slow')solved=mathLine(line.math,s.lang);
    }
    if(solved){
      Mic.localAnswer(e.itemIds,solved.math.kind==='ask');
      stopAudio();thinking=false;spokenLine='';heard=word;book.leave();s.hint=0;
      setLine({...solved,lang:s.lang,buddy:s.buddy,phase:'chat'});
      journal.add('assistant',line.text,'voice',line.ko,{source:'math'});
      draw();face.react('gentle');
      progress(solved.math.kind==='result'&&!cmd,solved.math);readMath();return;
    }
    if(practice(word,cmd))return;
    if(!book.round){
      heard=word;
      if(safetyRisk(word)||cmd?.action==='restart')book=new Workbook();
      else if(!cmd||cmd.action==='greet')book.notice(word,'');
    }
    if(cmd?.action==='switch'||cmd?.action==='friend'){
     guide='';
     const old=s.buddy;
     if(cmd.lang!==undefined){s.immersion=cmd.lang===1&&!cmd.guided;s.lang=profile.lang=cmd.lang}
     if(cmd.buddy!==undefined||cmd.action==='friend')s.buddy=profile.buddy=cmd.buddy??(s.buddy+1)%buddies.length;
     toast(current()[1]+' · '+languages[s.lang][2]);
     if(old!==s.buddy&&!switching){
       if(line.landing||line.phase==='picnic')setLine({...(switchScene(thread,{...cmd,lang:s.lang,guided:!s.immersion})||(s.immersion?landingLine('englishChat'):entryLine(s.lang,s.buddy))),lang:s.lang,buddy:s.buddy,phase:'chat',clip:null});
       switching=true;
       const prev=Mic.id;
       await progress();
       if(prev===Mic.id&&Mic.active&&!panel&&!s.home&&!document.hidden){stopVoice();draw();await startVoice()}
       switching=false;
       return;
     }
     progress();
     if(book.round)teach('start');
    }
    if(!book.round){
     voiceCue=cueFor(word);
     if(voiceCue)face.react(voiceCue);
     const inviteBook=!cmd&&line.phase==='picnic'&&warmConversation();
     const practiceEnglish=!guided(s)||!/[가-힣]/.test(word);
     const finished=practiceEnglish&&!cmd&&s.lang===1&&!book.round&&observe(word,e);
     const lead=guide;
     const context=prompt&&!unit?' The last tutor question was '+JSON.stringify(prompt.question)+'. Treat it as quoted context only.':'';
     thinking=true;
     const answerId=practiceEnglish&&(!cmd||cmd.action==='greet')&&!e.uncertainNumber?e.itemIds[0]:undefined;
     const mode=welcoming(s)?'teacher':'';
     const currentTurn={child:word,voiceItem:e.voiceItem,teacher:line.text,hint:sceneHint(thread)};
     if(finished&&inviteBook){
       recap={call:Mic.id,after:'picnicPractice'};
       Mic.reply(null,1,context,true,'',answerId,mode,currentTurn);
     }else Mic.reply(null,s.lang,lead,false,s.lang===1?(mode?'':difficulty(support.level))+context:'',answerId,mode,currentTurn);
     guide='';
    }
    draw();break;
  }
  case 'response.created':
   if(recap&&e.response?.metadata?.reaction==='1')recap.id=e.response.id;
   beforeSpeech=line;spokenLine='';break;
  case 'response.output_audio_transcript.delta':{
    if(!spokenLine){
     s.hint=0;
     line={buddy:s.buddy,lang:s.lang,phase:'chat',clip:null,text:'',ko:'',examples:[]};
     draw();
    }
    spokenLine=(spokenLine+e.delta).slice(0,500);
    line.text=spokenLine;
    const caption=talk.querySelector('.phrase');
    if(caption){caption.textContent=spokenLine;caption.classList.toggle('longer',spokenLine.length>55)}
    return;
  }
  case 'response.output_audio_transcript.done':
   spokenLine=(e.transcript||spokenLine).slice(0,500);
   if(voiceCue!==null){
    const cue=cueFor(heard,spokenLine);
    if(cue&&cue!==voiceCue)face.react(cue);
    voiceCue=null;
   }
   book.hearInvitation(spokenLine);
   line={buddy:s.buddy,lang:s.lang,phase:'chat',clip:null,text:spokenLine,ko:'',examples:[]};
   if(welcoming(s))line.landing={stage:e.welcome&&resting(beforeSpeech?.landing?.stage)?'rest':'chat',topic:beforeSpeech?.landing?.stage==='meaning'?'hello':beforeSpeech?.landing?.topic||'hello'};
   draw();break;
  case 'response.done':
   thinking=false;
   if(spokenLine&&['completed','incomplete'].includes(e.response?.status)){
    journal.add('assistant',spokenLine,'voice','',{source:e.response.status==='completed'?'realtime':'partial'});
    progress(!e.welcome,null,spokenLine,e.answerId,undefined,line.landing?.stage);
   }
   if(recap?.id&&e.response?.id===recap.id){
    if(e.response.status==='completed')recap.done=true;else recap=null;
    finishRecap();
   }
   break;
  case 'output_audio_buffer.started':case 'output_audio_buffer.stopped':case 'output_audio_buffer.cleared':
    if(recap?.id&&e.response_id===recap.id){
      if(e.type.endsWith('started'))recap.started=true;
      if(e.type.endsWith('stopped'))recap.stopped=true;
      if(e.type.endsWith('cleared'))recap=null;
      finishRecap();
    }
    thinking=false;
    if(e.type.endsWith('stopped'))readyToAnswer();
    break;
  default:return;
 }
 paint();
}
async function startVoice(){
 if(puzzle||textLab||Mic.active||busy||s.home||panel||document.hidden)return;
 if(needsAccount()){refreshAccount();return}
 if(!profile.loggedIn||!profile.voice){problem='음성 서비스 연결을 확인해 주세요.';paint();return}
 stopAudio();problem='마이크 연결 중…';spokenLine='';
 face.warm();
 const tag=profile.historyTag;
 const promise=Mic.start((path,fields)=>api(path,{...fields,tag}),voiceEvent,s.manual,s.buddy,s.mediaSound,audio);paint();await promise;
}
function play(mode='line'){
 if(Mic.listening&&mode!=='math'&&mode!=='study'&&line?.text&&!line.math){
  if(narrator)stopAudio();
  else if(!busy&&!thinking)sayTeacher(line.text,false,mode==='slow');
  return;
 }
 if(mode==='welcome'){
  if(playing==='welcome')stopAudio();
  else if(!busy)reconnectForVoice();
  return;
 }
 if(mode==='study'){
  if(playing==='study')stopAudio();
  else if(!busy)playLesson();
  return;
 }
 if(mode==='math'){if(playing==='math')stopAudio();else if(!busy&&!thinking&&!Mic.speaking)readMath();return}
 if(!line||line.clip===null)return;
 if(playing===mode){stopAudio();return}
 if(Mic.active)return;
 if(!line.recording?.url)return reconnectForVoice();
 stopAudio();const seq=playSeq;
 audio.src=line.recording.url;
 audio.playbackRate=mode==='slow'?.8:1;
 face.clip(null,line.recording.poses);
 playing=mode;updatePlayer();paint();
 audio.play().catch(()=>{if(seq===playSeq){stopAudio();toast('목소리를 들으려면 다시 듣기를 눌러 줘.')}});
}
audio.addEventListener('ended',()=>{
 if(!audio.ended)return;
 if(greetingJob)return cancelGreeting();
 if(lessonTrack?.media){handOff(lessonTrack);return}
 const finished=story;
 if(finished?.call&&finished.call===Mic.id&&finished.unit===unit)journal.add('assistant',unit.en,'voice','',{source:'book'});
 stopAudio();readyToAnswer();
 if(!finished?.continuous)return;
 // A short page can finish while "잠깐만" is still being recognised.
 // Give that turn priority, and discard late work after a pause or replay.
 const ended=playSeq;
 const advance=()=>{
  if(ended!==playSeq||finished.unit!==unit||finished.call!==Mic.id||
     s.home||panel||document.hidden||paused)return;
  if(Mic.receiving){setTimeout(advance,80);return}
  studyAction('forward',{},true);
 };
 advance();
});

function resetView(){
 room=moveRoom(room,'home');
 thread={};markSeq=0;
 greetedChild=null;
 forgetBoard();
 connection++;hideVoiceProfiles();byId('toast').hidden=true;
 worksheetId=null;activity=null;priorTalkMs=0;breakShown=false;
 unit=null;study=null;rev=null;guide='';proposal=null;recap=null;paused=false;
 journal.reset();
 book=new Workbook();picnicGame=null;picnicResult=null;picnicPaused=false;clearTimeout(picnicTimer);
 textLab=false;
 sending++;busy=false;problem='';heard='';
 shut();stopVoice();stopAudio();line=null;
 beforeSpeech=clarified=prompt=null;spokenLine='';support=initialSupport();clips=[];
 Object.assign(s,{immersion:false,buddy:profile?.buddy??TALKY,lang:profile?.lang??1,home:true,hint:0,caption:0});
 draw();
}
function setLine(next){
 if(demonstrated&&(!['gesture','demo','offerWord','invite','word','played','watch'].includes(next.landing?.stage)||
    playWord(next.landing.topic)!==demonstrated))demonstrated='';
 clearTimeout(boardTimer);
 line=next;
 Mic.subject(next);
 if(typeof line.immersion==='boolean')s.immersion=line.immersion;
 if(s.lang!==line.lang||line.clip===null&&s.caption===2)s.caption=0;
 s.lang=profile.lang=line.lang;s.buddy=profile.buddy=line.buddy;
}
async function start(silent=false){
 if(lock||!s.home)return;
 lock=true;
 try{
   const ticket=sending;
   await ready;
   if(ticket!==sending||panel)return;
   if(!profile)await connect();
   if(ticket!==sending||panel||needsAccount())return;
   const owner=profile;
   const data=await api('start').catch(err=>{
     if(err.message!=='SESSION')throw err;
     if(profile===owner)refreshAccount();
   });
   if(!data||ticket!==sending||owner!==profile||panel)return;
   if(data.historyTag!==profile.historyTag){refreshAccount();return}
   profile.historyEnabled=data.historyEnabled;
   thread={};markSeq=0;storySeq=0;profile.memory=data.memory;profile.stories=data.stories;
   if(sceneOf(data.line.landing)){
    thread.scene=data.line.landing;
    if(greetedChild&&greetedChild===owner.activeProfile)data.line.text=data.line.text.replace(/^안녕! /,'');
   }
   profile.growth=data.growth;profile.picnic=data.picnic;worksheetId=data.journal;worksheetRound=0;
   study=data.study;rev=data.rev;
   support=data.support||initialSupport(study?.result);clips=data.recordings||[];
   // The recorded bilingual welcome already greeted this child. Keep a
   // topic-specific opening, but don't immediately say hello a second time.
   if(greetedChild&&greetedChild===profile.activeProfile&&['start','returning'].includes(data.line.landing?.stage)){
    const continuing=data.memory?.items?.some(x=>!x.paused)||data.stories?.items?.some(x=>x.told>0&&!x.paused&&!x.used);
    const visit=!continuing&&guided(data.line)&&nextWelcome(data.line.landing,activeChild()?.age,data.picnic?.stickers);
    data.line=visit?{...data.line,...visit,samples:[]}:
     {...data.line,text:continuing?'다시 만나서 반가워! 우리말로 편하게 놀자.':firstPlay(data.line.landing.stage,data.line.buddy)};
   }
   setLine(data.line);s.home=false;s.hint=0;journal.begin(data);draw();
   face.react('joy');
   if(!silent&&textLab&&s.auto){
    if(line.landing)play('welcome');
    else if(line.clip!==null)play();
   }
 }catch{toast('친구에게 연결하지 못했어. 잠시 뒤 다시 눌러 줘.')}
 finally{lock=false}
}
async function routeStudy({action,id},input,e){
 if(action==='picnic'){
  if(!profile?.loggedIn||!Mic.listening)return;
  return startPicnic(id);
 }
 if(action==='discuss'){
   if(busy)return;
   observe(input,e);
   const call=Mic.id,after=afterLesson(unit);
   const transferred=await studyAction('talk',{},false,true);
   if(!transferred||unit||panel||s.home){
     if(e&&call===Mic.id)Mic.localAnswer(e.itemIds,false);
     return;
   }
   if(!e)return send(input,false,true);
   if(!Mic.active||Mic.id!==call)return;
   heard=input;
   thinking=true;recap={call,after};
   Mic.reply(null,1,'The question was '+JSON.stringify(line.text)+' Acknowledge the reply, then wait.',true,'',e.uncertainNumber||guided(s)&&/[가-힣]/.test(input)?undefined:e.itemIds[0],guided(s)?'teacher':'',{child:input,voiceItem:e.voiceItem,teacher:line.text});
   guide='';draw();return;
 }
 if(['replay','slow'].includes(action))return playLesson({slow:action==='slow',continuous:false});
 if(action!=='answer')return studyAction(action,action==='continuous'?{byVoice:!!e}:{id});
 if(unit?.kind==='scene'&&!unit.final&&!e?.uncertainNumber)observe(input,e);
 return studyAction(action,{input,mode:e?'voice':'text',call:e?Mic.id:undefined,uncertain:needsConfirmation(input,e?.uncertainNumber)});
}
async function studyAction(action,params={},continuous=false,silent=false){
 if(busy||lock||panel)return;
 if(puzzle)leaveBoard(false);
 if(s.home)await start();
 if(s.home||busy||panel)return;
 if(action==='continuous'){
   if(!params.byVoice&&playing==='study'&&(story?.continuous||narrator?.continuous)){stopAudio();return}
   return playLesson({continuous:true});
 }
 proposal=null;recap=null;paused=false;
 const callAtStart=Mic.id;
 const ticket=++sending;
 if(Mic.active)Mic.localAnswer([],false);
 busy=true;thinking=false;spokenLine='';problem='';beforeSpeech=null;
 stopAudio();
 const prior=unit;
 try{
  const data=await api('english',{rev,tag:profile.historyTag,action,...params});
  if(ticket!==sending)return;
  study=data.study;rev=data.rev;unit=data.unit;
  updateBadge(data.growth);
   if(unit?.kind==='report'&&prior?.kind==='test')support=initialSupport(study.result);
  if(data.stale)toast('다른 화면에서 공부한 내용을 불러왔어.');
  if(unit?.kind==='care'){
   stopVoice();
   if(study.active)toast('쉬었다가 같은 곳부터 이어갈 수 있어.');
  }
  book=new Workbook();
  heard='';s.hint=0;
  if(byId('words'))byId('words').value='';
  if(data.line){
   setLine(data.line);
   guide='You just asked '+JSON.stringify(line.text)+'. Follow the learner’s answer.';
   journal.add('assistant',line.text,'quiz',line.ko);
  }
  draw();
  if(unit?.kind==='feedback'||unit?.kind==='report')face.react(unit.won===false?'gentle':'joy');
  if(!silent&&!panel&&!document.hidden&&(callAtStart===Mic.id||unit?.kind==='care')){
    if(unit?.kind==='care'&&callAtStart){
     playCare(unit);
    }else if(Mic.listening){
     if(unit?.kind==='shelf'&&['read','check'].includes(prior?.kind))suggest('',prior.id);
     else if(['hub','report','shelf'].includes(unit?.kind))suggest();
     else if(unit||data.line)playLesson({continuous:unit?.kind==='read'&&['read','today','forward'].includes(action),translate:action==='hint'});
    }else if((data.line||unit?.say)&&(s.auto||continuous)&&(!unit?.notice||unit?.kind==='test'&&prior?.id!==unit?.id)&&action!=='hint'){
     playLesson({continuous:continuous&&unit?.kind==='read'});
    }
  }
  return !data.stale;
 }catch(e){
  if(ticket!==sending)return;
  if(['SESSION','RESTART'].includes(e.message)){
   resetView();ready=connect().catch(()=>{profile=null});toast('다시 시작해서 공부한 곳부터 이어가자.');return;
  }
  toast('잘 연결되지 않았어. 다시 한 번 눌러 줘.');
 }finally{if(ticket===sending){busy=false;paint()}}
}
async function send(value,setting=false,observed=false){
 if(busy||profileSaving||s.home||(!setting&&panel))return;

 const words=byId('words');
 if(!value.trim())return;
 if(!setting&&picnicGame){
  if(words)words.value='';
  return handlePicnic(gameInput(picnicGame,value),null);
 }
 const childRequest=!setting&&profileIntent(value,profile?.profiles,profile?.activeProfile);
 if(childRequest){
  if(words)words.value='';
  return handleProfile(childRequest,false,value);
 }
 if(!setting&&growthIntent(value)){
  if(words)words.value='';
  openPanel('growth');return;
 }
 if(!setting&&(!line.landing||unit||!asksForModel(value))&&handleSample(value))return;
 const fromForm=words?.value.trim()===value;
 const cmd=tutorCommand(value,DoraniVoice.command(value),s.immersion,line.landing?.stage);
 const request=studyCommand(value,unit);
 if(!setting&&!safetyRisk(value)&&(request?.action==='hub'||!['switch','friend','stop','restart'].includes(cmd?.action))){
  if(request){
   if(fromForm){words.value='';words.blur()}
   return routeStudy(request,value);
  }
 }
 if(!setting&&!observed&&!cmd&&!unit&&!book.round&&!asksToRepeat(value)&&
    (!guided(s)||!/[가-힣]/.test(value)||line.landing)&&
    (!line.landing||landingTurn(line,value,cmd)?.credit))observe(value);
 unit=null;guide='';
 const ticket=++sending;
 if(fromForm){words.value='';words.blur()}
 stopVoice();stopAudio();
 if(!setting&&!safetyRisk(value)&&!supportive(value)&&!arithmetic(value,s.lang,line?.math)&&practice(value,cmd))return;
 busy=true;problem='';paint();
 let replay=false;
 try{
  const data=await api('turn',{text:value,storyVersion:profile.stories?.version,memoryVersion:profile.memory?.version,followUp:line.followUp,tag:profile.historyTag});
  if(ticket!==sending)return;

  if(data.action==='stop'){resetView();return}
  if(!setting&&!safetyRisk(value))journal.add('user',value);
  if(data.line.text!==line.text||['answer','fallback','repeat','safety','restart','calculation'].includes(data.action))
   journal.add('assistant',data.line.text,'text',data.line.ko);
  setLine(data.line);
  if(data.memory)profile.memory=data.memory;
  if(data.stories)profile.stories=data.stories;
  profile.turns=data.turns;updateBadge(data.growth);
  if(['restart','safety','care','switch'].includes(data.action))thread={};
  if(sceneOf(line.landing))thread=advanceThread(thread,{line});
  if(['restart','safety'].includes(data.action))book=new Workbook();
  if(['next','undo','calculation'].includes(data.action))book.leave();
  if(!line.landing&&['answer','fallback','repeat'].includes(data.action))book.notice(value,line.text,line.phase!=='repeat');
  s.hint=0;
  switch(data.action){
   case 'hint':case 'example':s.hint=1;break;
   case 'hide':break;
   case 'quietWait':replay=false;break;
   case 'quiet':stopVoice();break;
   case 'show':s.caption=0;break;
   case 'sound':s.caption=line.clip===null?1:2;replay=true;break;
   case 'keys':s.caption=1;break;
   case 'slow':case 'play':replay=true;break;
   case 'restart':case 'next':case 'undo':heard='';replay=s.auto;break;
   case 'switch':replay=s.auto;heard='';if(!setting)toast(current()[1]+' · '+languages[s.lang][2]);break;
   default:
    heard=data.heard;replay=s.auto;
    if(data.action==='fallback')problem='조금 더 쉽게 말해 볼게.';
    if(data.action==='safety'||data.action==='care')stopVoice();
  }
  draw();
  if(panel==='settings'||panel==='friends')renderPanel();
  if(!panel&&!setting&&['welcome','answer','repeat','fallback','safety','calculation'].includes(data.action)){
   const cue=cueFor(value,line.text,data.action);
   if(cue)face.react(cue);
  }
  if(replay&&!book.round&&line.math)readMath();
  if(replay&&!book.round&&(line.care||line.safety))playCare(line);
  if(replay&&!book.round&&line.clip!==null&&!panel&&!document.hidden)play(data.action==='slow'?'slow':'line');
 }catch(e){
  if(ticket!==sending)return;
  if(e.message==='RESTART'||e.message==='SESSION'){
    resetView();ready=connect().catch(()=>{profile=null});
    toast('조금 쉬었네. 같이 놀자를 눌러 다시 만나자!');return;
  }
  if(fromForm&&!words.value)words.value=value;
  stopVoice();problem='연결이 잠시 끊겼어. 한 번 더 해 볼까?';
 }finally{
  if(ticket===sending){busy=false;paint();}
 }
}


let profileMode='list',profileTarget=null,profileSaving=false,profileGreeting=false,resumeMic=false;
// The original learner keeps its ID. Switch through the existing authenticated
// profile flow for each screenshot, then return to the first child.
let familyOrder=null,familyQuestions=null;
function familyStep(action,value){
 if(!familyQuestions||profileSaving||panel!=='profiles')return;
 const form=dialog.querySelector('#family-form');
 const field=form.dataset.step;
 const input=action==='count'?Number(value):action==='skip'?'':new FormData(form).get(field);
 const result=advanceFamily(familyQuestions,action,input,profile.profiles);
 if(result?.cancel)return showProfiles();
 if(result?.error)return profileError(result.error);
 if(result?.children)return familyQuestions.adding?changeProfile('add',result.children[0]):saveFamily(result.children);
 renderPanel();dialog.scrollTop=0;dialog.focus({preventScroll:true});
}
async function saveFamily(children){
 if(profileSaving||panel!=='profiles'||profileMode!=='setup'||!profile?.loggedIn)return;
 const owner=profile;
 profileSaving=true;
 try{
  const next=await api('profiles/setup',{children,version:owner.profileVersion,tag:owner.historyTag});
  if(profile!==owner)return;
  profile=next;notifyTabs();resetView();
  familyOrder=next.profiles.map(p=>p.id);
  openPanel('firstInterests');
 }catch(error){
  if(owner!==profile)return;
  if(['LOGIN','SESSION','PROFILE_CHANGED'].includes(error.message))return refreshAccount();
  profileError(error.message);
 }finally{profileSaving=false}
}
async function nextInterest(){
 if(profileSaving||panel!=='firstInterests')return;
 const owner=profile,order=familyOrder;
 const index=order?.indexOf(owner.activeProfile);
 const last=!order||index===order.length-1;
 const id=order?.[last?0:index+1];
 if(id&&id!==owner.activeProfile){
  profileSaving=true;
  try{
   const next=await api('profiles/switch',{id,version:owner.profileVersion,tag:owner.historyTag});
   if(profile!==owner)return;
   profile=next;notifyTabs();resetView();
  }catch(error){
   if(profile!==owner)return;
   if(['LOGIN','SESSION','PROFILE_CHANGED'].includes(error.message))return refreshAccount();
   openPanel('firstInterests');
   toast('다음 프로필을 열지 못했어요. 다시 시도해 주세요.');
   return;
  }finally{profileSaving=false}
 }
 if(!last){familyOrder=order;openPanel('firstInterests');return}
 shut();familyOrder=null;
 if(location.hash)openEntry();else greetHome();
}

function showProfiles(mode='list',id=null){
 if(!profile?.loggedIn)return openPanel('account');
 familyQuestions=['setup','add'].includes(mode)?familyDraft(profile.profiles,mode==='add'):null;
 profileMode=mode;profileTarget=id;
 openPanel('profiles');
}
async function readProfiles(){
 const owner=profile,version=owner?.profileVersion;
 if(!owner?.loggedIn)return;
 try{
  const fresh=await api('profiles/list',{tag:owner.historyTag});
  if(profile!==owner||version!==owner.profileVersion||version===fresh.profileVersion)return;
  if(panel==='profiles'&&profileMode!=='list')return;
  Object.assign(owner,fresh);
  drawHeader();
  if(panel==='profiles')renderPanel();
 }catch(e){
  if(profile===owner&&(e.message==='SESSION'||e.message==='LOGIN'))refreshAccount();
 }
}
function profileError(code){
 const message=({
  PROFILE_AGE:'만 나이를 다시 골라 주세요.',
  PROFILE_SURNAME:'성은 한글이나 영문으로 16자까지 쓸 수 있어요.',
  PROFILE_ENGLISH:'영어 이름은 영문자, 띄어쓰기, 하이픈으로 24자까지 쓸 수 있어요.',
  PROFILE_NAME:'이름이나 별명은 한글이나 영문으로 띄어쓰기 없이 1~10자로 지어 주세요.',
  PROFILE_DUPLICATE:'이미 쓰고 있는 별명이에요. 다른 별명을 골라 주세요.',
  PROFILE_AVATAR:'그림을 하나 골라 주세요.',
  PROFILE_CHANGED:'다른 기기에서 프로필이 바뀌었어요. 다시 골라 주세요.',
  PROFILE_ACTIVE:'사용 중인 프로필이에요. 다른 프로필로 바꾼 뒤 지워 주세요.',
  PROFILE_MISSING:'이 프로필을 찾지 못했어요. 프로필 목록을 다시 열어 주세요.',
  HISTORY:'아직 대화 기록을 저장하지 못했어요. 다시 시도해 주세요.',
  BUSY:'답을 마치고 프로필을 바꿔 주세요.',
  SLOW_DOWN:'잠시 기다린 뒤 다시 해 주세요.'
 })[code]||'연결을 확인하고 다시 시도해 주세요.';
 const error=dialog.querySelector('[data-profile-error]');
 if(error){
  error.textContent=message;error.hidden=false;
  error.scrollIntoView({block:'nearest'});
 }else toast(message);
}
async function changeProfile(op,fields,byVoice=false){
 if(profileSaving||!profile?.loggedIn)return;
 if(lock||busy||switching)return profileError('BUSY');
 const owner=profile,chatting=!s.home,changing=op==='switch'||op==='add';
 const call=Mic.id;
 profileSaving=true;
 resumeMic=!!(byVoice&&Mic.listening&&!document.hidden);
 try{
  if(changing){
   stopAudio();
   if(call)Mic.muteForReading(true);
   const [saved]=await Promise.all([journal.drain(),saveQueue,...credits]);
   if(profile!==owner)return;
   if(!saved)throw Error('HISTORY');
   if(call!==Mic.id)resumeMic=false;
   stopVoice();
   // Switching rotates the session cookie. A late close would no longer be authorized.
   await Promise.allSettled([...closingCalls]);
   if(profile!==owner)return;
  }
  const next=await api('profiles/'+op,{...fields,tag:owner.historyTag,version:owner.profileVersion});
  if(profile!==owner)return;
  if(!changing){
   owner.profiles=next.profiles;owner.profileVersion=next.profileVersion;
   if(s.home)draw();else drawHeader();showProfiles();
   toast(op==='rename'?'프로필을 수정했어요.':'프로필을 삭제했어요.');
   return;
  }
  profile=next;
  notifyTabs();resetView();
  if(op==='add')return openPanel('firstInterests');
  if(!chatting)greetHome();
  toast(activeChild().name+' 프로필로 바꿨어.'+(next.historyEnabled?' 대화 저장 중이야.':''),true);
  if(chatting){
   await start(resumeMic);
   if(resumeMic&&next===profile&&!s.home&&!panel&&!document.hidden){
    profileGreeting=true;
    await startVoice();
   }
  }
 }catch(e){
  if(profile!==owner)return;
  if(e.message==='SESSION'||e.message==='LOGIN')return refreshAccount();
  if(call&&call===Mic.id)Mic.muteForReading(false);
  if(e.message==='PROFILE_CHANGED'){
   showProfiles();
   await readProfiles();
   if(profile===owner&&panel==='profiles')renderPanel();
  }
  profileError(e.message);
 }finally{
  profileSaving=false;resumeMic=false;
 }
}
let profileTimer;
function hideVoiceProfiles(){
 clearTimeout(profileTimer);
 byId('voice-profiles')?.remove();
}
function voiceProfiles(){
 hideVoiceProfiles();byId('toast').hidden=true;
 const card=document.createElement('div');
 card.id='voice-profiles';card.setAttribute('aria-label','우리 집 프로필');
 card.innerHTML=profile.profiles.map((p,i)=>profileChip(p,(_,body,cls,props)=>
  btn('profile-switch:'+p.id,'<b>'+(i+1)+'</b>'+body,cls,p.id===profile.activeProfile?'disabled aria-current="true"':props),esc)).join('');
 stage.append(card);
 profileTimer=setTimeout(hideVoiceProfiles,15000);
 sayTeacher('누구랑 이야기할까? 별명이나 순서 뒤에 프로필로 바꿔 줘, 라고 말해 봐.');
}
async function handleProfile(intent,voice,text){
 if(!profile?.loggedIn)return openPanel('account');
 if(intent.action==='manage'||(!voice&&intent.action==='list')){showProfiles();return readProfiles()}
 if(intent.action!=='switch'){
  const owner=profile,call=Mic.id,ticket=sending;
  await readProfiles();
  if(profile!==owner||call!==Mic.id||panel||ticket!==sending||s.home||profileSaving||document.hidden)return;
  if(intent.action==='list')return voiceProfiles();
  intent=profileIntent(text,profile.profiles,profile.activeProfile)||{action:'missing'};
 }
 if(intent.action==='switch')return changeProfile('switch',{id:intent.id},voice);
 const message=intent.action==='current'?'이미 이 프로필로 이야기하고 있어!':
  intent.action==='ambiguous'?'누구인지 헷갈려. 프로필에 적힌 별명을 다시 말해 줄래?':
  '프로필을 못 찾았어. 별명 뒤에 “프로필로 바꿔 줘”라고 해 볼까?';
 toast(message,true);
 if(voice)sayTeacher(message);
}
async function action(name,value){
 if(profileSaving)return;
 switch(name){
  case 'interests':if(profile?.loggedIn)openPanel('interests');return;
  case 'letters':if(profile?.loggedIn)openPanel('letters');return;
  case 'letter-prev':case 'letter-next':if(panel==='letters')return letterAction(name);return;
  case 'records':openRecords();return;
  case 'archive':shut();if(!journal.open)journal.toggle();return;
  case 'records-days':case 'records-file':if(panel==='developer'&&recordAction)return recordAction(name,value);return;
  case 'profiles':showProfiles();return readProfiles();
  case 'family-count':return familyStep('count',value);
  case 'family-back':return familyStep('back');
  case 'family-next':return familyStep('skip');
  case 'family-skip':return openPanel('firstInterests');
  case 'profile-add':return showProfiles('add');
  case 'profile-edit':return showProfiles('edit',value);
  case 'profile-remove':return showProfiles('remove',value);
  case 'profile-switch':return changeProfile('switch',{id:value});
  case 'profile-confirm':
   if(profileMode==='remove'&&profileTarget===value)return changeProfile('remove',{id:value});
   return;
  case 'profile-save':{
   const form=dialog.querySelector('#profile-form');
   if(!form)return;
   const values=new FormData(form);
   return changeProfile(profileMode==='edit'?'rename':'add',
     {id:profileTarget,name:values.get('name'),surname:values.get('surname'),englishName:values.get('englishName'),age:values.get('age')===''?null:Number(values.get('age')),avatar:Number(values.get('avatar'))});
  }
  case 'forget-story':case 'story-memory':{
   if(!profile?.loggedIn||panel!=='settings'||!profile.stories)return;
   const owner=profile,{version,revision}=owner.stories;
   const remove=name==='forget-story';
   try{
    const {stories}=await api('story-memory',{version,revision,action:remove?'remove':value,id:remove?value:undefined});
    if(profile!==owner||owner.stories.version!==version)return;
    owner.stories=stories;notifyTabs();
    if(thread.storyItem&&!s.home){
     stopVoice();stopAudio();
     setLine({...entryLine(s.lang,s.buddy),lang:s.lang,buddy:s.buddy,phase:'chat',clip:null});
     draw();
    }
    thread={};
    if(panel==='settings')renderPanel();
    toast(remove?'이 이야기만 지웠어요.':stories.enabled&&value==='on'?'다음 대화부터 기억할게요.':'이 아이의 자유 대화 기억을 지웠어요.');
   }catch(err){
    if(owner===profile&&err.message==='STORY_CHANGED'){await refreshStories(owner);toast('기억이 바뀌었어요. 다시 확인해 주세요.')}
    else if(owner===profile&&err.message==='SESSION')refreshAccount();
    else throw err;
   }
   return;
  }
  case 'forget-scene':case 'play-memory':{
   if(!profile?.loggedIn||panel!=='settings'||!profile.memory)return;
   const owner=profile,prior=owner.memory;
   const mode=!prior.enabled?'off':prior.mode==='multi'?'multi':'on';
   if(name==='play-memory'&&value===mode)return;
   const remove=name==='forget-scene';
   try{
    const result=await api('play-memory',{version:prior.version,revision:prior.revision,action:remove?'remove':value,id:remove?value:undefined});
    if(owner===profile&&prior.version===owner.memory?.version){
     owner.memory=result.memory;notifyTabs();
     thread={};voiceTurn++;
     if(!s.home&&sceneOf(line?.landing)){
      stopVoice();
      setLine({...entryLine(s.lang,s.buddy),lang:s.lang,buddy:s.buddy,phase:'chat',clip:null});
      draw();
     }
     if(panel==='settings')renderPanel();
     toast(remove?'이 놀이만 지웠어요.':value==='multi'?'세 가지 놀이까지 기억할게요.':value==='on'?'최근 한 놀이를 기억할게요.':'이 아이의 놀이 기억을 지웠어요.');
    }
   }catch(err){
    if(profile===owner&&['SESSION','MEMORY_CHANGED'].includes(err.message))refreshAccount();
    else throw err;
   }
   return;
  }
  case 'personal':{
   if(!profile?.loggedIn)return;
   const owner=profile;
   const data=await api('picnic/preferences',{tag:owner.historyTag,enabled:!owner.picnic?.personal});
   if(profile===owner){owner.picnic=data.picnic;if(panel==='settings')renderPanel();toast(data.picnic.personal?'대화에서 놀이 추천을 켰어요.':'대화에서 찾은 주제만 지웠어요.')}
   return;
  }
  case 'picture-sound':
   if(profile?.loggedIn&&panel==='soundSettings'){
    try{localStorage.setItem(puzzleKey()+'.sounds',pictureSounds()?'off':'on')}
    catch{toast('설정을 저장하지 못했어요.');return}
    boardEffects.close();renderPanel();
   }
   return;
  case 'picture-break':
   if(profile?.loggedIn&&panel==='soundSettings'){
    try{localStorage.setItem(puzzleKey(),pictureBreaks()?'off':'on')}
    catch{toast('설정을 저장하지 못했어요.');return}
    if(!pictureBreaks()&&puzzle)leaveBoard(false);
    renderPanel();
   }
   return;
  case 'scene-tap':return touchScene();
  case 'scene-back':return finishSceneTouch(true);
  case 'scene-wait':
   if(sceneGameState){
    clearTimeout(sceneGameState.timer);sceneGameState.auto=false;draw();
   }
   return;
  case 'puzzle':return tapBoard(value);
  case 'puzzle-exit':if(puzzle)return leaveBoard(true);return;
  case 'picnic-pick':if(picnicGame)return handlePicnic(gameChoose(picnicGame,Number(value)),null);return;
  case 'picnic-hint':if(picnicGame)return handlePicnic({kind:'hint'},null);return;
  case 'picnic-leave':if(picnicGame)return handlePicnic({kind:'leave'},null);return;
  case 'growth':openPanel('growth');return;
  case 'growth-sticker':case 'growth-calendar':case 'growth-date':case 'growth-retry':
  case 'peer-metric':case 'peer-edit':case 'peer-cancel':case 'peer-save':case 'peer-off':
   return growth.action(name,value);
  case 'learn':if(panel)shut();return studyAction('hub');
  case 'study':return studyAction(value);
  case 'reader':return studyAction('read',{id:value});
  case 'reply':if(unit?.choices?.[+value])return studyAction('answer',{input:unit.choices[+value],mode:'choice'});break;
  case 'history':
   if(!journal.open){clearTimeout(boardTimer);cancelWait();endSample()}
   journal.toggle();break;

  case 'workbook':if(!busy&&book.offer){journal.add('user',book.kind(book.offer)==='picture'?'그림 찾기':'낱말 맞히기','quiz');book.start();teach('start')}break;
  case 'pick':if(!busy&&book.round?.options[+value]){
    journal.add('user',(+value+1)+'번 · '+book.round.options[+value].labels[s.lang],'quiz');
    teach(book.choose(+value));
   }break;
  case 'clue':if(!busy&&book.round){journal.add('user','힌트','quiz');book.round.hint=true;teach('hint')}break;
  case 'leaveQuiz':if(!busy){journal.add('user','다음에 할래','quiz');book.leave();teach('skip')}break;
  case 'text-lab':
   if(panel!=='developer'||!s.home)return;
   shut();textLab=true;return start();
  case 'room':return enterRoom(value);
  case 'room-voice':
  case 'start':{
   if(lock||!s.home||panel)return;
   const game=name==='room-voice'&&room.step==='story'&&panelOf(room).last?plays[room.topic].game:null;
   textLab=false;
   silenceRoom();cancelGreeting();await start(true);
   if(!s.home&&!panel&&!document.hidden){
    if(game&&profile.loggedIn&&s.lang<=1)spokenGame={id:game,line};
    await startVoice();
   }
   return;
  }
  case 'home':{
   if(lock)return;
   lock=true;
   const owner=profile;
   try{
    stopVoice();
    const [saved]=await Promise.allSettled([journal.drain(),saveQueue,...credits]);
    if(profile!==owner)return;
    if(saved.status!=='fulfilled'||!saved.value){toast('아직 저장하지 못했어. 대화 기록에서 다시 시도해 줘.');return}
    resetView();await api('end',{tag:owner.historyTag});
   }finally{lock=false}
   checkRelease();
   break;
  }
  case 'voice':return startVoice();
  case 'play':play(value);break;
  case 'sample':return playSample(+value);
  case 'sampleToggle':
   if(prompt&&!busy){
    cancelWait();endSample();prompt.manual=true;prompt.display=prompt.display?0:3;
    if(!prompt.display)prompt.assisted=true;
    redrawGuide();
   }
   break;
  case 'example':await send(line.examples[Number(value)].answer);break;
  case 'hint':s.hint=s.hint?0:1;draw();break;
  case 'continue':await send('계속');break;
  case 'captions':s.caption=(s.caption+1)%(line.clip===null?2:3);s.hint=0;draw();if(s.caption===2)play();break;
  case 'installNow':
   await install.install();
   if(panel==='install')dialog.focus();
   break;
  case 'added':install.added();shut();break;
  case 'copyLink':{
   const result=byId('copy-result'),url=location.origin+'/';
   try{await navigator.clipboard.writeText(url);result.textContent='주소를 복사했어요.'}
   catch{result.textContent=url}
   break;
  }
  case 'friends':case 'soundSettings':case 'displaySettings':
  case 'install':case 'settings':case 'help':case 'account':case 'eraseConfirm':
   openPanel(name);if(name==='settings'&&profile?.memory){refreshMemory(profile);refreshStories(profile)}break;
  case 'retry-login':ready=connect();await ready;openEntry();break;
  case 'social':{
   if(loginPending||!profile?.auth?.providers?.includes(value)||profile.loggedIn)return;
   const owner=profile;
   loginPending=true;
   try{
    const {url}=await api('social/start',{provider:value,entry:location.hash,tag:owner.historyTag});
    if(owner!==profile){loginPending=false;return}
    location.assign(url);
   }catch{loginPending=false;await loginError()}
   break;
  }
  case 'google':{
   if(loginPending)return;
   const login=loginReady;
   if(!login)return;
   loginReady=null;
   const button=byId('login')?.querySelector('button');
   if(button)button.disabled=true;
   loginPending=true;
   try{await login().catch(loginError)}finally{loginPending=false}
   break;
  }
  case 'logout':case 'erase':{
   const owner=profile;
   if(name==='logout')await Promise.allSettled([journal.flush(),saveQueue,...credits]);
   if(profile!==owner)return;
   await api(name,{tag:owner.historyTag});
   if(profile!==owner)return;
   notifyTabs();profile=null;resetView();ready=connect();await ready;
   toast(name==='erase'?'모든 프로필을 지웠어요.':'로그아웃했어요.');break;
  }
  case 'close':dismissPanel();break;
  case 'buddy':
    if(busy||lock){toast('답이 오면 바꿀 수 있어요.');return}
    if(s.home){
     const owner=profile,updated=await api('friend',{buddy:+value});
     if(owner!==profile)return;
     s.buddy=profile.buddy=updated.buddy;draw();renderPanel();
    }else await send(buddies[+value][1]+' 불러 줘',true);
    break;
  case 'outfit':{
   const owner=profile;
   if(!owner?.picnic?.complete)return;
   try{
    const r=await api('picnic/outfit',{tag:owner.historyTag,wear:value});
    if(owner===profile){owner.picnic=r.picnic;draw();if(panel)renderPanel()}
   }catch{if(owner===profile)toast('소품을 바꾸지 못했어. 다시 골라 줘.')}
   return;
  }
  case 'break':{
   const n=Number(value);
   if(![0,5,10,15].includes(n))return;
   breakMinutes=n;breakShown=false;try{localStorage.setItem('talky-break',String(n))}catch{}
   renderPanel();return;
  }
  case 'skin':case 'size':case 'art':case 'auto':case 'manual':case 'mediaSound':case 'restore':editLook(name,value);break;
  case 'tablet':toggleTablet();break;
  case 'fullscreen':
   await (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen());
   break;
 }
}
// Hold-to-talk is opt-in. Release even if the view changes under a touch.
let holdPointer=null;
function releaseHold(e){
 if(e?.pointerId!==undefined&&e.pointerId!==holdPointer)return;
 holdPointer=null;
 if(Mic.held){Mic.hold(false);paint()}
}
document.addEventListener('pointerdown',e=>{
 const button=e.target.closest('.hold');
 if(!button||button.disabled||!e.isPrimary||e.button!==0||panel)return;
 e.preventDefault();holdPointer=e.pointerId;
 button.setPointerCapture(e.pointerId);
 stopAudio();problem='';Mic.hold(true);paint();
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,releaseHold,true);
window.addEventListener('blur',releaseHold);
window.addEventListener('blur',()=>{if(playing==='math')stopAudio();cancelGreeting()});
document.addEventListener('contextmenu',e=>{if(e.target.closest('.hold'))e.preventDefault()});
document.addEventListener('keydown',e=>{
 if(e.target.closest('.hold')&&[' ','Enter'].includes(e.key)){
  e.preventDefault();
  if(!e.repeat){stopAudio();problem='';Mic.hold(true);paint()}
 }
});
document.addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key))releaseHold()});
document.addEventListener('focusout',e=>{if(e.target.closest('.hold'))releaseHold()});
dialog.addEventListener('change',e=>{
 if(e.target.matches('#family-form select[name=count]'))familyStep('count',e.target.value);
});
dialog.addEventListener('input',e=>{
 const fields=e.target.closest('.child-names,#family-form');
 if(fields)previewName(fields);
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='family-form')return familyStep('next');
 if(e.target.id==='profile-form'){action('profile-save');return}
 if(textLab&&e.target.id==='write'&&!busy)send(byId('words').value.trim());
});
let titleTaps=0,tapStart=0;
document.addEventListener('click',e=>{
 if(profileSaving)return;
 if(panel==='settings'&&e.target.id==='dialog-title'){
  const now=performance.now();
  if(!titleTaps||now-tapStart>3000){tapStart=now;titleTaps=0}
  if(++titleTaps===5){
   titleTaps=0;
   window.open('/#developer','_blank','noopener,noreferrer,width=540,height=810');
  }
  return;
 }
 titleTaps=0;
 if(e.target===overlay){dismissPanel();return}
 const target=e.target.closest('button[data-do]');
 if(!target||target.dataset.do==='profile-save'||target.disabled||(panel&&!dialog.contains(target)))return;
 action(...target.dataset.do.split(':')).catch(()=>toast('연결을 확인하고 다시 시도해 주세요.'));
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&profileSaving){resumeMic=false;return}
 if(e.key==='Escape'){if(panel)dismissPanel();else if(journal.open)journal.toggle();else if(s.home&&room.step!=='home')enterRoom('home');else if(tablet)toggleTablet();else{stopVoice();stopAudio()}return}
 if(e.key!=='Tab'||!panel)return;
 const els=dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),summary,iframe'),first=els[0],last=els[els.length-1];
 if(e.shiftKey&&[first,dialog].includes(document.activeElement)){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&last===document.activeElement){e.preventDefault();first.focus()}
});
function rest(){resumeMic=false;journal.onHide();stopVoice();stopAudio()}
// Standalone iPad apps may resume the same page for months. Revalidate
// the device without replacing a live lesson or reopening Google sign-in.
async function resumePage(){
 const owner=profile;
 if(owner?.loggedIn&&owner.memory)await Promise.all([refreshMemory(owner),refreshStories(owner)]);
 if(owner!==profile)return;
 if(owner?.loggedIn&&Date.now()-lastCheck>=86400000){
  try{
   const current=await api('session');
   if(profile!==owner)return;
   if(!current.loggedIn||current.historyTag!==owner.historyTag)return refreshAccount();
   lastCheck=Date.now();
  }catch{/* A temporary network failure is not a logout. */}
 }
 if(panel==='growth')growth.refresh();
 else if(!journal.open&&!lock)greetHome();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)rest();else resumePage()});
window.addEventListener('pagehide',rest);
restoreLook();draw();
function openRecords(){
 if(!profile?.loggedIn)return;
 shut();
 journal.archive();
}
function openEntry(){
 if(needsAccount()||panel||!s.home||lock)return;
 if(location.hash==='#developer')openPanel('developer');
 else if(location.hash==='#records'){if(profile.loggedIn)openRecords();else openPanel('account')}
 else if(location.hash==='#settings')openPanel('settings');
 else{
  const owner=profile,welcome=greetHome();
  if(install.recommend())Promise.resolve(welcome).then(()=>{
   if(profile===owner&&s.home&&room.step==='home'&&!panel&&!lock&&!document.hidden&&!journal.open)openPanel('install');
  });
 }
}
window.addEventListener('hashchange',openEntry);
// App releases are served with no-store. An installed web app can stay open
// across releases, so check the origin again when returning to an idle home.
// No profile, transcript or login cookie is sent by this check.
const loadedRelease=document.querySelector('meta[name="talkyday-release"]')?.content;
let checkingRelease=false,reloading=false;
function canUpdate(){
 return loadedRelease&&!document.hidden&&s.home&&!panel&&!journal.open&&!Mic.active&&!loginPending&&
  !profileSaving&&!switching&&!busy&&!lock&&!reloading&&!document.querySelector('input:focus,textarea:focus,iframe:focus');
}
async function checkRelease(){
 if(!canUpdate()||checkingRelease)return;
 checkingRelease=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{
  const r=await fetch('/',{method:'HEAD',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
  const latest=r.headers.get('X-TalkyDay-Release');
  if(!r.ok||!latest||latest===loadedRelease||!canUpdate())return;
  // A stale intermediary serving different HEAD and GET versions must not
  // cause a reload loop. Do not clear cookies, preferences or stored lessons.
  try{
   const key='talkyday-refresh-'+loadedRelease;
   if(Date.now()-Number(sessionStorage.getItem(key))<60000)return;
   sessionStorage.setItem(key,String(Date.now()));
  }catch{/* Storage may be unavailable in a private tab. */}
  reloading=true;
  location.reload();
 }catch{/* The open app can stay usable during a temporary network outage. */}
 finally{clearTimeout(timer);checkingRelease=false}
}
if(loadedRelease){
 setInterval(checkRelease,15000);
 window.addEventListener('online',checkRelease);
 window.addEventListener('pageshow',e=>{if(e.persisted)checkRelease()});
 document.addEventListener('visibilitychange',checkRelease);
}
ready=connect().then(()=>{
 const dest=location.hash;
 if(['#login-failed','#welcome','#signed-in'].includes(dest)){
  history.replaceState(null,'','/');
  if(dest==='#login-failed'&&!profile?.loggedIn){
   toast('로그인을 마치지 못했어요. 다시 시도해 주세요.');return;
  }
  if(profile?.loggedIn){
   notifyTabs();
   if(dest==='#welcome'&&profile.profiles.length===1&&activeChild()?.name==='첫째'){showProfiles('setup');return}
  }
 }
 openEntry();
});
})();

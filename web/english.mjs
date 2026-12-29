import {randomUUID} from 'node:crypto';
import {books} from './public/readers.js';
import {placementItem,placementResult,placementProgress,startPlacement,advancePlacement} from './public/placement.js';
import {nextPractice,nextReview,scorePractice,recordPractice,dueWords,reviewSummary,dueMode,spokenPosition} from './public/practice.js';
import {safetyRisk} from './public/safety.js';
import {declinesActivity} from './public/play-ideas.js';
import {foreignScript} from './public/speech-gate.js';
import {sceneCard,sceneTurn,supportive,stages} from './tutor.mjs';

const fail=(message,status=400)=>{throw Object.assign(Error(message),{message,status})};
const byId=id=>books.find(b=>b.id===id);
function fresh(){
 return {level:0,skills:{},focus:'listening',review:{},pages:{},read:{},scenes:0,attempts:0};
}
// Only curriculum keys, scores and reading positions. Never transcripts or recordings.
export function courses(db,guests){
 db.exec('CREATE TABLE IF NOT EXISTS english(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE, rev TEXT NOT NULL, data TEXT NOT NULL)');
 const load=db.prepare('SELECT rev,data FROM english WHERE owner=?');
 const commit=db.prepare('INSERT INTO english(owner,rev,data) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET rev=excluded.rev,data=excluded.data WHERE english.rev=?');
 function read(user){
  const row=user.learner?load.get(user.learner):guests.get(user.id)?.course;
  return row?{rev:row.rev,profile:JSON.parse(row.data)}:{rev:'new',profile:fresh()};
 }
 function save(user,rev,value){
  const row={rev:randomUUID(),data:JSON.stringify(value)};
  if(user.learner){
   if(!commit.run(user.learner,row.rev,row.data,rev).changes)fail('STALE',409);
  }else{
   const guest=guests.get(user.id);
   if(!guest)fail('SESSION',401);
   guest.course=row;
  }
  return row.rev;
 }
 return {read,save};
}
const focusMode={listening:'vocab',speaking:'scene',reading:'read',phonics:'phonics',vocab:'vocab'};
const clean=s=>s.toLowerCase().replace(/[^a-z0-9가-힣 ]/g,'').trim().replace(/^(?:it is |its |i see |the answer is )?(?:(?:a|an|the) )?/,'').replace(/\s+/g,' ');
export function library(p,now=Date.now()){
 const due=dueWords(p,now);
 const target=p.skills.reading??p.level;
 const rank=b=>Math.abs(b.level-target)*10+(p.read[b.id]?4:0)-(b.words.some(w=>due.includes(w))?2:0)-(p.pages[b.id]>0&&!p.read[b.id]?3:0);
 return [...books].sort((a,b)=>rank(a)-rank(b)).map(({id,title,ko,level,words,source,pages})=>({
  id,title,ko,level,words,source,length:pages.length,page:p.pages[id]||0,finished:!!p.read[id]
 }));
}
const asking=task=>['test','vocab','phonics','check'].includes(task?.kind);
export function coach(p,task){
 return {level:p.level,focus:p.focus,targets:asking(task)?[]:[...new Set([p.lastWord,...dueWords(p)])].filter(Boolean).slice(0,3)};
}
export function summary(p,now=Date.now(),task){
 const result=p.result||null;
 const review=reviewSummary(p,now);
 const active=p.exam?placementProgress(p.exam):null;
 const order=[...new Set([focusMode[p.focus],'scene','vocab','read','phonics'])];
 const due=dueMode(p,now);
 const next=active||!result?'test':due&&p.last!==due?due:order[(p.rotation||0)%order.length];
 const book=library(p,now)[0];
 const hide=asking(task);
 return {result,stage:stages[p.level],active,next,review,targets:hide?[]:dueWords(p,now).slice(0,4),
  book:hide?{...book,words:[]}:book,read:Object.keys(p.read).length,scenes:p.scenes,attempts:p.attempts};
}
function chooseBook(p,id){
 const b=id?byId(id):byId(library(p)[0].id);
 if(!b)fail('BOOK');
 return {kind:'read',id:b.id,index:Math.min(p.pages[b.id]||0,b.pages.length-1)};
}
function safeAnswer(text){
 const risk=safetyRisk(text);
 if(risk)return {kind:'care',en:risk==='private'?'Keep personal details private.':'Tell a trusted grown-up now.',
  ko:risk==='private'?'이름, 주소, 연락처는 알려 주지 않아도 돼.':'지금 곁에 있는 믿을 만한 어른에게 이야기해 줘.',stop:true};
 const help=supportive(text);
 if(help)return {kind:'care',en:help.text,ko:help.ko};
}
function finish(p,mode){
 p.last=mode;
 p.rotation=(p.rotation||0)+1;
}
function pick(choices,text){
 const n=clean(text);
 const index=spokenPosition(text);
 if(index>=0)return choices[index];
 // A whole answer can itself be negative, e.g. “no chairs”.
 const exact=choices.find(c=>c===text||clean(c)===n&&n);
 if(exact)return exact;
 const raw=text.trim().toLowerCase();
 if(/\b(?:no|not|never|isnt|dont|or|isn.t|doesn.t)\b|말고|않|아니/u.test(raw))return;
 const phrases=choices.map(c=>clean(c).replace(/^(?:in|on|by|under|behind|beside) (?:a |the |my )?/,'').replace(/^(?:our|we|i) /,''));
 const matches=phrases.map((phrase,i)=>(' '+n+' ').includes(' '+phrase+' ')?i:-1).filter(i=>i>=0);
 if(matches.length===1){
  const i=matches[0],prefix=clean(choices[i]).split(' ')[0];
  const prep=n.match(/\b(in|on|by|under|behind|beside)\b/g);
  if(!prep||!['in','on','by','under','behind','beside'].includes(prefix)||prep.every(v=>v===prefix))return choices[i];
 }
}
// Tasks remain on the server. Public views never expose unrevealed keys.
export function card(p,t){
 if(!t)return null;
 const {kind,help,notice}=t;
 const extra={help:!!help,notice};
 if(kind==='test'){
  const assisted=!!(help||p.examHelp);
  const item=placementItem(p.exam,{assisted});
  return {...item,help:assisted,notice,kind,progress:placementProgress(p.exam)};
 }
 if(kind==='shelf')return {kind,books:library(p)};
 if(kind==='read'||kind==='check'){
  const b=byId(t.id);
  const meta={...extra,kind,title:b.title,id:b.id,source:b.source,words:b.words,level:b.level,
   progress:{done:t.index+1,total:b.pages.length}};
  if(kind==='check')return {...meta,en:b.question,say:b.question,choices:t.options,ko:'책 속에서 답을 찾아봐.'};
  const page=b.pages[t.index];
  return {...meta,...page,say:page.en};
 }
 if(kind==='vocab'||kind==='phonics'){
  const {level,en,ko,say,choices,hint}=t.item;
  return {kind,...extra,review:!!t.review,level,en,ko,say,choices,hint:help?hint:''};
 }
 if(kind==='scene')return {...sceneCard(t,p.skills.speaking??p.level),...extra};
 return {...t};
}
function practice(p,mode,now){
 const skills={...p.skills};
 if(mode==='vocab'&&p.focus==='listening')skills.vocab=Math.min(skills.listening??p.level,skills.vocab??p.level);
 const review=mode==='review';
 const storyWords=p.last==='read'?byId(p.finishedBook)?.words:null;
 const item=review?nextReview(p,now):nextPractice({...p,skills,storyWords},mode,now);
 return {kind:item.mode,item,review,help:p.practiceHelp?.[item.id]>now};
}
function judge(p,t,value,mode,now){
 const skip=mode==='skip';
 if(t.kind==='test'){
  p.exam=advancePlacement(p.exam,value,{mode,helped:t.help||p.examHelp});
  delete p.examHelp;
  const result=placementResult(p.exam);
  if(!result)return {kind:'test'};
  p.result=result;p.level=result.level;p.focus=result.focus;p.skills=result.skills;
  p.rotation=0;p.last='test';delete p.exam;
  return {kind:'report',finished:true};
 }
 if(t.kind==='scene'){
  if(skip)return {kind:'hub'};
  const next=sceneTurn(t,value);
  if(!next)return {...t,help:true,notice:'둘 중 하나를 골라 봐. 다른 이야기도 좋아!'};
  p.lastWord=next.word;
  if(sceneCard(next,p.level).final){p.scenes++;finish(p,'scene')}
  return next;
 }
 if(t.kind==='vocab'||t.kind==='phonics'){
  const item=t.item,score=skip?false:scorePractice(item,value);
  if(score===null)return {...t,notice:'한 번만 더 말하거나 그림을 골라 줘.'};
  if(!skip&&!score&&!t.missed)return {...t,missed:true,help:true,notice:'힌트를 보고 한 번 더 해 보자.'};
  const passed=score&&!t.help;
  const voluntarySkip=skip&&t.review&&p.review[item.id]?.due>now;
  if(!voluntarySkip){
   p.review=recordPractice(p,item,passed,now).review;
   if(p.practiceHelp)delete p.practiceHelp[item.id];
   p.attempts++;
  }
  p.lastWord=item.word;finish(p,t.kind);
  return {kind:'feedback',mode:t.kind,review:!!t.review,word:item.word,en:item.example,ko:passed?'혼자 해냈어! 이제 문장으로 써 볼까?':'같이 한 번 말해 보자.',
   say:item.example,won:passed,followUp:item.followUp};
 }
 if(t.kind==='check'){
  const b=byId(t.id),answer=pick(t.options,value);
  if(!skip&&!answer)return {...t,notice:'잘 못 들었어. 한 번 더 골라 줄래?'};
  const correct=answer===b.answer;
  if(!skip&&!correct&&!t.missed)return {...t,missed:true,notice:'다시 읽어도 좋아. 한 번 더 찾아볼까?'};
  p.read[b.id]=(p.read[b.id]||0)+1;p.pages[b.id]=0;
  p.finishedBook=b.id;p.lastWord=b.words[0];finish(p,'read');
  return {kind:'feedback',mode:'read',word:b.title,en:b.answer,ko:correct?'찾았어! 너는 어떻게 생각해?':'책에 나온 답을 같이 읽자.',
   say:b.answer,won:correct,followUp:b.followUp};
 }
 fail('ANSWER');
}
function transition(p,t,a,now){
 const {action,id}=a;
 switch(action){
  case 'hub':return {kind:'hub'};
  case 'report':return {kind:p.result?'report':'hub'};
  case 'leave':return null;
  case 'test':
   if(!p.exam)p.exam=startPlacement();
   return {kind:'test',help:!!p.examHelp};
  case 'retest':p.exam=startPlacement();delete p.examHelp;return {kind:'test'};
  case 'shelf':return {kind:'shelf'};
  case 'read':return chooseBook(p,id);
  case 'review':case 'vocab':case 'phonics':return practice(p,action,now);
  case 'scene':return {kind:'scene',scene:p.scenes,index:0};
  case 'today':return transition(p,t,{action:summary(p,now).next},now);
 }
 if(!t)fail('STEP');
 if(action==='hint'){
  if(t.kind==='test')p.examHelp=true;
  return {...t,help:true};
 }
 if(action==='forward'||action==='back'){
  if(!['read','check'].includes(t.kind))fail('PAGE');
  const b=byId(t.id);
  const index=t.index+(action==='forward'?1:t.kind==='check'?0:-1);
  if(index<0||t.kind==='check'&&action==='forward')fail('PAGE');
  if(index>=b.pages.length){
   const options=[...b.choices];
   for(let i=options.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];
   }
   return {kind:'check',id:t.id,index:t.index,options};
  }
  p.pages[t.id]=index;
  return {kind:'read',id:t.id,index};
 }
 if(action==='answer'||action==='skip'){
  const mode=action==='skip'?'skip':a.mode;
  const value=mode==='skip'?'':a.input;
  if(typeof value!=='string'||value.length>200||!['skip','choice','voice','text'].includes(mode))fail('ANSWER');
  if(mode==='choice'&&!card(p,t).choices?.includes(value))fail('CHOICE');
  if(mode!=='skip'&&(!value.trim()||foreignScript(value)))return {...t,notice:'잘 못 들었어. 다시 말해 줘.'};
  if(mode==='voice'&&a.uncertain)return {...t,notice:'잘 못 들었어. 다시 말해 줘.'};
  if(mode!=='skip'&&mode!=='choice'){
   if(declinesActivity(value))return null;
   const help=safeAnswer(value);
   const label=clean(value);
   const emotionWord=(t.item?.word==='tired'&&/^(?:(?:i feel|i am|im) )?tired$/.test(label))||t.item?.choices.includes(label)||
    (t.kind==='test'&&placementItem(p.exam).choices.includes('sleepy')&&label==='tired');
   if(help&&(help.stop||!emotionWord))return help;
  }
  if(t.kind==='scene'&&sceneCard(t,p.level).final)fail('STEP');
  return judge(p,t,value,mode,now);
 }
 fail('STEP');
}
export function lessonEvent(profile,task,request,now=Date.now()){
 const p=structuredClone(profile);
 const t=transition(p,task,request,now);
 // Reopening the same exercise after a hint cannot count as unaided recall.
 // Keep just its curriculum ID and expiry, never answer text.
 if(t?.item&&t.help&&!(p.practiceHelp?.[t.item.id]>now)){
  p.practiceHelp??={};
  p.practiceHelp[t.item.id]=now+10*60_000;
 }
 return {profile:p,task:t,unit:card(p,t),summary:summary(p,now,t)};
}
export function bridge(p,t){
 if(t?.kind==='feedback')return {text:t.followUp,context:t.word+'. '+t.en};
 if(t?.kind==='scene'&&sceneCard(t,p.level).final){
  const {en,ko,title}=sceneCard(t,p.level);
  return {text:en,ko,context:title+' · '+t.selected.join(', ')};
 }
 fail('STEP');
}

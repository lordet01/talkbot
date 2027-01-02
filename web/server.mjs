import {adjustSupport,initialSupport,observations} from './public/coaching.js';
import {friends,isFriend,TALKY,homeGreeting} from './public/friends.js';
import {followUp} from './public/worksheet.js';
import { calls,realtimeModel } from './realtime.mjs';
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname } from 'node:path';
import {socialLogin,firebaseHelper} from './social.mjs';
import { loginConfig, accounts, verifyGoogle, digest } from './auth.mjs';
import {raster,recognize,suggest} from './interests.mjs';
import {eventFor} from './public/play-recall.js';
import {resumeLine,sceneOf} from './public/play-context.js';
import {entryLine,landingLine} from './public/landing.js';
import { begin, view, turn, generate, useCalculation } from './lesson.mjs';
import { arithmetic, mathLine } from './public/arithmetic.js';
import { bridge, coach, lessonEvent, summary } from './english.mjs';
import { books } from './public/readers.js';
import { practiceTotal, reviewSummary } from './public/practice.js';
import { stages } from './tutor.mjs';

const dist=new URL('../sites/talkbot-mini/dist/',import.meta.url);
const client=new URL('./public/',import.meta.url);
const narration=JSON.parse(readFileSync(new URL('story-audio/index.json',client),'utf8'));
function clipFor(name,text,buddy=TALKY){
 const clip=narration[name];
 return clip?.model===realtimeModel&&clip.text===text&&clip.voice===friends[buddy].voice?
  {url:'/story-audio/'+name+'.m4a',poses:clip.poses}:undefined;
}
const welcomes=friends.map((f,i)=>clipFor('welcome-'+f.id,homeGreeting,i));
const recordings=Object.entries(narration).filter(([name])=>/^example-\d+$/.test(name))
 .sort(([a],[b])=>Number(a.split('-')[1])-Number(b.split('-')[1]))
 .map(([name,c])=>({text:c.text,...clipFor(name,c.text)}));
function voiceView(state){
 const line=view(state);
 if(line.buddy===TALKY&&line.clip!=null)line.recording=clipFor('talky-'+line.clip,line.text);
 return line;
}
// Check actual course transitions. A skip may schedule a review or finish a
// book, but only participating in the exercise counts toward today's goal.
function lessonCredit(data,task,before,result){
 if(data.action!=='answer'||data.mode==='skip')return;
 const next=result.task;
 // A refusal may arrive through an older client's answer path.
 if(!next)return;
 if(task.kind==='scene'&&next.kind==='scene'&&next.index>task.index)return 'play';
 if(next.kind==='feedback'){
   if(task.kind==='check')return 'book';
   if(task.kind==='vocab'||task.kind==='phonics')return 'word';
 }
 if(task.kind!=='test')return;
 const assessed=trial=>!['skipped','unclear'].includes(trial.outcome);
 const previous=before.exam.trials.filter(assessed).length;
 // The final trial replaces the active exam with a per-skill report.
 const current=result.profile.exam?result.profile.exam.trials.filter(assessed).length:
   Object.values(result.profile.result.evidence).reduce((n,e)=>n+e.attempted+e.helped,0);
 if(current>previous)return 'test';
}
const html=readFileSync(new URL('index.html',dist),'utf8')
 .replaceAll('도란이','토키데이')
 .replace('토키데이 · 소풍 가는 날','토키데이 · TalkyDay')
 .replace(/<div class="brand"[^>]*>[\s\S]*?<\/div>/,'<div class="brand" aria-label="토키데이 TalkyDay"><img src="/icon-180.png" width="38" height="38" alt=""><span>토키데이</span></div>')
 .replace('소풍에 온 아기 공룡 디노','호주 토끼 선생님 토키')
 .replace('class="hero sheet pos0"','class="hero sheet pos5"')
 .replace(/<link rel="icon"[^>]*>/,'')
 .replace('</head>','<link rel="stylesheet" href="/live.css"><link rel="icon" type="image/png" href="/icon-192.png">'+
   '<link rel="stylesheet" href="/study.css"><link rel="stylesheet" href="/guide.css"><link rel="stylesheet" href="/growth.css"><link rel="stylesheet" href="/profiles.css"><link rel="stylesheet" href="/records.css"><link rel="stylesheet" href="/settings.css"><link rel="stylesheet" href="/tablet.css"><link rel="stylesheet" href="/playroom.css"><link rel="manifest" href="/app.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes">'+
   '<meta name="apple-mobile-web-app-title" content="토키데이"><meta name="mobile-web-app-capable" content="yes">'+
   '<meta name="author" content="myme.corp.ou"><link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">'+
   '<link rel="preload" href="/talky.webp" as="image"><link rel="preload" href="/media/Things.png" as="image"></head>')

 .replace('<script src="app.js"></script>','<script type="module" src="/live.js"></script>');
const officialOrigin='https://talkyday.xyz';
const siteTitle='토키데이 (TalkyDay) | 어린이 영어 놀이';
const siteDescription='토키데이(TalkyDay)는 아이가 토끼 선생님 토키와 영어로 대화하고 그림책을 읽으며 낱말과 파닉스를 익히는 어린이 영어 학습 웹앱입니다.';
const website={'@context':'https://schema.org','@type':'WebSite',name:'토키데이',alternateName:'TalkyDay',
 url:officialOrigin+'/',inLanguage:'ko',description:siteDescription};
// Serve the same public introduction to every visitor until live.js draws the session.
const officialHtml=html.replace(/<title>[^<]*<\/title>/,`<title>${siteTitle}</title>`)
 .replace(/<section [^>]*id="talk"[^>]*>/,`$&
<div class="home-view sign-in">
  <div class="greeting"><h1 class="title">토키데이 (TalkyDay)</h1>
    <p>토끼 선생님 토키와 함께하는 어린이 영어 놀이</p></div>
  <p>좋아하는 주제로 영어 대화를 나누고 그림책을 함께 읽어요.<br>그림을 고르며 낱말과 파닉스도 연습해요.</p>
  <small>보호자 로그인 후 ‘같이 놀자!’를 눌러 시작하세요.</small>
  <noscript>토키데이를 이용하려면 브라우저에서 자바스크립트를 켜 주세요.</noscript>
</div>`)
 .replace('</head>',`<link rel="canonical" href="${officialOrigin}/">
<meta name="description" content="${siteDescription}">
<meta property="og:site_name" content="토키데이">
<meta property="og:locale" content="ko_KR">
<meta property="og:type" content="website">
<meta property="og:title" content="${siteTitle}">
<meta property="og:description" content="${siteDescription}">
<meta property="og:url" content="${officialOrigin}/">
<meta property="og:image" content="${officialOrigin}/icon-512.png">
<script type="application/ld+json">${JSON.stringify(website)}</script>
</head>`);
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${officialOrigin}/</loc></url>
</urlset>
`;
const robots=[
 'User-agent: Daum',
 'User-agent: Daum-Preview',
 'User-agent: kakaotalk-scrap',
 'Disallow: /api/',
 'Disallow: /auth/',
 'Disallow: /__/auth/',
 'Disallow: /healthz',
 '',
 'User-agent: *',
 'Disallow: /',
 '',
 'Sitemap: '+officialOrigin+'/sitemap.xml',
 '',
].join('\n');
const types={'.css':'text/css','.js':'text/javascript','.ttf':'font/ttf','.woff2':'font/woff2',
 '.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.m4a':'audio/mp4','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const failure=(status,message)=>Object.assign(Error(message),{status});
function response(res,status,data){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
 res.end(JSON.stringify(data));
}
function serve(req,res,path,officialSite,release,builtAt){
 if(officialSite&&path==='/sitemap.xml'){
   res.writeHead(200,{'Content-Type':'application/xml; charset=utf-8'});return res.end(sitemap);
 }
 if(officialSite&&path==='/robots.txt'){
   res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return res.end(robots);
 }
 if(path==='/'||path==='/index.html'){
   const officialHome=officialSite&&path==='/';
   if(officialHome)res.removeHeader('X-Robots-Tag');
   res.setHeader('Content-Type','text/html; charset=utf-8');
   const page=officialHome?officialHtml:html;
   if(!release)return res.end(page);
   res.setHeader('X-TalkyDay-Release',release);
   res.setHeader('CDN-Cache-Control','no-store');
   if(req.method==='HEAD')return res.end();
   const buildMeta=builtAt?'<meta name="talkyday-built-at" content="'+builtAt+'">':'';
   return res.end(page.replace('</head>','<meta name="talkyday-release" content="'+release+'">'+buildMeta+'</head>')
    .replace(/(src|href)="([^"]+\.(?:js|css|woff2)|\/media\/Things\.png)"/g,'$1="$2?v='+release+'"'));
 }
 const live=/^\/(story-audio\/[a-z0-9-]+\.m4a|play-painting\.js|(?:guide|growth|profiles|records|settings|playroom)\.(?:js|css)|profile-command\.js|touch-play\.js|picture-art\.js|picnic\.js|picnic-games\.js|letters\.js|break\.js|picnic-scenes\.jpg|coaching\.js|answer-bank\.js|chat-examples\.js|spoken-card\.js|spoken-help\.js|landing\.js|play-ideas\.js|play-context\.js|play-recall\.js|story-memory\.js|turn-(?:state|policy)\.js|interests\.js|interest-card\.js|voice-lesson\.js|study\.(?:js|css)|articulation\.js|poses\.js|face\.js|head\.js|reactions\.js|arithmetic\.js|mic\.js|phone-audio\.js|speech-gate\.js|mic-front\.js|speech-(?:bands|decoder|lexicon|repair)\.js|safety\.js|worksheet\.js|history\.js|live\.js|live\.css|tablet\.css|install\.js|friends\.js|talky\.(?:webp|ttf)|icon-(?:180|192|512|maskable)\.png|icon\.svg|app\.webmanifest)$/.test(path);
 if(!live&&!/^\/(style\.css|responsive\.css|speech\.js|media\/[a-zA-Z0-9-]+\.(?:png|m4a)|fonts\/[a-zA-Z0-9-]+\.(?:ttf|woff2|txt))$/.test(path))throw failure(404,'NOT_FOUND');
 const url=new URL(path.slice(1),live?client:dist);
 if(!existsSync(url))throw failure(404,'NOT_FOUND');
 res.setHeader('Content-Type',types[extname(path)]);
 // Reuse large assets within a release, but never keep yesterday's artwork
 // or voice clips after the app has switched to another release.
 if(release&&(path==='/picnic-scenes.jpg'||/^\/(media|fonts)\//.test(path))){
   const tag='"'+release+path+'"';
   res.setHeader('Cache-Control','public, no-cache, must-revalidate');
   res.setHeader('CDN-Cache-Control','no-store');
   res.setHeader('ETag',tag);
   if(!req.headers.range&&req.headers['if-none-match']===tag){
     res.writeHead(304);return res.end();
   }
 }
 let content=readFileSync(url);
 // A stylesheet's query string is not inherited by relative asset URLs.
 if(release&&path.endsWith('.css')){
   content=Buffer.from(content.toString('utf8').replace(
    /url\((["']?)(\/?(?:(?:media|fonts)\/[\w.-]+|picnic-scenes\.jpg))\1\)/g,
    'url($1$2?v='+release+'$1)'));
 }
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){
   const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):content.length-1,content.length-1);
   if(start>end)throw failure(416,'RANGE');
   res.writeHead(206,{'Accept-Ranges':'bytes','Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+content.length});
   return res.end(content.subarray(start,end+1));
 }
 res.writeHead(200,{'Accept-Ranges':'bytes','Content-Length':content.length});res.end(content);
}
async function body(req,maxBytes){
 if((req.headers['content-type']||'').split(';')[0]!== 'application/json')throw failure(415,'TYPE');
 const chunks=[];let length=0;
 for await(const chunk of req){
   length+=chunk.length;
   if(length>maxBytes)throw failure(413,'TOO_LARGE');
   chunks.push(chunk);
 }
 const b=Buffer.concat(chunks);
 try{
   const data=JSON.parse(b.toString());
   if(data&&typeof data==='object'&&!Array.isArray(data))return data;
 }catch{}
 throw failure(400,'JSON');
}
export function makeApp({env=process.env,model=generate,verify=verifyGoogle,identityFetch=fetch,transport=fetch,ocr=recognize}={}){
 const origin=env.PUBLIC_ORIGIN||'http://127.0.0.1:3400';
 const isLocal=/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
 if(!isLocal&&(!origin.startsWith('https://')||new URL(origin).origin!==origin))throw Error('Invalid PUBLIC_ORIGIN');
 const publicHost=new URL(origin).host;
 const officialSite=origin===officialOrigin;
 const release=env.APP_RELEASE||'';
 const builtAt=env.APP_BUILT_AT?new Date(env.APP_BUILT_AT).toISOString():'';
 if(release&&!/^[a-zA-Z0-9_-]{1,64}$/.test(release))throw Error('Invalid APP_RELEASE');
 const legacyOrigin=env.LEGACY_PUBLIC_ORIGIN;
 const legacyHost=legacyOrigin?.match(/^https:\/\/([a-z0-9-]+\.trycloudflare\.com)$/)?.[1];
 if(legacyOrigin&&(!legacyHost||isLocal||legacyHost===publicHost))throw Error('Invalid LEGACY_PUBLIC_ORIGIN');
 const social=socialLogin(env,origin,identityFetch);
 const google=loginConfig(env);
 if(google?.firebase&&env.FIREBASE_AUTH_DOMAIN===publicHost&&!isLocal)google.firebase.authDomain=publicHost;
 const auth=social.enabled.length?{...(google||{type:'social'}),providers:social.enabled}:google;
 if(social.enabled.includes('naver')&&env.NAVER_PUBLIC!=='1')auth.naverMembersOnly=true;
 const loginRequired=!!auth||officialSite;
 const rtc=calls(env,transport);
 const users=accounts(env.DB_FILE||':memory:',!isLocal);
 const conversations=new Map(),limits=new Map(),inFlight=new Set();
 let activeLLM=0,scanning=false,lastStart=0;
 const cleanup=setInterval(()=>{
   const now=Date.now();
   for(const [k,v] of conversations)if(now-v.at>900000)conversations.delete(k);
   for(const [k,v] of limits)if(v.until<now)limits.delete(k);
   users.memory.prune(now);users.stories.prune(now);users.rewards.prune(now);social.prune();
 },60000).unref();
 function limit(key,max){
   const now=Date.now();
   if(!limits.has(key)||limits.get(key).until<now)limits.set(key,{until:now+60000,n:0});
   if(++limits.get(key).n>max)throw failure(429,'SLOW_DOWN');
 }
 const historyTag=u=>digest('history:'+u.id);
 const badge=u=>u.learner?users.growth.badge(u.learner):undefined;
 function growth(u){
   const {profile:p}=users.course.read(u);
   const level=p.result?.level??null;
   const course={books:books.filter(b=>p.read[b.id]).length,booksTotal:books.length,
    words:reviewSummary(p).total,wordsTotal:practiceTotal,scenes:p.scenes,level,stage:stages[level]??null};
   const now=Date.now();
   const stats=users.growth.read(u.learner,now);
   const comparison=stats.peer.state==='ready'?
    users.growth.courseComparison(u.learner,course.booksTotal,course.wordsTotal,now):null;
   return {...stats,course,comparison,weekly:{...users.rewards.weekly(u.learner,now),examples:users.history.examples(u.learner,now)}};
 }
 function registry(u){
   const profiles=u.learner?users.profiles.list(u):[];
   return {profiles,activeProfile:u.learner?users.profiles.active(u):null,
    profileVersion:u.learner?digest(JSON.stringify(profiles)):null};
 }
 function profile(u){
  return {loggedIn:!!u.learner,loginRequired,turns:u.turns,growth:badge(u),picnic:u.learner?users.rewards.read(u.learner):null,lang:u.lang,buddy:u.buddy,voice:rtc.enabled&&!!auth,auth,
      ...registry(u),welcomes:u.learner?welcomes:undefined,memory:users.memory.read(u.learner),stories:users.stories.read(u.learner),interests:u.learner?users.interests.read(u.learner):null,
      historyEnabled:users.history.enabled(u.learner),historyTag:historyTag(u),
      nonce:!u.learner&&auth?users.challenge(u.id):null};
 }
 function preferences(u,p){
  return users.support.read(u)||initialSupport(p.result);
 }
 function tune(u,p){
  const a=preferences(u,p);
  if(!p.result&&a.seen===3){
   // Use a conservative starting point for books. No fabricated skill scores.
   return {...p,level:Math.min(2,a.level)};
  }
  return p;
 }
 function forget(user,all){
   rtc.clear(user,all);
   for(const [id,chat] of conversations)if(id===user.id||(all&&chat.owner===user.learner))conversations.delete(id);
 }
 async function handle(req,res){
  const path=req.url.split('?')[0];
  const fbOrigin=auth?.firebase?'https://'+auth.firebase.authDomain:'';
  const csp=["default-src 'self'","base-uri 'none'","object-src 'none'","frame-ancestors 'none'",
   "script-src 'self' https://www.gstatic.com https://apis.google.com https://accounts.google.com",
   "style-src 'self' 'unsafe-inline' https://accounts.google.com",
   "frame-src https://accounts.google.com https://apis.google.com "+fbOrigin,
   "connect-src 'self' https://*.googleapis.com https://www.gstatic.com https://accounts.google.com "+fbOrigin,
   "img-src 'self' data: https://*.gstatic.com","form-action 'self'"].join('; ');
  for(const [k,v] of Object.entries({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':csp,'Permissions-Policy':'microphone=(self), camera=(), geolocation=()',
    'Cross-Origin-Opener-Policy':'same-origin-allow-popups','Referrer-Policy':'strict-origin-when-cross-origin',
    'X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  if(legacyHost&&req.headers.host===legacyHost&&(req.method==='GET'||req.method==='HEAD')){
    if(!req.url.startsWith('/'))throw failure(400,'PATH');
    res.writeHead(301,{Location:origin+req.url});
    return res.end();
  }
  if(path==='/healthz')return response(res,200,{ok:true});
  if(req.headers.host!==publicHost)throw failure(421,'HOST');
  if(path.startsWith('/__/auth/')){
   limit('firebase',300);
   return firebaseHelper(req,res,google?.firebase?.projectId,identityFetch);
  }
  const callback=path.match(/^\/auth\/(naver|kakao)\/callback$/);
  if(callback&&req.method==='GET'){
   limit('login',35);
   const guest=users.read(req);
   let target='/#login-failed';
   try{
    const verified=await social.finish(guest,callback[1],new URL(req.url,origin).searchParams);
    if(verified&&users.read(req)?.id===guest.id){
     forget(guest,false);users.revoke(res,guest);
     const next=users.create(res,verified.account);
     target='/'+(next.firstLogin?'#welcome':verified.destination||'#signed-in');
    }
   }catch{/* No OAuth tokens, codes or provider error text in responses or logs. */}
   res.writeHead(303,{Location:target,'Referrer-Policy':'no-referrer'});return res.end();
  }
  if(req.method==='GET'||req.method==='HEAD')return serve(req,res,path,officialSite,release,builtAt);
  if(req.method!=='POST'||!path.startsWith('/api/'))throw failure(405,'METHOD');
  if(req.headers.origin!==origin||req.headers['x-dorani']!=='web')throw failure(403,'ORIGIN');
  limit('total',360);
  const scan=path==='/api/interests/scan';
  if(scan){
   const owner=users.read(req);
   if(!owner?.learner)throw failure(403,'LOGIN');
   limit('images:'+owner.account,6);
   limit('images',20);
   if(scanning)throw failure(429,'SLOW_DOWN');
  }
  const data=await body(req,scan?2001024:path==='/api/realtime'?30000:path==='/api/history/append'?120000:10000);
  let u=users.read(req);
  const send=x=>response(res,200,x);
  if(path==='/api/session'){
   if(!u){limit('new',65);u=users.create(res)}
   else users.renew(req,res,u);
   return send(profile(u));
  }
  if(!u)throw failure(401,'SESSION');
  if(path==='/api/social/start'){
   limit('start-login',35);
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   const url=social.start(u,data.provider,data.entry);
   if(!url)throw failure(403,'PROVIDER');
   return send({url});
  }
  if(loginRequired&&!u.learner&&path!=='/api/google'&&path!=='/api/logout')throw failure(403,'LOGIN');
  if(path==='/api/history/export'&&u.learner)limit('exports:'+u.account,240);
  else if(path==='/api/history/append'&&u.learner)limit('writes:'+u.account,180);
  else limit(u.id,75);
  // A second tab can still be showing the preceding learner after a cookie
  // rotation. Bind requests to the session that rendered the page.
  if(u.learner&&(data.tag!==undefined||users.profiles.multiple(u))&&data.tag!==historyTag(u))
    throw failure(401,'SESSION');
  if(path.startsWith('/api/profiles/')){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   const op=path.slice('/api/profiles/'.length);
   if(op==='list')return send(registry(u));
   limit('profiles:'+u.account,30);
   // Refuse an obsolete nickname or ordinal from a different device.
   if(data.version!==undefined&&data.version!==registry(u).profileVersion)throw failure(409,'PROFILE_CHANGED');
   if(op==='setup'){
    if(!data.version)throw failure(409,'PROFILE_CHANGED');
    users.profiles.setup(u,data.children);
   }else if(op==='rename')users.profiles.rename(u,data);
   else if(op==='remove'){
    const learner=users.profiles.remove(u,data.id);
    forget({learner},true);
   }else if(op==='switch'||op==='add'){
    const id=op==='add'?users.profiles.add(u,data):data.id;
    const next=users.profiles.switch(res,u,id);
    forget(u,false);
    return send(profile(next));
   }else throw failure(404,'NOT_FOUND');
   return send(profile(u));
  }
  if(scan||path==='/api/interests/save'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(data.profileId!==users.profiles.active(u))throw failure(403,'PROFILE');
   if(!scan)return send(users.interests.save(u.learner,data));
   if(scanning)throw failure(429,'SLOW_DOWN');
   const image=raster(data);
   let topics;
   scanning=true;
   try{topics=suggest(await ocr(image))}
   catch{throw failure(503,'OCR')}
   finally{scanning=false}
   // Cookie rotation, logout or removal while the worker was reading.
   if(users.profiles.active(u)!==data.profileId)throw failure(401,'SESSION');
   return send({topics});
  }
  if(path==='/api/letter'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   return send(users.letters.read(u.learner,data.date));
  }
  if(path==='/api/growth'||path==='/api/growth/peers'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(path==='/api/growth/peers'){
    if(data.band!==null){
     if(data.consent!==true)throw failure(400,'CONSENT');
     limit('peers:'+u.learner,3);
    }
    users.growth.enroll(u.learner,data.band);
   }
   return send(growth(u));
  }
  if(path.startsWith('/api/history/')){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   const op=path.slice('/api/history/'.length);
   if(op==='analysis'||op==='export'){
    const active=users.profiles.active(u);
    if(data.profileId!==undefined&&active!==data.profileId)throw failure(403,'PROFILE');
    return send(users.history.report(u.learner,active,op,data));
   }
   return send(users.history.handle(u.learner,conversations.get(u.id),op,data));
  }
  if(path==='/api/google'){
   if(!google)throw failure(503,'UNCONFIGURED');
   limit('login',35);
   let uid;
   try{uid=await verify(google,data.credential,users.consume(u.id))}catch{throw failure(401,'GOOGLE')}
   if(!uid)throw failure(401,'GOOGLE');
   forget(u,false);users.revoke(res,u);
   const next=users.create(res,uid);
   return send({...profile(next),firstLogin:next.firstLogin});
  }
  if(path==='/api/logout'||path==='/api/erase'){
   const erase=path==='/api/erase'&&!!u.learner;
   const owners=erase?users.profiles.owners(u):[];
   users.revoke(res,u,erase);forget(u,false);
   for(const learner of owners)forget({learner},true);
   return send({ok:true});
  }
  if(path==='/api/realtime/close'){
    if(typeof data.id==='string'&&data.id)rtc.close(u,data.id);
    return send({ok:true});
  }
  if(path==='/api/end'){rtc.close(u);conversations.delete(u.id);return send({ok:true})}
  // Coarse assistance signals never modify the course or the chat turn.
  if(path!=='/api/support'&&inFlight.has(u.id))throw failure(409,'BUSY');
  if(path==='/api/friend'){
    if(!isFriend(data.buddy))throw failure(400,'BUDDY');
    users.save(u,{lang:u.lang,buddy:data.buddy},0);
    return send({buddy:data.buddy});
  }
  if(path==='/api/story-memory'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(data.action==='read')return send({stories:users.stories.read(u.learner)});
   const stories=users.stories.configure(u.learner,data);
   for(const [id,c] of conversations){
    if(c.owner!==u.learner)continue;
    if(id===u.id)c.storyConsent=stories.version;
    c.state.stories=null;
    if(c.state.thread.storyItem)c.state.thread={storyMuted:true};
   }
   return send({stories});
  }
  if(path==='/api/play-memory'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(data.action==='read')return send({memory:users.memory.read(u.learner)});
   const memory=users.memory.configure(u.learner,data);
   for(const [id,conversation] of conversations){
    if(conversation.owner!==u.learner)continue;
    conversation.state.memory=memory;
    conversation.state.thread={noRecall:true};
    if(conversation.state.reply?.landing&&sceneOf(conversation.state.reply.landing))
     conversation.state.reply=entryLine(conversation.state.lang,conversation.state.buddy);
    // An old tab cannot reinstate a deleted scene after re-enabling.
    if(id===u.id)conversation.consent=memory.version;
   }
   return send({memory});
  }
  if(path==='/api/start'){
   rtc.close(u);
   const state=begin({...u,welcome:true});
   const memory=state.memory=users.memory.read(u.learner);
   const stories=users.stories.read(u.learner);
   const continuing=memory?.mode==='multi'&&memory.items.some(x=>!x.paused)||stories?.items.some(x=>x.told>0&&!x.used&&!x.paused);
   const topic=!continuing&&u.lang<=1&&users.interests.next(u.learner);
   if(topic)state.reply=landingLine('interest',topic,u.buddy);
   else if(!continuing&&u.lang<=1&&memory?.key){
    const continuation=resumeLine(memory,true);
    if(continuation)state.reply={...continuation,text:'안녕! '+continuation.text};
   }
   else if(!continuing&&u.lang<=1){
    const familiar=users.rewards.familiar(u.learner);
    // Guardian-selected topics and a confirmed bookmark come first.
    // A repeated category is an invitation, never a claimed preference.
    const theme={animals:'dog',vehicles:'train',food:'cake',outside:'butterfly',colors:'rainbow'}[familiar];
    if(theme)state.reply=landingLine('interest',theme,u.buddy);
   }
   lastStart=Math.max(lastStart+1,Date.now());
   const {rev,profile:saved}=users.course.read(u);
   const p=tune(u,saved);
   state.english=coach(p);
   const record=users.history.begin();
   conversations.set(u.id,{state,rev,started:lastStart,seq:0,storySeq:0,storyConsent:stories?.version,consent:memory?.version,owner:u.learner,at:Date.now(),...record,worksheetId:record.journal,lastRound:0});
   return send({line:voiceView(state),memory,stories,support:preferences(u,p),recordings,turns:u.turns,growth:badge(u),picnic:u.learner?users.rewards.read(u.learner):null,...record,rev,study:summary(p),historyTag:historyTag(u),historyEnabled:users.history.enabled(u.learner)});
  }
  if(path==='/api/picnic/preferences'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   return send({picnic:users.rewards.setPersonal(u.learner,data.enabled)});
  }
  const chat=conversations.get(u.id);
  if(!chat||chat.owner!==u.learner||Date.now()-chat.at>900000)throw failure(409,'RESTART');
  if(path==='/api/story-recall'){
   if(!u.learner||data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(!rtc.active(u,data.id))throw failure(403,'PARENT');
   const ok=chat.storyConsent===data.version&&users.stories.recall(u.learner,{...data,id:data.item});
   return send({ok,stories:users.stories.read(u.learner)});
  }
  if(path==='/api/picnic/interest'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   return send({picnic:users.rewards.noteInterest(u.learner,data.topic)});
  }
  if(path==='/api/picnic/outfit'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   return send({picnic:users.rewards.choose(u.learner,data.wear)});
  }
  if(path==='/api/growth/worksheet'||path==='/api/picnic/complete'){
   if(!u.learner)throw failure(403,'LOGIN');
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   // The active transcript can be erased without resetting the worksheet.
   if(data.journal!==chat.worksheetId)throw failure(409,'RESTART');
   if(!Number.isSafeInteger(data.round)||data.round<1||data.round>999999||path==='/api/growth/worksheet'&&!followUp(data.word,1))throw failure(400,'WORKSHEET');
   if(path==='/api/growth/worksheet'&&data.sticker!==undefined&&
      (typeof data.sticker!=='boolean'||data.sticker&&data.game!==undefined))throw failure(400,'WORKSHEET');
   if(path==='/api/picnic/complete'&&typeof data.game!=='string')throw failure(400,'GAME');
   const event=chat.worksheetId+':'+data.round;
   let picnic=users.rewards.read(u.learner);
   if((chat.state.lang===1||path==='/api/picnic/complete'&&chat.state.lang===0)&&data.round>=chat.lastRound){
    if(path==='/api/picnic/complete'){
     picnic=users.rewards.participate(u.learner,event,data.game,data.choices,data.assisted??false,
      ()=>users.growth.record(u.learner,'play'));
    }else if(data.round>chat.lastRound){
     const record=()=>users.growth.record(u.learner,'word');
     picnic=data.sticker===true?users.rewards.awardPicture(u.learner,event,data.word,record):
      users.rewards.award(u.learner,event,Date.now(),record);
    }else picnic={...picnic,earned:false,duplicate:true};
    chat.lastRound=data.round;
    chat.at=Date.now();
   }else picnic={...picnic,earned:false,duplicate:true};
   return send({growth:badge(u),picnic});
  }
  if(path==='/api/support'){
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   if(!observations.includes(data.signal))throw failure(400,'SUPPORT');
   const {profile:p}=users.course.read(u);
   const updated=users.support.save(u,adjustSupport(preferences(u,p),data.signal));
   const tuned=tune(u,p);
   return send({support:updated,book:summary(tuned,Date.now(),chat.task).book});
  }
  if(path==='/api/english'){
   if(data.tag!==historyTag(u))throw failure(401,'SESSION');
   const {rev,profile:saved}=users.course.read(u);
   const p=tune(u,saved);
   if(data.rev!==rev||chat.rev!==rev){
    chat.task=null;chat.rev=rev;
    return send({stale:true,rev,study:summary(p),unit:{kind:'hub'},growth:badge(u)});
   }
   if(data.mode==='voice'&&(!u.learner||!rtc.active(u,data.call)))throw failure(403,'PARENT');
   const next=data.action==='talk'?bridge(p,chat.task):null;
   const result=lessonEvent(p,chat.task,next?{action:'leave'}:data);
   const kind=lessonCredit(data,chat.task,p,result);
   const updated=users.credit(u,kind,()=>{
    const saved=users.course.save(u,rev,result.profile);
    if(u.learner&&chat.task?.kind==='test'&&['answer','skip'].includes(data.action)&&result.unit?.kind==='report'&&result.profile.result)
     users.letters.recordPlacement(u.learner,result.profile.result);
    return saved;
   });
   chat.rev=updated;chat.task=result.task;chat.at=Date.now();
   chat.state.english=coach(result.profile,result.task);
   const card=result.unit;
   if(card?.kind==='report'&&data.action!=='report'&&result.profile.result)
     users.support.save(u,initialSupport(result.profile.result));
   if(card?.kind==='read')card.recording=clipFor(card.id+'-'+card.progress.done,card.en);
   if(next){
    const follow={text:next.text,ko:next.ko||'',examples:[],study:true};
    Object.assign(chat.state,{step:3,topic:null,last:null,pending:null,lang:1,reply:follow,
     history:[{role:'assistant',content:next.context}]});
    users.save(u,chat.state,0);
   }
   return send({rev:updated,study:result.summary,unit:result.unit,growth:badge(u),line:next?view(chat.state):undefined,
    guidance:chat.state.english});
  }
  if(path==='/api/realtime'){
    // A verified guardian session authorizes voice. An old client's
    // explicit refusal still wins, but a client flag cannot grant access.
    if(!u.learner||!auth||data.adult===false)throw failure(403,'PARENT');
    limit('rtc:'+u.account,6);
    const offer=await rtc.open(u,chat,data.sdp);
    if(res.destroyed||conversations.get(u.id)!==chat){rtc.close(u,offer.id);throw failure(409,'STOPPED')}
    chat.at=Date.now();chat.answers=new Set();
    return send(offer);
  }
  if(path==='/api/realtime/progress'){
    if(data.tag!==undefined&&data.tag!==historyTag(u))throw failure(401,'SESSION');
    if(!u.learner||!rtc.active(u,data.id))throw failure(403,'PARENT');
    const {lang,buddy}=data;
    if(!Number.isInteger(lang)||lang<0||lang>3||!isFriend(buddy))throw failure(400,'CHOICE');
    chat.at=Date.now();
    const state=chat.state;
    // An RTC call has many tutor outputs (examples, prompts, controls).
    // Only paired learner answers carry an item ID. Deduplicate retransmits
    // in memory for this call; never persist item IDs or learner audio.
    const pair=lang===1&&data.completed===true&&!data.calculation&&typeof data.reply==='string'&&
     data.reply.trim()&&typeof data.answerId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(data.answerId);
    if(pair&&chat.answers.has(data.answerId))return send({turns:u.turns,growth:badge(u)});
    const count=data.completed===true?1:0;
    let memory;
    if(data.landing&&!data.calculation){
      // Only accept locally authored stages when switching from voice to text.
      const next=landingLine(data.landing.stage,data.landing.topic,buddy);
      const stage=data.landing.stage;
      if(!next||typeof stage!=='string'||(lang===2)!==(stage==='japanese')||(lang===3)!==(stage==='mandarin')||
         lang===0&&(next.samples?.length||stage==='picnic'))throw failure(400,'CHOICE');
      const mark=data.bookmark;
      if(mark&&mark.version===chat.consent&&data.tag===historyTag(u)&&
         ['voice','touch'].includes(mark.source)&&Number.isSafeInteger(mark.seq)&&mark.seq>chat.seq){
       chat.seq=mark.seq;
       memory=users.memory.record(u.learner,chat.consent,next.landing,chat.started,chat.seq,mark.source,Date.now(),mark);
       if(memory)state.memory=memory;
      }
      const picnic=stage==='picnic';
      Object.assign(state,{reply:next,step:picnic?0:3,last:null,pending:null,topic:null,immersion:picnic||stage==='englishChat'});
      state.history=[...state.history,{role:'assistant',content:next.text}].slice(-6);
    }else if(data.calculation){
      const {kind,expr,ask}=data.calculation;
      if(kind==='unclear'||kind==='zero')useCalculation(state,mathLine({kind},lang));
      else{
        const checked=arithmetic(expr,lang);
        if(checked?.math.kind!=='result'||checked.math.expr!==expr)throw failure(400,'CALCULATION');
        if(ask===true)checked.math.kind='ask';
        useCalculation(state,mathLine(checked.math,lang));
      }
    }else if((count||data.chatStage==='rest'||data.chatStage==='chat')&&typeof data.reply==='string'&&data.reply.trim()){
      const reply=data.reply.trim().slice(0,300);
      const prior=state.reply;
      state.reply={text:reply,ko:'',examples:[]};state.topic=null;state.step=3;state.pending=null;state.last=null;
      if(lang<=1&&!data.immersion&&['rest','chat'].includes(data.chatStage)){
       state.reply.landing={stage:data.chatStage,topic:prior?.landing?.topic||'hello'};
      }else if(prior?.study&&lang===1)state.reply.study=true;
      state.history=[...state.history,{role:'assistant',content:reply}].slice(-6);
    }
    if(!data.landing&&state.reply?.landing&&(lang!==state.lang||buddy!==state.buddy)){
      state.reply=lang===1&&data.immersion?landingLine('englishChat'):entryLine(lang,buddy);
      state.step=3;
    }
    if(!data.landing&&typeof data.immersion==='boolean')state.immersion=lang===1&&data.immersion;
    state.lang=lang;state.buddy=buddy;
    let stories;
    const note=data.story;
    if(note&&data.tag===historyTag(u)&&note.version===chat.storyConsent&&lang<=1&&
       !data.immersion&&!data.calculation&&!data.landing&&!count&&data.chatStage==='chat'&&
       Number.isSafeInteger(note.seq)&&note.seq>chat.storySeq){
     stories=users.stories.record(u.learner,chat.storyConsent,chat.started,note.seq,note);
     if(stories)chat.storySeq=note.seq;
    }
    users.credit(u,pair?'talk':null,()=>users.save(u,state,count));
    if(pair)chat.answers.add(data.answerId);
    return send({turns:u.turns+count,growth:badge(u),memory,stories});
  }
  if(path!=='/api/turn')throw failure(404,'NOT_FOUND');
  if(data.tag!==undefined&&data.tag!==historyTag(u))throw failure(401,'SESSION');
  inFlight.add(u.id);
  try{
    const text=data.text;
    if(typeof text!=='string'||!text.trim()||text.length>200)throw failure(400,'TEXT');
    if(conversations.get(u.id)!==chat)throw failure(409,'RESTART');
    const state=structuredClone(chat.state);
    state.memory=users.memory.read(u.learner);
    if(state.memory?.mode==='multi')state.memory.preferred=users.interests.read(u.learner).topics;
    state.stories=users.stories.read(u.learner);
    if(data.tag!==historyTag(u)||data.storyVersion!==chat.storyConsent||state.stories?.version!==chat.storyConsent)state.stories=null;
    const learned=users.support.read(u);
    if(learned)state.english={...state.english,level:learned.level};
    chat.task=null;
    // Only restore a curated question, never a client-supplied prompt.
    const next=followUp(data.followUp,state.lang);
    if(next){
      state.reply=next;state.topic=null;state.step=3;state.pending=null;state.last=null;
      state.history=[...state.history,{role:'assistant',content:data.followUp+'. '+next.text}].slice(-6);
    }
    const result=await turn(state,text,async (...args)=>{
       if(activeLLM>=2)throw Error('busy');
       activeLLM++;
       try{return await model(...args)}finally{activeLLM--}
    });
    if(conversations.get(u.id)!==chat)throw failure(409,'RESTART');
    let stories;
    if(state.stories?.enabled){
     const {version,revision,items}=state.stories;
     if(result.note)stories=users.stories.record(u.learner,version,chat.started,++chat.storySeq,result.note);
     if(result.recall){
      const {id,auto}=result.recall;
      const told=items.find(x=>x.id===id)?.told;
      if(!users.stories.recall(u.learner,{version,revision,id,auto,told}))throw failure(409,'STORY_CHANGED');
      stories=users.stories.read(u.learner);
     }
     if(result.eraseStory){
      stories=users.stories.configure(u.learner,{version,revision,action:'remove',id:result.eraseStory});
      chat.storyConsent=stories.version;
     }
    }
    state.stories=null;
    // Never store a worry. Remove a bookmark for an explicitly feared game.
    const fear=result.action==='care'&&/무서|무섭/.test(text)&&
      sceneOf({stage:state.memory?.beat,topic:state.memory?.key})?.card;
    const forget=fear&&({train:/기차/,dog:/강아지/,dinosaur:/공룡|버스/})[fear]?.test(text);
    let memory;
    const current=state.memory;
    if(current?.mode==='multi'){
     if(data.tag===historyTag(u)&&current.version===chat.consent&&data.memoryVersion===current.version){
      if(result.forget&&current.items.some(x=>x.id===result.forget)){
       memory=users.memory.configure(u.learner,{action:'remove',id:result.forget,version:current.version,revision:current.revision});
       chat.consent=memory.version;
      }else if(result.action==='welcome'&&!result.skipBookmark){
       const event=eventFor(state.reply?.landing,text,'text');
       if(event||result.dismiss)memory=users.memory.record(u.learner,chat.consent,state.reply.landing,chat.started,++chat.seq,'text',
        Date.now(),{schema:1,revision:current.revision,event,dismiss:result.dismiss});
      }
     }
    }else memory=(result.action==='welcome'&&!result.skipBookmark||forget)&&data.tag===historyTag(u)&&state.memory?.enabled&&
      state.memory.version===chat.consent&&users.memory.record(u.learner,chat.consent,
       forget?{stage:'rest'}:state.reply?.landing,chat.started,++chat.seq,'text');
    state.memory=users.memory.read(u.learner);
    if(result.action==='stop')conversations.delete(u.id);
    else {chat.state=state;chat.at=Date.now()}
    const count=result.count?1:0;
    const kind=count&&state.lang===1&&result.action==='answer'?'talk':null;
    users.credit(u,kind,()=>users.save(u,state,count));
    return send({line:voiceView(state),memory:memory||undefined,stories,action:result.action,turns:u.turns+count,growth:badge(u),
       heard:result.action==='safety'?'':text.trim()});
  }finally{inFlight.delete(u.id)}
 }
 const server=http.createServer((req,res)=>handle(req,res).catch(e=>{
   if(!res.headersSent)response(res,e.status||500,{error:e.status?e.message:'SERVER'});
   else res.end();
 }));
 server.requestTimeout=18000;server.headersTimeout=10000;
 server.on('close',()=>{clearInterval(cleanup);rtc.shutdown();users.close()});
 return server;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===fileURLToPath(pathToFileURL(process.argv[1]))){
 makeApp().listen(Number(process.env.PORT||3400),process.env.BIND||'127.0.0.1',()=>console.log('Dorani ready'));
}

// Read-only check via the public tunnel. Do not log in, open the microphone,
// or send profile information. Compare what a fresh browser would receive.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
const origin='https://talkyday.xyz';
const expected=process.argv[2];
async function get(path,method='GET'){
 const r=await fetch(origin+path,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 assert.equal(r.status,200,path+' HTTP '+r.status);
 assert.match(r.headers.get('cache-control')||'',/no-store/,path);
 return r;
}
async function check(){
 const head=await get('/','HEAD');
 const version=head.headers.get('x-talkyday-release');
 assert.match(version||'',/^[a-zA-Z0-9_-]{1,64}$/);
 if(expected)assert.equal(version,expected);
 const res=await get('/');
 assert.equal(res.headers.get('x-talkyday-release'),version);
 const html=await res.text();
 assert.ok(html.includes('name="talkyday-release" content="'+version+'"'));
 const builtAt=html.match(/<meta name="talkyday-built-at" content="([^"]+)">/)?.[1];
 assert.ok(builtAt&&new Date(builtAt).toISOString()===builtAt,'Missing or invalid build timestamp');
 assert.ok(html.includes('src="/live.js?v='+version+'"'));
 assert.ok(html.includes('href="/tablet.css?v='+version+'"'));
 assert.ok(html.includes('href="/media/Things.png?v='+version+'"'));
 assert.ok(html.includes('href="fonts/PretendardVariable.woff2?v='+version+'"'));
 const paths=['live.js','playroom.js','play-painting.js','playroom.css','story-audio/hide-4.m4a','story-audio/lost-hat-4.m4a','touch-play.js','picture-art.js','growth.css','profiles.css','study.css','guide.css','responsive.css','worksheet.js','live.css','tablet.css','landing.js','play-ideas.js','play-context.js','play-recall.js','story-memory.js','turn-state.js','turn-policy.js','picnic-games.js','voice-lesson.js','coaching.js','interests.js','interest-card.js','settings.js','settings.css','mic.js','phone-audio.js','speech-gate.js','mic-front.js','speech-bands.js','speech-decoder.js','speech-lexicon.js','speech-repair.js','study.js','profiles.js','records.js','guide.js','picnic.js','spoken-help.js','history.js','records.css','friends.js','head.js','style.css','story-audio/welcome-talky.m4a','story-audio/red-ball-1.m4a'];
 await Promise.all(paths.map(async name=>{
  const url='/'+name+(html.includes(name+'?v=')?'?v='+version:'');
  const r=await get(url);
  let data=Buffer.from(await r.arrayBuffer());
  const assets={
   'style.css':['Things.png','Picnic.png','nunito.woff2','jua.ttf','PretendardVariable.woff2'],
   'live.css':['picnic-scenes.jpg'],
   'tablet.css':['google-login.png']
  }[name];
  if(assets){
   const text=data.toString('utf8');
   for(const asset of assets)assert.ok(text.includes(asset+'?v='+version),asset);
   data=Buffer.from(text.replaceAll('?v='+version,''));
  }
  const dir=['style.css','responsive.css'].includes(name)?'../../sites/talkbot-mini/dist/':'../public/';
  assert.ok(data.equals(readFileSync(new URL(dir+name,import.meta.url))),url+' differs from the checked source');
 }));
 for(const path of ['/picnic-scenes.jpg','/media/google-login.png','/media/Things.png','/fonts/nunito.woff2','/media/dino-0.m4a']){
  const r=await fetch(origin+path+'?v='+version,{method:'HEAD',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,200,path);
  assert.match(r.headers.get('cache-control')||'',/no-cache|no-store/,path);
 }
 for(const path of ['fonts/jua.ttf','fonts/PretendardVariable.woff2','media/google-login.png']){
  const r=await fetch(origin+'/'+path+'?v='+version,{cache:'no-store',signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,200);
  assert.ok(Buffer.from(await r.arrayBuffer()).equals(readFileSync(new URL('../../sites/talkbot-mini/dist/'+path,import.meta.url))),path);
 }
 console.log(origin,version,builtAt,'entry, '+paths.length+' public assets and media cache policy verified');
}
for(let i=0;i<4;i++){
 try{await check();break}
 catch(e){if(i===3)throw e;console.error('Retrying public release check:',e.message);await wait(2000)}
}

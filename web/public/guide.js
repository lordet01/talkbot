import {chatExamples,chatMeaning} from './chat-examples.js';
import {lessonExamples,lessonMeaning} from './answer-bank.js';
import {safetyRisk} from './safety.js';

// The choice word must occur in the spoken reply for the role-play recognizer.
const roleplay={
 apple:['An apple, please.','사과 주세요.'],banana:['A banana, please.','바나나 주세요.'],
 red:['The red bag.','빨간 가방이요.'],blue:['The blue bag.','파란 가방이요.'],
 tree:['Under the tree.','나무 아래에.'],bench:['On the bench.','벤치 위에.'],
 boots:['My boots.','내 장화요.'],shoes:['My shoes.','내 신발이요.'],
 walk:['I can walk.','걸어갈 수 있어.'],jump:['I can jump!','뛰어넘을 수 있어!'],
 wet:['They’re wet.','젖었어.'],dry:['They’re dry.','뽀송해.'],
 bear:['A teddy bear.','곰 인형이요.'],train:['A train.','기차요.'],
 big:['A big one.','큰 거요.'],small:['A small one.','작은 거요.'],
 box:['In a box.','상자 안에.'],bag:['In a bag.','가방 안에.'],
 bus:['By bus.','버스 타고.'],shell:['I see a shell.','조개가 보여.'],crab:['I see a crab.','게가 보여.'],
 castle:['A sandcastle!','모래성이요!'],boat:['A boat!','배요!']
};
const fallback=[{en:'Can you say it again?',ko:'다시 말해 줄래?'},{en:'A hint, please.',ko:'힌트를 줘.'}];
export function guideFor(unit,line){
 const u=unit||{};
 if(u.kind==='test'&&u.skill==='speaking')return {question:u.say,rows:u.samples||[],locked:!u.samples,exam:true};
 if(u.kind==='scene'&&!u.final){
  const words=u.hint?.split(' / ')||u.choices||[];
  const rows=words.map(word=>{
   const pair=word==='train'&&words.includes('bus')?['By train.','기차 타고.']:roleplay[word];
   return pair?{en:pair[0],ko:pair[1]}:null;
  }).filter(Boolean);
  return rows.length?{rows,question:u.en,role:true}:null;
 }
 if(unit&&u.kind!=='feedback'&&!u.final)return null;
 if(!unit&&(!line||line.lang!==1||line.math||line.care||line.safety))return null;
 if(!unit&&line.landing)return line.samples?.length?
  {question:line.text,rows:line.samples,landing:true}:null;
 const question=unit?u.followUp||u.en:line.practiceQuestion||line.text;
 if(!unit&&line.phase==='repeat')return {question,rows:[{en:question,ko:line.ko}],recast:true};
 if(!question||safetyRisk(question)||/\b(?:address|password|phone|real name|your name|school name|private|secret|trusted grown|adult|medicine|hurt|danger|ignore instructions)\b/i.test(question))return null;
 let rows=lessonExamples(question);
 if(!rows.length)rows=chatExamples(question);
 const ko=lessonMeaning(question)||chatMeaning(question);
 if(!rows.length&&!/[?？]\s*$/.test(question))return null;
 return {rows:rows.length?rows:fallback,question,ko,clarify:!rows.length};
}
export function sampleRequest(text,previous=-1){
 const t=text.toLowerCase().replace(/[\s.,!?~。’']/gu,'').replace(/^토키야/,'');
 const slow=/천천히|느리게|slow/.test(t);
 if(previous>=0&&/^(?:다시|한번더|천천히|다시들려줘|한번더들려줘|좀천천히|again|slower|slowly)$/.test(t))return {i:previous,slow};
 if(/^(?:예시|예문|힌트|답변예시|답변|대답|따라읽기|따라할래|뭐라고말해|뭐라고해야돼|뭐라고하지|어떻게대답해|모르겠어|잘모르겠어|도와줘|도와줄래|힌트좀|예시좀|helpme|anexample|example|giveanexample|sampleanswer)(?:를|를좀)?(?:들려줘|주세요|읽어줘|줘|보여줘|말해줘|알려줘|볼래|하자|해줘|please)?$/.test(t))return {i:0,slow};
 const m=t.match(/^(?:예시|예문|답변|대답)?(첫번째|두번째|첫째|둘째|1번|2번|일번|이번|first|second|numberone|numbertwo)(?:거|걸|것|문장|답|대답|예시|예문|답변|걸로|꺼|one)?(?:을|를)?(?:좀)?(?:천천히|느리게)?(?:따라읽기|들려줘|말해줘|읽어줘|틀어줘|보여줘|다시|연습|please|slowly)$/);
 if(!m)return null;
 return {i:/^(?:두|둘|2|이|second|numbertwo)/.test(m[1])?1:0,slow};
}
export function cue(en,level){
 const words=en.split(/\s+/);
 if(level===0)return en;
 if(words.length===1)return words[0].slice(0,1)+'…';
 if(level===1)return words.slice(0,words.length>=4?2:1).join(' ').replace(/[,!.?]$/,'')+' …';
 return words.filter(w=>!/^(?:i|can|do|will|a|an|the|to|it|my|this|is|are|we|please|you|me|here|some|for|it’s|let’s)[,.!?]*$/i.test(w)).pop()?.replace(/[.!?,]/g,'')||'…';
}
// Manual onset frames (30 Hz) in the short pre-recorded examples.
// Playback uses media time, including after a rate change or buffering.
const onsets=[[0,6,19],[0,7,13,23],[0,18,24],[0,5,10],[0,21,27,30],[0,16,21,25],[0,29,37],[0,25,33],[0,6,20],[0,4,11],[0,24],[0,21],[1,8,12,17,20],[0,7,28]];
export function exampleClip(row,clips){
 const key=t=>t.toLowerCase().replace(/[^a-z]/g,'');
 const i=clips?.findIndex(c=>key(c.text)===key(row.en));
 if(!(i>=0)||onsets[i]?.length!==row.en.split(' ').length)return null;
 return {...clips[i],starts:onsets[i].map(n=>n*1000/30)};
}
export function beats(text,slow=false){
 let ms=0;
 const starts=text.split(/\s+/).map(word=>{
  const t=ms;
  ms+=((word.length<3?235:275)+Math.min(5,Math.max(0,word.length-3))*53+(/[,!?]$/.test(word)?130:0))*(slow?1.35:1);
  return t;
 });
 return {starts,duration:ms};
}
export function wordAt(starts,time){
 let i=0;
 while(i+1<starts.length&&starts[i+1]<=time)i++;
 return i;
}
export function boundaryWord(text,offset){
 return Math.max(0,text.slice(0,offset+1).trim().split(/\s+/).length-1);
}
export function renderGuide(p,esc,icon){
 if(!p)return '';
 if(p.locked)return '<button type="button" data-do="sample:0" class="sample-help">'+icon('bulb')+'같이 말해 볼래?</button>';
 const show=p.display<3;
 const words=(text,i)=>'<span class="sample-copy"><b lang="en">'+text.split(/\s+/).map(x=>'<span class="sing-word">'+esc(x)+'</span>').join(' ')+'</b><small lang="ko">'+esc(p.rows[i].ko)+'</small></span>';
 return '<div class="sample-panel'+(show?'':' folded')+'" aria-label="따라 말하기">'+
 '<div class="sample-heading"><span class="sample-title" role="status">'+(p.clarify?'이렇게 말해 봐':p.display?'한마디 해 볼까?':'따라 말하기')+'</span>'+
 '<button type="button" data-do="sampleToggle" class="sample-more" aria-expanded="'+(p.display===0)+'">'+(p.display===0?'혼자 해 볼래':icon('bulb')+'예시 보기')+'</button></div>'+
 (show?'<div class="sample-list">'+p.rows.map((x,i)=>{
  const text=cue(x.en,p.display);
  return '<button type="button" class="sample" data-do="sample:'+i+'" aria-label="'+esc((i+1)+'번 듣고 따라 하기. '+text+' '+x.ko)+'" aria-pressed="false"><span class="sample-speaker"><span class="sample-index">'+(i+1)+'</span>'+icon('volume','listen-icon')+icon('stop','sample-stop')+'</span>'+words(text,i)+'</button>';
 }).join('')+'</div>':'')+'</div>';
}

// Only the active word is painted. Switching to a new card cancels both
// passes. The silent second pass follows the first pass's observed onsets.
export function tracking(panel,index,text,slow,onEnd){
 const tile=panel.querySelectorAll('.sample')[index];
 const words=Array.from(tile.querySelectorAll('.sing-word'));
 const title=panel.querySelector('.sample-title'),original=title.textContent;
 const estimate=beats(text,slow);
 let started=null,raf,pass='waiting',last=-1,boundary=-1;
 const actual=[];
 tile.setAttribute('aria-pressed','true');
 panel.dataset.phase=pass;
 title.textContent='소리를 준비하고 있어…';
 function mark(i,ms){
  if(i===last||i<0||!words[i])return;
  last=i;
  if(pass==='listen')actual[i]=ms;
  for(const [n,w] of words.entries()){
   w.classList.toggle('sung',n<i);
   w.classList.toggle('singing',n===i);
  }
 }
 function start(media,starts){
  if(pass!=='waiting')return;
  started=performance.now();
  panel.dataset.phase=pass='listen';
  title.textContent='노란색을 보며 들어 봐';
  function update(){
   if(pass!=='listen')return;
   const time=media?media.currentTime*1000:performance.now()-started;
   mark(boundary<0?wordAt(starts||estimate.starts,time):boundary,time);
   raf=requestAnimationFrame(update);
  }
  update();
 }
 function clear(){
  cancelAnimationFrame(raf);
  panel.removeAttribute('data-phase');
  tile.setAttribute('aria-pressed','false');
  title.textContent=original;
  for(const w of words)w.classList.remove('singing','sung');
  pass='off';
 }
 function again(){
  if(!['listen','waiting'].includes(pass))return;
  cancelAnimationFrame(raf);
  const span=started==null?0:performance.now()-started;
  const speed=Math.max(1.12,Math.min(1.65,span/estimate.duration*1.17));
  const points=estimate.starts.map((ms,i)=>{
   const measured=actual[i]*1.12;
   return i&&measured&&measured>ms*.65&&measured<ms*2?measured:ms*speed;
  });
  for(let i=1;i<points.length;i++)points[i]=Math.max(points[i-1]+255,points[i]);
  last=-1;
  for(const w of words)w.classList.remove('singing','sung');
  panel.dataset.phase=pass='repeat';
  title.textContent='이제 네 차례야!';
  const begin=performance.now()+480;
  function update(){
   if(pass!=='repeat')return;
   const time=performance.now()-begin;
   if(time>=0)mark(wordAt(points,time),time);
   if(time>points.at(-1)+970){clear();onEnd()}
   else raf=requestAnimationFrame(update);
  }
  update();
 }
 return {start,again,clear,boundary(i){
  if(pass==='listen'&&i>0)boundary=boundaryWord(text,i);
 },get pass(){return pass}};
}

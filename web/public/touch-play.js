import {pictureWords} from './worksheet.js';
import {pictureArt} from './picture-art.js';

const byWord=new Map(pictureWords.map(item=>[item.word,item]));
const picture=key=>byWord.get(key==='bunny'?'rabbit':key);
const shuffle=(choices,random)=>{
 const a=choices.slice();
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
};

// Wait for a complete exchange and give spontaneous speech priority.
export function playOpportunity(landing,turns,previous,age,demonstrated=''){
 const card=picture(landing?.topic);
 // For younger children a greeting, an interest and one modelled word
 // are enough. Never interrupt rapport, a refusal or an active speaker.
 const young=Number.isInteger(age)&&age>=0&&age<=6;
 if(!card||previous===card.word)return null;
 // After a local demonstration, two subsequent accepted replies on the
 // same subject suffice. Silence or a rejected sound alone is never enough.
 const supported=young&&demonstrated===card.word&&['word','played'].includes(landing.stage);
 if(turns<(supported?2:young?3:4))return null;
 const practiced=['phrase','practised'].includes(landing.stage);
 const modelled=['meaning','word'].includes(landing.stage);
 // A preschooler who joined a demonstration with short replies can
 // continue with pictures during a pause, without an English quiz.
 const joined=young&&['played','motion','clue'].includes(landing.stage);
 if(!practiced&&!modelled&&!joined)return null;
 return {word:card.word,wait:practiced?3200:young?4500:7600};
}
export function playWord(topic){return picture(topic)?.word}
export function playRequest(text){
 const t=text.normalize('NFKC').toLowerCase().replace(/[\s.!?,~。！？]/g,'');
 const match=t.match(/^(?:토키야)?(?:우리)?(?:같이)?(.*?)(손으로놀자|손으로할래|터치놀이|그림짝맞추기|그림자놀이|그림카드놀이|그림놀이|짝꿍찾기|돋보기놀이)(?:하자|할래|해줘)?$/);
 if(!match)return null;
 const [,name,mode]=match;
 const card=pictureWords.find(c=>c.ko===name||c.word.replace(/ /g,'')===name);
 if(name&&!card)return null;
 const route=mode==='그림자놀이'?'shadow':mode==='돋보기놀이'?'zoom':
  mode==='그림짝맞추기'||mode==='짝꿍찾기'?'pair':'classic';
 return {word:card?.word,route};
}

// Every set has three challenges. A replay shows a pair and a magnified
// detail, followed by the same self-paced memory game as the first set.
const routes={classic:['find','shadow'],shadow:['shadow','find'],
 pair:['pair','zoom'],zoom:['zoom','pair']};
function deal(key,stage,random,route){
 const target=picture(key);
 if(!target||!Object.prototype.hasOwnProperty.call(routes,route))return null;
 const mode=routes[route][stage]||'memory';
 let pool=pictureWords.filter(x=>x!==target);
 if(mode==='shadow'||mode==='zoom')pool=pool.filter(x=>x.group!==target.group);
 const [a,b]=shuffle(pool,random);
 const options=shuffle([target,a,mode==='pair'?target:b],random);
 return {target,label:key,route,mode,stage,options,misses:[],found:[],hint:false,peek:false};
}
export const beginTouch=(key,rng=Math.random,route='classic')=>deal(key,0,rng,route);
export function replayTouch(game,rng=Math.random){
 if(game?.stage!==4)return game;
 const route=['pair','zoom'].includes(game.route)?'classic':'pair';
 return {...beginTouch(game.label,rng,route),preview:true,replay:true};
}
// Offer just one older sticker. Walk backwards through the album instead
// of bouncing forever between the two most recently collected words.
export function reviewCard(game,stickers=[]){
 if(game?.stage!==4)return null;
 const n=stickers.indexOf(game.target.word);
 for(let i=1;i<=stickers.length;i++){
  const card=byWord.get(stickers[(n+i)%stickers.length]);
  if(card&&card!==game.target)return card;
 }
 return null;
}
export function reviewTouch(game,stickers,random=Math.random){
 const card=reviewCard(game,stickers);
 return card?{...beginTouch(card.word,random),preview:true,replay:true}:game;
}
export function chooseTouch(game,value,random=Math.random){
 if(!game||game.stage===4)return game;
 const {options,stage,misses,found,target}=game;
 if(value==='hint'&&stage<2&&!game.hint)return {...game,hint:true};
 if(value==='peek'&&stage===3)return {...game,peek:!game.peek};
 const index=/^[012]$/.test(String(value));
 if(stage===2)return (value==='hide'||index)?{...game,stage:3,hint:false}:game;
 if(!index||game.peek)return game;
 const i=Number(value);
 if(misses.includes(i)||found.includes(i))return game;
 if(options[i]!==target)return {...game,misses:[...misses,i]};
 if(game.mode==='pair'&&!found.length)return {...game,found:[i]};
 if(stage===3)return {...game,stage:4,misses:[],hint:false};
 const next=deal(game.label,stage+1,random,game.route);
 // Prevent a fast repeated tap from also solving the next challenge.
 if(next.options[i]===target){
  const other=next.options.map((x,n)=>x!==target?n:-1).filter(n=>n>=0);
  const j=other[Math.floor(random()*other.length)];
  [next.options[i],next.options[j]]=[next.options[j],next.options[i]];
 }
 return {...next,replay:game.replay};
}

const paw='<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><ellipse cx="6" cy="13" rx="3.4" ry="4.6" transform="rotate(-26 6 13)"/><ellipse cx="13" cy="7.5" rx="3.4" ry="4.7"/><ellipse cx="21" cy="8" rx="3.3" ry="4.7"/><ellipse cx="27" cy="14" rx="3.1" ry="4.1" transform="rotate(25 27 14)"/><path d="M16 14C12 14 5 22 6 26S12 29 16 28C20 27 23 31 26 26S21 14 16 14Z"/></svg>';
const gift='<svg class="touch-back" viewBox="0 0 90 84" aria-hidden="true"><path fill="none" stroke="#e15850" stroke-width="7" d="M45 28C8 22 26 -9 45 28C65 -9 82 22 45 28Z"/><rect fill="#d28632" x="12" y="31" width="66" height="48" rx="10"/><rect fill="#ffce57" x="12" y="29" width="66" height="46" rx="9"/><rect fill="#fb8453" x="38" y="25" width="14" height="50"/><rect fill="#f6a731" x="12" y="40" width="66" height="6"/><rect fill="#ffe79a" x="6" y="24" width="78" height="18" rx="6"/><rect fill="#ff6c57" x="36" y="24" width="18" height="18" rx="2"/><path fill="white" d="M23 48l2 6 5 2-5 2-2 5-2-5-5-2 5-2zM64 57l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></svg>';
const hand='<svg class="tap-cue" viewBox="0 0 36 42" aria-hidden="true"><path fill="#fff" stroke="#175f57" stroke-width="2.5" stroke-linejoin="round" d="M14 39C11 31 2 26 3 22Q5 17 12 24V7Q15 1 19 7V16Q22 12 25 17Q30 15 31 20Q35 19 34 26L31 39Z"/></svg>';
const eye='<svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path d="M2 14Q14 -4 26 14Q14 32 2 14Z"/><circle cx="14" cy="14" r="4"/></svg>';
const sparkle='<span class="sticker-sparks" aria-hidden="true">'+Array.from({length:8},()=>'<i></i>').join('')+'</span>';
const image=card=>'<span class="touch-art" aria-hidden="true">'+pictureArt(card.word)+'</span>';
const titles={find:'같은 그림을 톡!',shadow:'그림자를 찾아 줘',pair:'짝꿍 둘을 찾아 줘',zoom:'크게 보면 뭘까?',memory:'어디에 있을까?'};
const capital=word=>word[0].toUpperCase()+word.slice(1);
export function touchView(game,{btn,esc,icon,serial,stickers,returning=false}){
 const {target,options,stage,mode,misses,found,hint,peek}=game;
 const word=capital(game.label);
 const steps=stage===3?2:Math.min(3,stage);
 const trail=[0,1,2].map(k=>'<i class="'+(k<steps?'lit':'')+'">'+paw+'</i>').join('');
 const pick=(value,label,cl,props='')=>btn('puzzle:'+serial+'-'+value,label,cl,props);
 const review=reviewCard(game,stickers);
 const tiles=stage===4?'':options.map((card,i)=>{
  const missed=misses.includes(i),matched=found.includes(i);
  const back=stage===3&&!peek&&!missed;
  const reveal=hint||misses.length>=2;
  const label=stage===2?'자리 기억하고 숨기기, '+card.ko:back?(i+1)+'번 선물':(mode==='shadow'?'그림자 ':'')+card.ko;
  const cls=['touch-tile',missed&&'missed',matched&&'matched',back&&'covered',
   reveal&&card===target&&!matched&&'lit',mode==='zoom'&&!reveal&&!missed&&'zoomed'].filter(Boolean).join(' ');
  return pick(i,back?gift:image(card)+(matched?'<b class="pair-check">'+icon('tick')+'</b>':''),cls,
   'aria-label="'+esc(label)+'" '+(missed||matched||peek?'disabled':''));
 }).join('');
 const clue=stage===4?(game.replay?'또 해냈어!':target.ko+' 스티커!'):stage===2?'꼭꼭 숨겨 볼까?':
  peek?'다시 숨겨 볼까?':misses.length?'한 번 더 해 볼까?':found.length?'짝꿍 하나 더!':
  hint?target.ko:mode==='find'&&!game.preview?'그림을 톡 눌러 봐':titles[mode];
 const show=mode!=='find'||hint||game.preview||misses.length||stage>=2;
 const helper=stage<2&&!hint?pick('hint',icon('bulb')+hand,'touch-hint','aria-label="그림 힌트"'):
  stage===3?pick('peek',(peek?gift:eye)+hand,'touch-hint','aria-label="'+(peek?'다시 숨기기':'살짝 보기')+'" aria-pressed="'+peek+'"'):'';
 const prize=pick('prize',sparkle+image(target),'touch-prize','aria-label="'+esc(target.ko)+' 스티커와 놀기"');
 return '<section class="talk-view live voice-scene touch-play" aria-label="그림 놀이" data-step="'+stage+'" data-mode="'+mode+'">'+
  '<div class="touch-head"><div class="touch-trail" aria-label="세 놀이 중 '+steps+'개 완료">'+trail+'</div>'+
  (returning&&stage===4?pick('wait','<span data-resume-count>5</span>초 뒤 마이크 켜짐 · 잠깐만','touch-wait','aria-label="자동 대화 복귀 멈추기"'):
   review?pick('review',image(review)+'이것도 해 볼까?','touch-review','aria-label="'+esc(review.ko)+' 스티커로 다시 놀기"'):
   '<span class="touch-pause">마이크 쉬는 중</span>')+
  btn('puzzle-exit',icon('bubble')+'이야기 계속','touch-return')+'</div>'+
  '<div class="touch-question" role="status">'+(stage===4?prize:show?image(target):'')+
   '<div><strong lang="en">'+esc(word)+'</strong><span>'+esc(clue)+'</span></div>'+helper+'</div>'+
  (stage===4?'<div class="touch-done">'+pick('again',icon('restart')+'한 번 더','touch-again')+
   btn('puzzle-exit',icon('happy-mic')+'이야기 계속','touch-go')+'</div>':
   '<div class="touch-tiles">'+tiles+'</div>'+
   (stage===2?pick('hide',gift+'다 숨겨 줘!'+hand,'touch-go'):''))
  +'</section>';
}

// Tiny, nonverbal UI sounds made entirely on the device. A child must
// touch the board first. No recording, speech synthesis or audio downloads.
export function makeTouchEffects(){
 let ctx,timer;
 function close(){
  clearTimeout(timer);
  const old=ctx;ctx=null;
  try{old?.close().catch(()=>{})}catch{}
 }
 function play(kind){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||document.hidden)return;
  try{
   if(!ctx)ctx=new Audio();
   clearTimeout(timer);timer=setTimeout(close,4000);
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const rate=ctx.sampleRate,flip=kind==='flip',soft=kind==='soft';
   const length=flip ? .12 : soft ? .065 : .16;
   const buffer=ctx.createBuffer(1,Math.ceil(rate*length),rate);
   const data=buffer.getChannelData(0);
   let phase=0,noise=0;
   for(let i=0;i<data.length;i++){
    const t=i/rate,u=t/length;
    const env=Math.min(1,t*420)*(1-u)**3;
    noise+=.18*(Math.random()*2-1-noise);
    phase+=2*Math.PI*(soft?210-90*u:420+720*(1-Math.exp(-9*u)))/rate;
    data[i]=env*(flip ? .14*noise:Math.sin(phase)*(soft ? .035 : .055));
   }
   const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);node.start();
   node.onended=()=>node.disconnect();
  }catch{close()}
 }
 return {play,close};
}

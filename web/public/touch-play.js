import {pictureWords} from './worksheet.js';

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
// This does not schedule an additional voice response.
export function playOpportunity(landing,turns,previous){
 const card=picture(landing?.topic);
 if(!card||turns<4||previous===card.word)return null;
 const practiced=['phrase','practised'].includes(landing.stage);
 const modelled=['meaning','word'].includes(landing.stage);
 if(!practiced&&!modelled)return null;
 return {word:card.word,wait:practiced?3200:7600};
}

export function playWord(topic){return picture(topic)?.word}
export function playRequest(text){
 return /^(?:토키야)?(?:같이)?(?:손으로놀자|터치놀이|그림짝맞추기|그림자놀이|그림카드놀이)(?:하자|할래|해줘)?$/.test(text.replace(/[ .!?,~]/g,''));
}

function deal(key,stage,random){
 const target=picture(key);
 if(!target)return null;
 // Objects from different families make more distinct silhouettes.
 const pool=pictureWords.filter(x=>x!==target&&(stage!==1||x.group!==target.group));
 const distractors=shuffle(pool,random).slice(0,2);
 return {target,label:key,stage,options:shuffle([target,...distractors],random),misses:[],hint:false};
}
export const beginTouch=(word,random=Math.random)=>deal(word,0,random);
export function chooseTouch(game,value,random=Math.random){
 if(!game||game.stage===4)return game;
 if(value==='hint')return {...game,hint:true};
 if(game.stage===2)return (value==='hide'||/^[012]$/.test(String(value)))?{...game,stage:3,hint:false}:game;
 if(!/^[012]$/.test(String(value)))return game;
 const i=Number(value);
 if(game.misses.includes(i))return game;
 if(game.options[i]!==game.target)return {...game,misses:[...game.misses,i],hint:true};
 if(game.stage===3)return {...game,stage:4};
 const next=deal(game.label,game.stage+1,random);
 // A successful tap must not also solve the next board on a double tap.
 if(next.options[i]===game.target){
  const j=(i+1+Math.floor(random()*2))%3;
  [next.options[i],next.options[j]]=[next.options[j],next.options[i]];
 }
 return next;
}

// Original, high-contrast picture cards. The same outline is used as
// the silhouette in round two. Other words reuse the workbook stickers.
const face='<g fill="#38291f"><ellipse cx="39" cy="53" rx="3.6" ry="4.7"/><ellipse cx="61" cy="53" rx="3.6" ry="4.7"/></g><path d="M46 62q4 6 8 0" fill="none" stroke="#4a3127" stroke-width="3" stroke-linecap="round"/><g fill="#ff9988"><ellipse cx="30" cy="61" rx="5.5" ry="3"/><ellipse cx="70" cy="61" rx="5.5" ry="3"/></g>';
const wheels='<g fill="#253f52" stroke="#fff6df" stroke-width="3"><circle cx="27" cy="75" r="12"/><circle cx="71" cy="75" r="12"/></g><g fill="#ffc752"><circle cx="27" cy="75" r="5"/><circle cx="71" cy="75" r="5"/></g>';
const art={
 dog:'<path fill="#b96835" d="M40 21Q23 10 12 31T7 64Q12 77 30 58L71 60Q97 82 96 52T77 19Q66 15 60 22Z"/><path fill="#ffce85" d="M23 38C25 13 75 13 77 38C83 53 93 82 50 85C9 85 15 58 23 38"/><path fill="#fff1d8" d="M48 22Q54 23 57 53C89 71 64 82 50 82C24 82 18 65 43 54Z"/>'+face+'<ellipse cx="50" cy="58" rx="5.5" ry="4" fill="#54301f"/><path d="M46 66v4a4 4 0 0 0 8 0v-4" fill="#ef7a76"/>',
 cat:'<path fill="#ffb553" d="M14 47L15 15Q17 9 37 28Q50 24 63 28Q83 9 85 15L86 47C103 94 -3 94 14 47"/><path fill="#ffe6bf" d="M20 51Q36 34 50 53Q64 34 80 51Q92 76 50 78Q8 76 20 51"/><path fill="#f3785d" d="M20 24L32 34L21 39ZM80 24L68 34L79 39Z"/><path stroke="#96572e" stroke-width="3" stroke-linecap="round" d="M42 30l1 6m7-7v9m8-8l-1 6M23 59L7 56m16 9L8 68m69-9l16-3m-16 9l15 3"/>'+face,
 rabbit:'<path stroke="#e7c2a4" stroke-width="2.5" fill="#fffaf2" d="M30 37C5 -5 38 -7 44 32H56C62 -7 95 -5 70 37C95 53 86 86 50 86C14 86 5 53 30 37Z"/><path fill="#ffb3a4" d="M34 34Q22 10 29 11Q34 11 39 32ZM66 34Q78 10 71 11Q66 11 61 32Z"/>'+face,
 dinosaur:'<path fill="#ffb941" d="M72 31L85 19L85 42L97 39L90 60L98 66L79 77L74 90L62 75Z"/><path fill="#66c98c" d="M76 86Q96 8 44 13Q20 14 21 31C-8 45 4 72 39 70L36 86Z"/><path fill="#daee98" d="M40 86L43 66Q62 59 66 86Z"/><circle cx="46" cy="32" r="5" fill="#283c34"/><circle cx="15" cy="46" r="2.5" fill="#283c34"/><path d="M11 56Q27 62 35 53" fill="none" stroke="#234833" stroke-width="3" stroke-linecap="round"/><ellipse cx="54" cy="46" rx="7" ry="4" fill="#f99c83"/>',
 train:'<rect x="11" y="44" width="51" height="28" rx="10" fill="#f16a53"/><path fill="#315c71" d="M21 45L18 27H36L33 45Z"/><rect x="14" y="24" width="26" height="8" rx="4" fill="#ffbb3f"/><path fill="#3db39c" d="M50 23H86V71H50Z"/><rect x="57" y="31" width="21" height="19" rx="4" fill="#def6ff"/><rect x="44" y="16" width="48" height="10" rx="4" fill="#f16a53"/><rect x="5" y="65" width="87" height="9" rx="4" fill="#ffc752"/>'+wheels,
 car:'<path fill="#fa7354" d="M9 55Q10 47 21 45L31 27Q34 21 41 21H62Q69 21 76 44Q91 44 94 56V73H7Z"/><path fill="#def6ff" d="M30 44L38 28H47V44ZM53 28H61Q66 28 70 44H53Z"/><rect fill="#fff2a3" x="9" y="54" width="12" height="8" rx="4"/>'+wheels,
 apple:'<path d="M52 33Q50 20 42 13" fill="none" stroke="#78502c" stroke-width="6" stroke-linecap="round"/><path d="M52 24Q52 5 78 10Q74 31 52 24" fill="#56b667"/><path fill="#f8584e" d="M50 32C4 8 5 82 38 88Q50 84 62 88C95 82 96 8 50 32"/><path d="M24 49Q26 40 33 40" stroke="white" stroke-width="5" opacity=".65" stroke-linecap="round" fill="none"/>'+face
};
const star='<svg viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round" d="M14 3L17.6 10L25 11.3L19.8 16.8L20.8 24L14 20.8L7.2 24L8.2 16.8L3 11.3L10.4 10Z"/></svg>';

export function touchView(game,{btn,sticker,esc,icon,serial}){
 const {target,options,stage,misses,hint}=game;
 const word=game.label[0].toUpperCase()+game.label.slice(1);
 const stars=[0,1,2].map(k=>'<i class="'+(k<Math.min(3,stage===3?2:stage)?'lit':'')+'">'+star+'</i>').join('');
 const image=card=>'<span class="touch-art" aria-hidden="true">'+(art[card.word]?
  '<svg viewBox="0 0 100 100">'+art[card.word]+'</svg>':typeof card.image==='number'?sticker(card.image):card.image)+'</span>';
 const pick=(value,label,cl,props='')=>btn('puzzle:'+serial+'-'+value,label,cl,props);
 const title=['그림을 톡 눌러 봐','그림자를 찾아 줘','자리를 기억해 봐','어디에 숨었을까?','다 찾았어!'][stage];
 const show=stage>0||hint||game.preview;
 const tiles=options.map((card,i)=>{
  const missed=misses.includes(i),back=stage===3&&!missed&&!hint;
  const label=stage===2?'자리 기억하고 숨기기, '+card.ko:back?(i+1)+'번 카드':(stage===1?'그림자 ':'')+card.ko;
  return pick(i,back?'<span aria-hidden="true" class="touch-back">?</span>':image(card),
   'touch-tile'+(missed?' missed':'')+(back?' covered':'')+(hint&&card===target?' lit':''),
   'aria-label="'+esc(label)+'" '+(missed?'disabled':''));
 }).join('');
 const clue=hint?target.ko+' · '+word:title;
 return '<section class="talk-view live voice-scene touch-play" aria-label="그림 놀이" data-step="'+stage+'">'+
  '<div class="touch-head"><div class="touch-stars" aria-label="별 '+(stage===3?2:Math.min(3,stage))+'개">'+stars+'</div>'+
  '<span class="touch-pause">마이크 쉬는 중</span>'+
  btn('puzzle-exit',icon('bubble')+'이야기 계속','touch-return')+'</div>'+
  '<div class="touch-question" role="status">'+(show?image(target):'')+
   '<div><strong lang="en">'+esc(word)+'</strong><span>'+esc(misses.length?'괜찮아, 한 번 더!':clue)+'</span></div>'+
   (stage<2&&!hint?pick('hint',icon('bulb'),'touch-hint','aria-label="그림 힌트"'):'')+'</div>'+
  (stage===4?'<div class="touch-done">'+pick('again','한 번 더','touch-again')+btn('puzzle-exit','다시 이야기하자!','touch-go')+'</div>':
   '<div class="touch-tiles">'+tiles+'</div>'+
   (stage===2?pick('hide','자리 외웠어!','touch-go'):''))
  +'</section>';
}

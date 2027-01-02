import {pictureArt} from './picture-art.js';
import {playPainting,hatArt,ballArt} from './play-painting.js';

// These are short adaptations, never scored answers or completed books.
// Every recorded line uses the original, public English take.
export const plays={
 rain:{title:'비 오는 소풍',picture:'umbrella',game:'clothes',book:'모자에 귀가 났어!',
  question:['내 귀가 다 젖겠어!','Here comes the rain.','rain-boots-1'],
  choices:[['umbrella','우산'],['bounce','공']],answer:'umbrella',hint:'공은 통통! 비를 가려 줄 건 뭘까?',
  success:['우산 속은 뽀송해!','An umbrella!','비가 그쳤어'],
  pages:[
   ['내 모자가 어디 갔지?','My hat is missing.','lost-hat-1','풀밭 살펴보기'],
   ['모자 위로 긴 귀가 쏙!','Two long ears pop up.','lost-hat-4','모자 들추기'],
   ['짜잔! 토끼가 숨어 있었네.','A rabbit is hiding under my hat!','lost-hat-5']
  ]},
 ball:{title:'공을 잡아라',picture:'ball',game:'color',book:'공아, 굴러가!',
  question:['빨간 공을 찾아 줘!','A red ball.','red-ball-1'],
  choices:[['blue','파란 공'],['red','빨간 공']],answer:'red',hint:'이건 파란 공! 딸기 색 공은 어디 있지?',
  success:['맞아, 빨간 공이야!','A red ball.','공 굴리기'],
  pages:[
   ['공이 언덕을 굴러가!','Roll, roll, roll!','red-ball-2','누가 오나 볼까?'],
   ['앗, 고양이다!','A cat!','red-ball-3','공을 잡아 줘!'],
   ['고양이가 공을 잡았어!','The cat stops the ball.','red-ball-4']
  ]},
 train:{title:'강아지 기차',picture:'train',game:'toy',book:'꼬리가 살랑살랑',
  question:['멍멍! 누가 기차를 탈까?','Woof, woof!'],
  choices:[['dog','강아지'],['cat','고양이']],answer:'dog',hint:'야옹이는 고양이야. 멍멍 소리를 찾아봐!',
  success:['강아지 손님, 어서 타세요!','All aboard!','기차 출발!'],
  pages:[
   ['역에 도착! 강아지와 숨바꼭질을 해.','My puppy and I play hide-and-seek.','hide-1','술래가 될래'],
   ['기차 커튼 뒤에서 꼬리가 살랑!','A little tail wiggles behind the curtain.','hide-4','커튼 열기'],
   ['찾았다! 강아지가 달려와.','“Found you!” My puppy runs to me.','hide-5']
  ]}
};
export const colors={yellow:['노란색','A yellow hat!'],green:['초록색','A green hat!'],pink:['분홍색','A pink hat!']};
export const newRoom=()=>({topic:'rain',step:'home',shade:'yellow',page:0,resume:null});
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
export function moveRoom(s,key){
 const p=plays[s.topic];
 if(key==='home'){
  if(s.step==='home')return s;
  const resume=s.step==='story'&&s.page<p.pages.length-1?
   {step:s.step,page:s.page,topic:s.topic}:s.step==='shelf'?s.resume:null;
  return {...s,step:'home',page:0,resume};
 }
 if(s.step==='home'&&key===s.resume?.topic)return {...s,...s.resume,resume:null};
 if(key==='shelf')return {...s,step:'shelf',page:0};
 if(own(plays,key))return {...s,topic:key,resume:null,page:0,step:s.step==='shelf'?'story':'ask'};
 if(key==='dress')return {...s,step:'dress'};
 if(s.step==='dress'&&own(colors,key))return {...s,shade:key,step:'worn'};
 if(key==='read'||key==='again')return {...s,step:'story',page:0,resume:null};
 if(key==='next'&&s.step==='story'&&s.page+1<p.pages.length)return {...s,page:s.page+1};
 if(key==='prev'&&s.step==='story'&&s.page>0)return {...s,page:s.page-1};
 if(['ask','retry'].includes(s.step)&&p.choices.some(([id])=>id===key))
  return {...s,step:key===p.answer?'won':'retry'};
 return s;
}
const art=(pic,shade)=>pic==='hat'?hatArt(shade):['red','blue','ball','bounce'].includes(pic)?ballArt:pictureArt(pic);
const button=(btn,key,label,pic='',extra='')=>btn('room:'+key,
 (pic?'<span class="room-icon '+key+'">'+art(pic,key)+'</span>':'')+'<span>'+label+'</span>','room-item '+extra);
function rack(btn,books=false,resume=null){
 return '<div class="room-rack">'+Object.entries(plays).map(([key,p])=>
  button(btn,key,books?p.book:p.title+(resume?.topic===key?'<small>이어서</small>':''),books?({rain:'rabbit',ball:'cat',train:'dog'})[key]:p.picture)).join('')+'</div>';
}
export function playMenu(s,btn,icon){
 return '<div class="room-menu"><h2>오늘은 뭐 하고 놀까?</h2>'+rack(btn,false,s.resume)+
  '<div class="room-shortcuts">'+btn('room:dress',hatArt(s.shade)+'토키 꾸미기','')+
  btn('room:shelf',icon('bubble')+'그림동화','')+'</div></div>';
}
export function panelOf(s){
 const p=plays[s.topic];
 switch(s.step){
  case 'ask':case 'retry':return {title:s.step==='retry'?p.hint:p.question[0],en:p.question[1],clip:p.question[2],
   options:p.choices.map(([key,label])=>[key,label,key])};
  case 'won':return {title:p.success[0],en:p.success[1],options:[['dress',p.success[2]+' · 모자 고르기']]};
  case 'dress':return {title:'어떤 모자를 쓸까?',en:'Pick a hat!',options:Object.entries(colors).map(([key,[label]])=>[key,label,'hat'])};
  case 'worn':return {title:'내 귀랑 잘 어울려?',en:colors[s.shade][1],options:[['read',p.book+' 읽기'],['dress','다른 모자']]};
  case 'story':{
   const [title,en,clip,next]=p.pages[s.page];
   return {title,en,clip,last:!next,options:next?[[ 'next',next]]:[['home','오늘은 여기까지'],['again','다시 읽기']]};
  }
 }
}
export function roomView(s,btn,icon,voice){
 const p=plays[s.topic],story=s.step==='story',shelf=s.step==='shelf';
 const back=button(btn,'home',icon('back')+' 놀이 홈','','room-back');
 const head='<div class="room-bar">'+back+'<span>마이크 꺼짐 · 음성은 보호자용</span></div>';
 if(shelf)return '<div class="room-page shelf">'+head+'<h1>어떤 동화를 볼까?</h1>'+rack(btn,true)+'</div>';
 const v=panelOf(s);
 const caption=story?p.book+'　'+(s.page+1)+' / '+p.pages.length:['dress','worn'].includes(s.step)?'토키 꾸미기':p.title;
 const sound=v.clip?btn('room:hear',icon('volume')+' 영어 듣기','room-hear'):'';
 const previous=story&&s.page?button(btn,'prev','‹ 앞 장','','room-prev'):'';
 return '<div class="room-page">'+head+'<div class="room-stage">'+playPainting(s)+
  '<div class="room-copy"><div class="room-label">'+caption+'</div><h1>'+v.title+'</h1>'+
  '<p lang="en">'+v.en+'</p><div class="room-options">'+v.options.map(([k,l,pic],i)=>button(btn,k,l,pic,!i&&!pic?'room-go':'')).join('')+
  '</div><div class="room-extras">'+previous+sound+'</div></div></div>'+
  '<nav class="room-nav" aria-label="다른 놀이">'+btn('room:dress',hatArt(s.shade)+'꾸미기')+btn('room:shelf',icon('bubble')+'동화')+voice+'</nav></div>';
}

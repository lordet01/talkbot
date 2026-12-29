import {asksForHelp,declinesActivity,handsOver,ideaRequest} from './play-ideas.js';
import {studyCommand} from './study.js';
import {asksToRepeat} from './speech-gate.js';

const normal=s=>s.normalize('NFKC').trim().toLowerCase().replace(/[\s.,!?…。！？'’~“”]/gu,'').replace(/^(?:토키야|토키데이야|토키선생님|talky)/,'');
const yes=/^(?:응+|어|웅|그래|네+|넵|좋아|좋지|좋아요|해볼래|할래|하자|시작|시작해줘|같이하자|읽어줘|들려줘|가자|계속|이어서하자|yes|yeah|yep|okay|ok|sure|letsgo|letsdoit|please)(?:응|하자|할래|좋아|요|시작|시작하자|해줘|읽어줘|please)?$/;
const no=/^(?:아니|아뇨|안할래|나중에|다음에|싫어|지금은싫어|하지마|그냥얘기하자|그냥이야기하자|대화만하자|자유대화|no|nope|nothanks|notnow|justtalk)(?:야|요|할래|하자|괜찮아)?$/;
const other=/^(?:다른거|다른걸로|다른거하자|다른놀이|다른책|다른거할래|말고다른거|somethingelse|anotherbook)$/;
const repeat=/^(?:다시|뭐라고|한번더|다시말해줘|다시들려줘|다시읽어줘|다시듣기|다시해줘|again|sayitagain|repeat|readitagain)$/;
const slow=/^(?:천천히|느리게|좀천천히|slowly|slower)(?:읽어줘|말해줘|해줘)?$/;
const pause=/^(?:멈춰|멈춰줘|잠깐만|잠시만|잠깐|일시정지|기다려|잠시멈춰|책멈춰|잠깐멈춰|pause|wait)$/;
const goOn=/^(?:이어서|계속|다시시작|마저|쭉|끝까지)(?:해|해줘|읽어줘|들려줘|하자)?$|^(?:resume|keepreading|continue)$/;
const ordinal=[/^(?:1|첫|일|하나|one|first)$/, /^(?:2|두|둘|이|two|second)$/, /^(?:3|세|셋|삼|three|third)$/];
function bookChoice(s,books){
 const opt=s.replace(/^(?:the|number)/,'').replace(/(?:이야|이요|주세요|읽어줘|please)$/,'');
 const index=ordinal.findIndex(re=>re.test(opt)||re.test(opt.replace(/(?:번|번째|번째책|번책|one)$/,'')));
 if(index>=0)return books[index];
 // Some titles end with an imperative (책을 읽어 줘).
 const exact=books.find(b=>[normal(b.title),normal(b.ko)].includes(s));
 if(exact)return exact;
 const title=s.replace(/(?:읽어줘|들려줘|please)$/,'');
 return books.find(b=>[normal(b.title),normal(b.ko)].includes(title));
}
export function nextOffer(d,u,after='',alt=false){
 if(!d)return null;
 let action;
 if(u?.kind==='shelf'){
  // The server already sorted by reading level, progress and review.
  // Give one recommendation. Preserve title and ordinal selection.
  if(!u.books?.length)return null;
  const i=typeof alt==='string'?u.books.findIndex(b=>b.id===alt):-1;
  const b=u.books[(i+1)%u.books.length];
  const title=b.ko||b.title;
  return {action:'shelf',id:b.id,text:'《'+title+'》'+(b.page&&!b.finished?' 이어서 읽자.':' 같이 읽자.')+' 준비되면 “응” 해 줘.'};
 }
 else if(u?.kind==='report'||after==='intro')action='read';
 else if(after==='read')action='vocab';
 else if(after==='vocab'||after==='phonics')action='review';
 else if(after==='review')action='scene';
 else if(after==='scene')action='read';
 else if(d.active)action='test';
 else if(d.review.due)action='review';
 else if(!d.result)action=d.settled?'read':'test';
 else if(!d.read||d.book.page)action='read';
 else action=d.next;
 if(alt)action=({picnic:'read',test:'read',read:'vocab',vocab:'scene',scene:'phonics',review:'read',phonics:'vocab',shelf:'vocab'})[typeof alt==='string'?alt:action];
 const b=d.book;
 const ask={
  picnic:'토키랑 소풍 준비 놀이 할까? 그림을 같이 찾아보자!',
  test:d.active?.done?'지난번에 하던 영어 놀이, 이어서 해 볼까?':'너한테 딱 맞는 영어책을 골라 줄게. 먼저 그림을 보고 맞혀 볼까?',
  read:(u?.kind==='report'?'다 했어! ':'')+'《'+b.title+'》'+(b.page?' 이어서':' 같이')+' 읽어 볼까?',
  vocab:after==='read'?'이번엔 낱말 퀴즈 하나 해 볼까?':'나랑 영어 낱말을 맞혀 볼까?',
  review:d.review.due?'전에 배운 낱말, 다시 기억해 볼까?':'방금 배운 말을 한 번 더 맞혀 볼까?',
  scene:'우리 영어로 역할놀이 해 볼까?',
  phonics:'같은 소리가 나는 낱말을 찾아볼까?'
 };
 return {action,id:action==='read'?b.id:undefined,text:ask[action]};
}
// ASR sometimes gives a low score to a single number even when the speaker
// clearly says “number one”. Keep the stricter check for bare numerals and math.
export function needsConfirmation(input,uncertain){
 if(!uncertain)return false;
 return !/^(?:(?:number(?:one|two|three|[123]))|(?:the)?(?:first|second|third)(?:one)?|(?:하나|둘|셋|첫|두|세|일|이|삼|[123])(?:번|번째)(?:이야|이요|요|그림)?)$/.test(normal(input));
}
export function lessonIntent(text,u,offer,paused=false){
 const t=normal(text);
 if(!t)return null;
 if((u||offer)&&declinesActivity(text))return {action:'decline'};
 const reading=['shelf','read','check'].includes(u?.kind)||offer?.action==='read';
 const otherBook=/^(?:다른|딴)/.test(t)&&studyCommand(t,null)?.action==='shelf'||
  reading&&/^(?:이거|이책|그거)말고(?:다른책(?:읽어줘)?)?$/.test(t);
 if(otherBook)return {action:offer?.action==='shelf'&&u?.kind==='shelf'?'alternative':'shelf'};
 if(pause.test(t)&&(offer||u))return {action:'pause'};
 if(asksToRepeat(text))return {action:offer?'offerAgain':'replay'};
 if(repeat.test(t)||slow.test(t)||paused&&goOn.test(t)){
  if(offer)return {action:'offerAgain'};
  if(u)return {action:slow.test(t)?'slow':paused&&u.kind==='read'?'continuous':'replay'};
 }
 if(/^(?:그냥얘기하자|그냥대화하자|그냥이야기하자|자유대화|대화만하자|수업그만|공부그만|퀴즈그만|책그만|justtalk)$/.test(t))return {action:'decline'};
 if(offer){
  // The recognizer may drop "동물" from "동물 소리 놀이". In the picnic
  // invitation only, check the learner's choice before changing to phonics.
  if(offer.action==='picnic'&&/^소리놀이(?:해줘|하자|할래)?$/.test(t))return {action:'clarifySound'};
  if(offer.action==='picnic'&&offer.id==='animal'&&/^(?:동물|동물이요|동물로)$/.test(t))return {action:'picnic',id:'animal'};
  if(offer.action==='shelf'&&u?.kind==='shelf'){
   if(other.test(t)||ideaRequest(text)==='another')return {action:'alternative'};
   if(asksForHelp(text)||handsOver(text)||ideaRequest(text)==='lead')return {action:'bookModel'};
  }
  if(other.test(t))return {action:'alternative'};
  if(no.test(t)||/^(?:아니|아뇨|싫어|안할래|다음에|그만할래|그건싫어|noidont|idontwant|notnow)/.test(t))return {action:'decline'};
  if(yes.test(t)||goOn.test(t)||/^(?:네|응|웅|어|그래|좋아)(?:그래|같이하자|할래|해보자|해볼래|좋아요|가자|읽어보자|해줘)$/.test(t))return {action:offer.action==='shelf'?'read':offer.action,id:offer.id};
  if(u?.kind==='shelf'){
   const b=bookChoice(t,u.books);
   if(!b&&/^(?:영어)?(?:그림책|책|동화책|동화)(?:읽어줘|읽어주세요|읽자|읽기|보자)$/.test(t))
    return {action:'read',id:offer.id};
   if(b)return {action:'read',id:b.id};
  }
 }
 if(u?.kind==='read'){
  if(goOn.test(t))return {action:'continuous'};
  if(/^(?:그전|이전|앞|뒤로|goback|previous)(?:쪽|장|페이지|page)?$/.test(t))return {action:u.progress.done>1?'back':'replay'};
  if(asksForHelp(text))return {action:u.help?'slow':'hint'};
  if(/^(?:무슨뜻이야|뜻알려줘|한국말로|해석해줘|뜻보기|힌트)$/.test(t))return {action:'hint'};
  if(/^(?:다음|다음으로|넘겨줘|다음장으로|next|yes|응|네)$/.test(t))return {action:'forward'};
  if(other.test(t))return {action:'shelf'};
 }
 if(u&&!offer&&!u.final&&['test','scene','check','vocab','phonics'].includes(u.kind)&&
    (ideaRequest(text)==='another'||/^(?:이거말고|그거말고|다른거하고싶어|바꿔줘)$/.test(t)))
  return {action:'changeActivity'};
 if((u?.kind==='feedback'||u?.final)&&/^(?:다음|다음놀이|건너뛰기|다른거|넘어가자|몰라|모르겠어|next|skip)$/.test(t))return {action:'nextOffer'};
 if(['test','vocab','phonics','check','scene'].includes(u?.kind)&&!u.final){
  // A displayed word like “next” is a valid answer. Keep explicit skip
  // requests available and do not treat longer instructions as choices.
  if(u.choices?.some(choice=>typeof choice==='string'&&normal(choice)===t))return {action:'answer'};
  // A request for help is neither an answer nor permission to skip.
  // Show the hint once, then say the public cue slowly without grading.
  if(asksForHelp(text)||handsOver(text))return {action:u.help?'slow':'hint'};
  if(/^(?:건너뛰자|다음문제|다른문제|넘어가|패스|다음|넘길래|skipplease|pleaseskip|next|pass)$/.test(t))return {action:'skip'};
  if(/^(?:힌트좀줘|도와줄래|helpme|help|힌트주세요|글로보기)$/.test(t))return {action:'hint'};
 }
 // A request for direction is not a scored attempt.
 if(u&&!u.final&&['test','scene','check','vocab','phonics'].includes(u.kind)&&!/^letsplay$/.test(t)&&ideaRequest(text))return {action:'hint'};
 return studyCommand(text,u);
}

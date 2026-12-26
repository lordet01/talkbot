import {asksToRepeat} from './speech-gate.js';
const skills={listening:'듣기',vocab:'어휘',phonics:'파닉스',speaking:'말하기',reading:'읽기'};
const names={test:'영어 레벨 찾기',vocab:'낱말 놀이',phonics:'소리 놀이',scene:'역할놀이',read:'함께 읽기',check:'이야기 퀴즈',feedback:'한 문장 더',care:'쉬어 가기'};
export const bookIcon='<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 6C8 3 5 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-3-1-6-1-10 2Zm0 0v14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';
export function studyCommand(text,u){
 const t=text.trim().toLowerCase().replace(/[\s.!?,。？]+/g,'').replace(/^(토키야|토키데이야|토키선생님)/,'');
 for(const [action,pattern] of [
  ['test',/^(영어)?(레벨(테스트|찾기|진단)|실력테스트|진단)(해줘|하자|시작)?$|^leveltest$/],
  ['hub',/^(오늘의?영어|영어공부|영어수업|영어놀이)(하자|시작)?$/],
  ['shelf',/^(영어)?(책장|도서관)(보여줘|열어줘)?$/],
  ['review',/^(?:영어)?(?:단어|낱말|오늘|어제|지난번|다시)?복습(?:해줘|할래|하자|해보자|시작)?$|^(?:review|letsreview)$/],
  ['vocab',/^(영어)?(단어퀴즈|낱말퀴즈|단어놀이|단어맞히기|낱말놀이|단어공부|단어연습|어휘연습)(내줘|해줘|하자|할래)?$|^wordquiz$/],
  ['phonics',/^(파닉스|소리놀이|phonics)(해줘|하자|연습)?$/],
  ['scene',/^(영어)?(역할놀이|역할극|roleplay)(해줘|하자)?$/],
  ['read',/^(영어)?책(읽어줘|읽자|읽기|보자)$|^readmeabook$/]
 ])if(pattern.test(t))return {action};
 if(/^(?:readmeastory|readabook|readmeabookplease|책읽어주세요|영어책읽어주세요)$/.test(t))return {action:'read'};
 if(/^(영어)?블랙뷰티(읽어줘|읽자|읽기)$/.test(t))return {action:'read',id:'black-beauty'};
 if(/^(영어)?(원서|앨리스)(읽어줘|읽자|읽기)$/.test(t))return {action:'read',id:'alice-size'};
 if(!u)return null;
 if(asksToRepeat(text))return {action:'replay'};
 if(/^(그냥얘기하자|그냥대화하자|대화로|일상대화|자유대화|수업끝|나가기)$/.test(t))return {action:'leave'};
 if(u.kind==='read'){
  if(/^(다음(장|쪽|페이지)?|next(page)?)$/.test(t))return {action:'forward'};
  if(/^(앞|이전)(장|쪽|페이지)$/.test(t)&&u.progress.done>1)return {action:'back'};
  if(/^(쭉읽어줘|이어서읽어줘|끝까지읽어줘)$/.test(t))return {action:'continuous'};
 }
 if(u.say&&/^(다시(듣기|읽어줘|말해줘)?|한번더|repeat|천천히)$/.test(t))return {action:t==='천천히'?'slow':'replay'};
 if(u.kind==='feedback'||u.final)return {action:/^(얘기하자|이어서이야기하기|이야기하자)$/.test(t)?'talk':'discuss'};
 if(/^(힌트(줘)?|뜻(보기|알려줘)?|도와줘|hint)$/.test(t))return {action:'hint'};
 if(['test','scene','check','vocab','phonics'].includes(u.kind)){
  if(/^(건너뛰기|넘어가자|잘?모르겠어|몰라|skip)$/.test(t))return {action:'skip'};
  return {action:'answer'};
 }
 return null;
}
export function studyScreen({unit:u,study:d,samples='',gloss='',btn,esc,icon,playButton,voiceButton,answerForm,loggedIn,active,offer,manual}){
 const {kind:k,progress:g}=u;
 const b=(action,text,style='')=>btn('study:'+action,text,'learn-button '+style);
 const row=content=>'<div class="learn-row">'+content+'</div>';
 const h=(text,lang='ko')=>'<h2 lang="'+lang+'">'+esc(text)+'</h2>';
 const note=text=>'<p class="learn-note">'+esc(text)+'</p>';
 const level=n=>'Lv. '+n;
 const primary=b('today',d.next==='test'?(d.active?'이어서 풀기':'레벨 찾기 시작'):names[d.next]+' 시작','go');
 const head=(title,tag='')=>'<div class="learn-head">'+(k==='hub'?bookIcon:b('hub','‹ 오늘의 영어','plain'))+'<strong>'+esc(title)+'</strong><span>'+esc(tag)+'</span>'+b('leave',icon('close')+'<span class="visually">대화로 돌아가기</span>','plain exit')+'</div>';
 const save=loggedIn?'진단 결과와 복습 일정, 읽은 쪽은 이 프로필에 저장돼요.':'로그인 전에는 임시로 저장해요. 로그인하면 계정 기록으로 바뀌어요.';
 const wrap=body=>'<section class="studio '+k+'" aria-label="오늘의 영어">'+(offer?'<p class="voice-offer">'+icon('volume')+esc(offer.text)+'</p>':'')+body+(active&&!['test','scene','check','vocab','phonics','feedback'].includes(k)?manual?voiceButton():btn('voice','마이크 끄기','learn-button'):'')+'</section>';
 if(k==='hub'){
  const plan=d.active?'지난번에 '+d.active.done+'문제까지 풀었어.':!d.result?'듣기부터 말하기까지 15문제. 중간에 쉬어도 돼.':
   '오늘의 책 · '+d.book.title+'　복습 '+d.review.due+'개';
  return wrap(head('오늘의 영어',d.result?level(d.result.level)+' · '+d.stage:'')+
   '<div class="learn-feature"><div>'+h(d.next==='test'?'나한테 맞는 영어 찾기':skills[d.result.focus]+'부터 차근차근')+note(plan)+'</div>'+primary+'</div>'+
   '<div class="learn-menu">'+b('shelf',bookIcon+'영어 책장')+b('vocab','낱말 놀이')+b('phonics','파닉스')+b('scene','역할놀이')+'</div>'+
   row((d.attempts?b('review','낱말 복습','plain'):'')+(d.result?b('report','내 진단 결과','plain'):'')+note(save)));
 }
 if(k==='report'){
  const r=d.result;
  const scores=Object.entries(skills).map(([key,title])=>{
   const e=r.evidence[key],missing=r.unassessed.includes(key);
   return '<div><strong>'+title+'</strong><b>'+(missing?'미확인':level(r.skills[key]))+'</b><small>혼자 '+e.independent+' · 도움 '+e.helped+'</small></div>';
  }).join('');
  return wrap(head('내 진단 결과',r.provisional?'임시 추천':'수업 추천')+
   h(level(r.level)+'  '+d.stage+' · '+skills[r.focus]+' 연습부터')+
   '<div class="learn-grades">'+scores+'</div>'+
   note('말하기 음성 응답 '+r.evidence.speaking.voice+'개 · 글로 쓴 답은 표현력만 참고해요. 발음 점수는 매기지 않아요.')+
   note('추천 책  '+d.book.title+'　·　읽은 책 '+d.read+'편　·　복습할 낱말 '+d.review.due+'개')+
   row(primary+b('shelf','책장 보기')+b(d.active?'test':'retest',d.active?'진단 이어서':'다시 진단하기','plain')));
 }
 if(k==='shelf')return wrap(head('영어 책장',u.books.length+'편')+
   note('읽기 단계와 복습 단어에 맞춰 골랐어. 책을 누르면 읽어 줄게.')+
   '<div class="learn-books">'+u.books.map((v,i)=>btn('reader:'+v.id,
   '<small>'+(i?'':'오늘의 책　')+level(v.level)+' · '+(v.source.includes('발췌')?'원서 발췌':'창작')+' · '+(v.page?v.page+1+'쪽부터':v.finished?'다시 읽기':v.length+'쪽')+'</small><strong lang="en">'+esc(v.title)+'</strong><span>'+esc(v.ko)+'</span>','learn-book')).join('')+'</div>');
 const test=k==='test',read=k==='read',feedback=k==='feedback'||u.final;
 const title=u.review?'낱말 복습':test?skills[u.skill]:u.title||u.word||names[k];
 const tag=g?(g.done+(test||k==='scene'&&!u.final?1:0))+' / '+g.total:'';
 const meter=g?'<div class="learn-meter"><i style="width:'+((g.done+(test||k==='scene'&&!u.final?1:0))*100/g.total)+'%"></i></div>':'';
 const replay=u.say?playButton('study','다시 듣기','learn-button'):'';
 const show=test&&['listening','phonics'].includes(u.skill);
 const help=read?'뜻 보기':show?'글로 보기':'힌트';
 const clue=u.help?(read?note(u.ko):note(show?u.say:u.hint||'천천히 한 번 더 들어 보자.')):'';
 const header=head(title,tag)+meter;
 const main=(u.notice?'<p role="status" class="learn-notice">'+esc(u.notice)+'</p>':'')+
    h((u.art?u.art+' ':'')+u.en,'en')+(read?note(u.source):note(u.ko))+clue;
 if(read)return wrap(header+main+row(replay+b('continuous','쭉 읽기')+(u.help?'':b('hint',help,'plain')))+
  row((g.done>1?b('back','이전 쪽'):b('shelf','책장'))+b('forward',g.done===g.total?'이야기 퀴즈':'다음 쪽  ›','go')));
 if(k==='care')return wrap(header+main+row(b('leave','대화로')+btn('home','오늘은 여기까지','learn-button go')));
 if(feedback)return wrap(header+main+(u.followUp?'<div class="talk-question" lang="en">'+esc(u.followUp)+'</div>'+(gloss?note(gloss):''):'')+samples+row(replay+b('talk','이어서 이야기하기','go')+b(k==='scene'?'scene':u.mode==='read'?'shelf':u.mode,k==='scene'?'다음 역할놀이':u.mode==='read'?'다른 책':'하나 더'))+
   '<div class="learn-input">'+answerForm+(loggedIn?voiceButton():'')+'</div>');
 const choices=(u.choices||[]).map((x,i)=>btn('reply:'+i,esc(x),'learn-choice'+(/[^\x00-\x7F]/u.test(x)?' picture':''))).join('');
 const showForm=!choices||active||loggedIn||!test;
 const support=showForm?'<div class="learn-input">'+answerForm+(loggedIn?voiceButton():note('소리 내어 말해 보고, 글로 써 봐. 실시간 음성은 보호자 로그인 후 체험할 수 있어.'))+'</div>':'';
 return wrap(header+'<div class="learn-split"><div>'+main+
  row(replay+(k==='check'?b('back','책 보기'):!u.help&&(!test||show)?b('hint',help,'plain'):'')+b('skip','건너뛰기','plain'))+
  (show?note('글로 보면 도움을 받은 문제로 기록해요.'):'')+
  '</div><div>'+(choices?'<div class="learn-picks">'+choices+'</div>':'')+samples+support+'</div></div>');
}

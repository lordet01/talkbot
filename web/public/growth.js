import {pictureArt} from './picture-art.js';
import {pictureWords} from './worksheet.js';
// Growth is scoped to the current learner. Dates are server-supplied
// Korean calendar days; rendering them in UTC avoids moving a stamp abroad.
const bands=['4-5','6-7','8-9','10-12'];
const bandName=band=>bands.includes(band)?band.replace('-','~')+'세':'';
const n=x=>Number.isSafeInteger(x)&&x>0?x:0;
const pct=(a,b)=>b?Math.min(100,Math.round(100*n(a)/b)):0;
const weekday=date=>'일월화수목금토'[new Date(date).getUTCDay()];
const dateName=date=>Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일';
const mark=(path,extra='')=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" '+extra+'>'+path+'</svg>';
const flame=`<svg class="growth-fire" viewBox="0 0 72 82" aria-hidden="true">
 <path fill="#fe7533" d="M35 2C35 18 14 21 12 42Q8 39 8 33C-6 51 4 79 34 80c22 1 37-14 36-34q-1-12-12-21 1 10-6 14C57 21 45 8 35 2Z"/>
 <path fill="#ffae26" d="M34 13C33 24 16 28 15 49l-6-5C3 63 20 77 35 76c20 0 33-14 29-33l-5-8q-1 7-13 13c6-16-1-27-12-35Z"/>
 <path fill="#ffde62" d="M35 32C35 41 16 46 18 60c1 11 10 16 19 16 11 0 19-8 19-17q0-5-5-12-2 6-6 7 2-12-10-22Z"/>
 <path d="M20 37q2-6 7-9" fill="none" stroke="#fff6ae" stroke-width="4" stroke-linecap="round"/>
 <g fill="#492d20"><ellipse cx="25" cy="53" rx="3.2" ry="4.6"/><ellipse cx="47" cy="53" rx="3.2" ry="4.6"/></g>
 <path d="M31 58q5 7 10 0" fill="none" stroke="#492d20" stroke-linecap="round" stroke-width="2.8"/>
 <g fill="#ff9866"><ellipse cx="18" cy="60" rx="5" ry="3"/><ellipse cx="54" cy="60" rx="5" ry="3"/></g>
</svg>`;
const star=`<svg viewBox="0 0 48 48" class="growth-star" aria-hidden="true">
 <path d="M20 6Q24-1 28 6l5 10 10 2q7 1 2 7l-8 8 1 10q0 5-5 3l-9-5-10 5q-5 2-4-4l1-10-8-7q-5-6 2-7l10-2Z" fill="var(--star-edge)"/>
 <path d="M21 5Q24 0 27 5l5 10q0 1 3 1l8 1q5 1 1 5l-9 9 1 10q1 4-3 2l-9-5-10 5q-4 2-3-3l2-10-9-8q-4-4 1-5l9-1q2 0 3-3Z" fill="var(--star-fill)"/>
 <path d="M21 15l2-4M9 21l6-1" fill="none" stroke="#fff" stroke-opacity=".68" stroke-linecap="round" stroke-width="3"/>
</svg>`;
const check=mark('<path d="m5 12 5 5 9-10" stroke-width="3.4"/>');
const calendar=mark('<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4m8-4v4M8 14h.2m3.8 0h.2m3.8 0h.2M8 17h.2m3.8 0h.2"/>');
const gear=mark('<path d="M4 7h6m4 0h6M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2.6"/><circle cx="16" cy="17" r="2.6"/>');
const crown=mark('<path d="m3 6 5 5 4-7 4 7 5-5-2 11H5ZM6 20h12" fill="#ffda73" stroke="#bf781b"/>');
const people=mark('<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a4 4 0 0 1 0 7m2 2q4 1 4 6"/>');
const close=mark('<path d="m6 6 12 12M18 6 6 18" stroke-width="2.6"/>');
const book=mark('<path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v15"/>');
const speech=mark('<path d="M3 10c0-10 18-10 18 0v3c0 7-10 6-11 6l-5 3v-5q-2-1-2-4Z"/><path d="M8 11h.3m3.6 0h.3m3.6 0h.3" stroke-width="2.8"/>');

export function growthBadge(badge,btn){
 const count=n(badge?.streak);
 const title='나의 성장'+(badge?' · '+count+'일 연속 출석 · 오늘 별 '+Math.min(badge.goal,badge.count)+'개':'');
 return btn('growth',flame+'<span>'+(count?count+'일':'성장')+'</span>','growth-badge',
  'aria-label="'+title+'" title="'+title+'" aria-haspopup="dialog"');
}
export function growthIntent(value){
 const t=value.toLowerCase().replace(/[\s?,.!~’'。！？]/g,'').replace(/^토키야/,'');
 if(/^(?:내|나의)?(?:성장기록|출석부|출석기록|학습기록|학습진도|성장)(?:보여줘|열어줘|보기)$/.test(t))return 'open';
 if(/^(?:오늘)?(?:내가|나)?(?:오늘)?(?:별몇개(?:야|모았어|받았어)?|몇일연속(?:이야)?|며칠연속(?:이야|출석했어)?|출석했어|출석했나|얼마나공부했어)$|^howmanystarsdoihave$/.test(t))return /연속|출석/.test(t)?'attendance':'ask';
}
export function spokenGrowth({count,goal,streak},intent){
 if(intent==='attendance'){
  if(!count)return (streak?'어제까지 '+streak+'일 연속으로 만났어! ':'')+'한마디 대답하면 오늘도 출석이야.';
  return streak>1?'오늘로 '+streak+'일 연속 출석이야!':'오늘도 출석했어!';
 }
 if(!count)return '오늘은 아직 별을 모으기 전이야. 우리 한마디 해 볼까?';
 const words=['','한','두','세','네','다섯'];
 const have=words[Math.min(count,goal)]||String(goal);
 return '오늘은 별 '+have+' 개를 모았어! '+(count>=goal?'오늘 목표를 다 채웠어!':streak>1?streak+'일 연속으로 만났네!':'한 번 더 같이 말해 볼까?');
}
function stamp({date,count},goal,today){
 const active=count>0,full=count>=goal;
 const label=dateName(date)+' '+weekday(date)+'요일, '+(active?count+'번 참여':'출석 기록 없음');
 return '<div class="growth-stamp'+(active?' active':'')+(today?' today':'')+'" aria-label="'+label+'" title="'+label+'" role="img">'+
  '<small>'+(today?'오늘':weekday(date))+'</small><span>'+(full?star:active?check:'')+'</span></div>';
}
function attendance(d,btn,expanded,selected){
 const days=d.days.slice(-7);
 const picked=d.days.find(day=>day.date===selected)||days[6];
 const title=d.streak?'<em>'+n(d.streak)+'일</em> 연속 출석':d.totalDays?'오늘도 만나 볼까?':'첫 출석을 해 볼까?';
 const history=expanded?`<div class="growth-month" id="growth-month">
  <div class="growth-range">${dateName(d.days[0].date)} ~ ${dateName(d.today)}</div>
  <div class="growth-grid" aria-label="최근 35일 출석 달력">
   ${days.map(day=>'<small>'+weekday(day.date)+'</small>').join('')}
   ${d.days.map(day=>btn('growth-date:'+day.date,Number(day.date.slice(8)),
    day.count>=d.goal?'full':day.count?'active':'','aria-pressed="'+(picked===day)+'" aria-label="'+dateName(day.date)+' '+day.count+'번 참여"')).join('')}
  </div>
  <div class="growth-selected" role="status">${dateName(picked.date)} · ${picked.count?'별 '+Math.min(d.goal,picked.count)+'개 · '+n(picked.count)+'번 참여':'출석 기록 없음'}</div>
 </div>`:'';
 return `<section class="growth-attendance">
  <div class="growth-hero">
   <div class="growth-mascot">${flame}</div>
   <div><h3 class="growth-streak">${title}</h3>
    <div class="growth-best">${crown} 최고 ${n(d.best)}일 <i></i> 총 ${n(d.totalDays)}일</div>
   </div>
   ${btn('growth-calendar',calendar,'growth-calendar','aria-label="최근 35일 출석 달력" aria-expanded="'+expanded+'"')}
  </div>
  ${expanded?history:'<div class="growth-days">'+days.map(day=>stamp(day,d.goal,day.date===d.today)).join('')+'</div>'}
 </section>`;
}
function goalCard(d){
 const count=n(d.days[d.days.length-1].count),earned=Math.min(count,d.goal);
 const message=count===0?'한마디 대답하면 오늘도 출석!':count<d.goal?'앞으로 '+(d.goal-count)+'번 더 대답하면 돼!':'오늘의 별을 모두 모았어!';
 return `<section class="growth-goal">
  <div class="growth-row"><h3>오늘의 별</h3><strong>${earned} <small>/ ${d.goal}개</small></strong></div>
  <div class="growth-stars" aria-hidden="true">${Array.from({length:d.goal},(_,i)=>'<span class="'+(i<earned?'lit':'')+'">'+star+'</span>').join('')}</div>
  <p>${message}</p>
 </section>`;
}
function meter(name,number,caption,color){
 return `<div class="growth-measure" style="--fill:${color}">
  <div class="growth-row"><span>${name}</span><b>${caption}</b></div>
  <div class="growth-bar" role="progressbar" aria-label="${name}" aria-valuenow="${number}" aria-valuemin="0" aria-valuemax="100"><div style="width:${number}%"></div></div>
 </div>`;
}
function courseCard(d,esc){
 const c=d.course;
 return `<section class="growth-course">
  <div class="growth-row"><h3>${book}학습 진도</h3>${c.level!=null?'<span class="growth-level">Lv. '+n(c.level)+' · '+esc(c.stage)+'</span>':''}</div>
  ${meter('읽은 영어책',pct(c.books,c.booksTotal),'<small>'+n(c.books)+' / '+n(c.booksTotal)+'권</small> '+pct(c.books,c.booksTotal)+'%','#1d9b7e')}
  ${meter('낱말·파닉스 카드',pct(c.words,c.wordsTotal),'<small>'+n(c.words)+' / '+n(c.wordsTotal)+'장</small> '+pct(c.words,c.wordsTotal)+'%','#7099df')}
  <div class="growth-stats">
   <span>${speech}영어 대화 <b>${n(d.counts.talk)}번</b></span>
   <span>역할놀이 완료 <b>${n(c.scenes)}회</b></span>
  </div>
 </section>`;
}
function peerCard(d,btn,edit,metric='week'){
 const {state,band}=d.peer;
 const labels={week:'7일 목표',books:'영어책',words:'낱말·파닉스'};
 const compare=state==='ready'&&d.comparison;
 if(!compare||!Object.keys(labels).includes(metric))metric='week';
 const average=metric==='week'?d.peer.average:d.comparison[metric];
 const mine=metric==='week'?pct(d.weekPoints,d.goal*7):pct(d.course[metric],d.course[metric+'Total']);
 const options=compare?'<div class="growth-metrics" role="group" aria-label="또래 비교 항목">'+
  Object.entries(labels).map(([k,name])=>btn('peer-metric:'+k,name,'','aria-pressed="'+(metric===k)+'"')).join('')+'</div>':
  '<p class="growth-caption">최근 7일 목표 달성률 · 하루 최대 '+n(d.goal)+'개</p>';
 const header=`<div class="growth-row"><h3>${people}또래와 나</h3>${edit?'':btn('peer-edit',gear+'보호자 설정','peer-edit')}</div>`;
 const myBar=meter('나',mine,mine+'%','#1d9b7e');
 const note=state==='ready'?meter(bandName(band)+' 평균',n(average),'약 '+n(average)+'%','#9481d6'):
  '<p class="peer-note">'+(state==='waiting'?bandName(band)+' 또래의 참여를 기다리고 있어요. 다른 계정이 10개 이상 참여하면 평균을 보여 드려요.':'보호자 설정에서 연령대를 선택하고 참여하면 또래 평균을 볼 수 있어요.')+'</p>';
 const form=`<fieldset><legend>보호자가 연령대를 선택해 주세요.</legend>
   <div class="growth-bands">${bands.map(v=>'<label><input type="radio" name="peer-band" value="'+v+'"'+(band===v?' checked':'')+'><span>'+bandName(v)+'</span></label>').join('')}</div>
   <p>같은 연령대의 다른 계정 10개 이상이 참여할 때만 평균을 공개해요. 참여 후 모은 별과 현재까지의 책·카드 진도를 평균에 반영해요. 같은 계정의 형제자매는 비교에서 제외해요. 별명과 생일은 비교에 쓰지 않아요.</p>
   <label class="growth-agree"><input type="checkbox" name="peer-consent"><span>보호자로서 연령대 저장과 학습량 통계 참여에 동의해요.</span></label>
   <div class="growth-form-buttons">${btn('peer-cancel','취소','growth-secondary')}${btn('peer-save',band?'변경하기':'참여하기','growth-primary','disabled')}</div>
   ${band?btn('peer-off','참여 중단하고 연령대 삭제','growth-off'):''}
  </fieldset>`;
 return `<section class="peer-card" data-state="${state}">
  ${header}
  ${edit?form:options+myBar+note}
  <p class="growth-warning" role="status" hidden></p>
 </section>`;
}
const weeklyLabels={basket:'소풍 바구니',toy:'장난감 여행',animal:'동물 소리',clothes:'비 오는 날',color:'색깔 배달',hide:'숨바꼭질',story:'한 쪽 이야기',sound:'소리 탐험',shop:'토키의 가게',feelings:'표정 놀이',home:'집 안 탐험',review:'낱말 복습'};
const interestLabels={food:'음식',vehicles:'탈것',animals:'동물',outside:'바깥놀이',colors:'색깔',feelings:'표정'};
const weeklyTips={food:'식사할 때 사과를 가리키며 “apple”을 같이 말해 보세요.',vehicles:'밖에서 기차나 차를 보고 영어 이름을 같이 말해 보세요.',animals:'동물 그림을 보며 “dog” 또는 “cat”을 같이 말해 보세요.',outside:'산책하면서 나무를 보고 “tree”를 같이 말해 보세요.',colors:'주변에서 파란 물건을 찾아 “blue”를 같이 말해 보세요.',feelings:'함께 웃으며 “happy”라고 말해 보세요.'};
const plain=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function weeklyCard(w){
 if(!w)return '';
 const items=(w.activities||[]).filter(x=>weeklyLabels[x.game]).map(x=>weeklyLabels[x.game]+' '+n(x.count)+'회').join(' · ');
 return '<section class="weekly-card"><div class="growth-row"><h3>보호자 주간 요약</h3><span>최근 7일</span></div>'+
  '<div class="weekly-counters"><div><strong>'+n(w.days)+'일</strong><small>참여</small></div><div><strong>'+n(w.talk)+'회</strong><small>영어 대화</small></div><div><strong>'+n(w.games)+'회</strong><small>소풍 놀이</small></div><div><strong>'+n(w.pieces)+'개</strong><small>소풍 조각</small></div></div>'+
  (w.word||w.book||w.test?'<p>낱말·파닉스 '+n(w.word)+'회 · 독서 내용 확인 '+n(w.book)+'회 · 진단 '+n(w.test)+'회</p>':'')+
  (items?'<p>함께 한 놀이 · '+items+'</p>':'<p>이번 주 소풍 놀이 기록이 아직 없어요.</p>')+
  (w.games?'<p>끝까지 해 본 놀이 '+n(w.finished||0)+'회 · 도움을 받은 놀이 '+n(w.assisted||0)+'회</p>':'')+
  (w.words?.length?'<p>놀이에서 만난 말 · '+w.words.map(plain).join(', ')+'</p>':'')+
  (w.examples?.length?'<p>아이가 말한 표현 <small>음성 인식 기록</small></p>'+w.examples.map(x=>'<p lang="en">“'+plain(x)+'”</p>').join(''):'')+
  (w.interest&&interestLabels[w.interest]?'<p>관심 주제 · '+interestLabels[w.interest]+'</p>':'')+
  '<p class="weekly-tip">집에서 함께 · '+(weeklyTips[w.interest]||'그림책에서 좋아하는 것을 가리키며 영어로 함께 말해 보세요.')+'</p>'+
  '<small>한국 시간 기준이에요. 횟수는 참여 기록이며 영어 실력 점수는 아니에요.</small></section>';
}
// Draw only the learner's collected words. The family can look back at
// an example without a new call, pronunciation grade or network request.
function album(words,selected,btn,esc){
 const cards=(words||[]).map(key=>pictureWords.find(x=>x.word===key)).filter(Boolean);
 if(!cards.length)return '';
 const focus=cards.find(c=>c.word===selected)||cards[0];
 const all=cards.map(c=>btn('growth-sticker:'+c.word,pictureArt(c.word),'album-stamp',
  'aria-pressed="'+(c===focus)+'" aria-label="'+esc(c.ko+' · '+c.word)+'"')).join('');
 return '<section class="picture-album"><h3>내 그림 스티커 <small>'+cards.length+'개</small></h3>'+
  '<div class="album-word" role="status">'+pictureArt(focus.word)+
   '<div><b lang="en">'+esc(focus.word)+'</b> <strong>'+esc(focus.ko)+'</strong>'+
   '<p lang="en">'+esc(focus.example)+'</p><span>'+esc(focus.meaning)+'</span></div></div>'+
  (cards.length>1?'<div class="album-rail" aria-label="스티커 고르기">'+all+'</div>':'')+
  '</section>';
}
export function growthView({data:d,stickers,chosen,guest,failed,child,expanded=false,selected,edit=false,metric},btn,esc){
 const head=`<header class="growth-head"><img src="/icon-180.png" width="38" height="38" alt=""><h2 id="dialog-title">${child?esc(child)+'의 성장':'나의 성장'}</h2>
  ${d?'<small>'+dateName(d.today)+' 기준</small>':''}
  ${btn('close',close,'growth-close','aria-label="닫기"')}</header>`;
 let body;
 if(guest)body=`<div class="growth-guest">${flame}<h3>하루 한마디, 별을 모아 봐!</h3><p>보호자가 Google로 로그인하면<br>학습 진도와 연속 출석을 이어갈 수 있어요.</p>
  ${btn('account','보호자 계정으로 로그인','growth-primary')}</div>`;
 else if(failed)body='<div class="growth-guest"><p>성장 기록을 불러오지 못했어요.</p>'+btn('growth-retry','다시 불러오기','growth-primary')+'</div>';
 else if(!d)body='<p role="status" class="growth-loading">성장 기록을 불러오고 있어요…</p>';
 else body=`<div class="growth-body">
  ${attendance(d,btn,expanded,selected)}
  ${goalCard(d)}
  ${album(stickers,chosen,btn,esc)}
  ${courseCard(d,esc)}
  ${weeklyCard(d.weekly)}
  ${peerCard(d,btn,edit,metric)}
 </div>
 <details class="growth-info"><summary>별과 출석은 어떻게 기록하나요?</summary>
  <p>한국 시간으로 하루에 한 번 직접 답하면 출석해요. 영어 대화와 문제에 참여할 때마다 별을 하나씩, 하루 최대 ${d.goal}개까지 모아요. 힌트 듣기와 건너뛰기는 별에 포함되지 않아요.</p>
  <p>읽은 책과 낱말·파닉스 카드는 같은 자료를 한 번만 세요. 확인 문제를 건너뛴 자료도 포함돼요. 출석과 영어 대화는 성장 기록을 시작한 날부터 세요.</p>
  <p>최근 7일간 모은 별을 ${d.goal*7}개로 나눈 값이 목표 달성률이에요. 또래 평균에는 참여 설정 후 최근 7일 안에 별을 모은 같은 연령대의 다른 계정만 포함해요. 같은 계정에서 여러 아이가 참여하면 그 집의 평균을 한 번만 반영해요. 평균은 5%포인트 단위로 반올림해요. 보호자 설정에서 언제든 참여를 중단할 수 있어요.</p>
 </details>`;
 return '<div class="growth-view">'+head+body+'</div>';
}

// A result may arrive after closing the sheet or signing into a different
// account on another tab. It must never populate the next user's view.
export function makeGrowth({api,profile,dialog,btn,esc,expired,updateBadge}){
 let state=null;
 const selected=()=>dialog.querySelector('input[name="peer-band"]:checked')?.value;
 const consented=()=>dialog.querySelector('input[name="peer-consent"]')?.checked;
 const render=()=>growthView({...state,stickers:profile()?.picnic?.stickers},btn,esc);
 function draw(){
  const previous=dialog.contains(document.activeElement)?document.activeElement.dataset.do:null;
  const scroll=dialog.scrollTop,details=dialog.querySelector('details')?.open;
  dialog.innerHTML=render();
  if(details&&dialog.querySelector('details'))dialog.querySelector('details').open=true;
  dialog.scrollTop=scroll;
  if(previous)dialog.querySelector('[data-do="'+previous+'"]')?.focus({preventScroll:true});
 }
 async function load(band){
  const owner=profile(),view=state;
  if(!view||!owner?.loggedIn||view.saving)return;
  const change=band!==undefined,token=++view.request;
  if(change){
   view.saving=true;
   dialog.querySelector('fieldset').disabled=true;
  }
  try{
   const data=await api(change?'growth/peers':'growth',{tag:owner.historyTag,band,consent:band?true:undefined});
   if(view!==state||owner!==profile()||token!==view.request)return;
   view.data=data;view.failed=false;
   if(change){view.edit=false;view.metric='week'}
   const {today,goal,streak,days}=data;
   updateBadge({today,goal,streak,count:days[days.length-1].count},false);
   draw();
   if(change)dialog.querySelector('.peer-edit')?.focus({preventScroll:true});
  }catch(e){
   if(view!==state||owner!==profile()||token!==view.request)return;
   if(['SESSION','LOGIN'].includes(e.message)){expired();return}
   if(change){
    const form=dialog.querySelector('fieldset'),warning=dialog.querySelector('.growth-warning');
    if(form)form.disabled=false;
    if(warning){
     warning.textContent=e.message==='SLOW_DOWN'?'잠시 뒤에 다시 바꿀 수 있어요.':'저장 상태를 확인하지 못했어요. 다시 열어 확인해 주세요.';
     warning.hidden=false;warning.scrollIntoView({block:'nearest'});
    }
   }else{view.failed=true;draw()}
  }finally{view.saving=false}
 }
 dialog.addEventListener('change',e=>{
  if(!state?.edit||!e.target.closest('.peer-card'))return;
  dialog.querySelector('[data-do="peer-save"]').disabled=!consented()||!selected();
 });
 function action(name,value){
  if(!state||state.saving)return;
  if(name==='growth-retry')return load();
  if(!state.data)return;
  if(name==='growth-sticker'){
   const words=profile()?.picnic?.stickers,host=dialog.querySelector('.picture-album');
   if(!host||!words?.includes(value))return;
   state.chosen=value;
   const el=host.querySelector('.album-rail');
   const top=el.scrollTop;
   host.outerHTML=album(words,value,btn,esc);
   const rail=dialog.querySelector('.album-rail');
   rail.scrollTop=top;
   rail.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   return;
  }
  if(name==='growth-calendar'||name==='growth-date'){
   if(name==='growth-calendar')state.expanded=!state.expanded;
   else state.selected=value;
   const host=dialog.querySelector('.growth-attendance');
   host.outerHTML=attendance(state.data,btn,state.expanded,state.selected);
   dialog.querySelector('[data-do="'+(value?'growth-date:'+value:'growth-calendar')+'"]')?.focus({preventScroll:true});
   return;
  }
  if(name==='peer-save'){
   if(state.edit&&consented()&&bands.includes(selected()))return load(selected());
   return;
  }
  if(name==='peer-off'){
   if(state.edit)return load(null);
   return;
  }
  if(name==='peer-metric')state.metric=value;
  state.edit=name==='peer-edit';
  const host=dialog.querySelector('.peer-card');
  host.outerHTML=peerCard(state.data,btn,state.edit,state.metric);
  const card=dialog.querySelector('.peer-card');
  card.scrollIntoView({block:'nearest'});
  const focus=name==='peer-metric'?card.querySelector('button[aria-pressed="true"]'):
   card.querySelector('input:checked')||card.querySelector('input,.peer-edit');
  focus?.focus({preventScroll:true});
 }
 return {
  init(){
   const account=profile(),child=account?.profiles?.find(p=>p.id===account.activeProfile);
   state={guest:!account?.loggedIn,child:child?.name,request:0,expanded:false};
  },
  render,action,load,
  refresh(){if(state&&!state.edit)return load()},
  close(){state=null}
 };
}

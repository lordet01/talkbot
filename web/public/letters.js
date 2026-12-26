const kstToday=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
export function letterCard(name,btn,esc){
 const today=kstToday();
 return '<section class="letter-card"><div class="letter-owner"><span aria-hidden="true">✉</span><div><strong>'+esc(name)+'의 하루</strong><small>보호자에게 드리는 편지</small></div></div>'+
  '<div class="letter-picker">'+btn('letter-prev','이전 날','letter-nav','aria-label="이전 날짜"')+
  '<input type="date" id="letter-date" aria-label="편지 날짜" min="2000-01-01" max="'+today+'" value="'+today+'">'+
  btn('letter-next','다음 날','letter-nav','aria-label="다음 날짜"')+'</div>'+
  '<div class="letter-paper" aria-live="polite" aria-atomic="true"></div>'+
  '<p class="letter-foot">영어 대화에서 아이가 말이나 글로 답하고 토키가 응답하면 1회로 세요. 한국 시간으로 자정부터 하루씩 집계해요.</p></section>';
}
function showProgress(paper,{isToday,talk,minimumTalks}){
 const heading=document.createElement('strong');
 heading.className='letter-count';
 heading.textContent=isToday?'오늘의 영어 대화':'이날의 영어 대화';
 const count=document.createElement('span');
 count.textContent=talk+' / '+minimumTalks+'회';
 heading.append(count);
 const bar=document.createElement('progress');
 bar.setAttribute('aria-label','하루 편지에 필요한 영어 대화 횟수');
 bar.max=minimumTalks;
 bar.value=talk;
 const message=document.createElement('p');
 message.textContent=isToday?
  '토키와 대화를 '+(minimumTalks-talk)+'번'+(talk?' 더':'')+' 주고받으면 오늘의 편지가 열려요.':
  '이날은 영어 대화가 '+minimumTalks+'회 미만이라 편지를 작성하지 않았어요.';
 paper.append(heading,bar,message);
}
export function mountLetter({root,owner,current,api,expired}){
 const date=root.querySelector('#letter-date'),paper=root.querySelector('.letter-paper');
 const prev=root.querySelector('[data-do=letter-prev]'),next=root.querySelector('[data-do=letter-next]');
 const valid=()=>root.isConnected&&current()===owner;
 let serial=0;
 function updateButtons(){
  prev.disabled=!date.value||date.value<=date.min;
  next.disabled=!date.value||date.value>=date.max;
 }
 async function load(){
  const token=++serial,selected=date.value;
  updateButtons();paper.replaceChildren();
  const loading=document.createElement('p');paper.append(loading);
  if(!selected){loading.textContent='편지 날짜를 선택해 주세요.';return}
  loading.textContent='대화 기록을 확인하고 있어요.';
  try{
   const result=await api('letter',{date:selected,tag:owner.historyTag});
   if(!valid()||token!==serial||date.value!==selected)return;
   paper.replaceChildren();
   if(!result.ready)return showProgress(paper,result);
   for(const paragraph of result.text.split(/\n\n/)){
    const p=document.createElement('p');p.textContent=paragraph;paper.append(p);
   }
  }catch(e){
   if(!valid()||token!==serial)return;
   if(['SESSION','LOGIN'].includes(e.message))return expired();
   loading.textContent=e.message==='DATE'?'오늘까지의 날짜를 선택해 주세요.':'편지를 불러오지 못했어요. 다시 선택해 주세요.';
  }
 }
 root.addEventListener('change',e=>{if(e.target===date)load()});
 function action(name){
  const d=Date.parse(date.value+'T00:00:00Z');
  if(!Number.isFinite(d))return;
  const offset=name==='letter-prev'?-1:1;
  const selected=new Date(d+offset*86400000).toISOString().slice(0,10);
  if(selected<date.min||selected>date.max)return;
  date.value=selected;load();
 }
 load();
 return action;
}

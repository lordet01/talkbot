const kstToday=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
export function letterCard(name,btn,esc){
 const today=kstToday();
 return '<section class="letter-card"><div class="letter-owner"><span aria-hidden="true">✉</span><div><strong>'+esc(name)+'에게 온 편지</strong><small>보호자에게 드리는 하루 기록</small></div></div>'+
  '<div class="letter-picker">'+btn('letter-prev','이전 날','letter-nav','aria-label="이전 날짜"')+
  '<input type="date" id="letter-date" aria-label="편지 날짜" min="2000-01-01" max="'+today+'" value="'+today+'">'+
  btn('letter-next','다음 날','letter-nav','aria-label="다음 날짜"')+'</div>'+
  '<div class="letter-paper" aria-live="polite"><p>편지를 준비하고 있어요.</p></div>'+
  '<p class="letter-foot">한국 시간 기준으로 기록을 확인해 작성한 자동 편지예요. 자세한 대화는 대화 기록에서 확인할 수 있어요.</p></section>';
}
export function mountLetter({root,owner,current,api,expired}){
 const date=root.querySelector('#letter-date'),paper=root.querySelector('.letter-paper');
 const prev=root.querySelector('[data-do=letter-prev]'),next=root.querySelector('[data-do=letter-next]');
 const valid=()=>root.isConnected&&current()===owner;
 let serial=0;
 function updateButtons(){
  prev.disabled=date.value<=date.min;
  next.disabled=date.value>=date.max;
 }
 async function load(){
  const token=++serial,selected=date.value;
  if(!selected)return;
  updateButtons();paper.replaceChildren();
  const loading=document.createElement('p');loading.textContent='편지를 준비하고 있어요.';paper.append(loading);
  try{
   const result=await api('letter',{date:selected,tag:owner.historyTag});
   if(!valid()||token!==serial||date.value!==selected)return;
   paper.replaceChildren();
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

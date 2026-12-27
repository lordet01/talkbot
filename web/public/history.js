import {safetyRisk} from './safety.js';

const channels={text:'글',voice:'음성',quiz:'퀴즈'};
const clock=time=>new Date(time).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false});
const day=time=>new Date(time).toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'});
const safe=value=>safetyRisk(value.normalize('NFKC'))?'[민감한 내용 생략]':value.slice(0,600);
const speaker=(m,names)=>m.role==='user'?'나':names[m.buddy][1];
const quote=value=>{
 const s=String(value);
 return '"'+(/^[\s\u0000-\u001f]*[=+@\-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
};
export function formatHistory(record,names,langs,format){
 if(format==='csv'){
  const rows=[['시간(UTC)','화자','학습 언어','구분','대화','한국어 뜻']];
  for(const m of record.rows)rows.push([new Date(m.time).toISOString(),speaker(m,names),langs[m.lang][2],channels[m.kind],m.text,m.ko]);
  return rows.map(row=>row.map(quote).join(',')).join('\r\n');
 }
 const lines=['토키데이 · 대화 기록',day(record.started)+' '+clock(record.started),''];
 for(const m of record.rows){
  lines.push(clock(m.time)+'  '+speaker(m,names)+' · '+langs[m.lang][2]+' · '+channels[m.kind],m.text);
  if(m.ko)lines.push('뜻  '+m.ko);
  lines.push('');
 }
 return lines.join('\r\n');
}

export function makeHistory({api,profile,state,names,langs,esc,btn,icon,toast,login,expired}){
 const left=document.querySelector('.left');
 const panel=document.createElement('section');
 panel.id='history';panel.hidden=true;panel.setAttribute('aria-label','대화 기록');
 left.append(panel);
 let live=null,past=null,mode='now',list=[],more=false,confirm=false,version=0,loading=false;
 let pinned=true;
 const atEnd=node=>node.scrollHeight-node.clientHeight-node.scrollTop<45;
 function keepLatestVisible(){
  const box=panel.querySelector('.log-body');
  if(box&&mode==='now'&&pinned)box.scrollTop=box.scrollHeight;
 }
 if(window.ResizeObserver)new ResizeObserver(keepLatestVisible).observe(panel);
 else window.addEventListener('resize',keepLatestVisible);
 const active=()=>mode==='now'?live:past;
 function call(op,data={}){
  return api('history/'+op,{...data,tag:profile()?.historyTag});
 }
 function toggle(open){
  panel.hidden=!open;
  left.classList.toggle('show-history',open);
  left.setAttribute('aria-label',open?'대화 기록':'이야기 친구');
  document.querySelector('[data-do="history"]')?.setAttribute('aria-expanded',String(open));
  if(!open){
   version++;past=null;list=[];confirm=loading=false;mode='now';panel.replaceChildren();
  }else if(live){mode='now';render(true)}
  else showList();
 }
 function status(){
  if(!profile()?.loggedIn)return '이번 대화만 표시';
  if(!profile().historyEnabled)return '저장 꺼짐';
  if(live?.removed)return '저장 종료';
  if(live?.failed)return '저장 지연';
  if(live?.saving)return '저장 중';
  return live?.sent?'저장됨':'저장 켜짐';
 }
 function updateStatus(){
  const node=panel.querySelector('.log-status');
  const account=profile(),child=account?.profiles?.find(p=>p.id===account.activeProfile);
  if(node)node.textContent=(child?child.name+' · ':'')+status();
 }
 function canSave(rec){
  return rec&&rec===live&&!rec.removed&&rec.participated&&profile()?.historyEnabled&&rec.tag===profile().historyTag;
 }
 function flush(rec=live){
  if(!canSave(rec))return;
  if(rec.saving)return rec.saving;
  if(rec.sent===rec.rows.length)return;
  clearTimeout(rec.retry);
  rec.saving=(async()=>{
   while(rec===live&&!rec.removed&&profile()?.historyEnabled&&rec.sent<rec.rows.length){
    const rows=rec.rows.slice(rec.sent,rec.sent+8);
    rec.inFlight=rows.length;
    await call('append',{id:rec.id,rows});
    rec.sent+=rows.length;rec.failed=false;rec.attempt=0;
   }
  })().catch(err=>{
   if(rec!==live)return;
   if(err.message==='DISABLED'){profile().historyEnabled=false;render()}
   else if(err.message==='MISSING'){rec.removed=true;render()}
   else if(err.message==='SESSION'||err.message==='LOGIN')expired();
   else{
    if(!rec.failed)toast('기록 저장이 지연돼요. 대화 기록에서 다시 시도해 주세요.');
    rec.failed=true;render();
    if(!['RESTART','MESSAGE','BATCH'].includes(err.message)){
     const delay=Math.min(30000,1000*2**Math.min(5,rec.attempt++));
     rec.retry=setTimeout(()=>flush(rec),delay);
    }
   }
  }).finally(()=>{rec.saving=null;updateStatus()});
  updateStatus();return rec.saving;
 }
 window.addEventListener('online',()=>flush());
 function onHide(){
  if(!canSave(live))return;
  if(!live.saving)return flush();
  // A pending fetch might have a newer tail behind it when the browser freezes.
  // Resend the small overlap with identical sequence numbers. INSERT is idempotent.
  if(live.sent+live.inFlight<live.rows.length){
   const pending=live.rows.slice(live.sent,live.sent+16);
   call('append',{id:live.id,rows:pending}).catch(()=>{});
  }
 }
 function add(role,text,kind='text',ko='',meta={}){
  if(!live||!text?.trim())return;
  const {lang,buddy}=state;
  if(role==='user')live.participated=true;
  const source=meta.source??(kind==='quiz'?'worksheet':kind==='voice'?(role==='user'?'transcript':'realtime'):role==='user'?'typed':'screen');
  live.rows.push({seq:live.rows.length+1,role,kind,lang,buddy,time:Date.now(),text:safe(text.trim()),ko:ko&&ko!==text?safe(ko):'',
   source,callNo:live.callNo||null,usedHint:meta.usedHint??null,responseMs:meta.responseMs??null});
  const box=panel.querySelector('.log-body');
  if(mode==='now'&&box){
   pinned=atEnd(box);
   box.insertAdjacentHTML('beforeend',line(live.rows[live.rows.length-1]));
   if(pinned)box.scrollTop=box.scrollHeight;
  }
  // Persistence runs off the audio path. Group synchronous quiz and reply events.
  const rec=live;
  queueMicrotask(()=>{if(rec===live)flush(rec)});
 }
 function line(m){
  const mine=m.role==='user';
  return '<div class="log-line '+(mine?'mine':'theirs')+'"><div class="log-meta">'+
    esc(speaker(m,names))+(mine?'':' · '+langs[m.lang][2])+' · '+channels[m.kind]+' <time>'+clock(m.time)+'</time></div>'+
    '<div class="log-bubble"><span dir="auto">'+esc(m.text)+'</span>'+(m.ko?'<small>'+esc(m.ko)+'</small>':'')+'</div></div>';
 }
 function render(bottom=false){
  if(panel.hidden)return;
  const old=panel.querySelector('.log-body');
  const near=!old||atEnd(old);
  const scroll=old?.scrollTop||0;
  const rec=active(),user=profile(),archive=mode==='list',now=mode==='now';
  const child=user?.profiles?.find(p=>p.id===user.activeProfile);
  const title=archive?'지난 대화':now?'지금 대화':day(rec.started);
  const nav=(live&&!now?btn('log:now','지금 대화','log-link'):'')+
    (!archive&&user?.loggedIn?btn('log:list','지난 대화','log-link'):'');
  let body='',foot='',notice='';
  if(loading)body='<p class="log-empty">기록을 불러오는 중이에요.</p>';
  else if(archive){
   body=list.map(x=>btn('log:read:'+x.id,'<b>'+esc(x.preview)+'</b><small>'+day(x.started)+' '+clock(x.started)+' · '+x.count+'개 말풍선</small>','log-row')).join('')||
    '<p class="log-empty">저장한 대화가 여기에 모여요.</p>';
   if(more)body+=btn('log:more','더 보기','log-link');
  }else if(rec){
   body=rec.rows.map(line).join('');
   if(confirm)foot='<b>이 대화를 계정에서 지울까요?</b>'+btn('log:cancel','취소','log-link')+btn('log:remove','삭제','log-remove');
   else{
    foot=btn('log:txt','대화 내려받기','log-link');
    if(!now)foot+=btn('log:confirm','삭제','log-remove');
    if(now&&live.failed)foot+=btn('log:retry','저장 재시도','log-link');
   }
  }
  if(!user?.loggedIn)notice='<div class="log-note">로그인하면 새 대화가 시작돼요. 지금 기록은 먼저 내려받으세요.'+(user?.auth?btn('log:login','로그인','log-link'):'')+'</div>';
  else if((now||archive)&&!user.historyEnabled&&(archive||!live?.removed))notice='<div class="log-note">지금부터 대화 글과 음성 인식문을 이 프로필에 저장해요. 녹음은 남기지 않아요.'+(live?' 현재 대화도 포함해요.':'')+btn('log:on','저장 켜기','log-link')+'</div>';
  else if(archive&&user.historyEnabled)foot='<span>프로필에 저장 중</span>'+btn('log:off','저장 끄기','log-link');
  panel.innerHTML='<div class="log-top"><div><strong>'+title+'</strong>'+(now||child?'<small class="log-status">'+(child?esc(child.name)+(now?' · ':''):'')+(now?status():'')+'</small>':'')+'</div>'+nav+
   btn('log:close',icon('close'),'log-close','aria-label="기록 접기"')+'</div>'+notice+
   '<div class="log-body" tabindex="0" role="'+(now?'log':'region')+'" aria-label="'+title+'">'+body+'</div>'+
   (foot?'<div class="log-foot">'+foot+'</div>':'');
  const box=panel.querySelector('.log-body');
  box.scrollTop=bottom||now&&near?box.scrollHeight:scroll;
  if(now){
   pinned=atEnd(box);
   box.addEventListener('scroll',()=>{pinned=atEnd(box)},{passive:true});
  }
 }
 async function showList(append=false){
  const v=++version;
  if(!append){mode='list';past=null;confirm=false;loading=true;list=[];more=false;render()}
  try{
   await flush();
   if(v!==version)return;
   const result=await call('list',append?{before:list[list.length-1].number}:{});
   if(v!==version)return;
   profile().historyEnabled=result.enabled;
   list=list.concat(result.items.filter(x=>x.id!==live?.id));more=result.more;
   loading=false;render();
   if(!append)panel.querySelector('.log-body').scrollTop=0;
  }catch(e){if(v===version){loading=false;render();error(e)}}
 }
 function error(e){
  if(e.message==='SESSION'||e.message==='LOGIN'){expired();return}
  toast(e.message==='MISSING'?'이미 삭제된 대화예요.':'연결을 확인하고 다시 시도해 주세요.');
 }
 async function action(op,id){
  const rec=active();
  if(op==='close'){toggle(false);document.querySelector('[data-do="history"]')?.focus();return}
  if(op==='now'){version++;mode='now';loading=confirm=false;past=null;render(true);return}
  if(op==='list'||op==='more')return showList(op==='more');
  if(op==='login'){toggle(false);login();return}
  if(op==='retry'){await flush();render();return}
  if(op==='confirm'||op==='cancel'){confirm=op==='confirm';render();return}
  if(op==='txt'){
   if(!rec)return;
   const blob=new Blob(['\ufeff',formatHistory(rec,names,langs,op)],{type:'text/plain;charset=utf-8'});
   const link=document.createElement('a');
   link.href=URL.createObjectURL(blob);
   const d=new Date(rec.started);
   const child=profile()?.profiles?.find(p=>p.id===profile().activeProfile);
   link.download='토키데이-'+(child?child.name+'-':'')+[d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()].map(n=>String(n).padStart(2,'0')).join('-')+'.'+op;
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   return;
  }
  const v=++version;
  try{
   if(op==='read'){
    const result=await call('read',{id});
    if(v!==version)return;
    past=result;mode='read';confirm=false;render();panel.querySelector('.log-body').scrollTop=0;
   }else if(op==='remove'&&confirm&&past){
    await call('remove',{id:past.id});
    if(v===version){toast('대화를 삭제했어요.');await showList()}
   }else if(op==='on'||op==='off'){
    const user=profile();
    const result=await call('preference',{enabled:op==='on'});
    if(user!==profile())return;
    user.historyEnabled=result.enabled;
    if(result.enabled)await flush();
    if(user===profile()){render();toast(result.enabled?'이 프로필의 대화 저장을 켰어요.':'자동 저장을 껐어요. 이전 기록은 유지돼요.')}
   }
  }catch(e){if(v===version)error(e)}
 }
 panel.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const [,op,id]=button.dataset.do.split(':');
  e.stopPropagation();action(op,id).catch(error);
 });
 return {
  add,flush,onHide,
  connected(){if(live)live.callNo=++live.calls},
  disconnected(){if(live)live.callNo=null},
  refresh(){if(!panel.hidden)render()},
  async drain(){
   const rec=live;
   await flush(rec);
   return !rec?.failed||rec.removed||!profile()?.historyEnabled;
  },get open(){return !panel.hidden},
  archive(){
   if(panel.hidden)toggle(true);
   if(mode!=='list')showList();
   panel.querySelector('.log-close')?.focus({preventScroll:true});
  },
  toggle(){toggle(panel.hidden)},
  reset(){toggle(false);clearTimeout(live?.retry);live=null},
  begin(data){
   toggle(false);
   live={id:data.journal,started:data.started,rows:[],sent:0,tag:data.historyTag,calls:0,attempt:0};
   add('assistant',data.line.text,'text',data.line.ko);
  }
 };
}

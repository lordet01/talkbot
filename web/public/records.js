// All queries and downloads belong to the same profile and session that opened
// this sheet. Keep exported text out of URLs, storage and browser logs.
export function recordsCard(name,enabled,btn,esc){
 return '<section class="records-card">'+
  '<div class="records-owner"><div><b>'+esc(name)+'</b><small>이 프로필에만 적용</small></div>'+
  btn('records-opt',enabled?'저장 끄기':'저장 켜기','records-toggle')+'</div>'+
  '<p>켜면 현재 대화부터 글, 음성 인식문, 토키의 답변과 힌트 이용 여부를 서버에 저장해요. 녹음 파일은 남기지 않아요. 저장을 꺼도 이전 기록은 유지돼요.</p>'+
  '<div class="records-filter"><b>분석 기간</b><label><input type="checkbox" checked id="records-voice"> 음성만</label></div>'+
  '<div class="records-ranges">'+[['1','오늘'],['7','7일'],['30','30일'],['0','전체']].map(([n,label])=>btn('records-days:'+n,label,'','aria-pressed="false"')).join('')+'</div>'+
  '<div class="records-dates"><input type="date" id="records-from" aria-label="시작 날짜"><span>~</span><input type="date" id="records-to" aria-label="종료 날짜"></div>'+
  '<div class="records-data" aria-live="polite">기록을 확인하고 있어요.</div>'+
  '<div class="records-files">'+btn('records-file:csv','CSV 받기','records-save','disabled')+
   btn('records-file:jsonl','JSONL 받기','records-save','disabled')+'</div>'+
  '<p>한국 시간 기준이에요. 음성 인식문은 실제 발화와 다를 수 있어요. 다운로드한 파일은 기기에 남으니 안전하게 보관해 주세요.</p>'+
  '<div class="records-message" role="status"></div></section>';
}
export function mountRecords({root,owner,current,api,journal,expired}){
 const get=selector=>root.querySelector(selector);
 const from=get('#records-from'),to=get('#records-to'),voice=get('#records-voice');
 const box=get('.records-data'),message=get('.records-message'),toggle=get('.records-toggle');
 const valid=()=>root.isConnected&&current()===owner;
 let query=0,selected=null,busy=false;
 const today=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 function buttons(){
  for(const el of root.querySelectorAll('button,input'))el.disabled=busy||el.matches('.records-save')&&!selected?.lines;
  toggle.textContent=owner.historyEnabled?'저장 끄기':'저장 켜기';
  toggle.classList.toggle('enabled',owner.historyEnabled);
 }
 function error(e){
  if(!valid())return;
  if(['SESSION','LOGIN','PROFILE'].includes(e.message))return expired();
  message.textContent=e.message==='DATE'?'시작 날짜와 종료 날짜를 확인해 주세요.':
   e.message==='CHANGED'?'기록이 달라졌어요. 조회 후 다시 받아 주세요.':
   e.message==='HISTORY'?'전송하지 못한 대화가 있어요. 연결을 확인하고 다시 시도해 주세요.':
   '기록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.';
 }
 const call=(op,data)=>api('history/'+op,{...data,profileId:owner.activeProfile,tag:owner.historyTag});
 function describe(s){
  const tiles=[['대화',s.conversations+'편'],['학습자 발화',s.voiceInputs+'회'],['선생님 발화',s.voiceOutputs+'회']];
  box.innerHTML='<div>'+tiles.map(([label,value])=>'<span>'+label+'<strong>'+value+'</strong></span>').join('')+'</div>'+
    (s.lines?'<small>'+s.days+'일 참여 · '+s.lines+'줄'+(s.timed?' · 평균 답변 대기 '+(s.meanResponseMs/1000).toFixed(1)+'초':'')+
      (s.helpSamples?'<br>힌트 사용 '+s.withHelp+'회 / 확인 가능 '+s.helpSamples+'회':'')+'</small>':'<small>이 기간에 저장한 기록이 없어요.</small>');
 }
 async function load(days){
  const ticket=++query;
  selected=null;message.textContent='';buttons();
  if(days!==undefined){
   to.value=days?today():'';
   from.value=days?new Date(Date.parse(to.value)-(days-1)*86400000).toISOString().slice(0,10):'';
  }
  for(const el of root.querySelectorAll('.records-ranges button'))el.setAttribute('aria-pressed',String(el.dataset.do==='records-days:'+days));
  const filters={from:from.value||null,to:to.value||null,channel:voice.checked?'voice':'all'};
  box.textContent='기록을 확인하고 있어요.';
  try{
   if(!await journal.drain())throw Error('HISTORY');
   if(!valid()||ticket!==query)return;
   const stats=await call('analysis',filters);
   if(!valid()||ticket!==query)return;
   selected={...filters,through:stats.through,lines:stats.lines};
   describe(stats);buttons();
  }catch(e){if(ticket===query){box.textContent='조회할 수 없어요.';error(e)}}
 }
 async function download(format){
  if(!selected?.lines)return;
  const parts=[];
  let after=0,count=0;
  do{
   const page=await call('export',{...selected,format,after});
   if(!valid())return;
   if(page.profileId!==owner.activeProfile||page.through!==selected.through)throw Error('CHANGED');
   count+=page.count;parts.push(page.content);after=page.next;
   message.textContent=count+'줄 준비 중…';
  }while(after!==null);
  if(count!==selected.lines)throw Error('CHANGED');
  const blob=new Blob(parts,{type:(format==='csv'?'text/csv':'application/x-ndjson')+';charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download='TalkyDay-'+owner.activeProfile.slice(0,8)+'-'+(selected.from||'start')+'-'+(selected.to||today())+'.'+format;
  root.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  message.textContent=count+'줄을 파일로 만들었어요.';
 }
 async function action(name,value){
  if(busy||!valid())return;
  if(name==='records-days')return load(Number(value));
  busy=true;buttons();message.textContent='';
  try{
   if(name==='records-opt'){
    const result=await call('preference',{enabled:!owner.historyEnabled});
    if(current()!==owner)return;
    owner.historyEnabled=result.enabled;journal.refresh();
    if(result.enabled)await journal.flush();
    if(valid())await load();
   }else if(name==='records-file')await download(value);
  }catch(e){error(e)}
  finally{busy=false;if(valid())buttons()}
 }
 root.addEventListener('change',()=>{if(!busy)load()});
 load(7);
 return action;
}

import {themes,isTheme,maxTopics} from './interests.js';
import {profileFace} from './profiles.js';

const button=(action,label,cls='',attrs='')=>'<button type="button" data-interest="'+action+'" class="'+cls+'" '+attrs+'>'+label+'</button>';
const upload='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="15.5" cy="9.5" r="1"/></svg>';

async function preview(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('IMAGE');
 const image=new Image();
 await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>{image.src=reader.result};
  reader.onerror=image.onerror=reject;
  image.onload=resolve;
  reader.readAsDataURL(file);
 });
 const w=image.naturalWidth,h=image.naturalHeight;
 if(Math.min(w,h)<96||w*h>32000000)throw Error('IMAGE');
 const scale=Math.min(1920/Math.max(w,h),Math.sqrt(1500000/(w*h)),2);
 const canvas=document.createElement('canvas');
 canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
 if(Math.min(canvas.width,canvas.height)<96)throw Error('IMAGE');
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(image,0,0,canvas.width,canvas.height);
 // Paint redactions into the actual pixels that will be sent.
 canvas.setAttribute('aria-label','보낼 화면. 가릴 부분은 손가락으로 문질러 주세요.');
 let last;
 function cover(e){
  const r=canvas.getBoundingClientRect(),k=canvas.width/r.width;
  const x=(e.clientX-r.left)*k,y=(e.clientY-r.top)*k;
  ctx.lineCap='round';ctx.lineWidth=22*k;ctx.strokeStyle='#444';
  ctx.beginPath();ctx.moveTo(last?.x??x,last?.y??y);ctx.lineTo(x,y);ctx.stroke();
  last={x,y};
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);cover(e)};
 canvas.onpointermove=e=>{if(last&&canvas.hasPointerCapture(e.pointerId))cover(e)};
 canvas.onlostpointercapture=()=>{last=null};
 return canvas;
}
function pixelsFor(canvas){
 const {width,height}=canvas;
 const rgba=canvas.getContext('2d').getImageData(0,0,width,height).data;
 const gray=new Uint8Array(width*height);
 for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(rgba[j]*77+rgba[j+1]*150+rgba[j+2]*29)>>8;
 let raw='';
 for(let i=0;i<gray.length;i+=8192)raw+=String.fromCharCode(...gray.subarray(i,i+8192));
 return {width,height,pixels:btoa(raw)};
}
export function mountInterests({root,owner,child,first,current,api,esc,finish,expired}){
 const live=()=>root.isConnected&&current()===owner;
 const identity={tag:owner.historyTag,profileId:owner.activeProfile};
 const {topics:saved,revision}=owner.interests;
 let selected=[...saved],found=[],showAll=false,canvas=null,working='',message='';
 const unique=items=>[...new Set(items)];
 const chip=key=>{
  const [ko,icon]=themes[key],on=selected.includes(key);
  return button(key,'<span aria-hidden="true">'+icon+'</span>'+ko+(on?' <span aria-hidden="true">✓</span>':''),'topic-chip','aria-pressed="'+on+'"');
 };
 function draw(){
  const changed=JSON.stringify(selected)!==JSON.stringify(saved);
  const other=unique([...saved,...selected,...(showAll?Object.keys(themes):[])]).filter(k=>!found.includes(k));
  const existing=saved.length||found.length;
  const head='<div class="taste-child">'+profileFace(child.avatar)+'<div><strong>'+esc(child.name)+' 프로필</strong>'+
   '<p>고른 주제로 선생님이 먼저 말을 걸어요.</p></div></div>';
  const privacy='<p class="taste-privacy">토키데이 서버에서 글자를 읽어요. 사진과 읽은 글은 저장하지 않고, 보호자가 고른 주제만 남겨요.</p>';
  const previewing=canvas?'<div class="taste-preview"></div><p>이름이나 얼굴은 문질러서 가려 주세요.</p>'+
   button('scan','이 화면 보내고 주제 찾기','taste-primary')+button('pick','다른 사진 고르기','taste-link'):'';
  const choose='<div class="taste-upload"><h3>유튜브 시청 기록을 캡처해 주세요</h3>'+
   '<p>아이가 본 영상 제목이 잘 보이면 좋아요.</p>'+
   button('pick',upload+(existing?'스크린샷 더 올리기':'스크린샷 고르기'),'taste-primary')+'</div>';
  const review=(found.length?'<h3>사진에서 찾은 주제</h3><p>아이와 맞는 주제만 체크해 주세요.</p><div class="taste-chips">'+found.map(chip).join('')+'</div>':'')+
   (other.length?'<h3>'+(showAll?'직접 고르기':'선택한 주제')+'</h3><div class="taste-chips">'+other.map(chip).join('')+'</div>':'')+
   (!showAll?button('all','주제 직접 고르기','taste-link'):'')+
   (selected.length||saved.length?'<p class="taste-total">'+(selected.length?selected.length+'개 선택 · 최대 '+maxTopics+'개':'저장한 주제를 모두 지워요.')+
   (selected.length?button('clear','모두 해제','taste-link'):'')+'</p>':'')+
   (changed?button('save',selected.length?'선택한 주제 저장하기':'저장한 주제 지우기','taste-primary'):'');
  root.innerHTML=head+'<input type="file" hidden tabindex="-1" accept="image/jpeg,image/png,image/webp" aria-label="유튜브 스크린샷">'+
   '<div role="status">'+(working||message)+'</div>'+
   (working?'':canvas?previewing+privacy:(existing||showAll?review+choose+privacy:choose+privacy+review))+
   (working==='저장하고 있어요…'?'':button('leave',first?'다음에 할게요':'설정으로','taste-leave'));
  if(canvas&&!working)root.querySelector('.taste-preview').append(canvas);
 }
 function redraw(){draw();root.parentElement.scrollTop=0}
 function fallback(info){
  canvas=null;working='';message=info+' 좋아하는 주제를 직접 골라도 돼요.';showAll=true;redraw();
 }
 root.onchange=async e=>{
  const file=e.target.files?.[0];
  if(!file||working||!live())return;
  working='사진을 준비하고 있어요…';message='';redraw();
  try{
   const next=await preview(file);
   if(!live())return;
   canvas=next;working='';redraw();
  }catch{if(live())fallback('20MB 이하의 PNG, JPG, WebP 화면을 골라 주세요.')}
 };
 root.onclick=async e=>{
  const key=e.target.closest('[data-interest]')?.dataset.interest;
  if(!key||!live())return;
  if(key==='leave')return finish(false);
  if(working)return;
  if(key==='pick')return root.querySelector('input').click();
  message='';
  if(isTheme(key)){
   if(selected.includes(key))selected=selected.filter(k=>k!==key);
   else if(selected.length<maxTopics)selected.push(key);
   else message='최대 '+maxTopics+'개예요. 다른 주제를 빼고 골라 주세요.';
   draw();
   root.querySelector('[data-interest="'+key+'"]')?.focus({preventScroll:true});
   if(message)root.parentElement.scrollTop=0;
   return;
  }
  if(key==='all'){showAll=true;redraw();return}
  if(key==='clear'){selected=[];draw();return}
  if(key!=='scan'&&key!=='save')return;
  working=key==='scan'?'영상 제목에서 주제를 찾고 있어요…':'저장하고 있어요…';
  redraw();
  try{
   if(key==='scan'){
    const image=pixelsFor(canvas);
    canvas=null;
    const result=await api('interests/scan',{...identity,...image,consent:true});
    if(!live())return;
    working='';
    const matches=result.topics.filter(isTheme);
    if(!matches.length)return fallback('영상 제목에서 뚜렷한 주제를 찾지 못했어요.');
    found=unique([...matches,...found]);
    const additions=matches.filter(k=>!selected.includes(k)).slice(0,maxTopics-selected.length);
    selected=unique([...additions,...selected]);
    if(matches.some(k=>!selected.includes(k)))message='최대 '+maxTopics+'개까지 골라 주세요.';
    showAll=false;redraw();return;
   }
   const result=await api('interests/save',{...identity,topics:selected,revision});
   if(current()===owner)owner.interests=result;
   if(live())finish(true);
  }catch(error){
   if(!live())return;
   if(['LOGIN','SESSION','PROFILE'].includes(error.message))return expired();
   if(error.message==='TOPICS_CHANGED')return expired('다른 기기에서 주제가 바뀌었어요. 다시 열어 주세요.');
   if(key==='scan')return fallback(error.message==='SLOW_DOWN'?'잠시 후 다시 올려 주세요.':'사진을 읽지 못했어요.');
   working='';message='저장하지 못했어요. 다시 시도해 주세요.';redraw();
  }
 };
 draw();
}

const key='talkbot.install.v1';
const week=7*24*60*60*1000;
export function device({userAgent:ua,platform,maxTouchPoints,userAgentData}){
 const apple=/iPhone|iPad|iPod/i.test(ua)||(/Mac/.test(platform)&&maxTouchPoints>1);
 const mobile=apple||/Android|Mobile/i.test(ua)||!!userAgentData?.mobile;
 const embedded=/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|Line\/|; wv\)|GSA\/|MicroMessenger/i.test(ua);
 return {apple,mobile,embedded};
}

export function homeInstall(win,onChange,onInstalled){
 const env=device(win.navigator);
 const display=win.matchMedia('(display-mode: standalone), (display-mode: minimal-ui)');
 let pending,installed=false,guide=false,busy=false;
 const standalone=()=>installed||display.matches||win.navigator.standalone===true;
 function remember(value){
  try{win.localStorage.setItem(key,String(value))}catch{/* private browsing */}
 }
 function recommend(){
  if(!env.mobile||standalone()||win.self!==win.top)return false;
  try{
   const value=win.localStorage.getItem(key);
   return value!=='added'&&!(Number(value)>Date.now());
  }catch{return true}
 }
 function complete(){
  pending=null;installed=true;remember('added');onInstalled();
 }
 win.addEventListener('appinstalled',complete);
 win.addEventListener('beforeinstallprompt',e=>{
  if(!env.mobile||standalone())return;
  e.preventDefault();pending=e;
  if(!guide&&!busy)onChange();
 });
 async function install(){
  if(busy||standalone())return;
  if(!pending){guide=true;onChange();return}
  const event=pending;
  pending=null;busy=true;
  try{
   const choice=await event.prompt();
   const result=choice||await event.userChoice;
   if(!installed&&result?.outcome==='accepted')complete();
   else if(!installed){guide=true;onChange()}
  }catch{if(!installed){guide=true;onChange()}}
  finally{busy=false}
 }
 return {
  standalone,recommend,install,
  later(){if(!installed)remember(Date.now()+week);guide=false},
  added(){remember('added');installed=true},
  get guide(){return guide},
  get native(){return !!pending},
  ...env
 };
}

const share='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 6l4-4 4 4m-4-4v13M7 10H4v12h16V10h-3"/></svg>';
const plus='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 12h10M12 7v10"/></svg>';
export function installContent(state,btn){
 const {guide,apple,embedded,native}=state;
 const steps=embedded?[
  '아래 버튼으로 주소를 복사해 주세요.',
  '<b>'+(apple?'Safari':'Chrome')+'</b>에서 주소를 열어 주세요.',
  '메뉴에서 <b>홈 화면에 추가</b>를 찾아보세요.'
 ]:apple?[
  'Safari에서 '+share+' <b>공유</b>를 눌러 주세요.',
  plus+' <b>홈 화면에 추가</b>를 선택해요.',
  '‘웹 앱으로 열기’가 보이면 켜고 <b>추가</b>를 눌러요.'
 ]:[
  'Chrome의 <b>⋮ 메뉴</b>를 열어 주세요.',
  '<b>홈 화면에 추가</b>를 눌러 주세요.',
  '<b>설치</b> 또는 <b>바로가기 만들기</b>를 선택해요.'
 ];
 const primary=guide?(embedded?btn('copyLink','주소 복사하기','install-main'):btn('added','홈 화면에 추가했어요','install-main')):
  btn('installNow',plus+(native?'홈 화면에 추가':'추가 방법 보기'),'install-main');
 return '<div class="install-body">'+
  (guide?'<ol>'+steps.map(step=>'<li><span>'+step+'</span></li>').join('')+'</ol>':
   '<p>홈 화면에 아이콘을 추가하면<br>다음엔 한 번만 눌러도 만날 수 있어요.</p>')+
  (guide&&embedded?'<div id="copy-result" role="status"></div>':'')+
  primary+btn('close',guide?'닫기':'다음에 할게요','install-later')+'</div>';
}

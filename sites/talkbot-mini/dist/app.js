'use strict';
(() => {
const byId = id => document.getElementById(id);
const languages = [
 ['ko','한국어','한국어'], ['en','English','영어'], ['ja','日本語','일본어'], ['zh','中文','중국어']
];
const buddies = [
 ['dino','디노','아기 공룡','안녕, 난 디노야!','나랑 소풍 갈래?', ['난 소풍이 좋아!','I love picnics!','ピクニック、大好き！','我喜欢野餐！']],
 ['robo','토비','라디오 로봇','삐빅, 토비 출동!','소풍 준비를 도와줄래?', ['소풍 준비 완료!','Picnic ready!','準備できたよ！','野餐准备好了！']],
 ['otter','모모','장난꾸러기 수달','반가워, 난 모모야!','우리 간식 먹으러 갈까?', ['냠냠!','Yum, yum!','もぐもぐ！','真香啊！']],
 ['pup','바우','바다 구조견','멍멍! 바우 왔어!','우리 소풍 팀에 들어올래?', ['간식 팀, 준비 끝!','Snack team, ready!','おやつ隊、準備完了！','点心小队，准备好了！']],
 ['fairy','루루','별빛 요정','안녕, 난 루루야!','같이 꽃길을 걸을까?', ['둘이서 소풍 왔네!','A picnic for two!','ふたりでピクニック！','我们俩来野餐啦！']]
];
const bits = {
 berries:[0, ['딸기','Strawberries','いちご','草莓'], ['딸기 먹고 싶어.','I want strawberries.','いちごが食べたい。','我想吃草莓。']],
 apple:[1, ['사과','An apple','りんご','苹果'], ['사과 먹고 싶어.','I want an apple.','りんごが食べたい。','我想吃苹果。']],
 tree:[3, ['나무 아래','Under the tree','木の下','树下'], ['나무 아래에 앉자.','Under the tree.','木の下に座ろう。','坐在树下吧。']],
 flowers:[4, ['꽃 옆','By the flowers','お花のそば','花旁边'], ['꽃 옆에 앉자.','By the flowers.','お花のそばに座ろう。','坐在花旁边吧。']],
 yes:['yes', ['응','Yes','いいよ','好呀'], ['응, 여기 있어!','Yes, here you go!','いいよ、どうぞ！','好呀，给你！']],
 no:['no', ['아니','No','ううん','不行'], ['아니, 내가 먹을래.','No, it’s for me.','ううん、自分で食べる。','不行，我想自己吃。']]
};
const steps=[['berries','apple'],['tree','flowers'],['yes','no']];
const questions=[
 ['뭐 먹고 싶어?','What would you like?','何が食べたい？','你想吃什么？'],
 ['어디에 앉을까?','Where should we sit?','どこに座ろうか？','我们坐哪儿？'],
 ['나도 한입 먹어도 돼?','Can I have a bite?','ひとくち、いい？','我可以尝一口吗？']
];
const keywords = [
 ['먹고 싶어','would you like','食べたい','想吃'],
 ['어디','where','どこ','哪儿'],
 ['한입','a bite','ひとくち','一口']
];
const thanks=['나눠 줘서 고마워!','Thank you for sharing!','分けてくれてありがとう！','谢谢你分给我吃！'];
const decline=['괜찮아. 난 빵이 있어!','That’s okay. I have bread.','いいよ。パンがあるよ。','没关系，我有面包。'];
const modes=['전체 자막','핵심 낱말','소리만'];
const s={lang:1,buddy:0,picks:[],bridge:null,hint:0,caption:0,show:false,home:true,skin:'cream',size:'normal',art:'normal',auto:true};
const hero=byId('portrait'), talk=byId('talk'), audio=byId('audio'), dialog=byId('dialog'), overlay=byId('overlay');
const icon=(name,cl='')=>`<svg class="ico ${cl}" aria-hidden="true"><use href="#${name}"></use></svg>`;
const sticker=pic=>typeof pic==='number'?`<span aria-hidden="true" class="sticker pos${pic}"></span>`:`<span class="pretty-icon ${pic}" aria-hidden="true">${icon(pic==='yes'?'heart':'hand')}</span>`;
const pic=k=>sticker(bits[k][0]);
const btn=(action,body,cl='',props='')=>`<button type="button" class="${cl}" data-do="${action}" ${props}>${body}</button>`;
const captionLabel=(t)=>`aria-label="${t}" title="${t}"`;
const badge=`<span class="place">${sticker(2)}소풍 가는 날</span>`;
const current=()=>buddies[s.buddy];
const full=()=>s.buddy===0||s.buddy===4;
const done=()=>s.picks.length===3;
const previous=()=>s.picks[s.picks.length-1];
const options=()=>steps[s.picks.length]||[];
const language=()=>languages[s.lang][0];
function prompt(l){
 const last=previous(),n=s.picks.length;
 if(n===0)return [current()[5][l],questions[0][l]];
 if(n===3)return [(last==='yes'?thanks:decline)[l]];
 const word=bits[last][1][l];
 if(last==='tree'&&!full()&&s.lang===1)return [questions[2][l]];
 const suffix=n===1?['구나!','!','だね！','！']:[' 좋다!','!','、いいね！','，真好！'];
 return [word+suffix[l],questions[n][l]];
}
let toastTimer;
function toast(text){
 const el=byId('toast'); clearTimeout(toastTimer);el.textContent=text;el.hidden=false;
 toastTimer=setTimeout(()=>el.hidden=true,2600);
}
function clip(){
 if(s.lang!==1)return null;
 if(s.home)return 0;
 if(s.bridge)return s.bridge==='berries'&&full()?7:null;
 if(done()&&!full())return null;
 return previous()?Object.keys(bits).indexOf(previous())+1:0;
}
function audioURL(id){
 const file=current()[0]+'-'+id+'.m4a';
 return window.TALKBOT_MEDIA?.[file]||'media/'+file;
}
let playSeq=0,playing='';
function updatePlayer(){
 byId('speaking').hidden=!playing;
 document.querySelectorAll('[data-play]').forEach(el=>{
  const active=el.dataset.play===playing;
  el.innerHTML=active?icon('stop')+'멈추기':icon(el.dataset.play==='slow'?'turtle':'volume')+el.dataset.label;
  el.setAttribute('aria-pressed',String(active));
 });
}
function stopAudio(){
 playSeq++;audio.pause();playing='';updatePlayer();
}
function play(which='line',id=clip()){
 if(id===null)return;
 if(playing===which){stopAudio();queueListen();return}
 suspend();stopAudio();const seq=playSeq;
 audio.src=audioURL(id);
 audio.playbackRate=which==='slow'?0.8:1;
 audio.preservesPitch=true;
 playing=which;updatePlayer();paintVoice();
 audio.play().catch(e=>{if(seq===playSeq){stopAudio();queueListen();if(e.name!=='AbortError')toast('소리를 들으려면 다시 듣기를 눌러 줘.')}});
}
audio.addEventListener('ended',()=>{if(audio.ended){stopAudio();queueListen(260)}});
function playButton(which,label,style){
 return btn('play:'+which,icon(which==='slow'?'turtle':'volume')+label,style,`data-play="${which}" data-label="${label}"`);
}
function lineButtons(){
 if(clip()===null)return '';
 return `<div class="line-buttons">${playButton('line','다시 듣기','pill')}${playButton('slow','천천히','slow')}</div>`;
}
function accent(text,key){
 if(!key||!text.includes(key))return text;
 const stroke='<svg viewBox="0 0 120 18" preserveAspectRatio="none" aria-hidden="true"><path d="M3 13 Q44 1 114 9" fill="none" stroke="#ffcf70" stroke-width="8" stroke-linecap="round"/></svg>';
 return text.replace(key,'<mark>'+key+stroke+'</mark>');
}
function drawHeader(){
 byId('app').classList.toggle('welcome',s.home);
 byId('tools').innerHTML=btn('settings',icon('settings'),'round settings-button',captionLabel('설정'))+
    (s.home?'':btn('home',icon('stop')+'그만','finish'));
}
function drawBuddy(){
 hero.firstElementChild.className='hero sheet pos'+s.buddy;
 hero.setAttribute('aria-label',current()[2]+' '+current()[1]);
}
function friends(){
 return '<div class="friends">'+buddies.map((b,i)=>radio('buddy:'+i,`<span class="friend-picture"><span class="sheet pos${i}"></span>${s.buddy===i?'<span class="tick">'+icon('tick')+'</span>':''}</span><span>${b[1]}</span>`,s.buddy===i,'friend',captionLabel(b[2]+' '+b[1]))).join('')+'</div>';
}
const invite='같이 놀자!';
function invitation(){
 return icon('twinkle','spark left-spark')+icon('happy-mic','happy-mic')+'<span>'+invite+'</span>'+icon('twinkle','spark right-spark');
}
function voiceButton(){
 return `<div class="voice-wrap"><div class="call-row">${btn('voice','','main-btn voice-button','aria-describedby="voice-status"')}</div><p id="voice-status" role="status"></p></div>`;
}
function choice(k,lang,cap){
 const bit=bits[k],hint=lang!==0&&s.hint===1;
 const label=s.hint===2?bit[2][lang]:bit[1][lang];
 const visible=cap!==2;
 return btn('choose:'+k,pic(k)+(visible?' <span>'+label+'</span>':'')+(hint?`<small lang="ko">${bit[1][0]}</small>`:''),
  'choice'+(s.hint===2?' sentence':hint?' with-hint':''),`lang="${languages[lang][0]}" aria-label="${label}"`);
}
function turn(){
 const n=s.picks.length,l=s.lang,cap=s.hint||s.show?0:s.caption;
 const top=n===0?badge:btn('undo',icon('back')+pic(previous())+bits[previous()][1][0]+' 바꾸기','undo');
 const capControl=btn('captions',icon('bubble')+modes[cap]+icon('chev','chev'),'captions','aria-haspopup="dialog"');
 const lines=prompt(s.lang);
 const underline=['like?','sit?','bite?'][n];
 const text=cap===0?lines.map(t=>'<span>'+accent(t,s.lang===1?underline:null)+'</span>').join(''):cap===1?keywords[n][s.lang]:'';
 const bottom=cap!==0?btn('reveal','자막 보기','safe-link'):s.lang!==0?`<p class="meaning">${prompt(0).join(' ')}</p>`:'';
 const heading=cap===2?btn('play:line','<span class="sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span>귀 기울여 들어 봐.</span>','listening'):`<h1 class="phrase" lang="${language()}">${text}</h1>`;
 const action=s.hint===0?'힌트':s.hint===1?'예문':'힌트 닫기';
 const pictures=s.hint?`<div class="respond">${options().map(k=>choice(k,l,cap)).join('')}</div>`:'';
 return `<div class="talk-view${s.hint?' assisted':''}">
  <div class="scene-top">${top}${capControl}</div>
  <div class="prompt">${heading}${bottom}${lineButtons()}</div>
  <div class="answers">
   <div class="question-top">${btn('mic',icon('bubble')+'말하기 연습','text-only','aria-haspopup="dialog"')}${btn('hint',icon(s.hint===2?'close':'bulb')+action,'hint')}</div>
   ${pictures}${voiceButton()}
  </div>
 </div>`;
}
function home(){
 const b=current();
 const title=b[3].replace(b[1],accent(b[1],b[1]));
 return `<div class="home-view">
  <h1 class="title">${title}</h1><p class="subheading">${b[4]}</p>
  <div class="call-row">${btn('start',invitation(),'main-btn start-button invite', 'aria-label="같이 놀자! 마이크로 이야기 시작"')}</div>
 </div>`;
}
function bridge(){
 const item=bits[s.bridge];
 return `<div class="bridge-view">
 ${btn('rechoose',icon('back')+'다시 고르기','undo')}
 <div class="model-answer">${pic(s.bridge)}
 <p class="meaning">${item[2][0]}</p>
 <h1 class="bridge-answer" lang="${language()}">${item[2][s.lang]}</h1>
 ${lineButtons()}</div>
 <div><p class="meaning">같이 말해 볼까?</p>
 ${voiceButton()}${btn('continue','이야기 계속하기','tertiary meet')}</div></div>`;
}
function postcard(){
 return `<div class="summary">
   <div class="place">${sticker(5)}우리의 소풍</div>
   <h1 class="title" lang="${language()}">${prompt(s.lang)[0]}</h1>
   ${s.lang?'<p class="meaning">'+prompt(0)[0]+'</p>':''}
   ${lineButtons()}
   <div class="sentences">${s.picks.map((k,i)=>btn('change:'+i,pic(k)+`<span lang="${language()}">${bits[k][2][s.lang]}</span>`+icon('back'),'sentence-row',captionLabel(bits[k][1][0]+' 바꾸기'))).join('')}</div>
   ${voiceButton()}${btn('restart',icon('restart')+'다시 소풍 가기','tertiary meet')}
 </div>`;
}
function draw(auto=false){
 const focus=document.activeElement?.dataset?.do;
 suspend();stopAudio();clearTimeout(toastTimer);byId('toast').hidden=true;
 drawHeader();drawBuddy();
 talk.innerHTML=s.home?home():done()?postcard():s.bridge?bridge():turn();
 if(focus&&overlay.hidden)document.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
 byId('announcement').textContent=s.home?current()[3]:s.bridge?bits[s.bridge][2][s.lang]:prompt(s.lang).join(' ');
 if(auto&&!s.home&&s.auto&&clip()!==null)play();
 queueListen();
}
function clearHint(){s.hint=0;s.show=false}
function clearTurn(){clearHint();s.bridge=null;voiceNote=''}
function accept(key,model=false){
 if(!options().includes(key))return;
 if(model&&s.lang!==0){s.bridge=key;clearHint()}
 else{s.picks.push(key);clearTurn()}
 draw(true);
}
function reset(homePage){
 if(homePage){disarm();engine='';openedFromHome=false}
 clearTurn();s.home=homePage;s.picks=[];s.caption=0;draw(!homePage);
}
// Modal controls keep the story position intact while the reader experiments.
let panel='',returnTo=null;
function radio(action,label,selected,cl='',props=''){
 return btn(action,label,cl,'aria-pressed="'+selected+'" '+props);
}
function choices(field,items){
 return '<div class="segments">'+items.map(([id,label])=>radio(field+':'+id,label,s[field]===id)).join('')+'</div>';
}
function applyLook(){
 for(const key of ['skin','size','art'])document.documentElement.dataset[key]=s[key];
}
function settings(){
 const colors=[['cream','크림','#fff4d9'],['mint','민트','#d5f5df'],['sky','하늘','#d7eefe'],['lilac','라일락','#e9dffd']];
 const wide=document.fullscreenEnabled?btn('fullscreen',icon('expand')+(document.fullscreenElement?'전체 화면 종료':'전체 화면'),'tertiary'):'';
 return `<div class="settings-view">
  <div><h3>이야기 친구</h3>${friends()}</div>
  <div><h3>배경색</h3><div class="colors">`+colors.map(([id,name,hex])=>radio('skin:'+id,`<span style="background:${hex}">${s.skin===id?icon('tick'):''}</span>${name}`,s.skin===id)).join('')+`</div></div>
  <div><h3>대화 글씨</h3>${choices('size',[['normal','기본'],['large','크게']])}</div>
  <div><h3>친구 그림</h3>${choices('art',[['small','작게'],['normal','기본'],['large','크게']])}</div>
  ${btn('auto',`대사 자동 재생 <span class="switch"></span>`,'auto',`role="switch" aria-checked="${s.auto}"`)}
  <div class="screen-buttons">${btn('tablet','<span class="pad-icon" aria-hidden="true"></span>'+(tablet?'브라우저 크기로 보기':'iPad mini 가로로 보기'),'tertiary')}${wide}</div>
  <div class="settings-foot">${btn('help',icon('bubble')+'말로 바꾸기','tertiary')}${btn('restore','초기화','text-only')}${btn('close','완료','pill')}</div>
 </div>`;
}
function subtitles(){
 const guides=['원문과 우리말 뜻을 함께 봐요.','중요한 낱말만 보고 대답해요.','글을 가리고 소리에 집중해요.'];
 if(!s.lang)guides[0]='친구가 하는 말을 모두 봐요.';
 if(s.lang!==1)guides[2]='영어 대화에서만 쓸 수 있어요.';
 return '<div class="subtitles">'+modes.map((m,i)=>radio('cap:'+i,`<span>${m}<small>${guides[i]}</small></span>${s.caption===i?icon('tick'):''}`,s.caption===i,'',s.lang!==1&&i===2?'disabled':'')).join('')+'</div>';
}
function microphone(){
 const lang=s.lang;
 return `<div class="mic-view">
  <p>소리 내서 말하고, 말한 문장을 골라 줘.</p>
  <div class="sentences">${(s.bridge?[s.bridge]:options()).map(k=>btn('say:'+k,pic(k)+`<span lang="${languages[lang][0]}">${bits[k][2][lang]}</span>`,'sentence-row')).join('')}</div>
  <div class="recording">
    <div id="record-controls"></div>
    <p class="record-info" id="record-info" role="status"></p>
    <audio id="mine" playsinline></audio>
  </div>
 </div>`;
}
function help(){
 return `<div class="help">
  <h3>친구를 불러 봐요</h3>
  <p>“토비 불러 줘”, “공룡으로 바꿔 줘”처럼 말해 보세요. 설정에서 얼굴을 눌러도 친구가 바뀌어요.</p>
  <h3>어떤 말로 이야기할까요?</h3>
  <p>“영어로 얘기하자”, “일본어로 바꿔 줘”, “중국어로 말해 줘”, “한국어로 돌아가자”처럼 한국어로 부탁하세요. “루루랑 일본어로 이야기하자”처럼 한 번에 말해도 돼요.</p>
  <h3>이야기를 이어 가요</h3>
  <p>“딸기 먹고 싶어”라고 대답하면 친구가 표현을 보여 줘요. “계속”, “다시 들려 줘”, “힌트”, “천천히”, “그만”도 알아들어요. 잠깐 쉬고 싶을 땐 초록색 버튼을 누르세요. ‘같이 놀자!’를 누르면 다시 들어요.</p>
  <h3>어른과 함께 확인해요</h3>
  <p>한국어로 짧은 요청과 소풍 대답을 알아듣는 체험판이에요. 영어는 미리 만든 목소리로, 다른 언어는 글과 그림으로 이야기해요. 말하기 연습에서 녹음한 소리는 창을 닫으면 사라져요.</p>
  ${btn('settings','설정으로','tertiary back-settings')}</div>`;
}
let tablet=false;
function placeTablet(){
 if(!tablet)return;
 const fit=Math.min((innerWidth-18)/1024,(innerHeight-74)/768,1.42);
 document.documentElement.style.setProperty('--scale',Math.max(.1,fit));
}
function toggleTablet(){
 shut();tablet=!tablet;
 byId('responsive').media=tablet?'not all':'all';
 byId('tablet-bar').hidden=!tablet;
 document.documentElement.classList.toggle('tablet',tablet);
 placeTablet();window.scrollTo(0,0);
}
window.addEventListener('resize',placeTablet);
const panels={setup:['보호자와 함께 준비해요',setupPanel],settings:['설정',settings],captions:['자막 고르기',subtitles],mic:['말하기 연습',microphone],help:['사용 안내',help]};
function renderPanel(){
 const [title,body]=panels[panel];
 const focused=dialog.contains(document.activeElement)?document.activeElement.dataset.do:null;
 dialog.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${btn('close',icon('close'),'round',captionLabel('닫기'))}</div>`+body();
 if(panel==='mic')recordControls('idle');
 if(focused)dialog.querySelector('[data-do="'+focused+'"]')?.focus({preventScroll:true});
}
function openPanel(name){
 ++session;suspend();stopAudio();
 if(!panel)returnTo=document.activeElement;
 panel=name;overlay.hidden=false;overlay.dataset.panel=name;
 byId('app').setAttribute('inert','');byId('tablet-bar').setAttribute('inert','');
 renderPanel();dialog.scrollTop=0;dialog.focus({preventScroll:true});paintVoice();
}
function shut(resume=true){
 if(!panel)return;
 ++session;
 const bypass=panel==='setup'&&resume;
 if(panel==='mic')forgetRecording();
 byId('app').removeAttribute('inert');byId('tablet-bar').removeAttribute('inert');
 panel='';overlay.hidden=true;dialog.innerHTML='';
 if(returnTo?.isConnected)returnTo.focus({preventScroll:true});
 returnTo=null;
 if(bypass){
  const intro=openedFromHome;openedFromHome=false;
  if(!s.bridge&&!done())s.hint=1;
  draw(intro);
 }else if(resume)queueListen();
}
function editLook(key,value){
 if(key==='restore')Object.assign(s,{skin:'cream',size:'normal',art:'normal',auto:true});
 else if(key==='auto')s.auto=!s.auto;
 else s[key]=value;
 applyLook();renderPanel();
}
document.addEventListener('fullscreenchange',()=>{if(panel==='settings')renderPanel()});

// Voice practice is opt-in. A take lives only in this dialog and never leaves the browser.
let take=0,micStream=null,recorder=null,recordTimer=null,localFile='';
function recordControls(state){
 if(panel!=='mic')return;
 const supported=!!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
 const controls=byId('record-controls'),info=byId('record-info');
 const record=btn('record',icon('mic')+(localFile?'다시 녹음':'내 목소리 녹음하기'),'pill');
 info.textContent='8초까지 녹음할 수 있어요. 창을 닫으면 녹음이 지워져요.';
 if(!supported){controls.innerHTML='';info.textContent='여기서는 녹음할 수 없어요. 문장을 골라 계속해 봐.';return}
 if(state==='denied'){
  controls.innerHTML=record;info.textContent='마이크를 쓸 수 없어요. 위에서 문장을 골라 계속할 수 있어요.';
 }else if(state==='waiting'){
  controls.innerHTML=btn('cancel',icon('close')+'취소','pill');info.textContent='마이크 사용 허용을 기다리고 있어요.';
 }else if(state==='recording'){
  controls.innerHTML=btn('save',icon('stop')+'녹음 끝내기','pill red');info.textContent='녹음하고 있어요. 8초가 지나면 멈춰요.';
 }else if(localFile){
  controls.innerHTML=btn('hear',icon(state==='hearing'?'stop':'play')+(state==='hearing'?'멈추기':'내 목소리 듣기'),'pill')+record;
  if(state==='error')info.textContent='녹음을 재생할 수 없어요. 다시 녹음해 봐.';
 }else controls.innerHTML=record;
}
function releaseMic(){
 clearTimeout(recordTimer);
 if(recorder?.state==='recording')recorder.stop();
 micStream?.getTracks().forEach(t=>t.stop());micStream=null;recorder=null;
}
function forgetRecording(){
 ++take;releaseMic();
 const mine=byId('mine');
 if(mine){mine.pause();mine.onended=null;mine.removeAttribute('src');mine.load()}
 if(localFile)URL.revokeObjectURL(localFile);
 localFile='';
}
async function record(){
 forgetRecording();
 const ticket=take;
 recordControls('waiting');
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(ticket!==take){stream.getTracks().forEach(t=>t.stop());return}
  micStream=stream;
  const device=recorder=new MediaRecorder(stream),parts=[];
  device.ondataavailable=e=>{if(e.data.size&&ticket===take)parts.push(e.data)};
  device.onerror=()=>{if(ticket===take){forgetRecording();recordControls('denied')}};
  device.onstop=()=>{
   if(ticket!==take)return;
   releaseMic();
   if(!parts.length){recordControls('denied');return}
   localFile=URL.createObjectURL(new Blob(parts,{type:device.mimeType||parts[0].type}));
   const mine=byId('mine');
   mine.src=localFile;mine.onended=()=>recordControls('ready');
   recordControls('ready');
  };
  device.start();recordTimer=setTimeout(releaseMic,8000);recordControls('recording');
 }catch(e){if(ticket===take){forgetRecording();recordControls('denied')}}
}
function hear(){
 const mine=byId('mine'),ticket=take;
 if(!mine.paused){mine.pause();recordControls('ready');return}
 mine.currentTime=0;recordControls('hearing');
 mine.play().catch(()=>{if(ticket===take)recordControls('error')});
}
// The microphone is off on the landing page. Only an explicit start can arm it.
const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
const modelOptions={langs:['ko-KR'],processLocally:true};
let engine='',setup='',armed=false,activeListener=null,listenTimer,idleTimer,quietTurns=0;
let session=0,missed=0,voiceNote='',heard=false,openedFromHome=false;
function canListen(){return armed&&!s.home&&!panel&&!playing&&!document.hidden}
function paintVoice(){
 const button=byId('talk').querySelector('.voice-button');
 if(!button)return;
 const on=!!activeListener&&heard;
 const name=current()[1];
 const label=!armed?invite:playing?name+' 차례야!':on?'듣고 있어!':'귀 쫑긋…';
 const wave='<span class="level" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
 button.classList.toggle('invite',!armed);
 button.innerHTML=!armed?invitation():(on?wave:playing?icon('volume'):icon('happy-mic','happy-mic'))+label;
 button.setAttribute('aria-pressed',String(armed));
 button.setAttribute('aria-label',label+(armed?' 마이크 끄기':' 마이크 켜기'));
 const note=done()?'“다시 소풍 가자”라고 말해 봐.':s.bridge?'따라 말하거나 “계속”이라고 말해 봐.':s.picks.length===0?'“딸기 먹고 싶어”처럼 말해 봐.':s.picks.length===1?'“나무 아래”처럼 말해 봐.':'한마디로 대답해도 돼.';
 const cue=!armed?'톡 누르고 '+name+'한테 말해 봐!':playing?'내 얘기가 끝나면 네 차례야!':on?note:'조금만 기다려 줘.';
 byId('voice-status').textContent=voiceNote||cue;
}
function suspend(){
 clearTimeout(listenTimer);clearTimeout(idleTimer);
 const prev=activeListener;activeListener=null;heard=false;
 if(prev){try{prev.abort()}catch{}}
}
function disarm(note=''){
 ++session;armed=false;suspend();if(engine==='browser')engine='';voiceNote=note;paintVoice();
}
function queueListen(delay=200){
 clearTimeout(listenTimer);paintVoice();
 if(canListen()&&!activeListener)listenTimer=setTimeout(listen,delay);
}
function silence(){
 if(++quietTurns>=2){disarm('다시 놀고 싶을 때 톡 눌러 줘!');return}
 voiceNote='천천히 말해도 돼.';queueListen(350);
}
function speechError(code){
 if(code==='no-speech'){silence();return}
 if(code==='language-not-supported'||code==='service-not-allowed')engine='';
 const reasons={
  'not-allowed':'마이크 권한을 허용한 뒤 다시 눌러 줘.',
  'service-not-allowed':'이 브라우저에서 음성 인식을 시작할 수 없어.',
  'audio-capture':'마이크 연결을 확인해 줘.',
  'language-not-supported':'기기에서 한국어 음성 인식을 준비할 수 없어.',
  'aborted':'잠깐 쉬었다가 다시 톡 눌러 줘!',
  'network':'인식 서비스에 연결할 수 없어. 잠시 후 다시 해 보자.'
 };
 disarm(reasons[code]||'듣기를 시작할 수 없어. 마이크를 다시 눌러 봐.');
}
function listen(){
 if(!canListen()||activeListener||!engine)return;
 try{
  const r=activeListener=new Recognizer();
  r.lang='ko-KR';r.continuous=true;r.interimResults=false;r.maxAlternatives=1;
  if(engine==='local'){
   if(!('processLocally' in r)){speechError('language-not-supported');return}
   r.processLocally=true;
   if(!r.processLocally){speechError('language-not-supported');return}
  }
  r.onstart=()=>{
   if(activeListener!==r)return;
   heard=true;paintVoice();
   idleTimer=setTimeout(()=>{
    if(activeListener===r)disarm('다시 놀고 싶을 때 톡 눌러 줘!');
   },25000);
  };
  r.onresult=e=>{
   if(activeListener!==r||!canListen())return;
   const result=e.results[e.resultIndex??0];
   if(!result||result.isFinal===false)return;
   const spoken=result[0]?.transcript||'';
   suspend();quietTurns=0;voiceNote='';
   if(!handleSpeech(spoken)){
    voiceNote=++missed===1?'잘 못 들었어. 한 번 더 말해 줄래?':'“힌트”라고 말해도 돼.';
   }else missed=0;
   queueListen(285);
  };
  r.onerror=e=>{
   if(activeListener!==r)return;
   suspend();speechError(e.error);
  };
  r.onend=()=>{
   if(activeListener!==r)return;
   clearTimeout(idleTimer);activeListener=null;heard=false;silence();
  };
  r.start();paintVoice();
 }catch(e){speechError(e.name==='NotAllowedError'?'not-allowed':'unavailable')}
}
function handleSpeech(spoken){
 const c=DoraniVoice.command(spoken);
 if(c){
  if(c.buddy!==undefined)s.buddy=c.buddy;
  if(c.action==='friend'){s.buddy=(s.buddy+1)%buddies.length;draw(true);toast(current()[1]+' · '+languages[s.lang][2]);return true}
  switch(c.action){
   case 'switch':{
    if(c.lang!==undefined){
     s.lang=c.lang;s.caption=0;clearHint();
     if(s.bridge&&s.lang===0){s.picks.push(s.bridge);clearTurn()}
    }
    draw(true);toast(current()[1]+' · '+languages[s.lang][2]);return true;
   }
   case 'quiet':disarm();return true;
   case 'stop':reset(true);return true;
   case 'restart':reset(false);return true;
   case 'undo':if(!s.bridge)s.picks.pop();clearTurn();draw(true);return true;
   case 'next':
    if(s.bridge)accept(s.bridge);
    else if(done())reset(false);
    else{s.hint=1;draw()}
    return true;
   case 'show':case 'keys':case 'sound':
    if(c.action==='sound'&&s.lang!==1){voiceNote='이 대사는 글로 함께 보자.';return true}
    s.caption={show:0,keys:1,sound:2}[c.action];clearHint();draw(true);return true;
   case 'hint':case 'example':case 'hide':
    if(s.bridge||done()){draw(true);return true}
    s.hint={hint:1,example:2,hide:0}[c.action];draw();return true;
   case 'slow':case 'greet':case 'play':
    draw();
    if(clip()!==null)play(c.action==='slow'?'slow':'line');
    else{s.show=true;draw();voiceNote='이 대사는 글로 함께 보자.'}
    return true;
  }
 }
 if(done())return false;
 const reply=DoraniVoice.answer(spoken,options());
 if(!reply)return false;
 accept(reply.key,reply.korean&&s.bridge!==reply.key);
 return true;
}
async function localState(){
 if(!Recognizer)return 'missing';
 try{
  if(typeof Recognizer.available!=='function'||!('processLocally' in Recognizer.prototype))return 'unavailable';
  return await Recognizer.available(modelOptions);
 }catch{return 'unavailable'}
}
function setupPanel(){
 const downloading=setup==='working';
 const instructions={
  downloadable:'처음 한 번만 한국어 음성 인식 팩을 내려받아요. 그다음부터는 이 기기에서 말을 알아들어요.',
  working:'기기에 음성 인식을 준비하고 있어요. 조금만 기다려 주세요.',
  missing:'이 브라우저에서는 음성 인식을 쓸 수 없어요. 최신 Chrome에서 열어 주세요. 힌트로 그림을 고를 수도 있어요.',
  unavailable:'이 기기에서는 기기 내 음성 인식을 준비할 수 없어요. 브라우저의 기본 인식을 쓰면 음성이 외부 서비스로 전송될 수 있어요. 보호자가 직접 시연할 때만 사용해 주세요.',
  failed:'기기 내 음성 인식을 준비하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
 };
 const button=setup==='missing'?btn('close','그림으로 체험하기','main-btn'):downloading?'<div class="level"><i></i><i></i><i></i><i></i><i></i></div>':setup==='unavailable'?btn('allow-browser','보호자가 기본 인식 사용','main-btn'):btn('install',setup==='failed'?'다시 준비하기':'이 기기에 받기','main-btn');
 return `<div class="setup-view"><p role="status">${instructions[setup]}</p><div class="call-row">${button}</div></div>`;
}
function activate(mode){
 engine=mode;
 if(panel==='setup')shut(false);
 if(document.hidden||s.home)return;
 armed=true;quietTurns=0;missed=0;voiceNote='';
 if(openedFromHome&&s.auto&&clip()!==null&&!playing)play();
 openedFromHome=false;queueListen(120);
}
async function arm(fromHome=false){
 if(armed||s.home||panel)return;
 openedFromHome=fromHome;
 if(engine){activate(engine);return}
 const ticket=++session;
 voiceNote='음성 인식을 확인하고 있어요.';paintVoice();
 const state=await localState();
 if(session!==ticket||document.hidden||panel||s.home)return;
 voiceNote='';
 if(state==='available'){activate('local');return}
 setup=(state==='downloading'||state==='downloadable')&&typeof Recognizer.install==='function'?'downloadable':state==='missing'?'missing':'unavailable';
 openPanel('setup');
}
async function installModel(){
 if(panel!=='setup'||setup==='working')return;
 const ticket=++session;
 setup='working';renderPanel();
 let ready=false;
 try{
  ready=await Recognizer.install(modelOptions)&&await localState()==='available';
 }catch{}
 if(session!==ticket||panel!=='setup'||document.hidden)return;
 if(ready)activate('local');
 else{setup='failed';renderPanel()}
}
function action(name,value){
 switch(name){
 case 'buddy':
  if(panel==='settings'){s.buddy=+value;draw();renderPanel()}
  break;
 case 'home':reset(true);break;
 case 'start':
  clearTurn();s.home=false;s.picks=[];s.caption=0;draw();arm(true);break;
 case 'restart':reset(false);break;
 case 'voice':if(armed)disarm();else arm();break;
 case 'install':installModel();break;
 case 'allow-browser':if(panel==='setup'&&setup==='unavailable')activate('browser');break;
 case 'play':play(value);break;
 case 'hint':
  s.hint=(s.hint+1)%3;draw();break;
 case 'reveal':s.show=true;draw();break;
 case 'undo':s.picks.pop();clearTurn();draw(true);break;
 case 'change':s.picks.length=+value;clearTurn();draw(true);break;
 case 'choose':accept(value);break;
 case 'rechoose':clearTurn();s.hint=1;draw();break;
 case 'continue':accept(s.bridge);break;
 case 'close':shut();break;
 case 'say':shut();accept(value);break;
 case 'record':record();break;
 case 'save':releaseMic();break;
 case 'cancel':forgetRecording();recordControls('idle');break;
 case 'hear':hear();break;
 case 'cap':shut();s.caption=+value;clearHint();draw();if(s.caption===2)play();break;
 case 'settings':case 'mic':case 'captions':case 'help':openPanel(name);break;
 case 'skin':case 'size':case 'art':case 'auto':case 'restore':editLook(name,value);break;
 case 'tablet':toggleTablet();break;
 case 'fullscreen':
  (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('이 브라우저에서는 전체 화면을 열 수 없어요.'));
  break;
 }
}
document.addEventListener('click',e=>{
 if(e.target===overlay){shut();return}
 const target=e.target.closest('button[data-do]');
 if(!target||target.disabled||(panel&&!dialog.contains(target)))return;
 action(...target.dataset.do.split(':'));
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(panel)shut();else if(tablet)toggleTablet();else{disarm();stopAudio()}return}
 if(e.key!=='Tab'||!panel)return;
 const els=dialog.querySelectorAll('button:not([disabled])'),first=els[0],last=els[els.length-1];
 if(e.shiftKey&&[first,dialog].includes(document.activeElement)){e.preventDefault();last.focus()}
 else if(!e.shiftKey&&last===document.activeElement){e.preventDefault();first.focus()}
});
function rest(){disarm();stopAudio();if(panel==='mic'||panel==='setup')shut(false)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)rest()});
window.addEventListener('pagehide',rest);
applyLook();draw();
})();

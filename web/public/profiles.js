// The portraits are small, self-contained illustrations. A nickname and an
// avatar index are enough to recognise a profile on another device.
const stroke='fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const icon=(path,cls='')=>'<svg class="profile-icon '+cls+'" viewBox="0 0 24 24" '+stroke+' stroke-width="2.2" aria-hidden="true">'+path+'</svg>';
const close=icon('<path d="M6 6l12 12M6 18 18 6"/>');
const chevron=icon('<path d="m7 10 5 5 5-5"/>','profile-chevron');
const edit=icon('<path d="m5 13 10-10q2-2 4 0l2 2q1 2-1 4L10 19l-7 2Z M13 5l6 6"/>');
const tick=icon('<path d="m4 12 5 5L20 6" stroke-width="3"/>');
const mic=icon('<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/>');
const plus=icon('<path d="M12 5v14M5 12h14"/>');
const circle=(cx,cy,r,color)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+color+'"/>';
const pair=svg=>svg+'<g transform="translate(80 0) scale(-1 1)">'+svg+'</g>';
const head=fill=>'<path d="M40 22c16 0 28 12 28 28S55 72 40 72 12 66 12 50s12-28 28-28Z" fill="'+fill+'"/>';
const eyes=pair('<ellipse cx="29" cy="48" rx="3.6" ry="4.6" fill="#302720"/>'+circle(28,46,1.2,'white'));
const smile='<path d="M35 54q5 8 10 0" '+stroke+' stroke-width="2.4"/>';
const muzzle='<path d="M32 54q3 6 8 0 5 6 8 0" '+stroke+' stroke-width="2.1"/><path d="M36 51q4-2 8 0-4 7-8 0Z" fill="currentColor"/>';
const blush=pair('<ellipse cx="20" cy="55" rx="4.6" ry="3.2" fill="#ff9385"/>');
const animals=[
 ['토끼','#b7eddd',pair('<g transform="rotate(-14 28 24)"><ellipse cx="28" cy="24" rx="9" ry="19" fill="#fffdfa"/><ellipse cx="28" cy="23" rx="4.4" ry="13" fill="#ffb6b5"/></g>')+head('#fffdfa')+blush+eyes+muzzle],
 ['여우','#ffdf9e',pair('<path fill="#ed6c2f" d="M14 41Q8 6 15 12l25 15Z"/><path fill="#8d462b" d="M17 21l3 14 9-6Z"/>')+
  head('#ff8e3f')+'<path d="M11 45q18-5 29 8 11-13 29-8 1 22-29 28-30-6-29-28Z" fill="#fff8df"/>'+blush+eyes+
  '<path fill="#39291f" d="M34 55q6-3 12 0 0 5-6 6-6-1-6-6Z"/>'],
 ['판다','#cfdbff',pair(circle(18,26,12,'#3c4253'))+head('#fffefa')+pair('<ellipse cx="28" cy="47" rx="8" ry="10" transform="rotate(32 28 47)" fill="#4a4b59"/>')+eyes+blush+muzzle],
 ['병아리','#ffe2cc','<path fill="#f8aa1e" d="M36 29Q18 9 40 18q19-18 7 10Z"/>'+head('#ffd644')+eyes+blush+
  '<path d="M32 53q8-10 16 0-8 12-16 0Z" fill="#ff8529"/><path d="M34 53h12" stroke="#d86421" stroke-width="1.7" stroke-linecap="round"/>'],
 ['고양이','#ffd6e1',pair('<path fill="#8775bb" d="M12 43q-4-39 5-30l22 15Z"/><path fill="#ffb6c2" d="m18 21 2 12 8-5Z"/>')+
  head('#b3a2e1')+pair('<path d="M32 24l2 9" stroke="#8775bb" stroke-width="4" stroke-linecap="round"/>')+
  '<ellipse cx="40" cy="60" rx="15" ry="10" fill="#fff6ed"/>'+eyes+blush+muzzle+pair('<path d="m23 54-14-2m15 6-12 3" stroke="#614e83" stroke-width="2" stroke-linecap="round"/>')],
 ['개구리','#cbf3f9',pair(circle(24,31,14,'#6ccb87'))+head('#71d890')+
  pair(circle(24,32,9,'#fffef0')+circle(25,32,5,'#313f30')+circle(23,30,1.6,'white')+circle(36,42,1.7,'#2c8a5e')+
   '<ellipse cx="21" cy="48" rx="5" ry="3.6" fill="#ffac9f"/>')+
  '<path d="M28 48q12 16 24 0" '+stroke+' stroke-width="2.7"/>'],
 ['곰','#ffebc2',pair(circle(19,24,12,'#b4794b')+circle(19,24,7,'#89502b'))+head('#dc9659')+blush+
  '<ellipse cx="40" cy="58" rx="12" ry="10" fill="#ffe1ad"/>'+eyes+muzzle],
 ['고래','#dadaff','<path d="M39 27q-1-14-10-12m13 11q2-14 10-13" stroke="#5198e5" stroke-width="4" fill="none" stroke-linecap="round"/>'+
  circle(23,12,3,'#5198e5')+circle(58,16,3,'#5198e5')+pair('<path d="M20 48Q-6 54 13 61l10-1Z" fill="#4588d3"/>')+head('#62b8f7')+
  '<path fill="#fcfeff" d="M14 59q26-13 52 0C57 77 23 77 14 59Z"/>'+eyes+blush+smile]
];
export function profileFace(index){
 const [,background,portrait]=animals[index]||animals[0];
 return '<svg class="profile-face" viewBox="0 0 80 80" aria-hidden="true" color="#493121">'+circle(40,40,40,background)+portrait+'</svg>';
}

export function profileChip(profile,btn,esc){
 if(!profile)return '';
 const name=esc(profile.name);
 return btn('profiles',profileFace(profile.avatar)+'<span class="profile-name">'+name+'</span>'+chevron,
  'profile-chip','aria-haspopup="dialog" aria-label="'+name+' 프로필 바꾸기" title="'+name+' 프로필 바꾸기"');
}

function chooser(profiles,active,btn,esc){
 const rows=profiles.map(p=>{
  const selected=p.id===active;
  const name=esc(p.name);
  const status=selected?'<span class="profile-status">'+tick+'사용 중</span>':chevron;
  const choose=btn('profile-switch:'+esc(p.id),profileFace(p.avatar)+'<span class="profile-name">'+name+'</span>'+status,
   'profile-select',selected?'disabled aria-current="true"':'aria-label="'+name+' 프로필로 전환"');
  return '<li'+(selected?' class="profile-current"':'')+'>'+choose+
    btn('profile-edit:'+esc(p.id),edit,'profile-pencil','aria-label="'+name+' 프로필 수정" title="수정"')+'</li>';
 }).join('');
 const next=profiles.find(p=>p.id!==active);
 const hint=next?'<div class="profile-hint">'+mic+'<div>대화 중에는 이렇게 말해 봐!<strong>“토키야, '+esc(next.name)+' 프로필로 바꿔 줘.”</strong></div></div>':'';
 return '<p>진도와 레벨, 출석, 대화 기록을 아이별로 관리해요.</p>'+
  '<ul class="profile-list">'+rows+'</ul>'+btn('profile-add',plus+'아이 프로필 추가','profile-add')+hint;
}

// A spelling suggestion, never a legal transliteration. Parent spelling wins.
const initials='g kk n d tt r m b pp s ss _ j jj ch k t p h'.split(' ');
const vowels='a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ');
const finals='_ k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(' ');
export function englishSpelling(name){
 if(!/^[가-힣]+$/.test(name))return name;
 const latin=[...name].map(c=>{
  const index=c.charCodeAt(0)-0xac00;
  return initials[Math.floor(index/588)]+vowels[Math.floor(index/28)%21]+finals[index%28];
 }).join('').replaceAll('_','').replace(/^i(?=[a-z])/,'yi');
 return latin[0].toUpperCase()+latin.slice(1);
}
export function childGreeting(child){
 const name=child?.name;
 if(!name||/^(첫째|둘째|셋째|넷째|다섯째|여섯째|일곱째|여덟째)$/.test(name))return null;
 const suffix=/[가-힣]$/.test(name)?((name.charCodeAt(name.length-1)-0xac00)%28?'아':'야'):'';
 return {ko:'안녕, '+name+suffix+'!',en:'Hi, '+(child.englishName||englishSpelling(name))+'!'};
}
function nameFields(child,esc,editing=false){
 const field=(key,label,value,placeholder,length,extra='')=>
  '<label class="name-'+key+'">'+label+'<input '+(editing&&key==='name'?'id="profile-name" ':'')+
  'name="'+key+'" type="text" value="'+esc(value||'')+'" placeholder="'+esc(placeholder)+'" maxlength="'+length+'" autocomplete="off" spellcheck="false" '+extra+'></label>';
 return '<div class="child-names">'+
  field('surname','성 <small>선택</small>',child?.surname,'전',16)+
  field('name','이름 또는 별명',child?.name,'이준',10,'required')+
  field('englishName','영어로 부를 이름 <small>선택</small>',child?.englishName,englishSpelling(child?.name||'')||'Yijun',24,'lang="en" autocapitalize="words"')+
  '<p class="name-preview" aria-live="polite"></p></div>';
}
export function previewName(fields){
 const name=fields.querySelector('[name=name]').value.trim();
 const input=fields.querySelector('[name=englishName]');
 const englishName=input.value.trim();
 input.placeholder=englishSpelling(name)||'Yijun';
 const greeting=childGreeting({name,englishName});
 fields.querySelector('.name-preview').textContent=greeting?greeting.ko+'  '+greeting.en:'';
}
function childCard(index,btn,esc){
 return '<div class="child-card"><div class="child-index">'+profileFace(index)+'<strong>아이 '+(index+1)+'</strong>'+
  (index>0?btn('family-remove','삭제','child-remove','aria-label="아이 '+(index+1)+' 입력란 삭제"'):'')+
  '</div>'+nameFields(null,esc)+'</div>';
}
function setupForm(btn,esc){
 return '<form id="family-form"><p>함께 배울 아이가 몇 명인가요?</p>'+
  '<div class="family-count">'+btn('family-one','한 명','','aria-pressed="true"')+
  btn('family-many','두 명 이상','','aria-pressed="false"')+'</div>'+
  '<div class="child-cards">'+childCard(0,btn,esc)+'</div>'+
  btn('family-add',plus+'아이 추가','family-add','hidden')+
  '<p class="family-tip">성은 빼고 이름만 불러요. 다음 화면에서 아이별로 유튜브 시청 기록을 캡처해 올리거나 관심사를 직접 고를 수 있어요.</p>'+
  '<button type="submit" class="profile-primary">다음 · 아이별 관심사</button>'+
  btn('family-skip','이름은 나중에 입력할게요','family-skip')+'</form>';
}
// Keep extra rows only for the lifetime of this form. Detached inputs do
// not participate in validation or saving when "한 명" is selected.
const siblingDrafts=new WeakMap();
export function resizeFamily(form,action,btn,esc){
 const cards=form.querySelector('.child-cards');
 const many=action==='family-many';
 if(many&&cards.children.length>1)return;
 if(action==='family-one'&&cards.children.length>1){
  const siblings=[...cards.children].slice(1);
  siblingDrafts.set(form,siblings);
  siblings.forEach(row=>row.remove());
 }else if(action==='family-remove'){
  if(cards.children.length>1)cards.lastElementChild.remove();
 }else if(many&&siblingDrafts.has(form)){
  cards.append(...siblingDrafts.get(form));
  siblingDrafts.delete(form);
 }else if(action!=='family-one'&&cards.children.length<8){
  cards.insertAdjacentHTML('beforeend',childCard(cards.children.length,btn,esc));
  cards.lastElementChild.scrollIntoView({block:'nearest'});
 }
 const n=cards.children.length;
 form.querySelector('[data-do=family-one]').setAttribute('aria-pressed',String(n===1));
 form.querySelector('[data-do=family-many]').setAttribute('aria-pressed',String(n>1));
 form.querySelector('[data-do=family-add]').hidden=n===1||n===8;
}

function editor(profiles,target,active,btn,esc){
 const avatar=target?.avatar??Math.max(0,animals.findIndex((_,i)=>!profiles.some(p=>p.avatar===i)));
 const options=animals.map(([label],i)=>'<label><input type="radio" name="avatar" value="'+i+'"'+(i===avatar?' checked':'')+'>'+
  '<span>'+profileFace(i)+label+'<i>'+tick+'</i></span></label>').join('');
 return '<form id="profile-form">'+
  nameFields(target,esc,true)+
  '<p id="profile-name-tip">이름은 한글 또는 영문 10자까지 쓸 수 있어요. 성은 인사할 때 부르지 않아요.</p>'+
  '<fieldset><legend>내 그림</legend><div class="profile-avatars">'+options+'</div></fieldset>'+
  '<div class="profile-actions">'+btn('profiles','취소','profile-secondary')+
  '<button type="submit" class="profile-primary" data-do="profile-save">'+(target?'저장하기':'만들고 시작하기')+'</button></div>'+
  (target&&target.id!==active?btn('profile-remove:'+esc(target.id),'이 프로필 삭제','profile-delete'):'')+'</form>';
}

function confirmation(target,btn,esc){
 return '<div class="profile-removal">'+profileFace(target.avatar)+'<strong>'+esc(target.name)+'</strong>'+
  '<p>이 프로필의 학습 진도, 레벨, 출석과 대화 기록을 모두 지워요. 한 번 지우면 되돌릴 수 없어요.</p></div>'+
  '<div class="profile-actions">'+btn('profiles','취소','profile-secondary')+
  btn('profile-confirm:'+esc(target.id),'프로필 삭제','profile-danger')+'</div>';
}

export function profileView({profiles=[],activeProfile,mode='list',id,error},btn,esc){
 const target=profiles.find(p=>p.id===id);
 let title='우리 집 프로필',body;
 if(mode==='setup'){
  title='어떻게 불러 줄까요?';body=setupForm(btn,esc);
 }else if(mode==='add'||(mode==='edit'&&target)){
  title=mode==='add'?'아이 프로필 추가':'프로필 수정';
  body=editor(profiles,mode==='edit'?target:null,activeProfile,btn,esc);
 }else if(mode==='remove'&&target&&id!==activeProfile){
  title='프로필을 지울까요?';
  body=confirmation(target,btn,esc);
 }else body=chooser(profiles,activeProfile,btn,esc);
 return '<section class="profiles-view"><header class="profiles-head"><img src="/icon-180.png" width="38" height="38" alt="">'+
  '<h2 id="dialog-title">'+title+'</h2>'+btn('close',close,'profile-close','aria-label="닫기"')+'</header>'+
  '<div class="profiles-body">'+body+'<p role="alert" data-profile-error'+(error?'':' hidden')+'>'+esc(error||'')+'</p></div></section>';
}

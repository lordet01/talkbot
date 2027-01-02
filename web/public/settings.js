import {storyLabel} from './story-memory.js';
import {titles,roles,detailOf,colorOf} from './play-recall.js';
import {sceneTitle} from './play-context.js';
import {profileFace} from './profiles.js';

const paths={
 letter:'<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m4 7 8 6 8-6"/>',
 chart:'<path d="M4 20v-6m6 6V9m6 11V5M3 9l6-5 4 1 5-3" transform="translate(1 0)"/>',
 chat:'<path d="M4 17c-1-1-1-3-1-6s0-5 2-6c3-2 12-2 14 0 2 1 2 4 2 6s0 5-2 6q-2 1-8 1l-5 3v-3z"/><path d="M8 10h8m-8 4h4"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 face:'<circle cx="12" cy="12" r="9"/><path d="M8 10v1m8-1v1m-7 3q3 4 6 0"/>',
 photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="15.5" cy="8.5" r="1"/>',
 heart:'<path d="M12 20C-7 8 7 0 12 7c5-7 19 1 0 13Z"/>',
 sound:'<path d="M4 9h3l5-4v14l-5-4H4zm12-1q4 4 0 8m3-11q6 7 0 14"/>',
 screen:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8m-4-3v3"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2q0-5 8-5t8 5v2"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9q0-2.5 3-2.5c3.5 0 4 3.5 1.5 5Q12 12.2 12 14m0 3h.01"/>',
 install:'<path d="M12 15V3m-4 4 4-4 4 4M6 10H4v10h16V10h-2"/>',
 arrow:'<path d="m9 5 7 7-7 7"/>'
};
const glyph=id=>'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>';
export const settingsArrow='<span class="pref-arrow">'+glyph('arrow')+'</span>';
function buildInfo(release,builtAt,esc){
 // Show the loaded page's build in Korean time, even on devices abroad.
 const stamp=Date.parse(builtAt);
 const local=Number.isFinite(stamp)?new Date(stamp+9*3600000).toISOString().slice(0,16).replaceAll('-','.').replace('T',' '):'';
 const time=local?'<time datetime="'+esc(builtAt)+'">'+local+'</time>':'—';
 return '<footer class="pref-footer"><small class="publisher">myme.corp.ou</small>'+
  '<dl><dt>현재 버전</dt><dd>'+esc(release||'개발용')+'</dd>'+
  '<dt>마지막 빌드</dt><dd>'+time+'</dd></dl></footer>';
}
export function parentSettings({profile,child,friend,buddy,install,chatting,btn,esc,release,builtAt}){
 const signed=profile?.loggedIn;
 const group=(title,items)=>'<section class="pref-group"><h3>'+title+'</h3><div class="pref-list">'+items+'</div></section>';
 const row=(action,id,title,detail='',subtitle='',toggle=null)=>{
  const control=toggle===null?'<span class="pref-detail">'+detail+'</span>'+settingsArrow:'<span class="switch"></span>';
  return btn(action,'<span class="pref-icon '+id+'">'+glyph(id)+'</span><span class="pref-label">'+title+
   (subtitle?'<small>'+subtitle+'</small>':'')+'</span>'+control,'pref-row',toggle===null?'':'aria-pressed="'+toggle+'"');
 };
 const account=signed?row('account','user','보호자 계정',profile.auth?'로그인됨':''):'';
 const intro=child?btn('profiles',profileFace(child.avatar)+
  '<span class="pref-name"><strong>'+esc(child.name)+'</strong><small>'+
   (profile.turns?'지금까지 '+profile.turns+'번 대화했어요':'첫 대화를 기다리고 있어요')+'</small></span>'+
  '<span class="pref-manage">프로필 관리</span>'+settingsArrow,'pref-profile'):
  profile?row('account','user',profile.auth?'보호자 로그인':'보호자 계정','',profile.auth?'아이별로 진도와 출석을 관리해요.':'로그인 없이 체험 중이에요.'):'연결 확인 중…';
 const personal=!!profile?.picnic?.personal;
 const memory=signed&&profile.memory;
 const saved=memory?.enabled&&sceneTitle(memory.key);
 const when=memory?.age===0?'오늘':memory?.age===1?'어제':memory?.age+'일 전';
 const how=memory?.source==='touch'?'화면을 눌러서':memory?.source==='voice'?'목소리로':'글로';
 const note=['act-stop','act-listenStop'].includes(memory?.beat)?' 버스를 멈췄어요. 장난감 자동차로도 Stop! 해 보세요.':' 함께 놀았어요.';
 const multi=memory?.mode==='multi';
 const stories=signed&&profile.stories;
 const storyGroup=stories?group(esc(child?.name||'현재 아이')+' · 자유 대화 기억',
  row('story-memory:'+(stories.enabled?'off':'on'),'chat','관심사와 경험 이어 가기','',
    stories.enabled?'끄면 이 아이의 자유 대화 기억이 모두 지워져요.':'아이가 직접 말한 좋아하는 것과 일상 경험을 최대 8개, 30일간 기억해요.',stories.enabled)+
  (stories.enabled?stories.items.map(x=>row('forget-story:'+x.id,'heart',esc(storyLabel(x)),'지우기',
    (x.told===0?'오늘':x.told===1?'어제':x.told+'일 전')+' 들려준 이야기 · '+(30-x.told)+'일 남음')).join('')+
    (stories.items.length?row('story-memory:clear','chat','자유 대화 기억 모두 지우기','','다음 대화부터 새로 기억해요.'):''):'')+
  '<p class="memory-note">기억에는 주제와 날짜만 남겨요. 이름, 음성, 대화 원문은 넣지 않아요. 대화 기록과 지난 놀이는 따로 관리해요.</p>'):'';
 const mode=(value,title,note,selected)=>btn('play-memory:'+value,
   '<span class="pref-label">'+title+'<small>'+note+'</small></span><span class="memory-dot" aria-hidden="true"></span>',
   'pref-row memory-choice','aria-pressed="'+selected+'"');
 const bookmark=memory?group(esc(child?.name||'현재 아이')+' · 지난 놀이',
  mode('off','기억 안 함',memory.enabled?'끄면 이 아이의 놀이 기억을 모두 지워요.':'다음 만남에 지난 놀이를 꺼내지 않아요.',!memory.enabled)+
  mode('on','최근 한 놀이 · 14일',multi?'14일 안의 최근 한 건만 남기고 나머지는 지워요.':'마지막으로 한 놀이를 이어 가요.',memory.enabled&&!multi)+
  mode('multi','여러 놀이 · 최대 3개 · 30일','놀이에서 정한 역할과 색, 마지막 행동을 기억해요.',multi)+
  (saved?row('play-memory:clear','heart',esc(saved),'지우기',when+' '+how+note):'')+
  (multi?memory.items.map(x=>row('forget-scene:'+x.id,'book',esc(titles[x.id]),'지우기',
    esc([x.role&&roles[x.role]+' 역할',colorOf(x),detailOf(x),x.paused&&'오늘은 쉬기',x.remaining+'일 남음'].filter(Boolean).join(' · ')))).join('')+
    (memory.items.length?row('play-memory:clear','heart','놀이 기억 모두 지우기','','기억 설정은 그대로 유지해요.'):''):'')+
  '<p class="memory-note">놀이 기억에 대화 원문은 저장하지 않아요. 대화 기록, 관심사와 학습 진도는 따로 관리해요.</p>'):'';
 return '<div class="settings-view parent-menu">'+intro+
  group('학습과 기록',
   (signed?row('letters','letter','토키의 하루 편지'):'')+
   row('growth','chart','학습 진도와 출석')+
   (signed?row('records','chat','대화 기록',profile.historyEnabled?'저장 중':'저장 꺼짐'):chatting?row('archive','chat','이번 대화 보기'):'')+
   row('learn','book','오늘의 영어','레벨 확인 · 책장'))+
  group('대화와 화면',
   row('friends','face','이야기 친구','<span class="pref-portrait sheet pos'+buddy+'"></span>'+esc(friend))+
   (signed?row('interests','photo','우리 아이 관심사',profile.interests?.topics?.length?profile.interests.topics.length+'개':'','유튜브 스크린샷으로 첫 대화 주제를 골라요.'):'')+
   (signed?row('personal','heart','대화에서 놀이 추천','',personal?'최근 30일 중 이틀 이상 좋아한다고 한 주제로 대화를 시작해요. 끄면 이 주제를 지워요.':'좋아한다고 말한 주제를 30일간 기억해요.',personal):'')+
   row('soundSettings','sound','소리와 쉬는 시간')+
   row('displaySettings','screen','화면 꾸미기'))+
  storyGroup+bookmark+group('이용 안내',account+row('help','help','말로 바꾸는 방법')+
   (install?row('install','install','홈 화면에 추가'):''))
  +buildInfo(release,builtAt,esc)+'</div>';
}

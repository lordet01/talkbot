// Ordinals refer to the order shown in the profile chooser. Never select by a
// partial name, speech similarity or an inferred speaker identity.
const ordinals=[
 ['첫째','첫번째','첫','일번','first','1st'],
 ['둘째','두번째','second','2nd'],
 ['셋째','세번째','삼번','third','3rd'],
 ['넷째','네번째','사번','fourth','4th'],
 ['다섯째','다섯번째','오번','fifth','5th'],
 ['여섯째','여섯번째','육번','sixth','6th'],
 ['일곱째','일곱번째','칠번','seventh','7th'],
 ['여덟째','여덟번째','팔번','eighth','8th'],
 ['아홉째','아홉번째','구번','ninth','9th'],
 ['열째','열번째','십번','tenth','10th']
];

// Keep the existing voice controls available even if a child shares a name
// with a character. An explicit "프로필" still selects that child's profile.
const otherControls=new Set((
 '한국말 한국어 우리말 한글 코리안 korean 영어 잉글리시 잉글리쉬 english 일본말 일본어 일어 재패니즈 japanese 중국말 중국어 만다린 차이니즈 chinese mandarin '+
 '디노 디노우 디너 디노공룡 공룡 아기공룡 공룡친구 dino dinosaur 토비 토비이 토비로봇 로봇토비 로봇 로보트 라디오로봇 toby robot '+
 '모모 수달 수달모모 모모수달 momo otter 바우 바오 강아지 구조견 멍멍이 강아지바우 바다구조견 bau puppy '+
 '루루 룰루 루루요정 요정루루 요정 별빛요정 lulu fairy 토키 토키쌤 토키선생님 호주토끼 토끼 토끼선생님 토끼쌤 talky '+
 '친구 다른친구 다음친구 캐릭터 언어 목소리 뒤 앞 다음 이전'
).split(' '));

export function profileIntent(text,profiles=[],activeProfile){
 if(typeof text!=='string'||text.length>160)return null;
 const line=text.normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'")
  .replace(/[.,?!~…。\s]+$/u,'').replace(/\s+/g,' ');
 if(!line||/말고|아니고|하지마|바꾸지|지말|싫어|\b(?:no|not|never|don't|dont)\b/.test(line))return null;

 function resolve(names,explicit=true){
  if(!explicit&&names.some(name=>otherControls.has(name)))return null;
  const matches=new Set();
  for(const name of names){
   for(const p of profiles)if(p.name.toLowerCase()===name)matches.add(p.id);
   if(!explicit)continue;
   const number=/^([1-9]\d*)(?:번|번째)?$/.exec(name);
   const index=number?Number(number[1])-1:ordinals.findIndex(group=>group.includes(name));
   if(profiles[index])matches.add(profiles[index].id);
  }
  if(!matches.size)return explicit?{action:'missing'}:null;
  if(matches.size>1)return {action:'ambiguous'};
  const [id]=matches;
  return id===activeProfile?{action:'current'}:{action:'switch',id};
 }

 const ko=line.replace(/\s/g,'').replace(/^(?:토키야|토키쌤|토키선생님|토끼야)[,.!~]*/,'');
 if(/^프로필(?:목록)?(?:을|들|들을)?(?:좀)?(?:보여|열어|띄워|알려)(?:줘|줄래|주세요|줘요|줄래요)?$/.test(ko))return {action:'list'};
 if(/^[가-힣a-z0-9]{0,12}프로필(?:을|로)?(?:새로|하나|좀)?(?:(?:추가|삭제|관리|수정)(?:해)?|만들어|지워|없애)(?:줘|줄래|주세요|줘요|줄래요)?$/.test(ko))return {action:'manage'};
 const command=/^(.+?)(?:좀)?(?:바꿔|바꾸자|바꿀래|(?:전환|변경)(?:해)?)(?:줘|줄래|주세요|줘요|줄래요|요)?$/.exec(ko);
 if(command){
  const target=command[1];
  if(/^프로필(?:을)?$/.test(target))return {action:'list'};
  const named=/^([가-힣a-z0-9]{1,12})프로필(?:으로|로|을)?$/.exec(target);
  if(named)return resolve(named[1].endsWith('의')?[named[1],named[1].slice(0,-1)]:[named[1]]);
  const to=/^(프로필을?)?([가-힣a-z0-9]{1,12})로$/.exec(target);
  if(to){
   const name=to[2];
   return resolve(name.endsWith('으')?[name,name.slice(0,-1)]:[name],!!to[1]);
  }
 }

 const en=line.replace(/^(?:hey )?talky[,!]? /,'').replace(/^(?:please |can you |could you )/,'').replace(/,? please$/,'');
 if(/^(?:show|open|list)(?: me)?(?: the| my| our| all)? profiles?$/.test(en)||/^(?:switch|change) profiles?$/.test(en))return {action:'list'};
 if(/^(?:add|create|make|remove|delete|manage|edit|rename) (?:[a-z가-힣0-9']+ ){0,3}profiles?(?: [a-z가-힣0-9]+)?$/.test(en))return {action:'manage'};
 const profile=/^(?:switch|change)(?: my| the)? profile to ([a-z가-힣0-9]+)$/.exec(en)
  ||/^(?:switch|change) to (?:the )?([a-z가-힣0-9]+)(?:'s|')? profile$/.exec(en)
  ||/^(?:switch|change) to profile ([a-z가-힣0-9]+)$/.exec(en);
 if(profile)return resolve([profile[1]]);
 const shorthand=/^switch to ([a-z가-힣]+)$/.exec(en);
 return shorthand?resolve([shorthand[1]],false):null;
}

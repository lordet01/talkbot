// Only dictionary keys cross the session boundary. A scene key describes
// the script, not evidence that the child personally chose its role.
const groups={whistle:'train',engine:'train',passenger:'train',driver:'dinosaur',bus:'dinosaur',dino:'dinosaur',puppy:'dog',ball:'ball',teacher:'teacher'};
export const groupOf=k=>Object.hasOwn(groups,k)?groups[k]:null;
export const titles={train:'기차',dinosaur:'공룡 버스',dog:'강아지 그림책',ball:'공놀이',teacher:'선생님 놀이'};
export const roles={whistle:'칙칙',engine:'폭폭',driver:'기사님',dino:'손님',teacher:'선생님'};
const steps={
 train:{2:'터널 통과',3:'다리 건너기',4:'별빛 역 도착'},
 dinosaur:{narrow:'좁은 문 발견',open:'지붕 열기',roof:'지붕 열기',go:'버스 출발',listenGo:'버스 출발',stop:'버스 정지',listenStop:'버스 정지'},
 dog:{1:'발자국 발견',2:'작은 문 발견',3:'문 열기',4:'방석 발견'},
 ball:{roll:'공 굴리기',catch:'공 잡기'}
};
export const detailOf=item=>steps[item.id]?.[item.beat.slice(4)];
export const colorOf=item=>item.color==='blue'?'파란색':item.color==='red'?'빨간색':'';
export const finished=item=>item.beat==='act-4'||item.key==='passenger'&&item.beat==='act-3';
export function eventFor(landing,word,source){
 const id=groupOf(landing?.topic),beat=landing?.stage?.slice(4);
 if(!id||!landing.stage?.startsWith('act-'))return;
 if(source==='touch'){
  if(({train:['2','3'],dinosaur:['roof','stop','go'],dog:['0','1','2','3','4'],ball:['roll','catch']})[id]?.includes(beat))return 'touch';
  return;
 }
 const t=word.normalize('NFKC').replace(/[^가-힣a-zA-Z]/g,'').toLowerCase();
 if(/^(?:응+|네+|웅+|그래|좋아|해봐|알겠어|몰라|모르겠어|다음|계속|도와줘|했어|됐어|한번더|할래|해줘|맞아|그럼|또|못해|어려워|어떻게해|너부터해|해볼래|보여줘|좋아요)$/.test(t))return;
 if(beat==='0'&&/내가|나는|난|제가|나(?:는)?(?:기사|손님|칙칙|폭폭|선생님)|너는손님|토키가손님/.test(t)&&roles[landing.topic])return 'role';
 if(id==='train'&&['red','blue'].includes(beat)&&/빨|파/.test(t))return 'color';
 if(beat==='0'&&/공룡버스|강아지그림책|강아지기차|강아지가.*기차|강아지역할|공놀이|공룡.*기사/.test(t))return 'choose';
 if(detailOf({id,beat:landing.stage})&&/칙칙|치치|틱틱|폭폭|포포|폭포|멍|왈|다음장|한장더|넘겨|열|딸깍|좁|걸렸|못타|너무커|안들어|출발|부릉|스톱|스탑|정지|멈춰|잡아|굴려|^(?:고|고고|go)$/.test(t))return 'act';
}
export function validEvent(key,beat,event,source){
 const id=groupOf(key);
 if(!id)return false;
 if(source==='touch')return event==='touch'&&eventFor({stage:beat,topic:key},'',source)==='touch';
 if(event==='role')return !!roles[key]&&beat==='act-0';
 if(event==='color')return id==='train'&&['act-red','act-blue'].includes(beat);
 if(event==='choose')return beat==='act-0'&&!['driver','teacher','whistle','engine'].includes(key);
 return event==='act'&&!!detailOf({id,beat});
}

const noun=t=>/버스|공룡|기사/.test(t)?'dinosaur':/기차|칙칙|폭폭/.test(t)?'train':/강아지|그림책/.test(t)?'dog':/공놀이|공굴리/.test(t)?'ball':/선생님놀이/.test(t)?'teacher':null;
export function pastIntent(t){
 if(/^(?:우리|나|내가)?(?:어제|그제|그저께|저번에|지난번에?|전에|지난|예전에|오늘)/.test(t)){
  if(/엄마|아빠|친구|할머니|할아버지|유치원|친척|가족|실제로|싫|말고|안할|이미|했잖아$/.test(t))return false;
  if(/(?:무슨(?:얘기|이야기)(?:를)?했(?:지|어|더라)|뭐하고놀았더라|뭐했어|뭐했지|뭐였지|뭐였어|누구였지|무슨역할이었지|뭐하고놀았어|뭐하고놀았지|뭘했지|뭐했더라|어디까지했어|어디까지했지)$/.test(t))return true;
  if(/(?:무슨색|어떤색|역할|기사|칙칙|폭폭|손님|그림책)/.test(t)&&/(?:였지|였어|이었지|이었어|읽었지|했었지|기억나|기억해|이었더라)$/.test(t))return true;
  if(!t.startsWith('오늘')&&/(?:하던|했던|놀던|이어|다시|계속|놀이|이야기|버스|기차|공룡|강아지)/.test(t)&&
     /(?:기억나|기억해|이어줘|하자|할래|해줘|계속|다시해|놀자|이어서|할까|해볼까|하고싶어|하던거|이야기해줘|했지)$/.test(t))return true;
 }
 return /^(?:나도|내가|나는|난)(?:기사님?|손님|칙칙|폭폭)(?:이)?였지$/.test(t);
}
export function recollect(t,request,active,thread,memory,contextLine){
 const multi=memory?.mode==='multi',id=noun(t);
 const aside=topic=>({line:contextLine('aside',topic),credit:false,resume:true});
 if(multi&&/^(?:그거|이거|그놀이|이놀이|기차|버스|공룡버스|강아지그림책|공놀이|선생님놀이)?(?:놀이)?(?:는|를|은)?잊어(?:줘|주세요)?$/.test(t)){
  const target=id||groupOf(thread.scene?.topic);
  return {...aside('noMoreRecall'),forget:target||null};
 }
 if(multi&&thread.scene&&!thread.personal&&/^(?:이거|그거|이놀이|그놀이)(?:는|가)?(?:싫어|안할래|말고)$/.test(t))
  return {...aside('different'),dismiss:groupOf(thread.scene.topic)};
 if(multi&&id&&/^(?:또(?:다시)?(?:공룡버스|버스|기차|강아지그림책|공놀이)(?:놀이)?(?:야|해|하자고)|(?:공룡버스|버스|기차|강아지그림책|공놀이)(?:놀이)?(?:가|는|은)?(?:싫어|안할래|말고))$/.test(t))
  return {...aside(id==='train'?'skipTrain':'different'),dismiss:id};
 const explicit=pastIntent(t);
 if(!multi&&/하던|했던|놀던/.test(t)&&memory?.key&&!id)return;
 if(multi&&!thread.recalled&&memory.items.some(x=>!x.paused&&!finished(x))&&
   ['start','returning'].includes(active.stage)&&/^(?:안녕|안뇽|hello|hi)(?:토키야?|talky)?$/.test(t)){
  return aside('familiar');
 }
 const opening=['start','returning','meet','again','called','wave','who','back','interest'].includes(active.stage)||active.stage==='aside'&&active.topic==='familiar';
 const invite=multi&&!thread.recalled&&!thread.personal&&!thread.talkOnly&&!thread.scene&&!thread.held&&opening&&
    (request==='lead'||active.stage!=='interest'&&/^(?:응+|웅+|네+|몰라|모르겠어|좋아|그래)$/.test(t));
 if(!explicit&&!invite)return;
 const age=/그제|그저께/.test(t)?2:t.includes('어제')?1:t.includes('오늘')?0:null;
 const list=thread.noRecall?[]:multi?memory.items:memory?.enabled&&memory.key?
   [{...memory,id:groupOf(memory.key),role:roles[memory.key]?memory.key:null}]:[];
 const candidates=list.filter(x=>!x.paused&&!thread.avoid?.includes(x.id)&&
   (explicit?(!id||x.id===id)&&(age===null||x.age===age):!finished(x)));
 const pref=memory?.preferred||[];
 const item=explicit?candidates[0]:pref.map(k=>candidates.find(x=>x.id===k)).find(Boolean)||candidates[0];
 const roleAsk=/역할|뭐였|누구였|기사|손님|칙칙|폭폭/.test(t)&&!t.includes('색');
 // If a question specifically asks about a different subject, do not
 // substitute the latest unrelated scene just because the date matches.
 const general=/^(?:우리|나|내가)?(?:어제|그제|그저께|저번에|지난번에?|예전에|전에|오늘|지난)(?:우리|우리가|같이|나|난|나는|내가|함께)*(?:뭐|뭘|어디까지|누구|무슨|어떤|역할|(?:하던|했던|놀던)(?:거|놀이|이야기)?|놀이|게임|이야기|얘기|손님)/;
 if(explicit&&!id&&!general.test(t)&&!t.includes('손님'))
  return {...aside('noRecall'),past:true};
 if(!item||roleAsk&&!item.role||/색/.test(t)&&!item.color){
  if(!explicit)return;
  return {...aside(roleAsk?'unknownRole':'noRecall'),past:true};
 }
 const line=contextLine(item.beat,item.key);
 if(!line)return aside('noRecall');
 const when=item.age===1?'어제':item.age===0?'오늘 조금 전에':'지난번에';
 const color=item.color?(item.color==='red'?'빨간 ':'파란 '):'';
 const label=color+titles[item.id];
 const lead=item.role?when+' '+label+'에서 네가 '+roles[item.role]+'이었지!':
   when+' '+label+(item.id==='dog'?'을 읽었지!':item.id==='ball'||item.id==='teacher'?'를 했지!':' 놀이를 했지!');

 const beat=item.beat.slice(4);
 const next={
  dinosaur:beat==='narrow'?'문이 좁았지. 지붕을 열어 보자!':['roof','open'].includes(beat)?'지붕을 열고 공룡이 탔어. 다시 달려 볼까?':['stop','listenStop'].includes(beat)?'버스가 멈췄어. 출발 준비, 부릉부릉!':['go','listenGo'].includes(beat)?'다음 정류장에 손님이 기다려!':'아기 공룡이 기다려. 문을 열자!',
  train:item.key==='passenger'&&beat==='3'?'강아지 손님이 도착했어!':beat==='2'?'터널을 지났어. 다음은 다리야!':beat==='3'?'다리를 건넜어. 별빛 역이 보여!':beat==='4'?'별빛 역에 도착했지!':item.key==='engine'?'내가 먼저 칙칙!':item.key==='passenger'?'강아지 손님, 표 주세요!':'폭폭 할 준비 됐어!',
  dog:['첫 장부터 펼쳐 보자!','발자국을 따라가 보자!','작은 문을 코로 밀어 볼까?','열린 문 뒤를 보자!','폭신한 방석을 찾았지!'][beat],
  ball:beat==='catch'?'잡았던 공을 다시 굴려 보자!':'데굴데굴! 이번엔 내가 잡을게.',
  teacher:'선생님, 제가 손 들었어요!'
 }[item.id];
 line.text=lead+' '+next;
 return {line,credit:false,resume:true,past:true,restoreColor:item.color};
}

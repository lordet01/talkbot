// A closed vocabulary of everyday experiences and interests. No user strings
// become keys, prompts or persistent text. Each hook invites a small response.
const topics={
 red:['빨간색','red','빨간색을 찾아보자. 내 손에는 빨간 사과가 하나 있어!'],
 blue:['파란색','blue','파란 하늘에 구름을 둥실 띄워 보자!'],
 pink:['분홍색','pink','분홍색 구름이 솜사탕처럼 둥실!'],
 yellow:['노란색','yellow','노란 병아리처럼 두 팔을 파닥파닥!'],
 green:['초록색','green','초록 개구리가 폴짝!'],
 purple:['보라색','purple','보라색 포도 한 알을 쏙 떼어 보자!'],
 singing:['노래','singing','내 손을 따라 박수를 짝짝!'],
 dance:['춤','dancing','어깨부터 살랑살랑 흔들어 보자!'],
 firetruck:['소방차','fire truck','내가 사이렌 소리를 낼게. 삐뽀삐뽀!'],
 excavator:['굴착기','excavator','내 팔로 모래를 푹 떠 볼게!'],
 tiger:['호랑이','tiger','크르릉! 내 발톱이 쏙 나왔어.'],
 lion:['사자','lion','갈기를 흔들며 어흥!'],
 giraffe:['기린','giraffe','목을 쭉 뻗어서 높은 잎사귀를 냠!'],
 monkey:['원숭이','monkey','나뭇가지에 대롱대롱 매달려 볼게!'],
 panda:['판다','panda','대나무를 한 입 아작아작!'],
 shark:['상어','shark','등에 지느러미를 쫑긋! 헤엄쳐 보자.'],
 dinosaur:['공룡','dinosaur','쿵, 쿵! 커다란 발자국을 따라가 보자.'],
 train:['기차','train','내가 차장님이야. 칙칙폭폭, 출발합니다!'],
 bus:['버스','bus','삑! 내가 버스 문을 열게.'],
 car:['자동차','car','부릉부릉! 이번엔 내가 터널을 만들어 줄게.'],
 robot:['로봇','robot','삐빅! 내 팔이 로봇처럼 움직여.'],
 plane:['비행기','airplane','두 팔을 쭉 펴면 우리도 슝 날아가!'],
 rocket:['로켓','rocket','내 손가락 로켓이 하늘로 슝!'],
 dog:['강아지','dog','멍멍! 반가워서 꼬리가 살랑살랑해.'],
 cat:['고양이','cat','야옹! 내 손으로 고양이 수염을 만들어 볼게.'],
 bunny:['토끼','rabbit','내 귀가 쫑긋! 토끼가 깡충 뛰어.'],
 elephant:['코끼리','elephant','한 팔로 긴 코를 만들어 볼게. 뿌우!'],
 butterfly:['나비','butterfly','두 손을 모아 팔랑팔랑 날아 보자.'],
 fish:['물고기','fish','내 손이 물고기처럼 살랑살랑 헤엄쳐.'],
 whale:['고래','whale','후우! 커다란 물줄기가 솟았어.'],
 ball:['공','ball','데굴데굴, 내가 공을 살짝 굴려 줄게.'],
 soccer:['축구','soccer','내가 골키퍼야. 두 손을 활짝 펼게!'],
 swim:['수영','swimming','팔을 저어 첨벙첨벙!'],
 piano:['피아노','piano','손가락으로 피아노를 쳐 보자. 딩동댕!'],
 paint:['그림 그리기','drawing','손가락으로 동그라미를 그려 볼게. 빙글빙글!'],
 blocks:['블록','blocks','블록을 하나씩 올려서 높은 탑을 쌓자.'],
 book:['그림책','picture book','손바닥 책을 펼쳐 보자. 첫 장에 작은 문이 있어!'],
 apple:['사과','apple','한 입 베어 무는 소리, 아삭!'],
 banana:['바나나','banana','껍질을 쏙 벗겨 보자!'],
 berry:['딸기','strawberry','빨간 딸기를 하나 콕 따 볼게.'],
 melon:['수박','watermelon','수박을 쫙 가르니 까만 씨가 콕콕!'],
 ice:['아이스크림','ice cream','내 아이스크림은 눈사람처럼 두 덩이야!'],
 pizza:['피자','pizza','치즈가 쭉 늘어나는 흉내를 내 볼게.'],
 cake:['케이크','cake','촛불을 후 불어 보자!'],
 zoo:['동물원','zoo','내가 긴 코를 흔들게. 뿌우! 코끼리야.'],
 park:['공원','park','사박사박! 나뭇잎을 밟는 소리를 내 볼게.'],
 playground:['놀이터','playground','내 팔이 미끄럼틀이야. 손가락이 쭈욱 내려가!'],
 aquarium:['수족관','aquarium','두 손으로 물고기를 만들어 보자. 꼬리가 살랑살랑!'],
 sea:['바다','sea','밀려오는 파도 소리를 내 볼게. 쏴아!'],
 pool:['수영장','pool','첨벙첨벙! 발장구 소리를 내 볼게.'],
 bike:['자전거','bike','따르릉! 두 손을 빙글빙글 돌려 보자.'],
 slide:['미끄럼틀','slide','손가락으로 미끄럼틀을 슝 내려가 볼게!'],
 swing:['그네','swing','앞으로 뒤로, 살랑살랑!'],
 snow:['눈사람','snowman','눈덩이 두 개를 데굴데굴 굴려 보자!']
};
const aliases={빨강:'red',빨강색:'red',파랑:'blue',파랑색:'blue',핑크:'pink',핑크색:'pink',노랑:'yellow',노랑색:'yellow',초록:'green',보라:'purple',뽀크레인:'excavator',포크레인:'excavator',굴삭기:'excavator',팬더:'panda',공뇽:'dinosaur',티라노:'dinosaur',티라노사우루스:'dinosaur',칙칙폭폭:'train',멍멍이:'dog',야옹이:'cat',토끼야:'bunny',차:'car',비행기모형:'plane',블럭:'blocks',레고:'blocks',아쿠아리움:'aquarium',바닷가:'sea',그림:'paint',공놀이:'ball',수영하기:'swim'};
const names=new Map(Object.entries(aliases));
for(const [id,[ko,en]] of Object.entries(topics)){
 names.set(ko.replaceAll(' ',''),id);
 names.set(en.replaceAll(' ',''),id);
 names.set(en.replaceAll(' ','')+'s',id);
}
names.set('buses','bus');
names.set('butterflies','butterfly');
names.set('strawberries','berry');
const animals='dog cat bunny elephant butterfly fish whale dinosaur tiger lion giraffe monkey panda shark'.split(' ');
const events={
 ride:['탔','타기','train bus car plane bike slide swing'],
 visit:['갔','다녀오기','zoo park playground aquarium sea pool'],
 see:['봤','보기',[...animals,'train','bus','car','plane','robot','excavator','firetruck'].join(' ')],
 eat:['먹었','먹기','apple banana berry melon ice pizza cake'],
 dance:['췄','추기','dance'],sing:['불렀','부르기','singing'],do:['했','하기','swim soccer ball'],
 read:['읽었','읽기','book'],draw:['그렸','그리기','paint'],build:['만들었','만들기','snow'],
 play:['놀았','놀기','blocks playground park sea pool ball'],
};
const particle=(s,a,b)=>(s.charCodeAt(s.length-1)-44032)%28?a:b;
export function validStory(kind,topic){
 return typeof topic==='string'&&Object.hasOwn(topics,topic)&&typeof kind==='string'&&
  (kind==='like'||Object.hasOwn(events,kind)&&events[kind][2].split(' ').includes(topic));
}
export function storyLabel({kind,topic}){
 const name=topics[topic][0];
 return kind==='like'?name+' 좋아함':kind==='draw'?'그림 그리기':name+' '+events[kind][1];
}
const compact=t=>t.normalize('NFKC').toLowerCase().replace(/[\s,.!~'’。…]/g,'');
const first=/^(?:나는|내가|난|나|저는|제가|우리|저)(?!비)/;
const actionMap={췄:'dance',불렀:'sing',탔:'ride',봤:'see',먹었:'eat',갔:'visit',다녀왔:'visit',갔다왔:'visit',놀았:'play',했:'do',읽었:'read',그렸:'draw',만들었:'build'};
export function disclosure(raw){
 const original=compact(raw);
 if(original.length>48||/[?？]/.test(original))return;
 let t=original.replace(/^토키야/,'').replace(first,'');
 const en=t.match(/^i(love|like|saw|ate|rode|wentto|played)([a-z]+?)(yesterday|today)?$/);
 if(en){
  const kind=({like:'like',love:'like',saw:'see',ate:'eat',rode:'ride',wentto:'visit',played:'do'})[en[1]];
  const topic=names.get(en[2])||names.get(en[2].replace(/^(?:an|a|the)/,''))||names.get(en[2].replace(/^a/,''));
  if(validStory(kind,topic))return {kind,topic,offset:en[3]==='yesterday'?1:0};
 }
 const when=t.match(/^(오늘은?|어제는?|아까|방금)/)?.[0];
 if(when)t=t.slice(when.length).replace(first,'');
 const like=t.match(/^(?:진짜|정말|너무|엄청|제일|요즘|이제)?(.+?)(?:을|를|가|이|는|은)?(?:정말|너무|진짜|엄청|많이|제일|가장|완전)?(?:좋아해|좋아|조아해|조아|좋아하거든|좋아하는데)(?:요)?$/);
 if(like&&!when?.startsWith('어제')){
  const topic=names.get(like[1])||(t.includes(like[1]+'이')&&names.get(like[1]+'이'));
  if(topic)return {kind:'like',topic,offset:0};
 }
 // Ignore companions and never extract their identity. Require a complete
 // first-person statement, not a desire, quotation, question or a plan.
 const accompanied=/^(?:엄마|아빠|할머니|할아버지|친구)(?:랑|하고|와|이랑)(?:같이)?/;
 if(!when&&!first.test(original)&&!accompanied.test(t))return;
 t=t.replace(accompanied,'').replace(/^(?:동물원|공원|수족관|아쿠아리움|놀이터|바다)에서(?=.+봤)/,'');
 const m=t.match(/^(.+?)(?:을|를|에|에서|으로|로|이랑|랑)?(?:도|직접|처음|많이|재밌게|신나게)?(췄|불렀|탔|봤|먹었|갔|다녀왔|갔다왔|놀았|했|읽었|그렸|만들었)(?:어|어용|어요|는데|거든|다|지|잖아)$/);
 if(!m)return;
 const topic=names.get(m[1]),kind=actionMap[m[2]];
 if(validStory(kind,topic))return {kind,topic,offset:when?.startsWith('어제')?1:0};
}

function fact(x){
 const name=topics[x.topic][0];
 if(x.kind==='like')return name+particle(name,'을','를')+' 좋아한다고';
 const suffix=x.kind==='visit'?'에':x.kind==='play'?(['park','playground','pool','sea'].includes(x.topic)?'에서':particle(name,'으로','로')):particle(name,'을','를');
 return (x.kind==='draw'?'그림을':name+suffix)+' '+events[x.kind][0]+'다고';
}
const say=(text,extra={})=>({line:{text,ko:'',examples:[],landing:{stage:'chat',topic:'hello'}},credit:false,resume:true,...extra});
export function storyReply(item,auto=false){
 const x=topics[item.topic];
 const when=item.told===1?'어제 ':item.told===0?'아까 ':'지난번에 ';
 const reference=item.told!==item.age?(item.age===1?'어제 ':item.age===2?'그제 ':'전에 '):when;
 const text=reference+fact(item)+' 했지!'+(auto?' '+x[2]:'');
 return say(text,{past:true,storyItem:item.id,recall:{id:item.id,auto}});
}
export function storyTurn(line,raw,request,thread,stories){
 const active=line.landing;
 if(!active||!stories?.enabled)return;
 const t=compact(raw).replace(/^토키야/,'').replace(/[?？]/g,'');
 const items=stories.items;
 const focus=items.find(x=>x.id===thread.storyItem);
 const opening=['start','returning','called','meet','again','wave','who','back'].includes(active.stage)||active.topic==='familiar';
 const clear=t.match(/^(?:이제|나는|난|나)*(.*?)(?:얘기|이야기|기억)?(?:는|은|을|를|가|이)?(?:이제|더이상)?(잊어줘|기억하지마|안좋아해|싫어|좋아하지않아)$/);
 if(clear){
  const topic=names.get(clear[1])||(t.includes(clear[1]+'이')&&names.get(clear[1]+'이')),forget=/잊어|기억/.test(clear[2]);
  const matches=items.filter(x=>x.topic===topic&&(forget||x.kind==='like'));
  const target=topic?(matches.length===1?matches[0]:matches.find(x=>x.id===focus?.id)):
   forget&&/^(?:그|이|그거|그건|이거|방금한)?$/.test(clear[1])?focus:null;
  if(target||forget&&!/놀이/.test(t))return say('알겠어. 그 얘기는 여기서 멈출게.',{eraseStory:target?.id||null});
 }
 if(focus&&/^(?:아니|아냐|그거아니야|그거말고|다른얘기하자|됐어|싫어|말고)$/.test(t))
  return say('응, 다른 얘기 하자. 내 귀가 쫑긋! 지금 작은 소리를 듣고 있어.',{muteStory:true});
 if(focus&&/^(?:그거|이거|그건|이건|그게)?영어로(?:뭐야|뭐지|뭐라고해|알려줘)$/.test(t)){
  const [ko,en]=topics[focus.topic];
  return say(ko+particle(ko,'은','는')+' 영어로 '+en+'!',{storyItem:focus.id,recall:{id:focus.id,auto:false}});
 }
 const askLike=/^(?:나|내가|난|나는)?좋아하는(?:게|건|거|것|동물|색|색깔|음식)(?:이|은|는)?(?:뭐야|뭐지|뭔지기억나|기억나)$/.test(t)||/^(?:어제|전에|지난번에?)?(?:나|내가|나는|난|내가뭘|내가뭐)?(?:뭘|뭐|무슨동물|어떤동물|무엇을)?좋아(?:해|하는지기억나|한다고했지|한다고했어|했지|했어|하는거기억나)$/.test(t)&&/뭘|뭐|무슨|어떤|무엇|기억|했지/.test(t);
 const about=/^(?:어제|그제|지난번에?|저번에|오늘|아까)?(?:나|내가|나는|난|우리|우리가)?(?:어제|그제|지난번에?|저번에|오늘|아까)?(?:뭐했지|뭐했어|뭐했더라|뭐하고놀았지|무슨(?:얘기|이야기)(?:했어|했지)|뭐(?:얘기|이야기)했지|뭐라고했지|뭐라고했어|뭘탔지|뭐탔어|어디갔지|어디갔어|뭐먹었지|뭐먹었어|뭐봤지|뭐봤어|뭐그렸지)$/.test(t)&&/어제|그제|지난|저번|아까|오늘/.test(t);
 const named=!about&&!askLike&&t.match(/^(?:어제|지난번에?|저번에)?(?:내가|우리)?(.+?)(?:얘기|이야기|좋아한다고한거|좋아하는거|탔던거|탔어|본거|봤던거|갔던거|먹었던거)(?:기억나|기억해|했지)$/);
 const explicit=askLike||about||!!named;
 if(explicit){
  if(thread.storyMuted)return say('그 이야기는 잠시 쉬고, 지금 네 얘기를 들을게.',{muteStory:true});
  const topic=named&&names.get(named[1]);
  const age=t.includes('그제')?2:t.includes('어제')?1:/오늘|아까/.test(t)?0:null;
  const kind=askLike||t.includes('좋아')?'like':/탔/.test(t)?'ride':/먹/.test(t)?'eat':/봤|본거/.test(t)?'see':/갔/.test(t)?'visit':/그렸/.test(t)?'draw':null;
  const reported=/얘기|이야기|말했|했어.*기억|뭐라고|좋아/.test(t);
  const category=askLike&&/동물/.test(t)?animals:/색/.test(t)?['blue','green','red','pink','purple','yellow']:/음식/.test(t)?events.eat[2].split(' '):null;
  const item=items.find(x=>(!category||category.includes(x.topic))&&(!named||x.topic===topic)&&(!kind||x.kind===kind)&&
    (kind||reported||x.kind!=='like')&&(age===null||(reported?x.told:x.age)===age));
  if(item)return storyReply(item);
  if(!kind&&(!named||/놀이/.test(t)))return;
  return say('그건 잘 모르겠어. 지금 들려주는 이야기에 귀 기울일게.',{past:true,unavailable:true});
 }
 // A contrast is a correction only if both nouns and the replacement
 // action are clear. Never remove a different scene or a different child.
 const contrast=!/[?？]/.test(raw)&&t.match(/^(?:아니야?|아냐)?(?:나|나는|내가)?(.+?)(?:이|가|을|를)?(?:말고|아니라|아니야)(.+)$/);
 const replacement=contrast&&disclosure('나'+contrast[2]);
 const prior=replacement&&items.find(x=>x.topic===names.get(contrast[1])&&x.kind===replacement.kind);
 const choice=prior&&prior.topic!==replacement.topic?
  {...replacement,replace:prior.id,revision:stories.revision}:disclosure(raw);
 if(choice){
  if(line.samples?.length||compact(line.text||'').includes(compact(raw))||line.examples?.some(x=>x&&[x.en,x.ko].some(y=>typeof y==='string'&&compact(y)===compact(raw))))return;
  if(/^(?:idea|demo|word|phrase|practised|played|listen|sticker|invite|offerWord|interestPlay)$/.test(active.stage)||
     active.stage.startsWith('act-')&&!/오늘|어제|아까|방금/.test(t))return;
  const [name]=topics[choice.topic];
  const ack=choice.kind==='like'?name+particle(name,'을','를')+' 좋아하는구나!':fact(choice).replace(/다고$/,'구나!');
  const reaction=({
   train:choice.kind==='ride'?'창밖 풍경이 휙휙 지나갔겠다.':'나는 기차 소리가 꼭 박수처럼 들려.',bus:'나는 창가 자리에 앉는 게 좋아.',dinosaur:'나는 꼬리가 긴 공룡이 멋지더라.',
   zoo:'나는 동물원에서 기린을 꼭 만나 보고 싶어.',dog:'나는 꼬리를 흔들 때가 참 귀여워.',cat:'작은 발로 살금살금 걷는 게 귀엽지.',
   soccer:'나는 골대 앞에 서면 가슴이 두근거려.',swim:'물속에서는 몸이 둥둥 떠서 신기해.',paint:'나도 네 옆에서 그림을 그리고 싶어.',
   bike:'바람이 볼을 간질였을까?',playground:'나는 그네가 하늘까지 올라가는 상상을 해.',berry:'나는 꼭지까지 새빨간 딸기를 좋아해.'
  })[choice.topic];
  return say((choice.replace?'아, ':'')+ack+(reaction?' '+reaction:''),{note:choice,storyItem:choice.kind+'-'+choice.topic});
 }
 if(thread.storyMuted||!opening||thread.recalled||thread.personal||thread.talkOnly||thread.scene||thread.held||thread.noRecall||
    !(request==='lead'||request==='story'||/^(?:응+|네+|웅+|좋아|몰라|모르겠어|그래)$/.test(t)))return;
 const recent=items.filter(x=>x.told>0&&!x.used&&!x.paused);
 const item=recent.find(x=>x.kind!=='like'&&x.told===1)||recent[0];
 if(item)return storyReply(item,true);
}

import {recollect} from './play-recall.js';
import {advance,describe} from './turn-state.js';
import {continueScene,personalStory,helpBeat,leadBeat} from './turn-policy.js';
import {pictureArt} from './picture-art.js';

// The spoken and text routes share these small, replayable scenes. Only
// dictionary keys can cross a session boundary. Never interpolate a transcript.
const scenes={
 whistle:{
  label:'기차 · 아이가 칙칙',card:'train',role:'아이가 칙칙, 선생님이 폭폭',
  lines:['좋아! 네가 칙칙 하면 내가 폭폭 할게.','네가 먼저야. 나는 폭폭 할 준비 됐어.','폭폭! 터널 안에서 내 소리가 울려.','폭폭! 이번엔 다리를 건넜어.','폭폭! 별빛 역에 도착했어!'],
  signal:/^(?:칙칙|치치|틱틱|칙칙칙칙)$/,help:'나는 폭폭 담당이야. 네 소리를 기다릴게.'
 },
 engine:{
  label:'기차 · 아이가 폭폭',card:'train',role:'선생님이 칙칙, 아이가 폭폭',
  lines:['그럼 내가 먼저 칙칙! 네 차례엔 폭폭!','출발합니다. 칙칙!','터널을 나왔어. 칙칙!','다리가 보여. 칙칙!','별빛 역에 도착했어!'],
  signal:/^(?:폭폭|포포|폭포)$/,help:'내가 둘 다 해 볼게. 칙칙, 폭폭!'
 },
 passenger:{
  label:'강아지 기차',card:'train',role:'아이의 기차에 강아지가 탄 상황',
  lines:['네 기차에 강아지 손님이 탔네. 표 한 장, 톡!','강아지가 창가에 앉았어.','멍멍! 강아지가 창밖으로 코를 쏙 내밀었어.','강아지 손님, 도착했어요!'],
  signal:/^(?:멍멍|칙칙|폭폭|칙칙폭폭)$/,help:'내가 표를 받을게. 강아지 손님, 여기요!'
 },
 driver:{
  label:'공룡 버스 · 아이가 기사',card:'dinosaur',role:'아이가 기사, 선생님은 손님',
  lines:['기사님, 저도 태워 주세요!','기사님, 뒤에 아기 공룡도 기다려요.','기사님, 공룡이 문에 걸렸어요!','지붕을 열면 공룡이 탈 수 있겠어요!'],
  help:'기사님, 손으로 문만 열어 줘도 돼요.'
 },
 bus:{
  label:'공룡 버스',card:'dinosaur',role:'아기 공룡이 탈 버스',
  lines:['아기 공룡이 버스를 타러 왔어. 문을 활짝!','앗, 문보다 공룡이 크네!','지붕이 열리는 버스로 바꿔 보자.'],
  help:'내가 먼저 문을 열게. 딸깍!'
 },
 dino:{
  label:'공룡 기사',card:'dinosaur',role:'공룡이 운전하고 아이와 선생님은 손님',
  lines:['공룡 기사님이 운전대를 잡았네! 부릉부릉.','공룡 기사님, 저도 탈게요!','공룡 기사님이 꼬리로 문을 톡 닫았어.'],
  help:'내가 손님 할게. 공룡 기사님, 안녕하세요!'
 },
 puppy:{
  label:'강아지 그림책',card:'dog',role:'선생님이 강아지, 아이가 이야기꾼',
  lines:['내가 강아지 할게. 멍! 꼬리가 살랑살랑.','멍멍! 그림책 속에 내 발자국이 콕 찍혔어.','멍! 다음 장에 작은 문이 보여.','코로 밀었더니 문이 열렸어. 멍!','멍멍! 문 뒤에 폭신한 내 방석이 있었어.'],
  signal:/^(?:멍+|왈왈|다음장|한장더|넘겨줘|문열어)$/,help:'멍! 내가 코로 책장을 넘겨 볼게.'
 },
 teacher:{
  label:'선생님 역할',role:'아이가 선생님, 토키가 학생',
  lines:['선생님, 저 준비됐어요!','선생님, 저 손 들었어요!','네, 선생님! 귀를 쫑긋하고 들을게요.'],
  help:'선생님, 제가 먼저 인사할게요. 안녕하세요!'
 },
 mum:{
  role:'엄마가 선생님, 토키가 학생',
  lines:['엄마가 토키 선생님이구나! 저는 학생 할게요.','선생님, 안녕하세요!','저도 같이 앉을게요.'],
  help:'제가 먼저 손 들어 볼게요!'
 },
 ball:{
  label:'데굴데굴 공',card:'ball',role:'공을 굴리거나 멈추는 놀이',
  lines:['이번엔 공이 데굴데굴 굴러가네.','공이 발끝으로 또르르!','손바닥으로 공을 살짝 멈춰 볼게.'],
  help:'내가 손바닥을 펴서 공을 멈춰 볼게.'
 }
};
const roles={
 whistle:'네가 칙칙, 내가 폭폭이야!',engine:'내가 칙칙, 네가 폭폭이야!',
 passenger:'네 기차에 강아지가 손님으로 탔지!',driver:'네가 기사님, 나는 손님이야!',
 dino:'공룡이 기사님이고 우린 손님이야!',bus:'아기 공룡이 버스를 타러 왔어.',
 puppy:'내가 강아지야. 넌 이야기를 들려주고 있었지!',
 teacher:'네가 선생님이고 나는 학생이야!',mum:'엄마가 선생님이고 나는 학생이야!',
 ball:'우린 공을 굴리고 멈추는 놀이 중이야.'
};
const beats={
 greet:'안녕! 네 얘기 듣고 있어.',
 how:'출발할 땐 Go! 멈출 땐 Stop!',
 busWord:'버스는 영어로 bus야. 손님이 기다려!',
 dogWord:'강아지는 영어로 dog야. 멍멍!',
 trainWord:'기차는 영어로 train이야. 칙칙!',
 ballWord:'공은 영어로 ball이야. 데굴데굴!',
 listenStop:'멈추라는 말이구나. Stop! 버스가 딱 섰어.',
 listenGo:'출발이구나. Go! 버스가 달려.',
 ride:'기사님, 창밖에 정류장이 보여요.',
 door:'문이 활짝 열렸어. 얼른 탈게요!',
 turn:'뒤에 손님이 한 명 더 왔어요!',

 narrow:'앗, 문이 좁구나! 지붕을 활짝 열어 보자.',
 roof:'내가 지붕을 열게. 딸깍! 공룡이 쏙 탔어.',
 open:'와, 지붕이 열렸어! 공룡이 올라탔네.',
 go:'부릉부릉! 버스가 출발했어요.',
 stop:'끼익! 버스가 딱 멈췄어요.',
 roll:'공이 다시 데굴데굴 굴러가!',
 catch:'공이 발끝에서 딱 멈췄어!',
 red:'빨간 기차로 바꿨어. 빨간 바퀴가 데굴데굴!',
 blue:'파란 기차구나! 파란 바퀴가 데굴데굴!',
 tunnel:'그럼 소리는 내가 낼게. 손으로 터널만 만들어 줘도 돼.',
 sound:'내가 먼저 둘 다 해 볼게. 칙칙, 폭폭!',
 echo:'옛날 기차가 김을 뿜던 소리를 흉내 낸 거야.',
 cars:'많은 사람이 탈 수 있게 여러 칸을 이어 놓았거든.',
 listen:'응, 네 차례야. 기다릴게.',
 wave:'그럼 소리는 내가 낼게. 손만 흔들어도 돼.',
 wait:'응, 여기서 기다릴게.'
};
const extra={
 dog:['dogWord'],
 train:['trainWord','red','blue','tunnel','sound','echo','cars'],
 dinosaur:['busWord','how','listenGo','listenStop','ride','door','turn','narrow','roof','open','go','stop'],
 ball:['ballWord','how','roll','catch']
};
const remarks={
 mumWait:'응, 엄마한테 보여 줘. 여기서 기다릴게.',
 chatOnly:'좋아. 오늘은 놀이 없이 이야기만 하자.',
 beside:'응. 옆에 있을게. 말하고 싶을 때 불러 줘.',
 quiet:'응, 기다릴게.',
 tiredBook:'작은 달이 이불을 덮었어. 별이 살며시 불을 껐단다. 잘 자.',
 school:'오늘은 유치원에 가기 싫구나. 네 얘기 들을게.',
 friend:'친구랑 다퉜구나. 무슨 일이 있었는지 들을게.',
 alone:'그렇게 느꼈구나. 가까운 어른한테 같이 이야기해 봐도 좋아.',
 happy:'신났구나! 나도 귀가 쫑긋했어.',
 english:'멋지다! 그럼 내가 영어로 인사할게. Hi!',
 fire:'소방차구나! 긴 호스를 쭉 펴 보자.',
 fixed:'기차 바퀴가 고장 났구나. 그다음엔 어떻게 됐어?',
 dad:'아빠가 운전하시는구나.',
 dogSeen:'오늘 강아지를 봤구나. 듣고 있어.',
 bark:'강아지는 반가울 때도, 낯선 소리를 들을 때도 짖어.',
 animals:'진짜 동물 이야기구나! 문어는 팔이 여덟 개야.',
 together:'엄마랑 번갈아 해 보자. 내가 먼저 멍멍!',
 barkBack:'멍멍! 강아지가 반갑게 인사하네.',
 rabbit:'토끼가 더 좋구나. 손가락 토끼가 깡충!',
 decline:'그 놀이는 여기까지 할게.',
 noDog:'알겠어. 강아지 놀이는 뺄게.',
 noRabbit:'토끼 놀이는 쉴게. 편하게 이야기하자.',
 different:'그 놀이는 쉬자. 이번엔 빗방울 소리야. 톡톡!',
 rain:'빗방울이 손바닥에 톡! 손가락으로 살짝 두드려 봐.',
 skipTrain:'오늘은 기차를 쉬자. 고양이가 살금살금 다가와!',
 familiar:'안녕! 다시 만나서 기뻐. 우리 같이 놀자!',
 noMoreRecall:'알겠어. 그 이야기는 여기서 멈출게.',
 unknownRole:'그때 역할은 잘 모르겠어. 오늘은 내가 먼저 손을 번쩍 들어 볼게!',
 noRecall:'어디까지 했는지 잘 모르겠어. 새 이야기로 시작해도 돼.',
 redTrain:'빨간 기차가 갖고 싶구나. A red train!',
 blueTrain:'파란 기차가 갖고 싶구나. A blue train!'
};
const own=(object,key)=>typeof key==='string'&&Object.prototype.hasOwnProperty.call(object,key);
const meta=topic=>own(scenes,topic)?scenes[topic]:null;
const isBeat=stage=>typeof stage==='string'&&stage.startsWith('act-');
export function contextLine(stage,topic){
 let text;
 if(stage==='aside'&&own(remarks,topic))text=remarks[topic];
 if(isBeat(stage)){
  const scene=meta(topic);
  if(!scene)return null;
  const beat=stage.slice(4);
  if(beat==='roles')text=roles[topic];
  else if(/^[0-4]$/.test(beat))text=scene.lines[Number(beat)];
  else if(beat==='help')text=scene.help;
  else if(beat==='recall'&&scene.label)text='지난번 '+scene.label.split(' · ')[0]+' 놀이야. '+scene.lines[0];
  else if(['wait','listen','wave','greet'].includes(beat)||extra[scene.card]?.includes(beat))text=beats[beat];
 }
 return text?{text,ko:'',examples:[],landing:{stage,topic}}:null;
}
export function sceneOf(landing){
 return isBeat(landing?.stage)?meta(landing.topic):null;
}
export function sceneTitle(key){return meta(key)?.label}
export function resumeLine(memory,offer=false){
 if(!memory?.enabled||!sceneTitle(memory.key))return null;
 if(offer&&memory.transfer)return contextLine('act-0','ball');
 const scene=meta(memory.key);
 const saved=contextLine(memory.beat,memory.key);
 if(!saved)return contextLine('act-recall',memory.key);
 // Restore the actual position without claiming that a new action was taken.
 const position=memory.beat.slice(4);
 const subject=scene.label.split(' · ')[0];
 const detail=scene.card==='dinosaur'&&['roof','open','stop','go','listenStop','listenGo'].includes(position)?
  ({roof:'공룡이 버스에 탔어.',open:'공룡이 버스에 탔어.',stop:'버스가 멈췄어.',listenStop:'버스가 멈췄어.',listenGo:'버스가 달리는 중이야.',go:'버스가 달리는 중이야.'})[position]:
  scene.card==='dog'&&Number(position)>0?saved.text:
  scene.card==='train'&&Number(position)>1?'별빛 역으로 한 번 더 달려 보자.':scene.lines[0];
 const reminder=memory.key==='whistle'?'네가 칙칙, 내가 폭폭!':memory.key==='engine'?'내가 칙칙, 네가 폭폭!':
   memory.key==='driver'?'기사님, 준비됐어요!':memory.key==='dino'?'공룡 기사님, 준비됐어요!':'';
 return {...saved,text:'지난번 '+subject+' 놀이야. '+(reminder&&detail===scene.lines[0]?reminder:
   (reminder?reminder+' ':'')+detail)};
}
const affirmative=/^(?:응+|네+|웅+|좋아|그래|해봐|그럼|할래|알겠어|계속|다음|했어|됐어|또|한번더|맞아|가자|해줘|해볼래|다음장넘겨줘|보여줘|좋아요)$/;
const unsure=/^(?:나|난|나는)?(?:잘|아직|좀)?(?:몰라|몰랑|모르겠어|못해|어려워|도와줘|어떻게해|너부터해|먼저해줘|모르게써)(?:요)?$/;
const skip=/^(?:아니야?|아냐|싫어|안해|안할래|안할거야|하지마|다음에|안하고싶어|안놀래|그만할래|그만해|쉬자|쉴래|그건싫어|그거싫어|no|nothanks)(?:요)?$/;
const askBack=/^(?:우리|나)?(?:어제|아까|저번에|지난번에?|전에)(?:우리|같이|내가)?(?:하던|했던|하다만|하던놀이|하던이야기|놀던)(?:거|것|걸|놀이|게임|이야기)?(?:를)?(?:다시|이어서|계속)?(?:해|하자|해줘|할래|놀자|해볼까|이어줘|할까|하고싶어)$/;
const call=(name,beat=0)=>({line:contextLine('act-'+beat,name),credit:false});
const say=topic=>({line:contextLine('aside',topic),credit:false});
const free=()=>({free:true,story:true});
const plain=t=>t.replace(/^(?:토키야|토키선생님|선생님(?!이)|응근데|그럼|근데|오늘은|이번엔)+/,'');
const corrected=t=>t.replace(/^(?:아니야?|아냐|그게아니라|아니근데)/,'').split(/아니고|아니라|말고|대신/).at(-1);

// Unknown stories stay in the normal conversational path. In particular,
// do not reduce multiple participants or a past event to a single noun.
export function storyInput(t){
 return /(?:엄마|아빠|아버지|할머니|누나|동생|오빠|친구)(?:가|는|이|도|랑|하고|의).*(?:기차|강아지|버스|공룡|토끼|자동차)/.test(t)||
  /(?:기차|강아지|버스|공룡|토끼|자동차).*(?:싫어하|좋아하던|지않아|잠들|안움직|안가$|안타|아팠|고장|소리가안|문제|안열|못타|고싶은데|무섭|무서운)/.test(t)||
  /(?:했는데|봤는데|탔는데|고장|다쳤|망가|어제.+(?:탔|갔|봤|잃|했|놀았)|오늘.+(?:탔|갔|먹었)|가져왔|잃어버|도망갔|울었어|놀랐어|못갔|다퉜|싸웠|깜짝|길을잃|때문에|라서|던데|라고했|잖아|어떻게됐)/.test(t)||
  /(?:공룡|기차|강아지|버스|소방차).*(?:왜|어디서|언제).+(?:어|야|지|까|니|요|대|래)$/.test(t)||
  /(?:공룡|강아지|고양이|토끼|기차|버스|소방차)(?:이|가|도|랑|은|는|하고).*(?:공룡|강아지|고양이|토끼|기차|버스|소방차)/.test(t);
}
export function pauseScene(landing,word){
 if(word.normalize('NFKC').replace(/[\s.!?,~]/g,'')!=='멈춰')return;
 const scene=sceneOf(landing);
 if(scene?.card==='dinosaur')return contextLine('act-stop',landing.topic);
 if(scene?.card==='ball')return contextLine('act-catch',landing.topic);
}
// A bare noun, an imitation, or an explicit positive choice can invite
// a scene. An unrecognised predicate belongs to the child's story.
export function invitesPlay(subject){
 const item=subject.replace(/^(?:우와|와|안뇽|안녕|나는|우리|난|나|저는|저|어|이거|이건|그럼|이제|오늘은?|같이|아기|작은|큰|진짜|귀여운|내가|내|토키야|선생님|또)+/,'');
 return /^(?:토끼|토깽이?|강아지|멍멍이?|댕댕이?|고양이|야옹|냥이|공룡|티라노(?:사우루스)?|트리케라톱스|브라키오사우루스|기차|기관차|칙칙폭폭|자동차|소방차|경찰차|붕붕|부릉부릉|공|축구|사과|바나나|딸기|인사)(?:놀이|이야기|얘기|소리|장난감)?(?:가|이|도|은|는|을|를|랑|하고|로)?(?:다|진짜|정말|아주|너무|엄청|많이|제일|더|같이|정말로){0,4}(?:야|이야|이다|얌|네|다|예요|이에요|좋아(?:해|해요|요|해여)?|좋앙|좋다|최고야|주세요|줘|타자|탈래|타고싶어|달려|먹고싶어|먹자|하고싶어|할래|하자|해줘|해보자|놀자|놀래|놀고싶어|귀여워|귀엽다|보고싶어)?(?:요)?$/.test(item)||
  /^(?:쫑긋|깡충|깡총|부릉|야옹|멍멍){1,3}$/.test(item)||/^(?:토끼)?(?:귀가길어|긴귀|귀가크다|귀길다)$/.test(item);
}
export const sceneHint=thread=>describe(thread,sceneOf);
export const advanceThread=(thread={},result)=>advance(thread,result,sceneOf);

// Only resume an actual in-call action. Replaying a reminder is not a
// second independent choice and cannot advance a stored bookmark.
export function resumeScene(thread){
 const last=thread.scene||thread.held;
 if(!sceneOf(last))return;
 const line=contextLine(last.stage,last.topic);
 if(!line)return;
 const beat=last.stage.slice(4);
 const detail=beat==='0'?roles[last.topic]:['open','roof'].includes(beat)?
   '공룡 손님이 타고 있었지.':beat==='narrow'?'공룡이 아직 못 탔어. 지붕을 열어 보자.':line.text;
 return {...line,text:beat==='0'?detail:roles[last.topic]+' '+detail};
}
// Same activity, new presentation language. A declined activity or
// suspended scene must not be revived by a language switch.
export function switchScene(thread,command){
 const scene=thread?.scene;
 if(!sceneOf(scene)||command?.picnic||command?.stage||!['switch','friend'].includes(command?.action))return;
 if(command.lang!=null&&![0,1].includes(command.lang))return;
 if(command.lang!==1||command.guided)return resumeScene(thread);
 const english={
  driver:'You drive. I’m your passenger!',bus:'Here comes the dinosaur bus!',dino:'Our dinosaur is driving!',
  engine:'I’ll say choo. You say choo!',whistle:'You go first. I’ll make the next sound!',
  passenger:'The puppy is on your train!',puppy:'Woof! Let’s keep reading.',
  teacher:'I’m your student!',mum:'I’m the student!',ball:'Here comes the ball!'
 };
 return {text:english[scene.topic],ko:'',examples:[],landing:{stage:'englishChat',topic:'hello'}};
}

export function touchRecap(landing){
 const scene=sceneOf(landing);
 if(!scene)return;
 const beat=landing.stage.slice(4);
 if(scene.card==='train'){
  const place=beat==='2'?'터널을 통과했네!':'다리를 건넜네!';
  return place+' 기차는 영어로 train!';
 }
 if(scene.card==='dinosaur')return beat==='roof'?'지붕을 열어서 공룡이 탔네!':
  beat==='stop'?'버스가 딱 멈췄네. Stop!':'버스가 출발했네. Go!';
 if(scene.card==='ball')return beat==='catch'?'공이 딱 멈췄어. Stop!':'공이 다시 굴러가네!';
 if(scene.card==='dog')return scene.lines[Number(beat)];
}

export function contextTurn(active,raw,cmd,request,thread={},memory){
 if(!active||cmd&&!['hint','example','greet','next','hide'].includes(cmd.action))return;
 const {stage,topic}=active;
 const t=plain(raw),focus=corrected(t);
 const last=sceneOf(active)?active:stage==='chat'?thread.scene:null;
 const scene=sceneOf(last),key=last?.topic;
 const current=last?.stage.slice(4);
 const beat=key&&thread.scene?.topic===key?thread.scene.stage.slice(4):current;
 const train=scene?.card==='train'||!thread.personal&&topic==='train'||/^(?:redTrain|blueTrain)$/.test(topic);
 const dog=scene?.card==='dog'||!thread.personal&&['dog','barkBack','dogSeen','bark','together'].includes(topic);
 const bus=scene?.card==='dinosaur';
 const role=focus.replace(/^(?:이제|이번에는|그럼|오늘은)/,'')
  .replace(/^(?:내가|나는|난)(?:기사님?|손님|칙칙|폭폭)(?:이)?아니야(?:나는|내가|난)?(?=기사|손님|칙칙|폭폭)/,'내가');
 if(/^(?:우리)?아까(?:우리|같이)?(?:하던|했던|놀던)(?:거|놀이|게임|이야기)$/.test(t)){
  const line=resumeScene(thread);
  return line?{line,credit:false,resume:true}:say('noRecall');
 }
 const remembered=recollect(t,request,active,thread,memory,contextLine);
 if(remembered)return remembered;
 const quit=skip.test(focus.replace(/^(?:나|난|나는|그거|이제|그냥|지금은)+/,''));
 if(/^(?:(?:우리|나|난|나는|오늘은|이제|그냥|지금은|지금)|(?:게임|퀴즈|놀이)(?:은|는|를)?(?:안하고|말고|없이))*(?:얘기|이야기|대화)만(?:하고싶어|할래|해|하자)(?:요)?$/.test(t))return say('chatOnly');
 if(/^(?:잠깐만?|잠시만)(?:엄마|아빠)(?:한테|에게)?보여(?:줄래|주고올게|줄게)$/.test(t))
  return say(t.includes('엄마')?'mumWait':'quiet');
 if(/^(?:그냥)?(?:내)?옆에있어(?:줘|줄래)?$/.test(t))return say('beside');
 if(/^(?:잠깐만?|잠시만|잠깐만기다려|기다려줘요)$/.test(t))return scene?call(key,'wait'):say('quiet');
 if(/^(?:아니야?|아냐)?(?:나|나는|난|이제|이거|그거)?(?:그만|그만해|그만하자|끝내자|이제그만|그만할래|그만하고싶어|멈추자)$/.test(t))return say('decline');
 if(/^(?:이제|우리|게임|놀이)?그만하고(?:그냥)?(?:얘기|이야기|대화)만?(?:할래|하자|해줘)$/.test(t))return say('chatOnly');
 if(/^(?:나|난|나는|내가|이제|오늘은|아니야?|그냥|그거|이거)*(?:(?:기차|강아지|토끼|버스|공룡|공룡버스)?(?:놀이|게임)?(?:는|은|를|가)?)?(?:안할게|안할래|안하고싶어|안할거야|하지말자|안놀래|쉬고싶어)(?:요)?$/.test(t)&&
    (scene||/기차|강아지|토끼|공룡|버스|안할게/.test(t)))return say('decline');
 if(/(?:엄마|아빠)(?:한테|랑|하고).+잠깐만$/.test(t))return say('quiet');
 if(quit){
  if(scene||/^아니.+/.test(t)&&/안할래|안해|싫어/.test(t))return say('decline');
  return;
 }
 if(/^(?:아니)?(?:나|나는|난)?(?:오늘은?|진짜)?유치원(?:에)?가기(?:가)?싫(?:어|다|은데)(?:요)?$/.test(t))return say('school');
 if(/^(?:나|나는|난)?(?:오늘)?친구(?:랑|하고|와)(?:좀)?(?:싸웠어|다퉜어)$/.test(t))return say('friend');
 if(/^(?:나|난|나는)?친구(?:가)?(?:하나도)?없어$/.test(t))return say('alone');
 if(/^(?:나|난)?졸린데(?:그림)?책만(?:들을래|읽어줘)$/.test(t))return say('tiredBook');
 if(/^(?:나|난|나는)?영어(?:를)?(?:진짜|아주|엄청)?잘해$/.test(t))return say('english');
 if(/^(?:나|난|나는)?(?:오늘)?(?:진짜|엄청|완전|너무)?신났어$/.test(t))return say('happy');
 if(/^(?:아니야?)?(?:나|난|나는)?(?:강아지|멍멍이)(?:가|는|를)?(?:안좋아해|싫은데|좋아하지않아)$/.test(t))return say('noDog');
 if(/^(?:아니야?)?(?:나|난|나는)?토끼(?:가|는|를)?(?:안좋아해|싫은데|좋아하지않아)$/.test(t))return say('noRabbit');
 if(/^(?:강아지말고)?진짜동물(?:얘기|이야기)(?:하자|해줘)$/.test(t))return say('animals');
 if(/^(?:나|난|나는)?(?:이거|이건|그거|그건|이놀이|이게임|기차(?:놀이)?[는은]?|우리)?(?:이미|어제|매일|맨날|저번에|아까|또)(?:도|이미)?(?:했어|했잖아|했는데|한거야|하잖아)$/.test(t))
  return train||t.includes('기차')?say('skipTrain'):say('different');
 if(continueScene(t,thread,sceneOf)||askBack.test(t)&&t.startsWith('아까')&&thread.held)
  return {line:resumeScene(thread),credit:false,resume:true};
 if((scene||thread.held||thread.activity)&&personalStory(t))return {...free(),detour:true};
 if(thread.personal&&!request&&(affirmative.test(t)||unsure.test(t)))return free();
 if(askBack.test(t)){
  if(t.startsWith('아까')&&!scene)return say('noRecall');
  if(scene&&t.startsWith('아까'))return call(key,'roles');
  if(!memory?.enabled||!sceneTitle(memory.key)||t.startsWith('어제')&&memory.age!==1)return say('noRecall');
  return {line:resumeLine(memory),credit:false,resume:true};
 }
 if(thread.talkOnly&&request&&!/(?:놀|게임|퀴즈)/.test(t))return {free:true,story:true};
 if(request==='lead'&&['start','returning','meet','again','called','wave','who'].includes(stage)&&memory?.enabled&&sceneTitle(memory.key))
  return {line:resumeLine(memory,true),credit:false,resume:true};
 if(/^(?:또|또다시)기차(?:놀이)?(?:야|해|하자고)$/.test(t)||train&&/^(?:기차(?:놀이)?[는은]?|이거|그거)(?:이미|어제|아까|전에)(?:해봤어|했었어|했잖아)$/.test(t))return say('skipTrain');
 if(scene&&request==='lead'){
  return {...call(key,leadBeat(scene,key,beat)),assist:true};
 }
 if(/^(?:내가|나는|난)(?:바로)?(?:칙칙|폭폭|기사님?|손님)$/.test(role)){
  if(role.endsWith('칙칙'))return call('whistle');
  if(role.endsWith('폭폭'))return call('engine');
  if(bus&&role.endsWith('손님'))return call('dino');
  if(bus&&/기사님?$/.test(role))return call('driver');
 }
 if(/^엄마가(?:토키|선생님)(?:이야|야|할래|할거야)$/.test(role))return call('mum');
 const exchange=role.match(/^(?:(?:내가|나는|난|나)(?:먼저)?)(칙칙|폭폭)(?:이고|하고|은|을|할게|이야)?(?:그리고)?(?:토키가|토키는|너는|네가|너가|니가|넌)(칙칙|폭폭)(?:이야|해|해줘|하면돼)?$/);
 if(exchange)return exchange[1]===exchange[2]?free():call(exchange[1]==='칙칙'?'whistle':'engine');
 const first=role.match(/^(칙칙|폭폭)(?:은|는|을)?(?:내가|나는|난)(?:먼저)?(?:할게|할래|할거야|할게요)$/);
 if(first)return call(first[1]==='칙칙'?'whistle':'engine');
 const sound=role.match(/^(?:내가|나는|난|나)(?:먼저)?(칙칙|폭폭)(?:소리|역할)?(?:를|을)?(?:낼래|낼게|할래|할게|할거야|이야|이할래|하고싶어)$/);
 if(sound)return call(sound[1]==='칙칙'?'whistle':'engine');
 if(/^(?:너는|너가|네가|토키는|토키가|넌)(?:버스)?손님(?:이야|해|해줘)$/.test(role)&&bus)return call('driver');
 const mine=role.match(/^(?:내가|나는|나|난|제가)(?:먼저)?(?:버스|기차)?(칙칙|폭폭|치치|선생님|쌤|기사님?|운전기사|운전|기관사|손님)?(?:을|를|이)?(?:할래|할게|할래요|할꺼야|할거야|하는거야|하고싶어|할테야|야|에요|게|해)$/);
 if(mine&&mine[1]){
  if(/^선생님|쌤/.test(mine[1]))return call('teacher');
  if(/^칙칙|치치/.test(mine[1]))return call('whistle');
  if(mine[1]==='폭폭'||mine[1]==='손님'&&train)return call('engine');
  if(mine[1]==='기관사'||(train&&!role.includes('버스')&&!role.includes('손님')))return call('whistle');
  if(mine[1]==='손님')return call('dino');
  return call('driver');
 }
 if(mine&&!mine[1]&&(scene||train||dog||topic==='dinosaur')){
  if(train)return call('whistle');
  if(bus||topic==='dinosaur')return call('driver');
  if(scene)return call(key,'listen');
  return say('quiet');
 }
 if(/^(?:너|너는|넌|네가|니가|너가|토키는|토키가|선생님이)(?:먼저)?강아지(?:역할)?(?:해|해봐|해줘|야)$/.test(role))return call('puppy');
 if(/^(?:아기)?공룡(?:이|이가|은)?(?:버스)?(?:운전|기사님?|운전사)(?:할래|해|해줘|이?야|할거야|할게|하자|하는거야)$/.test(role))return call('dino');
 if(/^(?:우리|아기)?공룡버스(?:놀이|에|를)?(?:타자|하자|해줘|할래|탈래|타고싶어)?$/.test(role))return call('bus');
 if(/^(?:우리)?강아지(?:그림책|그림책놀이|이야기놀이)(?:놀이)?(?:하자|해줘|할래|보자|읽자)$/.test(role))return call('puppy');
 if(/^(?:우리)?(?:아기)?강아지(?:가|도)?(?:내|우리)?기차(?:에|를)?(?:탔어|타고있어|탈래|태워줘|태우자)$/.test(role))return call('passenger');
 if(/^(?:우리)?아빠가(?:기차|차)?운전(?:해|하셔|해요)$/.test(t))return say('dad');
 if(/^(?:나|나는)?(?:어제|오늘|아까)?기차(?:를)?(?:탔는데|타는데|타다가)?바퀴(?:가)?(?:고장났어|망가졌어)$/.test(t))return say('fixed');
 if(/^(?:(?:우리|그)?기차(?:는|가)?왜|왜기차(?:는|가)?)(?:이렇게|이리|너무|엄청)?길(?:어|지|어요)$/.test(t))return call(train&&key||'engine','cars');
 if(train&&/^(?:칙칙)?폭폭(?:은|을)?왜(?:해|하는거야|해요)$/.test(t))return call(key||'engine','echo');
 if(train&&/^(?:나는|난|나)?(?:칙칙폭폭|칙칙|폭폭)(?:을|은)?(?:잘)?(?:못해|어려워|이어렵단말이야|하기어려워|할줄몰라)$/.test(t))return call(key||'engine','tunnel');
 if(train&&/^(?:너부터|토키부터|네가먼저|토키가먼저)(?:해|해줘|할래|해봐)$/.test(t))return call(key||'engine','sound');
 if(/^(?:iwant|iwouldlike)(?:a|the)?(red|blue)train(?:please)?$/.test(t))return say(t.includes('red')?'redTrain':'blueTrain');
 if(train&&/^(?:나|난|나는)?(?:빨간|빨강|파란|파랑)(?:색)?(?:거|걸|기차)?(?:으로|로)?(?:할래|야|이야|줘|가좋아|바꿔줘)?$/.test(focus))return call(key||'engine',/빨/.test(focus)?'red':'blue');
 if(/^(?:나|난|나는|우리)?(?:빨간|빨간색)?소방차(?:로|가|놀이)?(?:할래|해줘|하고싶어|좋아|하자)?$/.test(focus))return say('fire');
 if(/^(?:나|난|나는)?(?:오늘|어제|아까)강아지(?:를)?봤는데$/.test(t)&&t.includes('오늘'))return say('dogSeen');
 if(dog&&/^왜짖(?:어|지|어요)$/.test(t))return say('bark');
 if(/^(?:강아지|멍멍이)(?:는|가)?왜짖(?:어|지|어요)$/.test(t))return say('bark');
 if(dog&&/^(?:나|난)?엄마랑(?:같이)?(?:할래|하고싶어)$/.test(t))return say('together');
 if(dog&&/^(?:멍멍멍|왈왈왈)$/.test(t)&&!scene)return say('barkBack');
 if(dog&&focus!==t&&/^(?:난|나는|나)?토끼(?:가|를)?좋아(?:해)?$/.test(focus))return say('rabbit');
 if(scene){
  if(train&&thread.color&&/^(?:아까|우리|내|그|기차|는|가|무슨|어떤)*색깔?(?:이었지|이야|이지|였지|이었어|이었더라)$/.test(t)){
   const result=call(key,thread.color);
   result.line.text=thread.color==='blue'?'우리 기차는 파란색이야!':'우리 기차는 빨간색이야!';
   return {...result,resume:true};
  }
  if(/^(?:우리|지금|아까|나는|난|내가|넌|너는|토키는|근데|그래서)*(?:누가|뭐|누구|무슨역할|운전은누가|누가운전|기사님?은누구|누가기사님?|누가칙칙|누가폭폭)(?:하기로했지|할차례야|였지|야|지|이야|야했지|하기로했어|였어|해|할거야|했지|하는거야)$/.test(t)||/^(?:역할|아까역할)(?:이)?(?:뭐였지|기억나)$/.test(t))return call(key,'roles');
  if(/^(?:안녕|안뇽|hello|hi)(?:토키야?|talky)?$/.test(t))return call(key,'greet');
  if(scene.card&&/^(?:이거|그거|이건|그건)?영어로(?:뭐야|뭐지|뭐라고해|알려줘)$/.test(t))
   return call(key,(bus?'bus':scene.card)+'Word');
  if((bus||key==='ball')&&/^(?:출발|멈춰|출발이랑멈춰|멈추는건|멈추다는)영어로(?:뭐야|뭐지|뭐라고해|알려줘)$/.test(t))return call(key,'how');
  if(bus&&/^(?:버스(?:가|는)?너무작아|문이너무좁아|아기공룡이안들어가)$/.test(focus))return call(key,'narrow');
  if(bus&&/^(?:근데)?(?:아기공룡|공룡이?|얘가?|얘는|쟤가?)?(?:못타|안들어가|문이좁아|너무커서?|커서|버스에|몸이|안돼|못들어가|문에걸렸어){1,5}$/.test(focus))return call(key,'narrow');
  if(bus&&/^(?:공룡|내가|나)?(?:문|지붕)?(?:을)?(?:열어|열자|열었어|열어줘|열어볼래|열게|열래|열면돼|딸깍)$/.test(focus))return call(key,/열어줘/.test(focus)?'roof':'open');
  if(bus&&/^(?:다시)?(?:가자|출발|출발해|부릉부릉)$/.test(t))return call(key,'go');
  if(bus&&/^(?:고|고고|go)$/.test(t))return call(key,'listenGo');
  if(bus&&/^(?:스톱|스탑)$/.test(t))return call(key,'listenStop');
  if(bus&&/^(?:멈춰|버스멈춰|정지|버스스톱)$/.test(t))return call(key,'stop');
  if(key==='ball'&&/^(?:멈춰|잡아|정지|스톱|스탑|고|go|굴려)$/.test(t))return call(key,/^(고|go|굴려)$/.test(t)?'roll':'catch');
  // Act on the assigned sound only. Never turn the child's correct
  // signal into an invitation to do the teacher's part as well.
  if(scene.signal?.test(t)){
   if(key==='puppy')return call(key,Math.min((Number(beat)||0)+1,4));
   return call(key,beat==='2'?3:beat==='3'&&scene.lines[4]?4:2);
  }
  if(stage==='chat'&&(affirmative.test(t)||unsure.test(t)))return free();
  if(unsure.test(t)&&['help','wave','wait','tunnel'].includes(current)){
   if(current==='wait')return {silent:true};
   return call(key,current==='tunnel'?'wave':helpBeat(current));
  }
  if(unsure.test(t)||affirmative.test(t)){
   if(beat==='narrow')return call(key,'roof');
   if(beat==='2'&&key==='driver')return call(key,'narrow');
   if(beat==='greet'||beat==='roles')return call(key,1);
   if(unsure.test(t))return call(key,helpBeat(current));
   if(['open','roof','stop','listenStop'].includes(beat))return call(key,'go');
   if(['go','listenGo'].includes(beat))return call(key,'ride');
   if(beat==='ride')return call(key,'turn');
   if(['red','blue','tunnel','echo','cars','listen','wait','sound','help','wave'].includes(beat))return call(key,1);
   const n=Number(beat)||0;
   return call(key,(n+1)%scene.lines.length);
  }
 }
 if((['chatOnly','beside','mumWait','school','friend','alone','tiredBook','quiet','dogSeen','fixed','decline','noDog','noRabbit','noRecall'].includes(topic)&&stage==='aside')||thread.talkOnly){
  if(!request&&(affirmative.test(t)||unsure.test(t)))return say(topic==='quiet'?'beside':'quiet');
  if(!request&&!/영어|놀이하자|싫|안할래|그만/.test(t))return free();
 }
 if(stage==='aside'&&(affirmative.test(t)||unsure.test(t))){
  if(topic==='skipTrain')return {demo:'cat'};
  if(topic==='different')return say('rain');
  if(topic==='barkBack')return call('puppy',1);
  return free();
 }
 if(thread.held&&thread.personal&&!request&&stage==='chat'&&!/영어|놀이하자|싫|안할래/.test(t))return free();
 if(!request&&!/영어|무슨색|이름|기억|뭐였|했더라|좋아한다고/.test(t)&&
    (storyInput(focus)||scene&&/^(?:근데|그래서|그리고|얘|쟤|아까|그게|걔|그거)/.test(raw)))return free();
}

export function sceneAction(landing){
 const scene=sceneOf(landing);
 if(!scene?.card)return;
 const beat=landing.stage.slice(4);
 if(scene.card==='dinosaur'){
  if(beat==='narrow'||beat==='2'&&landing.topic!=='dino')return ['roof','지붕 열기'];
  if(['go','listenGo','ride','roof','open'].includes(beat))return ['stop','버스 멈추기'];
  return ['go','버스 출발'];
 }
 if(scene.card==='train')return [beat==='2'?'3':'2',beat==='2'?'다리 건너기':'터널 지나기'];
 if(scene.card==='ball')return [beat==='roll'?'catch':'roll',beat==='roll'?'공 멈추기':'공 굴리기'];
 return [String(((Number(beat)||0)+1)%scene.lines.length),'책장 넘기기'];
}

// One tap puts the call on hold. Nothing from a child's touch is
// interpreted as speech, a language switch or an independent answer.
export function pictureScene(landing,game,btn){
 const next=sceneAction(landing);
 if(!next)return '';
 const {card}=sceneOf(landing);
 const beat=landing.stage.slice(4),step=Number(beat)||0;
 const bus=card==='dinosaur',train=card==='train',book=card==='dog';
 const stopped=['stop','listenStop','catch'].includes(beat);
 const image=book?['dog','dog','star','dog','ball'][step]:card;
 const ready=!!game&&game.steps>=3;
 const act=ready?'한 번 더':next[1];
 const open=bus&&['roof','open','go','stop','listenStop','listenGo','ride'].includes(beat);
 const mark=String(step+1);
 const backdrop=book?'<b class="page-number">'+mark+'</b>':train?pictureArt(landing.topic==='passenger'?'dog':'star'):
  bus?'<svg viewBox="0 0 24 36"><path stroke="#446069" stroke-width="3" d="M12 34V14"/><rect x="1" y="2" width="22" height="20" rx="6" fill="'+(stopped?'#df6140':'#137563')+'"/><path fill="white" d="'+(stopped?'M8 8h8v8H8z':'M8 7l9 5-9 5z')+'"/></svg>':pictureArt('cloud');
 const coach=bus?'<svg viewBox="0 0 56 34" class="little-coach"><rect x="2" y="'+(open?'14':'3')+'" width="52" height="'+(open?'14':'25')+'" rx="6" fill="#ffb835" stroke="#724b25" stroke-width="1.4"/>'+
  '<path d="M37 5h10q5 0 5 6v5H37Z" fill="#93dfed" stroke="#714d26" stroke-width="1.3"/>'+
  '<path d="M4 21H52" stroke="#ed7635" stroke-width="3"/><circle cx="12" cy="27" r="5" fill="#2a4146"/><circle cx="44" cy="27" r="5" fill="#2a4146"/><circle cx="12" cy="27" r="2" fill="white"/><circle cx="44" cy="27" r="2" fill="white"/></svg>':'';
 const track='<span aria-hidden="true" class="little-track '+(stopped?'still':'')+' '+(beat==='blue'?'blue':'')+'">'+
  '<span class="destination">'+backdrop+'</span><span class="traveller">'+coach+'<span>'+pictureArt(image)+'</span></span></span>';
 const tap=btn('scene-tap',track+'<span>'+act+'</span>','scene-tap');
 const buttons=game?btn('scene-back','이야기 계속','scene-back')+(game.auto?btn('scene-wait','잠깐만','scene-hold'):''):'';
 return '<div class="play-strip" data-scene="'+landing.topic+'" data-beat="'+beat+'">'+tap+buttons+'</div>';
}

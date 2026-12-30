import {asksForHelp,declinesActivity,ideaRequest} from './play-ideas.js';
import {safetyRisk} from './safety.js';
import {asksToRepeat} from './speech-gate.js';
// Curated, original activities. Commands and correctness are deterministic.
// Every option is spoken as well as pictured so reading is never required.
const c=(icon,ko,en,aliases=[])=>({icon,ko,en,aliases});
const apple=c('🍎','사과','apple',['사과','apple','apples','애플']);
const banana=c('🍌','바나나','banana',['바나나','banana','bananas']);
const train=c('🚂','기차','train',['기차','train','trains','트레인']);
const bear=c('🧸','곰 인형','teddy',['곰','곰인형','인형','teddy','bear','teddy bear']);
const dog=c('🐶','강아지','dog',['강아지','개','멍멍','dog','puppy','dogs']);
const cat=c('🐱','고양이','cat',['고양이','야옹','cat','kitty','cats']);
const hat=c('👒','모자','hat',['모자','모자야','a hat']);
const shoes=c('👟','신발','shoes',['신발','운동화','shoe']);
const umbrella=c('☂️','우산','umbrella',['우산','umbrella']);
const ball=c('⚽','공','ball',['공','ball','축구공','soccer ball']);
const red=c('🔴','빨간색','red',['빨간색','빨강','빨간거','red']);
const blue=c('🟦','파란색','blue',['파란색','파랑','파란거','blue']);
const under=c('🌳⬇️🐰','나무 아래','under the tree',['아래','나무아래','under','under the tree']);
const next=c('📦🐰','상자 옆','next to the box',['옆','상자옆','next to','next to the box']);
const sun=c('☀️','해','sun',['해','태양','sun']);
const happy=c('😊','기쁜 표정','happy',['기뻐','행복한 표정','웃는 얼굴','웃는 표정','기쁘다','행복해','웃어','happy']);
const sleepy=c('😴','졸린 표정','sleepy',['졸려','졸린 얼굴','졸리다','잠','sleepy']);
const found=c('🙌','찾았어','found it',['찾았어','찾았어요','여기','여기있어','found it','I found it','here it is','yes']);
const later=c('🌱','나중에','later',['못찾았어','못찾겠어','아직못찾았어','아직못찾겠어','아직','아니','아니야','나중에','later','not yet','no']);
const park=c('🌳','공원','park',['공원','park','the park']);
const home=c('🏠','집','home',['집','home','house']);
const at=(prompt,options,correct=null,help='')=>({prompt,options,correct,help});
export const games=[
 {id:'basket',title:'소풍 바구니',topic:'food',word:'apple',intro:'소풍 바구니를 채워 보자!',
  steps:[at('사과랑 바나나 중에 뭐가 좋아? Apple or banana?',[apple,banana],null,'사과가 먹고 싶으면 I want an apple이라고 해 볼까?'),
   at('바구니에 넣자! Put it in. 같이 말해 볼까?',[c('🧺','바구니에 쏙','put it in',['넣자','넣어','쏙','put it in','in'])],null,'Put it in이라고 해 볼까?')]},
 {id:'toy',title:'장난감 여행',topic:'vehicles',word:'train',intro:'우리 장난감 여행을 떠나자!',
  steps:[at('기차를 찾아볼까? Find the train.',[train,bear],'train','칙칙폭폭, 기차는 train이야.'),
   at('어디로 갈까? To the park or home?',[park,home],null,'공원이면 park, 집이면 home이라고 해 볼까?')]},
 {id:'animal',title:'동물 소리',topic:'animals',word:'dog',intro:'귀를 쫑긋!',
  steps:[at('멍멍! Woof woof! 누가 말했을까?',[dog,cat],'dog','멍멍 하는 친구를 찾아볼까?')]},
 {id:'clothes',title:'비 오는 날',topic:'outside',word:'umbrella',intro:'토키와 비 오는 날을 준비해 보자!',
  steps:[at('비가 와요. Rain! 우산이 필요할까, 공이 필요할까?',[umbrella,ball],'umbrella','비를 막아 주는 우산을 찾아볼까?'),
   at('비가 그쳤네. 머리에는 뭘 쓸까? Hat or shoes?',[shoes,hat],'hat','머리에 쓰는 모자, hat을 찾아봐.')]},
 {id:'color',title:'색깔 배달',topic:'colors',word:'red',intro:'토키에게 색깔을 배달해 줘!',
  steps:[at('빨간 동그라미를 건네줄래? Find red!',[red,blue],'red','빨강은 red야. 빨간 동그라미를 찾아볼까?')]},
 {id:'hide',title:'토키 숨바꼭질',topic:'outside',word:'tree',intro:'토키가 숨었어. Under the tree!',
  steps:[at('나무 아래일까, 상자 옆일까? Under the tree or next to the box?',[under,next],'under the tree','나무 아래면 under the tree라고 해 볼까?')]},
 {id:'story',title:'한 쪽 이야기',topic:'animals',word:'cat',intro:'짧은 이야기를 들려줄게.',
  steps:[at('A cat has a ball. 고양이가 공을 갖고 있어. 누가 공을 가지고 있을까? Cat or dog?',[cat,dog],'cat','고양이는 cat이야. Cat이라고 해 볼까?')]},
 {id:'sound',title:'소리 탐험',topic:'outside',word:'sun',intro:'첫소리를 들어 봐. Sun은 쓰, dog는 드!',
  steps:[at('쓰으, sss. 어느 그림일까? Sun or dog?',[sun,dog],'sun','해는 sun. 쓰으, sun이라고 해 볼까?')]},
 {id:'shop',title:'토키의 가게',topic:'food',word:'apple',intro:'어서 오세요! 토키의 과일 가게야.',
  steps:[at('사과와 바나나 중에 어떤 걸 드릴까? Apple or banana?',[apple,banana],null,'사과면 apple, 바나나면 banana라고 해 볼까?'),
   at('주세요! Please. 같이 말해 볼까?',[c('🛍️','주세요','please',['주세요','please','플리즈','주세요 please'])],null,'Please라고 해 볼까?')]},
 {id:'feelings',title:'표정 놀이',topic:'feelings',word:'happy',intro:'이번에는 토키의 표정을 살펴보자.',
  steps:[at('지금 토키는 활짝 웃고 있어. Happy or sleepy?',[happy,sleepy],'happy','웃고 있는 기쁜 얼굴이야. Happy!')]},
 {id:'home',title:'집 안 탐험',topic:'colors',word:'blue',intro:'보호자와 함께 주변에서 파란색을 찾아보자!',
  steps:[at('Find something blue. 파란색을 찾았니? 못 찾으면 나중에 해도 좋아.',[found,later],null,'찾았어 또는 나중에라고 말해 줘.')]},
 {id:'review',title:'다시 만난 낱말',topic:'food',word:'apple',intro:'우리 전에 배운 낱말을 다시 찾아볼까?',
  steps:[at('Apple. 아삭한 사과가 어디 있을까?',[apple,banana],'apple','사과는 apple이야. Apple을 찾아볼까?')]}
];
const byId=new Map(games.map(x=>[x.id,x]));
export const gameIds=games.map(g=>g.id);
// Each row covers a scene. Progress is determined by the server's
// confirmed pieces, not by days, unconfirmed answers or calendar streaks.
const path=[['basket','toy','clothes'],['hide','color','sound'],['animal','story','feelings'],
 ['shop','basket','review'],['toy','animal','hide'],['home','feelings','review']];
export function sceneGame(p={}){
 if(p.finished)return chooseGame(p.attempts,p.interest);
 const scene=path[p.complete]||path[0],i=p.within||0;
 const ordered=scene.slice();
 const first=p.personal&&p.interest?scene.find(id=>byId.get(id).topic===p.interest):null;
 if(first)ordered.unshift(...ordered.splice(ordered.indexOf(first),1));
 return ordered[i]||scene[0];
}
export function gamePrompt(view,level=0){
 if(!view)return '';
 const labels=view.options.length===1||level>=2?'':view.options.map((o,i)=>(i?'두 번째 ':'첫 번째 ')+o.ko+'.').join(' ');
 // Carry the train sound into the first choice, without a second introduction.
 if(labels&&view.id==='toy'&&!view.step)return '칙칙폭폭! 기차를 찾아 줘. Find the train. '+labels;
 // For a beginner, the labelled pictures already say both alternatives.
 // Do not ask twice or give away the answer in a second question.
 const short=labels&&({basket:'어떤 과일이 좋아?',shop:'어떤 과일을 줄까?',toy:'기차를 타고 어디로 갈까?',clothes:view.step?'비가 그쳤네. 머리에 뭘 쓸까?':'비가 와! Rain! 뭘 챙길까?',color:'빨간 동그라미를 찾아볼까? Find red!',hide:'어디에 숨었을까?',story:'A cat has a ball. 누가 공을 가졌지?',sound:'쓰으, sss. 어느 그림일까?',feelings:'토키가 활짝 웃고 있어. 어떤 표정일까?'})[view.id];
 return [view.intro,short||view.prompt,labels].filter(Boolean).join(' ');
}
export function chooseGame(attempts=0,interest=null){
 const index=Number.isSafeInteger(attempts)&&attempts>=0?attempts:0;
 if(interest&&index>0&&index%3===0){
  const candidates=games.filter(g=>g.topic===interest);
  if(candidates.length)return candidates[Math.floor(index/3)%candidates.length].id;
 }
 return games[index%games.length].id;
}
const reviewPairs={hat:[hat,shoes],shoes:[shoes,hat],teddy:[bear,train],apple:[apple,banana],banana:[banana,apple],train:[train,bear],dog:[dog,cat],cat:[cat,dog],umbrella:[umbrella,ball],ball:[ball,umbrella],red:[red,blue],blue:[blue,red],sun:[sun,dog],happy:[happy,sleepy]};
export function beginGame(id,learned=null){
 const game=byId.get(id);
 return game?{id,step:0,tries:0,choice:null,learned:typeof learned==='string'&&reviewPairs[learned]?learned:null}:null;
}
export function gameView(state){
 const game=byId.get(state?.id);
 if(!game)return null;
 let step=game.steps[state.step],word=game.word,intro=game.intro;
 if(state.step===1&&['basket','shop'].includes(game.id)&&state.choice){
  const fruit=state.choice==='apple'?apple:banana;
  const model=game.id==='basket'?'I want '+(fruit===apple?'an apple':'a banana')+'.':(fruit===apple?'Apple':'Banana')+', please.';
  step={...step,prompt:fruit.ko+(game.id==='basket'?'가 먹고 싶구나! ':' 주세요! ')+model+' 같이 말해 볼까?',
   help:model+' 이렇게 한마디만 해도 돼.',options:[{...step.options[0],icon:fruit.icon,ko:fruit.ko,en:model,
    aliases:[...step.options[0].aliases,step.options[0].en,fruit.en,fruit.ko+' 주세요']}]};
 }
 if(game.id==='review'&&state.learned){
  const pair=reviewPairs[state.learned],target=pair[0];
  step=at(target.en+'! 어느 그림일까?',pair,target.en,target.ko+' 그림을 찾아볼까? '+target.en+'!');
  word=target.en;
 }else if(game.id==='review')intro='새 낱말을 하나 만나 볼까?';
 return step?{id:game.id,title:game.title,word,intro:state.step===0?intro:'',...step,step:state.step,total:game.steps.length}:null;
}
const norm=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
export function gameInput(state,text){
 const view=gameView(state);if(!view||typeof text!=='string')return {kind:'unknown'};
 const raw=norm(text).replace(/^토키야/,'');
 const value=raw.replace(/(?:이요|이에요|이야|요)$/,'');
 if(declinesActivity(text)||/^(?:그만|그만해|그만할래|안할래|안할거야|나중에|다음에|다음에할래|안해|싫어|그냥얘기하자|그냥이야기하자|퀴즈그만|stop|skip|nothanks)$/.test(value))return {kind:'leave'};
 if(value==='바꿔줘'||ideaRequest(text))return {kind:'alternative'};
 if(/^(?:잠깐|잠깐만|기다려|기다려줘|잠시만|wait|pause)$/.test(value))return {kind:'pause'};
 if(/^(?:계속|이어서|다시시작|continue|resume)$/.test(value))return {kind:'resume'};
 if(asksForHelp(text)||value==='help')return {kind:'hint'};
 if(asksToRepeat(text)||/^(?:다시|다시말해줘|다시들려줘|한번더|again)$/.test(value))return {kind:'repeat'};
 if(state.id==='home'&&/^(?:못찾았어|안보여|없어|다음에할래)$/.test(value))return {kind:'leave'};
 const matches=(option,input)=>{
  const values=[option.ko,option.en,...option.aliases].map(norm).filter(Boolean);
  return values.some(term=>{
   // Keep full words such as “주세요” and “고양이요” before stripping polite endings.
   if(input===term||raw===term||raw===term+'요')return true;
   if(/^[a-z]+$/.test(term))return new RegExp('^(?:i(?:want|like|love)|its|itis)?(?:the|an?|some)?'+term+'(?:please)?$').test(input);
   return new RegExp('^(?:(?:나는|내가|저는|저는요))?'+term+'(?:(?:이|가|을|를|은|는)?(?:좋아|좋아해|할래|먹고싶어|갖고싶어|주세요|줘|야))$').test(input);
  });
 };
 const nums=[/^(?:1|일|첫번째|첫째|하나|일번|1번|first|one|numberone)$/,/^(?:2|이|두번째|둘째|둘|이번|2번|second|two|numbertwo)$/];
 // Children echo the spoken label with its position. Require the entire
 // picture name and agreement with any recognized number, never a substring.
 const label=value.match(/^(첫번째|두번째|1번|2번|(?:어|처)?번째)(.+)$/);
 if(label&&view.options.length===2){
  const positions=view.options.flatMap((o,i)=>[norm(o.ko),norm(o.en)].includes(label[2])?[i]:[]);
  const number=nums.findIndex(re=>re.test(label[1]));
  if(positions.length!==1||number>=0&&number!==positions[0])return {kind:'unknown'};
  const selected=gameChoose(state,positions[0]);
  return number<0?{...selected,assisted:true}:selected;
 }
 let index=nums.findIndex(re=>re.test(value));
 if(index<0){
  const matchesFound=view.options.map((option,i)=>matches(option,value)?i:-1).filter(i=>i>=0);
  if(matchesFound.length===1)index=matchesFound[0];
 }
 if(index<0)return {kind:'unknown'};
 return gameChoose(state,index);
}
export function gameChoose(state,index){
 const view=gameView(state);
 if(!view||!Number.isInteger(index)||!view.options[index])return {kind:'unknown'};
 const chosen=view.options[index];
 if(chosen===later)return {kind:'leave'};
 if(view.correct&&chosen.en!==view.correct){
  const tries=state.tries+1;
  if(tries<2)return {kind:'retry',index,state:{...state,tries},say:'괜찮아, 같이 다시 찾아볼까? '+view.help};
  return {kind:'show',index,state:{...state,tries},say:'같이 살펴보자. '+view.help};
 }
 const nextStep=state.step+1;
 if(nextStep<view.total)return {kind:'next',index,state:{...state,step:nextStep,tries:0,choice:chosen.en},
  say:state.id==='toy'?'기차를 찾았네! 이제 기차를 타자.':state.id==='clothes'?'비를 막아 주는 우산이네!':'좋아!'};
 const candidate=state.id==='clothes'?chosen.en:state.choice||chosen.en;
 const learned=reviewPairs[candidate]?candidate:null;
 const fruit=state.choice==='banana'?'바나나':'사과';
 const finish={basket:fruit+'를 바구니에 쏙 넣었네!',shop:'여기 '+fruit+'야. 맛있게 먹어!',
  animal:'멍멍! 강아지를 찾았네. It’s a dog!',toy:chosen===park?'공원으로 출발, 칙칙폭폭!':'집으로 출발, 칙칙폭폭!',
  clothes:'모자를 골랐네. Hat!',color:'빨간 동그라미를 받았어. Red!',hide:'나무 아래에서 찾았네! Under the tree.',
  story:'고양이가 공을 가졌지. A cat!',sound:'해를 찾았네. Sun!',feelings:'토키가 웃고 있어. Happy!',home:'파란 물건을 찾았네. Blue!'};
 const say=finish[view.id]||('그림을 찾았네! '+chosen.en+'!');
 return {kind:'done',index,state:{...state,choice:chosen.en},say,word:view.word,learned,id:view.id,topic:byId.get(view.id).topic};
}
export function gameRequest(text){
 const value=norm(text).replace(/^토키야/,'');
 const title=value.replace(/(?:하자|해줘|할래|시작해줘)$/,'').replace(/^토끼의가게/,'토키의가게');
 if(/^소[풍품][타파바]구니(?:놀이)?(?:하자|해줘|할래)$/.test(value))return 'basket';
 const named=games.find(g=>title===norm(g.title)||title===norm(g.title)+'놀이');
 if(named)return named.id;
 if(/^(?:소[풍품])?바[구꾸]니$/.test(title))return 'basket';
 if(/^숨[바박]꼭[질찔](?:놀이)?$/.test(title))return 'hide';
 if(/^(?:한쪽|한장|그림책한쪽)이야기(?:놀이)?$/.test(title))return 'story';
 const names=[
  ['basket',/^(?:소풍바구니|바구니)(?:놀이|하자|해줘)?$/],
  ['toy',/^(?:장난감|기차)(?:여행|놀이)(?:하자|해줘)?$/],
  ['animal',/^(?:동물|동물소리)(?:놀이|듣기)(?:하자|해줘)?$/],
  ['clothes',/^(?:비오는날|우산|토키옷입기|옷입기)(?:놀이|준비)(?:하자|해줘)?$/],
  ['color',/^(?:색깔|색깔배달)(?:놀이|배달)(?:하자|해줘)?$/],
  ['hide',/^(?:숨바꼭질|숨기)(?:놀이)?(?:하자|해줘|할래)?$/],
  ['story',/^(?:한쪽이야기|짧은이야기)(?:하자|읽어줘|들려줘)?$/],
  ['sound',/^(?:소리탐험|소리찾기)(?:하자|해줘)?$/],
  ['shop',/^(?:토키의가게|과일가게|가게놀이)(?:하자|해줘)?$/],
  ['feelings',/^(?:표정|표정놀이)(?:하자|해줘)?$/],
  ['home',/^(?:집안탐험|집안찾기)(?:하자|해줘)?$/],
  ['review',/^(?:소풍복습|다시만난낱말)(?:하자|해줘)?$/]
 ];
 return names.find(([,re])=>re.test(value))?.[0]||null;
}
export function interestFromText(text){
 if(typeof text!=='string'||text.length>100||safetyRisk(text)||/[?？]/.test(text))return null;
 const s=text.normalize('NFKC').trim().toLowerCase().replace(/[.!。！~]+$/,'').replace(/\s+/g,' ');
 if(/(?:엄마|아빠|가족|할머니|할아버지|오빠|형|언니|누나|친구|동생|선생님|토키)(?:이|가|도|은|는|랑|하고)|싫|않|아니|안\s*좋|말고|무서|\b(?:no|not|don['’]?t|hate|never)\b/.test(s))return null;
 if(!/^(?:i (?:really )?(?:like|love) |my favou?rite\b)/.test(s)&&!/(?:좋아(?:해)?|재밌어|재미있어)요?$/.test(s))return null;
 // Match words before removing punctuation. "car" in "cartoons" is not a preference.
 const words=s.replace(/\bhot[ -]?dogs?\b/g,'');
 const terms=[
  ['animals',/공룡|강아지|고양이|동물|\b(?:dogs?|cats?|dinosaurs?|animals?|puppy|puppies)\b/],
  ['vehicles',/기차|자동차|버스|\b(?:trains?|cars?|bus(?:es)?)\b/],
  ['food',/사과|딸기|바나나|음식|\b(?:apples?|bananas?|strawberr(?:y|ies))\b/],
  ['outside',/나무|꽃|공원|\b(?:trees?|flowers?|parks?)\b/],
  ['colors',/빨강|파랑|빨간색|파란색|색깔|\b(?:red|blue|colou?rs?)\b/]
 ];
 const matches=terms.filter(([,re])=>re.test(words));
 return matches.length===1?matches[0][0]:null;
}

// Small, immediately playable turns. No game session, timers or scores.
// Keep the opening and the demonstration separate: "yes" isn't an imitation.
const plays={
 train:['기차 놀이 하자! 내가 칙칙 하면 너는 폭폭!','기차가 출발한다. 칙칙!'],
 dinosaur:['공룡 놀이 하자! 내가 쿵쿵 걸으면 너는 크앙!','아기 공룡이 걸어온다. 쿵쿵!'],
 cat:['고양이 놀이 하자. 내가 야옹 하면 너도 야옹!','살금살금, 아기 고양이가 인사해. 야옹!'],
 robot:['로봇으로 변신! 손을 흔들며 삐빅 하고 인사하자.','내가 먼저 할게. 삐빅, 안녕!'],
 dog:['강아지 놀이 하자. 내가 멍 하면 너는 멍멍!','강아지가 인사하러 왔어. 멍!'],
 car:['자동차 놀이 하자! 내가 부릉 하면 너는 빵빵!','출발합니다! 부릉부릉!'],
 bunny:['토끼 놀이 하자. 두 손을 머리에 대고 귀를 쫑긋!','기다란 토끼 귀를 이렇게 쫑긋쫑긋!'],
 ball:['상상 속 공을 굴릴게. 받으면 통통 해 줘!','공이 네 쪽으로 간다. 데굴데굴!'],
 apple:['사과 먹는 흉내 내자. 하나, 둘, 아삭!','내가 먼저 한 입 먹는 흉내 낼게. 아삭아삭!'],
 strawberry:['딸기 먹는 흉내 내자. 작은 딸기 한 입, 냠!','이번엔 커다란 딸기야. 아앙, 냠냠!'],
 banana:['바나나 껍질을 벗기는 흉내 내자. 쏙!','하나씩 벗겨 볼게. 쏙, 쏙!'],
 airplane:['비행기 놀이 하자. 두 팔을 날개처럼 활짝!','비행기가 구름 위로 슈웅!'],
 excavator:['손을 굴착기처럼 구부리고 모래를 퍼 보자. 푹!','모래를 듬뿍 담아서 위로 쑥!'],
 rocket:['손으로 로켓을 만들어 보자. 셋, 둘, 하나, 발사!','별을 향해 로켓이 날아간다. 슝!'],
 shark:['상어 놀이 하자. 두 손을 모아 지느러미를 만들자!','아기 상어가 물속으로 첨벙!'],
 whale:['고래가 물을 뿜는 흉내 내자. 푸우!','아기 고래도 따라 해. 푸우!'],
 butterfly:['나비 놀이 하자. 두 손을 날개처럼 팔랑팔랑!','꽃을 찾아 날아가자. 팔랑팔랑!'],
 block:['상상 속 블록을 높이 높이 쌓아 보자. 차곡차곡!','내가 한 칸 더 올릴게. 차곡!'],
 princess:['공주 놀이 하자. 반짝이는 왕관을 머리에 쏙!','왕관에 별이 하나, 둘, 반짝반짝!'],
 cake:['생일 놀이 하자. 상상 속 케이크에 촛불을 후우!','마지막 촛불 하나도 살살 후우!'],
 music:['박수 놀이 하자! 내가 짝 하면 너는 짝짝!','귀를 기울여 봐. 짝!'],
 rainbow:['손가락으로 커다란 무지개를 그려 보자. 쓱쓱!','빨간 줄 옆에 노란 줄도 쓱!'],
 book:['그림책 놀이 하자. 손바닥을 책처럼 펼쳐 봐!','책장을 살짝 넘길게. 팔락!']
};
// Story requests get one tiny scene with an audible role for the child.
// Continue using the same imitation, alternative and opt-out paths as play.
const stories={
 train:'오늘은 꼬마 기차 이야기야. 터널에 들어가면 같이 폭폭! 칙칙!',
 dinosaur:'아기 공룡이 알을 깨고 나왔어. 첫인사는 크앙! 같이 해 보자.',
 cat:'상자 안에서 야옹! 아기 고양이한테 야옹 하고 인사하자.',
 dog:'강아지가 꼬리를 흔들며 다가왔어. 멍멍 하고 인사하자!',
 bunny:'풀숲에서 긴 귀가 쏙! 두 손으로 토끼 귀를 만들어 보자.',
 car:'꼬마 자동차가 달려와. 내가 부릉 하면 너는 빵빵!'
};
export const playingIdea=stage=>stage==='idea'||stage==='demo';
const hasPlay=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(plays,k);
export function ideaLine(stage,topic,story=false){
 if(!playingIdea(stage)||!hasPlay(topic))return null;
 const scene=story&&stage==='idea'&&Object.prototype.hasOwnProperty.call(stories,topic)&&stories[topic];
 return {text:scene||plays[topic][stage==='idea'?0:1],ko:'',examples:[],landing:{stage,topic}};
}
export function nextWelcome(landing,age,stickers){
 if(!['start','returning'].includes(landing?.stage)||!Number.isInteger(age)||age<0||age>6||
    !Array.isArray(stickers)||!stickers.length)return null;
 const scenes=['train','dinosaur','cat','car','dog','bunny'];
 const collected=key=>stickers.includes(key==='bunny'?'rabbit':key);
 const oldest=stickers.slice().reverse().map(k=>k==='rabbit'?'bunny':k).find(k=>scenes.includes(k));
 const key=scenes.find(k=>!collected(k))||oldest;
 return ideaLine('idea',key,true);
}
const clean=text=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
// Match complete utterances, not fragments in "뭐 먹을까", "뭐 할까를 영어로"
// or "놀이 말고 그냥 얘기하자". "뭐 해?" asks what the teacher is doing.
const topicPrompt=/^(?:(?:무슨|어떤|뭔|뭐|우리)?(?:주제(?:를|로)?(?:얘기|이야기|말)|얘기|이야기|주제)(?:를|로)?(?:할까|해볼까|나눌까|나눠볼까|하지|할래|할지몰라|할지모르겠어|추천해줘|정해줘|골라줘)|(?:(?:네가|너가|니가|선생님이|토키가)(?:먼저)?|재밌는|재미있는)(?:얘기|이야기)(?:좀|하나)?해줘)(?:요)?$/;
export function ideaRequest(text){
 const raw=clean(text);
 if(/^(?:나|난|우리)?(?:이제)?그냥(?:얘기|이야기|대화)(?:만)?(?:할래|하자|하고싶어)(?:요)?$/.test(raw))return null;
 const t=raw
  .replace(/^(?:토키선생님|토키쌤|토키야|토끼야|토키(?!가)|선생님(?!이)|우리|이제|지금|그럼|그러면|오늘은?|이번엔?|다음엔|다음에?는?|같이|함께|음|근데|저기|그냥|talky)+/,'')
  .replace(/^(?:나)?심심(?:해|한데)(?=뭐|우리)/,'').replace(/^우리/,'')
  .replace(/^(뭐할까|뭐하지|뭐하고놀까)\1$/,'$1');
 // Begin a scene only on a whole request. A named subject, a translation
 // or something the child is already telling us gets its own answer.
 if(/^(?:나)?심심한데(?:우리)?뭐해(?:요)?$/.test(raw))return 'lead';
 if(/^(?:나|난|나도)?(?:뭐|모|머)(?:하꼬|하까|할까나|하고놀지|할지)(?:나도)?(?:몰라|몰랑|모르게써|모르겠어|모르겠는데)?$/.test(t)||
    /^(?:생각이안나|생각안나|할말이안떠올라|맘대로|마음대로|너맘대로|너마음대로|알아서놀아줘|아무거나해줘|아무거나하자|토키가먼저해봐)$/.test(t))return 'lead';
 if(topicPrompt.test(t)||
    /^(?:(?:무슨|어떤)?(?:얘기|이야기)(?:를|하나만?|좀)?(?:해|해줘|해주세요|해줄래|해줄거야|해주실래|할거야)|주제(?:는|가)?(?:뭐야|뭐예요|뭘까|뭐지)|(?:무슨|어떤)?주제(?:를)?(?:하나|좀)?(?:정해줘|골라줘|추천해줘)|(?:네가|너가|니가|토키가|선생님이)?먼저(?:얘기|이야기)해)(?:요)?$/.test(t))return 'story';
 if(/^(?:(?:나는|나|난|나도)?(?:지금)?(?:심심|할말(?:이)?없는데|아무거나(?:하자|괜찮아|할래))|(?:머|모|뭐)(?:하지|하징|하까|하고놀아|하구놀까|해야될지몰라|해야할지모르겠어)|(?:재밌는|재미있는)(?:거해줘|게뭐가있어)|뭐(?:재밌는|재미있는)거없어|(?:나랑)?놀아주라)(?:요)?$/.test(t))return 'lead';
 if(/^(?:(?:나|난|나는)?(?:아무생각(?:이)?없어|할말(?:이)?없어|뭐할지몰라|뭐하고놀지(?:몰라|모르겠어)|심시매)|뭐가(?:재미있|재밌)(?:어|을까|어요|니)|(?:재미있는|재밌는)(?:거|놀이)(?:없어|없나|있어)|(?:내가|나는)?(?:무슨|어떤)?(?:말|얘기|이야기)(?:을|를)?해야될지모르겠어)(?:요)?$/.test(t)||
    /^(?:토키야|선생님)?(?:우리)?오늘은?(?:우리)?(?:뭐|모)해(?:요)?$/.test(raw))return 'lead';
 if(/^(?:그거말고|그건말고|말고|아니)?(?:다른(?:거|걸로|놀이|게임|거뭐있어)|딴거|또뭐있어|또뭐할까|somethingelse|whatelse)(?:하자|할래|해줘|할까|없어|없니|추천해줘)?(?:요)?$/.test(t))return 'another';
 if(/^(?:난|나는|나|넌|너는|너랑|나랑)?(?:뭐|모|뭘|무엇을)(?:할까|부터할까|해볼까|하면좋을까|할래|하지|할지모르겠어|할지추천해줘|할지골라줘|할건데|놀까|놀지|놀래|하고싶어|할수있어|(?:하고|하면서|하며)(?:같이)?놀(?:까|지|래)|할거야)(?:요|나)?$/.test(t)||
    /^(?:어떤|무슨|뭔|뭐)(?:놀이|게임|얘기|이야기)(?:를|로)?(?:할까|해볼까|하지|할래|있어|하면좋을까|할수있어)(?:요)?$/.test(t)||
    /^(?:나|난|나랑|나좀|너랑)?(?:너무|진짜|너무너무|조금|좀)?(?:심심해|심심하다|심심한데|놀아줘|놀아줄래|놀자|놀고싶어|어떻게놀까)(?:요)?$/.test(t)||
    /^(?:재밌는|재미있는)?(?:거|놀이|게임)(?:좀)?(?:추천해줘|골라줘|하자|알려줘)(?:요)?$/.test(t)||
    /^(?:(?:네가|너가|니가|토키가|쌤이|선생님이)?(?:재밌는거|재미있는거|놀이|게임)?(?:하나|좀|먼저)?(?:골라줘|골라봐|정해줘|정해봐|추천해줘|골라|정해)|아무거나|뭐든지)(?:요)?$/.test(t)||
    /^(?:what(?:shall|should|can|do)we(?:do|play)(?:next|now|today)?|imbored|iambored|youchoose|youpick|letsplay)$/.test(t))return 'lead';
 return null;
}
export const leadDirection='먼저 답해. 아이가 머뭇거리거나 맡기면 네가 고른 짧은 장면부터 시작해. 소리나 동작 하나를 직접 시범 보여 줘. 아이가 한 말에서 짧은 예시나 다음 행동 하나를 보태. 질문을 돌려주거나 취향, 이유, 다음 할 일을 캐묻지 마. 거절하면 멈춰.';
// A non-answer after an open-ended prompt is a request for help, not
// permission to start a quiz. Never reinterpret "몰라" during an exercise.
export const undecided=text=>/^(?:나|난|나도|나는)?(?:잘)?(?:몰라|모르겠어|모르겠는데|글쎄|글쎄다|음+|idontknow)(?:요)?$/.test(clean(text));
// Only whole decision requests. Do not treat an instruction in a story
// or a request for translation as consent to start a lesson.
// These are whole requests to end the current activity. A bare "no" or
// "아니" can be a meaningful answer in a lesson or story.
export const declinesActivity=text=>/^(?:토키야|선생님)?(?:나|난|나는)?(?:이제|지금은|오늘은|그냥)?(?:이거|이건|그거|그건|공부|수업|영어|퀴즈|놀이|게임|책)?(?:는|은|을|를)?(?:싫어|그만하고싶어|하기싫어|읽기싫어|안할래|안해|안할거야|안하고싶어|안읽을래|하지마|하지말자|나중에|다음에|쉬고싶어|대화만하자|그냥얘기하자|그냥이야기하자|그냥대화하자|notnow|nothanks|idontwantto)(?:요)?$/.test(clean(text));
export const asksForHelp=text=>undecided(text)||/^(?:토키야)?(?:어려워|모르겠어|도와줘|도와주세요|도와줄래|어떻게해|어떻게하면돼|뭐하면돼|뭐라고(?:말해|할까|해야돼|해야해|하지|하면돼|말하면돼|말하지)|어떻게(?:대답해|말해|말하면돼)|예시(?:를)?(?:보여줘|들려줘)|힌트(?:좀)?(?:줘)?|helpme)(?:요)?$/.test(clean(text));
export const handsOver=text=>/^(?:토키야)?(?:그냥)?(?:(?:네가|너가|니가|토키가|선생님이|쌤이|너|토키)(?:좀|먼저)?(?:해|해봐|해줘|골라|골라봐|골라줘|정해|정해봐|정해줘|알려줘|보여줘|말해봐|말해줘)|아무거나|뭐든지|알아서해줘|추천해줘|하나골라줘|골라줘|정해줘|youchoose|youpick)(?:요)?$/.test(clean(text));
export const bounces=text=>/^(?:좋아|그럼|그래|응|그렇구나|알겠어)*(?:우리|이제|너는|넌|같이|오늘|무슨|어떤|무엇을|뭐|뭘|놀이|얘기|이야기|를|가|하고|하면서)+(?:할까|하고싶어|할래|해볼까|놀까|놀래|좋아|좋을까|싶어)(?:요)?$/.test(clean(text));

// Keep the last few suggestions in the existing, call-local conversation.
// A saved preference or current play subject wins once, not on every retry.
const owners=new Map(Object.entries(plays).flatMap(([key,lines])=>lines.map(s=>[s,key])));
for(const [key,line] of Object.entries(stories))owners.set(line,key);
const rotation=['train','dinosaur','cat','robot','dog','car','bunny','music','rocket','ball'];
export function pickIdea(line,recent,request,subject,thread={}){
 // Count distinct activities, not turns. A demo or follow-up shouldn't
 // push the previous activity out of this small window.
 // Stable IDs also cover story variants, interrupted lines and paraphrases.
 const used=new Set(thread.offers);
 const avoid=new Set(thread.avoid);
 const available=k=>!used.has(k)&&!avoid.has(k);
 if(playingIdea(line.landing?.stage))used.add(line.landing.topic);
 for(const sentence of [line.text,...recent.map(t=>t.teacher).reverse()]){
  const id=owners.get(sentence)||(typeof sentence==='string'&&owners.get(sentence.replace(/^안녕! /,'')));
  if(id)used.add(id);
  if(used.size>=7)break;
 }
 const key=subject==='rabbit'?'bunny':subject;
 if(request==='lead'&&line.landing?.stage==='returning'&&!hasPlay(key)&&available('cat'))return 'cat';
 const follow=request==='lead'||request==='story'&&Object.prototype.hasOwnProperty.call(stories,key);
 if(follow&&hasPlay(key)&&available(key))return key;
 if(request==='story'){
  const scene=Object.keys(stories).find(k=>k!==key&&available(k));
  if(scene)return scene;
 }
 return rotation.find(k=>k!==key&&available(k))||
  rotation.find(k=>k!==key&&!avoid.has(k))||'music';
}

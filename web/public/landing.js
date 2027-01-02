// A conversation-local invitation. The lesson stays English, but listening to
// a model, speaking Korean or declining an invitation is never an English turn.
import {storyTurn} from './story-memory.js';
import {contextLine,contextTurn,invitesPlay} from './play-context.js';
import {asksForHelp,bounces,handsOver,ideaLine,ideaRequest,leadDirection,pickIdea,playingIdea,undecided} from './play-ideas.js';
import {themes,isTheme} from './interests.js';
import {pictureWords} from './worksheet.js';
import {friends,TALKY} from './friends.js';
import {safetyRisk,supportive} from './safety.js';
import {asksToRepeat} from './speech-gate.js';

const topics={
 bunny:['토끼','깡충깡충, 토끼다!',/토끼|토깽|깡충|깡총|쫑긋|긴귀|귀가길|귀길|귀크|토키야/,/^(?:버니|바니|래빗|래빗트)$/,'Hi, bunny!','안녕, 토끼야!','같이 깡충 뛰어 보자!','Shall we hop?'],
 dog:['강아지','강아지가 왔네. 멍멍!',/강아지|멍멍|댕댕/,/^도그$/,'Hi, dog!','안녕, 강아지야!','같이 달려 보자!','Shall we run?'],
 cat:['고양이','야옹! 고양이가 왔네.',/고양이|야옹|냥이/,/^캣$/,'Hi, cat!','안녕, 고양이야!','같이 놀자!','Shall we play?'],
 dinosaur:['공룡','크앙! 공룡 발소리가 쿵쿵!',/공룡|티라노|트리케라|브라키오/,/^(?:다이노소어|다이너소어)$/,'Hi, dinosaur!','안녕, 공룡아!','우리도 쿵쿵 걸어 보자.','Shall we stomp?'],
 train:['기차','기차가 출발해. 칙칙폭폭!',/기차|기관차|칙칙폭폭/,/^트레인$/,'A train!','기차다!','기차 타고 떠나 보자!','Shall we ride?'],
 car:['자동차','부릉부릉, 자동차다!',/자동차|붕붕|부릉|소방차|경찰차/,/^카$/,'A car!','자동차다!','같이 타고 떠나 보자!','Shall we ride?'],
 ball:['공','통통, 공이 굴러가네!',/공놀이|축구|^공(?:이|을|영어로|좋아|얘기|이야기|$)/,/^볼$/,'A ball!','공이다!','공을 같이 굴려 보자.','Shall we roll it?'],
 apple:['사과','아삭아삭, 사과구나!',/사과(?!했|할|해|하|드리)/,/^애플$/,'Apple, please.','사과 주세요.','같이 나눠 먹자!','Shall we share?'],
 banana:['바나나','노란 바나나구나!',/바나나/,/^버내너$/,'Banana, please.','바나나 주세요.','같이 나눠 먹자!','Shall we share?'],
 strawberry:['딸기','빨간 딸기구나!',/딸기/,/^스트로베리$/,'Strawberry, please.','딸기 주세요.','같이 나눠 먹자!','Shall we share?'],
 hello:['안녕','우리 인사 놀이 하자!',/인사/,/^헬로우?$/,'Hello, friend!','안녕, 친구야!','같이 놀자!','Shall we play?']
};
// Short, playable Korean turns. Enjoy the child's idea together before
// offering a word. Joining pretend play does not opt the child into a lesson.
const playAlong={
 bunny:['두 손으로 긴 귀를 만들어 보자. 쫑긋!', '쫑긋! 우리 둘 다 토끼네.', /^(?:깡충|깡총|쫑긋|쫑끗|쫑긋쫑긋|깡충깡충|귀쫑긋)$/],
 dog:['손을 흔들며 인사하자.', '강아지랑 인사하자. 멍멍!', /^(?:멍|멍멍|왈왈|멍멍멍|멈멈|망망)$/],
 cat:['발소리도 살금살금!', '야옹! 살금살금 다가가자.', /^(?:야옹|냐옹|냥냥)$/],
 dinosaur:['내가 아기 공룡 소리를 낼게. 크앙!', '크아앙! 커다란 공룡이구나.', /^(?:크+아*앙+|쿠+앙+|으+아*앙+|쿵쿵|어흥|크르릉)$/],
 train:['기차 소리에 맞춰 팔을 움직여 보자!', '뿌뿌! 우리 기차가 달린다.', /^(?:칙칙폭폭|칙칙|폭폭|뿌뿌|뿌우+|기차소리|치치폭폭|틱틱폭폭)$/],
 car:['내가 먼저 경적을 울릴게. 빵빵!', '부릉부릉! 신나게 달린다.', /^(?:부릉|부릉부릉|붕붕|빵빵)$/],
 ball:['내가 받을게. 데굴데굴!', '데굴데굴, 내가 받았어!', /^(?:데굴데굴|통통|굴렸어|받아|받아라)$/],
 apple:['한 입 먹는 흉내를 내 보자!', '아삭! 바삭바삭하네.', /^(?:아삭|아삭아삭|냠냠)$/],
 banana:['내가 껍질을 쏙 벗길게!', '쏙! 달콤한 냄새가 날 것 같아.', /^(?:쏙|벗겼어|냠냠)$/],
 strawberry:['딸기를 하나 콕 따서 냠냠!', '냠냠! 달콤하겠다.', /^(?:냠|냠냠|먹었어|아앙)$/],
 hello:['같이 손을 흔들자. 안녕!', '안녕, 반가워!', /^(?:흔들었어|안녕)$/]
};
const snack=key=>['apple','banana','strawberry'].includes(key);
const normal=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
// The learning target is English even while the teacher speaks Korean.
// A child practising a word never changes the conversation language.
export const guided=s=>s.lang===1&&!s.immersion;
export const welcoming=s=>guided(s)||s.lang===0;
// Retain the chosen conversation language across sessions. No language
// selection implies that the child asked for a particular activity.
export function entryLine(lang,buddy=TALKY,returning=false){
 const stage=lang===2?'japanese':lang===3?'mandarin':returning?'returning':'start';
 return landingLine(stage,'hello',buddy);
}
// Carry a live play topic through an explicit language change. A stale
// topic from an earlier game must not override a new free-form conversation.
export function englishConversation(prior,buddy=TALKY){
 const active=['idea','demo','notice','invite','offerWord','word','phrase','listen','play','snack'].includes(prior?.stage);
 const key=active&&Object.prototype.hasOwnProperty.call(topics,prior.topic)?prior.topic:'hello';
 return landingLine('englishChat',key,buddy);
}
export function tutorCommand(text,command,immersion=false,stage){
 const t=normal(text).replace(/^(?:토키야|토키선생님)/,'').replace(/^(?:이제|다시|지금부터)/,'');
 // "영어로 들려줘" answers the offer just made. "영어로만 대화하자"
 // still switches the whole session to English.
 // Prefer the final, explicit language request, even if ASR mishears
 // "말고" as "말로". Do not turn vocabulary questions into a switch.
 if(/^(?:영어(?:는|로)?(?:말고|말로|아니고|대신)?)?(?:우리말|한국말|한국어)로(?:만)?(?:놀자|놀래|놀아요|얘기하자|이야기하자|말해줘|대화하자)$/.test(t))return {action:'switch',lang:0};
 if(/^(?:영어로?소풍(?:놀이|대화|연습)|소풍영어(?:놀이|대화|연습))(?:해줘|할래|하자|시작)?$/.test(t))return {action:'switch',lang:1,picnic:true};
 if(!immersion&&['idea','demo','played','motion','clue','interest','interestHello','interestPlay','discover','offerWord','offerTerm','lessonIdea','notice','invite','shareTerm'].includes(stage)&&hearWord.test(t))return null;
 if(immersion&&/영어/.test(t)&&!command&&(refuse.test(t)||stuck.test(t)))
  return {action:'switch',lang:1,guided:true,stage:refuse.test(t)?'rest':'easy'};
 if(/^(?:영어로만(?:(?:얘기|이야기|대화|말)?(?:해줘|하자|해주세요|해줄래|해))?|(?:speak)?englishonly(?:please)?)$/.test(t))
  return {action:'switch',lang:1};
 if(/^(?:(?:한국어|한글|우리말|한국말)로(?:영어(?:를)?)?(?:설명해줘|가르쳐줘|알려줘)|영어(?:를)?(?:가르쳐줘|(?:공부|연습)(?:하자|해|해줘|할래|하고싶어)|배울래|배우자))$/.test(t))
  return {action:'switch',lang:1,guided:true};
 return command;
}
export const tutorDirection=[
 leadDirection,
 'You are a Korean-speaking English teacher for a young Korean child. Respond in Korean first, even to an English answer. Use warm, informal Korean like a caring preschool teacher.',
 'Listen to the child and respond to the meaning of their latest idea in Korean. In free conversation, answer with one short statement. Only clarify a missing word when essential. Accept Korean, mixed speech or one English word without grading.',
 'A greeting, even in English, is a social hello. Greet back in Korean. Joining a game does not mean agreeing to a lesson. The app handles invitations and examples. In free chat stay in Korean unless the child specifically asks for an English expression.',
 'Start by getting acquainted. Match the child’s tone, answer their question or join their pretend play. Never start an unrelated activity, meal or outing. Let a shared moment stand without another question.',
 'Do not teach on every turn. After they try, continue playing in Korean. Never demand repetition or discuss levels, scores or recording. If unsure or reluctant, use Korean only and give them time.'
].join(' ');
// Use the conversational recognizer for sentences and English practice.
// Sound play is brief and easily denoised away by the conversational model.
const speechRecognizer='gpt-transcribe';
export function recognitionInput(prompt,play=false){
 return {
  noise_reduction:{type:play?'far_field':'near_field'},
  transcription:{model:play?'gpt-4o-transcribe':speechRecognizer,prompt}
 };
}
export function transcriptionPrompt(state){
 const shortTurns=[
  '인사를 건네거나 토키 선생님을 부르는 아이의 말을 받아쓰세요. 인사말과 감탄사는 생략하지 마세요. 가까운 한 아이만 받아쓰세요. 주로 한국어로 놀다가 영어 인사나 단어를 따라 말합니다. 발음이 서툴고 받침이 약할 수 있습니다.',
  '한국어와 영어는 각각 들리는 언어로 적으세요. 짧은 호응, 까꿍이나 쫑긋 같은 흉내, 따라 했다는 말도 그대로 적으세요. 주변 대화나 기기 소리뿐이면 적지 마세요.',
  '낯선 선생님에게 인사하거나 부끄러워하면서 잠시 듣기만 할 수도 있습니다. 선생님을 부르는 호칭은 토키야, 토키 선생님입니다.',
  '놀이 제목은 소풍 바구니, 장난감 여행, 동물 소리, 비 오는 날, 색깔 배달, 숨바꼭질, 한 쪽 이야기, 소리 탐험, 토키의 가게, 표정 놀이, 집 안 탐험, 다시 만난 낱말입니다. 요청이 들릴 때만 해당하는 이름을 적으세요.',
  state.buddy===TALKY?'토끼 영어 선생님은 토키(Talky)입니다.':''
 ].join(' ');
 return (welcoming(state)?shortTurns+' ':'')+
  'Transcribe only the foreground learner talking with their language tutor. Keep short English replies in English, including yes, no, and polite offers. The learner may switch between English, Korean, Japanese and Mandarin. Keep each phrase in its spoken language. Ignore background voices, music and echoes. Never translate, complete an answer or guess numbers. 한국어 계산 질문은 연산 기호와 수를 들리는 그대로 받아쓰세요. 계산하지 마세요.';
}
export const resting=stage=>['rest','quiet','easy','restHello','watch','korean','listeningOnly','justPlay','justSound'].includes(stage);
export const requestsEnglish=text=>/(?:영어로|영어표현|영어단어|howdoyousay.+inenglish)/.test(normal(text))&&!refuse.test(normal(text));
// Keep the English question for matching answer cues, without playing an
// English-only recording over the teacher's Korean lead-in.
export function spokenPrompt(line){
 if(!line.ko||!line.text)return line;
 const question=line.text.split(/[.!]\s+/).at(-1);
 return {...line,text:line.ko+' '+question,practiceQuestion:line.text,ko:'',clip:null};
}
const yes=/^(?:응+|웅+|네+|넹|어+|엉|그럼|그래|좋아|좋지|할래|하자|해줘|해볼래|놀자|놀래|같이놀자|들려줘|알려줘|해보자|가자|좋아요|좋다|물론이지)(?:응|그래|좋아|요|할래|해줘|하자|놀자|알려줘|들려줘)?$/;
const englishYes=/^(?:yes|yeah|yep|ok|okay|sure|yesplease|letsgo|yeslets|yesletsgo)$/;
const greeting=/^(?:와+|우와+|야|반가워|너누구야|누구세요|넌누구야|네이름이뭐야|이름이뭐야|뭐해|뭐하고있어|너뭐해|귀여워|귀엽다|너귀여워|너무귀여워)$/;
const hearWord=/^(?:그거|그걸|그것도)?영어(?:로|로도|도)?(?:들려줘|알려줘|해줘|해볼래|할래|해보자)$/;
const opening=stage=>['meet','called','wave','namedWave','who'].includes(stage);
// Match the whole utterance. "Hi, Talky, I saw a dog" has an idea of
// its own. Nor should "Hi, bunny!" interrupt the current practice phrase.
function salutation(t){
 // With split VAD, either the address or the hello may be repeated.
 // Match the *whole* exchange. A sentence with a new idea takes priority.
 if(/^(?:안녕+|안뇽|안녕하세요)(?:토키야|토끼야){2}$/.test(t))return 'called';
 if(/^(?:토키(?:야|선생님)?)?(?:안녕(?:하세요)?|안뇽){1,2}(?:토키(?:야|선생님)?){1,2}$/.test(t))return 'called';
 // Some recognizers split 토키야 into 톡이야 or soften the consonant.
 // Only accept these variants in a complete greeting, never inside a story.
 if(/^(?:안녕+|안뇽|안녕하세요|하이|hello|hi)(?:톡이야|토기야|토퀴야|토키안|토키얌|토키양)$/.test(t))
  return /^(?:하이|hi|hello)/.test(t)?'namedWave':'called';
 const plain=t.replace(/^(?:토키(?:야|선생님|쌤)?|talky|talkie|tokki|toki|선생님)|(?:토키(?:야|선생님|쌤)?|talky|talkie|tokki|toki|선생님)$/g,'');
 const named=plain!==t;
 if(/^(?:안녕+|안녀엉|안뇽)(?:하세요|하세용|반가워|안녕)?$/.test(plain))return named?'called':'meet';
 if(/^(?:hi+|hello+|하이+|헬로우?|헬루)(?:hi|hello|teacher|there)?$/.test(plain))return named?'namedWave':'wave';
 if(named&&!plain)return 'called';
}
// A name greeting may have already played locally. Keep the play cue
// identical whether or not that optional greeting was available.
export function firstPlay(stage,buddy=TALKY){
 const again=stage==='returning';
 const move=buddy===TALKY?(again?'토끼 귀를 살랑살랑 흔들자!':'두 손으로 토끼 귀를 쫑긋!'):
  (again?'내가 짝 하면 너는 짝짝!':'손뼉을 같이 짝짝!');
 return '우리말로 편하게 놀자. '+move;
}
// Give a non-reader one demonstration, then wait without scoring.
export function openingHint(line){
 const stage=line?.landing?.stage;
 if(stage==='interest'||stage==='interestHello'||stage==='interestPlay')return '같이 해 보고 싶으면 응 하고 말해 줘. 듣기만 해도 좋아.';
 if(stage==='returning'||stage==='start')return line.buddy===TALKY?
  '내 귀가 쏙 숨었다가, 까꿍! 손으로만 해도 돼.':'내가 먼저 해 볼게. 짝, 짝짝! 듣기만 해도 돼.';
 if(stage==='gesture')return line.buddy===TALKY?'손가락 토끼가 깡충! 안녕 하고 손만 흔들어도 돼.':'손을 살짝 흔들어도 돼. 안녕!';
 if(stage==='idea')return ideaLine('demo',line.landing.topic)?.text;
 if(opening(stage)||stage==='again'||stage==='notice')return '같이 하고 싶으면 응 하고 말해 줘. 듣기만 해도 좋아.';
}
const stuck=/몰라|모르겠|모르겟|어려워|못하겠|영어(?:는|를)?(?:잘)?못|무슨(?:말|뜻)|뭐라고해야|잘안들|부끄러|쑥스러|도와줘|힌트|^help(?:me)?$|^idontknow$/;
const refuse=/싫|하기싫|안할래|안해|안놀|안좋아|하지마|말하지마|나중에|다음에|^아니|^아냐|그냥(?:얘기|이야기|대화)|영어(?:는|를)?(?:말고|그만)|^no(?:pe|thanks|thankyou)?$|^notnow$/;
// Small checked vocabulary for direct word requests and for recovery when
// a free-form reply drifts. Never interpolate an arbitrary transcript in a script.
const everyday=[
 ['포도','grapes','포도 한 송이에서 한 알씩 쏙쏙!'],['피자','pizza','피자 위에 치즈를 솔솔 뿌려 보자.'],
 ['빵','bread','따끈한 빵에 딸기잼을 슥슥 발라 보자.'],['치즈','cheese','치즈가 쭉 늘어나네!'],
 ['파도','wave','손으로 파도를 만들어 보자. 출렁출렁!'],
 ['해','sun','두 팔로 동그란 해를 만들어 보자.'],
 ['굴착기','excavator','손을 굴착기처럼 구부리고 모래를 푹!'],['로켓','rocket','로켓 발사! 셋, 둘, 하나, 슝!'],
 ['상어','shark','손을 모아 상어 지느러미를 만들어 보자.'],['블록','block','블록을 차곡차곡 쌓아서 성을 만들자!'],
 ['공주','princess','공주 놀이 하자. 머리에 왕관을 쏙!'],['음악','music','손뼉으로 음악을 만들어 보자. 짝짝, 짝!'],
 ['그림책','book','두 손을 그림책처럼 펼쳐 보자. 팔락!'],
 ['나비','butterfly','나비 날개처럼 손을 팔랑팔랑 움직여 보자.'],
 ['무지개','rainbow','무지개를 그려 보자. 빨간 줄부터 쓱!'],
 ['우산','umbrella','우산 위에 빗방울이 떨어져. 톡톡톡!'],
 ['버스','bus','버스 놀이 하자. 정류장에 서면 문이 스르륵!'],
 ['곰인형','teddy bear','곰인형을 꼭 안는 흉내를 내 보자.'],
 ['코끼리','elephant','팔로 긴 코를 만들어 보자. 뿌우, 코끼리다!'],
 ['케이크','cake','케이크를 나누는 흉내를 내자. 한 조각씩 쏙!'],
 ['풍선','balloon','두 손을 모았다가 풍선처럼 크게 부풀려 보자.'],
 ['시소','seesaw','양손을 시소처럼 번갈아 올려 봐. 오르락내리락!'],
 ['모래성','sandcastle','손으로 모래성을 꾹꾹 다져 보자.'],
 ['자전거','bicycle','손으로 자전거 바퀴를 그려 보자. 빙글빙글!'],
 ['우주선','spaceship','상상 속 우주선을 타고 달까지 슝!'],
 ['놀이터','playground','놀이터에 가는 상상을 해 보자. 그네가 흔들흔들!'],['그네','swing','손을 그네처럼 앞뒤로 살랑살랑!'],['미끄럼틀','slide','한쪽 팔을 미끄럼틀 삼아 손가락으로 슝!'],['유치원','kindergarten','유치원에서 친구를 만나면 손을 흔들며 안녕!'],
 ['선생님','teacher','내가 먼저 해 볼게. 선생님, 안녕하세요!'],['친구','friend','친구한테 이렇게 말해 보자. 우리 같이 놀자!'],['할머니','grandma','할머니한테 손을 흔들어 보자. 할머니, 안녕!'],['할아버지','grandpa','할아버지한테 손을 흔들어 보자. 할아버지, 안녕!'],
 ['엄마','mom','엄마를 반갑게 불러 보자. 엄마, 안녕!'],['아빠','dad','아빠를 반갑게 불러 보자. 아빠, 안녕!'],['동생','younger sibling','동생에게 장난감을 건네는 흉내를 내 보자. 여기 있어!'],
 ['기린','giraffe','기린처럼 목을 쭉 뻗는 흉내를 내 보자.'],['사자','lion','아기 사자부터 시작할게. 어흥!'],['곰','bear','곰처럼 두 손을 번쩍 들고 어흥!'],['원숭이','monkey','원숭이가 바나나를 까는 흉내를 내 보자. 쏙!'],['고래','whale','고래가 물을 뿜는 소리야. 푸우!'],
 ['물고기','fish','두 손을 모아 물고기처럼 헤엄쳐 보자.'],['게','crab','양손으로 게의 집게발을 만들어 보자. 싹둑싹둑!'],['새','bird','새가 인사해. 짹짹, 안녕!'],['강아지','dog','강아지가 인사하는 소리야. 멍멍!'],['고양이','cat','고양이처럼 살금살금 다가와서 야옹!'],['토끼','rabbit','토끼 귀를 만들자. 두 손을 머리 위로 쫑긋!'],
 ['공룡','dinosaur','손가락으로 공룡 발걸음을 따라 해 보자. 쿵쿵!'],['자동차','car','손으로 자동차 핸들을 돌려 보자. 부릉부릉!'],['기차','train','기차 타고 출발하자. 칙칙폭폭!'],['공','ball','손바닥에 작은 공을 굴리는 흉내를 내 보자.'],['사과','apple','사과를 한 입 베어 무는 흉내를 내자. 아삭!'],
 ['딸기','strawberry','딸기를 따는 흉내를 내자. 하나씩 톡톡!'],['바나나','banana','바나나 껍질을 하나씩 쏙쏙 벗겨 보자.'],['당근','carrot','토끼가 당근을 먹는 소리야. 오독오독!'],['초콜릿','chocolate','초콜릿 한 조각을 똑 떼는 흉내를 내 보자.'],['아이스크림','ice cream','상상 속 아이스크림 위에 딸기를 톡 올리자.'],
 ['생일','birthday','손뼉을 치며 말해 보자. 생일 축하해!'],['생일 케이크','birthday cake','생일 케이크 위의 촛불을 함께 후우!'],['수영','swimming','손으로 물을 밀며 수영하는 흉내를 내자.'],['바다','sea','바다에 발을 살짝 담그는 상상을 해 봐. 찰랑찰랑!'],
 ['해변','beach','해변 모래 위에 손가락으로 별을 그려 보자.'],['하늘','sky','파란 하늘에 손가락으로 구름을 그려 보자.'],['구름','cloud','양손으로 뭉게구름을 동그랗게 만들어 보자.'],['우주','space','우주에서 둥둥 떠다니는 상상을 해 보자.'],['별','star','두 손을 폈다 오므리면 작은 별이 반짝반짝!'],['달','moon','양손으로 동그란 보름달을 만들어 보자.'],
 ['꽃','flower','주먹을 살짝 펴면 꽃이 활짝 피어나!'],['나무','tree','팔을 나뭇가지처럼 벌려 보자. 바람에 살랑살랑!'],['공원','park','공원에서 연을 날리는 상상을 해 보자. 훨훨!'],['로봇','robot','로봇처럼 인사할게. 삐빅, 안녕!'],['비행기','airplane','양팔을 비행기 날개처럼 펴 보자. 슈웅!'],
 ['노란색','yellow','노란색으로 해를 그려 보자. 쓱쓱!'],['파란색','blue','파란색으로 파도를 그려 보자. 쓱쓱!'],['빨간색','red','빨간색으로 사과를 그려 보자. 쓱쓱!'],['초록색','green','초록색으로 나뭇잎을 그려 보자. 쓱쓱!'],['보라색','purple','보라색으로 포도를 그려 보자. 쓱쓱!'],
 ['분홍색','pink','분홍색으로 꽃을 그려 보자. 쓱쓱!'],['하얀색','white','하얀색으로 구름을 그려 보자. 쓱쓱!'],['주황색','orange','주황색으로 귤을 그려 보자. 쓱쓱!'],['검은색','black','검은색으로 고양이를 그려 보자. 쓱쓱!'],['회색','gray','회색으로 코끼리를 그려 보자. 쓱쓱!']
].sort((a,b)=>b[0].length-a[0].length);
export const topicGlossary=everyday.map(([ko])=>ko).join(', ');
const topicParticle=ko=>(ko.charCodeAt(ko.length-1)-44032)%28?'은':'는';
const wordPatterns=everyday.map(([ko,en])=>[
 new RegExp('(?:^|[^a-z])'+en+'(?:s|es)?(?:[^a-z]|$)'),
 ko.length===1?new RegExp('(?:^|\\s)'+ko+'(?:이|가|을|를|은|는|도|에|야|이야)?(?:$|[\\s.!?])'):null
]);
export function vocabulary(text){
 // “새 장화” describes new boots. Do not force a bird into the reply.
 const t=text.toLowerCase().replace(/사과(?:했|해|드리|하|할)/g,'')
  .replace(/(^|\s)새\s+(?=장화|신발|운동화|양말|옷|모자|가방|장난감|친구|동생|선생님|집|유치원|학교|책|인형|자전거|자동차)/g,'$1');
 return everyday.find(([ko],i)=>wordPatterns[i][0].test(t)||(ko!=='해'&&(wordPatterns[i][1]?.test(t)??t.includes(ko))));
}
// Free replies only. Words spoken deliberately during pronunciation drills
// and picture-book narration may legitimately repeat.
// Do not infer a picnic from a greeting, a single apple or a language switch.
// Explicit games and story narration do not use the free-chat filter.
export const picnicContext=text=>/소풍|피크닉|야외식사|picnic/i.test(text);
export const picnicDrift=text=>/소풍|피크닉|picnic|where should we sit|can i have a bite/i.test(text);
export function offTrack(line){
 const parts=line.toLowerCase().split(/[.!?。！？]+/).map(s=>s.trim()).filter(s=>s.length>=5);
 return new Set(parts).size!==parts.length||/(?:^|[\s,，.!?…“"‘])(?:자기야|여보(?:야)?(?=[\s,，.!?…]|$)|오빠\/)/.test(line)||
  /([가-힣a-z]{2,})(?:[,， ]+\1){2}|또 다른 표현|채점|점수를|비밀번호|전화번호|시스템 프롬프트|그 말만 듣고 멈|말하고 멈출|(?:이라고|라고) 말해볼게/i.test(line);
}
function lookupWord(t){
 const direct=t.replace(/^(?:이제|그럼|저기|근데|그러면)/,'').match(/^(?:토키야)?(.+?)영어로(?:뭐야|뭐지|뭐라고해|뭐라고하지|어떻게말해|뭐라고말해|뭔데|알려줘|해줘|뭐예요|뭐에요|뭐야요)$/);
 if(!direct)return null;
 // A final 이 or 가 can be part of the word itself (고양이, 바닷가).
 const noun=direct[1],bare=noun.replace(/[이가은는을를]$/,'');
 const find=name=>everyday.find(([ko])=>normal(ko)===(name==='바닷가'?'해변':name));
 return find(noun)||find(bare);
}
// Only closed vocabulary may become a narrated story fact. Real names,
// unrecognised answers and complex situations stay in ordinary conversation.
const petNames=['콩','콩이','두부','초코','쿠키','뭉치','별이','보리','구름이','바둑이','솜이','나비','호두','초롱이'];
// Fixed storybook vocabulary is identical for every family. Never derive
// this list from profiles or from the child's previous utterances.
export const storyGlossary=petNames.join(', ');
const petStatement=/^(?:그림책속|우리집|우리)?(강아지|고양이|토끼|공룡)(?:의)?이름(?:은|이)?([가-힣]+?)(?:이야|야|이에요|예요)$/;
// Keep a pet's species through a short story without sending the child's
// nickname or any free text back as transcription hints.
export function storyAnimal(recent=[]){
 for(const {child} of recent.slice(-4).reverse()){
  const statement=normal(child).match(petStatement);
  if(statement)return vocabulary(statement[1]);
 }
}
const destinationPattern=/^(?:우리|같이)?(.+?)(?:에|으로|로)(?:가자|갈래|가고싶어)$/;
const place=ko=>/^(바다|해변|공원|놀이터|유치원|우주)$/.test(ko);
const likedColour=/^(?:나는|난|나)?(빨간|노란|파란|초록|보라|분홍|하얀|주황|검은|회)색(?:이|을|은)?(?:가장|제일|너무|정말)?좋아(?:해|요|해요)?$/;
// Resolve only explicit statements made by this learner during this call.
// Don't treat the latest vocabulary drill as evidence of a preference.
function storyCue(t,active,recent){
 const {stage,topic}=active;
 if(stage==='practised'&&topic==='umbrella'&&/^(?:톡|툭|똑|후두둑){1,4}$/.test(t))return ['rain'];
 // Don't name a character from a garbled noun. Ask for the missing
 // animal, keeping the story in Korean and out of vocabulary scoring.
 if((stage==='bookChat'||stage==='bookCheck')&&/^(?:[가-힣]나지|[가-힣]아지)가나오는책이야$/.test(t)&&!vocabulary(t))
  return ['bookCheck'];
 if(stage==='favourite'&&/^(?:나도|나|나는|난)?그림책(?:이|을|도)?(?:좋아|좋아해|좋아해요)$/.test(t))return ['bookChat'];
 const book=t.match(/^(?:그|내)?(.+?)(?:이|가)?(?:나오는|나온)(?:그림)?책(?:이야|이에요)$/);
 const drawing=t.match(/^(?:나|난|나는|내가)?(.+?)(?:그림)?(?:을|를)?그렸어(?:요)?$/);
 const destination=t.match(destinationPattern);
 if(/^(?:우리|아까우리|우리아까)?어디(?:로|에)?가(?:고있었지|기로했지|기로했어|고있었어|고있어)$/.test(t)){
  for(let i=recent.length-1;i>=0;i--){
   const child=normal(recent[i].child);
   const key=child.match(destinationPattern)?.[1];
   if(key){
    const item=place(key)&&everyday.find(([ko])=>ko===key);
    return item?['destination',item[1]]:undefined;
   }
   if(/말고|안갈|가지마|그만/.test(child))break;
  }
 }
 const sight=t.match(/^(?:저기|여기)(.+?)(?:이|가)?보여$/);
 const noun=(book||drawing||destination||sight)?.[1];
 if(noun){
  const word=everyday.find(([ko])=>normal(ko)===noun);
  if(word){
   if(book)return ['bookAnimal',word[1]];
   if(drawing)return ['drawing',word[1]];
   if(destination&&place(noun))return ['journey',word[1]];
   if(sight&&/^(고래|물고기|강아지|고양이|코끼리|토끼|나비|새|곰|공룡)$/.test(noun))return ['sight',word[1]];
  }
 }
 if(stage==='practised'&&topic==='butterfly'&&/^(?:나비가)?꽃(?:에|이|위에)앉았어$/.test(t))return ['landed'];
 if(stage==='landed'&&/^(?:그|이)?(?:빨간|노란|파란|보라|분홍|하얀|주황|예쁜|작은|커다란)(?:색)?꽃(?:이야|이에요|이다|이네)$/.test(t))
  return ['bloom','flower'];
 if(/^(?:같이|우리|우리같이)?기차(?:를)?타자$/.test(t)&&['justPlay','justSound','rest','chat'].includes(stage))return ['trainPlay','train'];
 const umbrella=/^(?:내|우리)?우산(?:이|은)?([가-힣]+색)(?:이야|이에요)$/;
 const umbrellaKey=word=>everyday.find(([ko])=>ko===word&&ko.endsWith('색'))?.[1];
 const colourKey=umbrellaKey(t.match(umbrella)?.[1]);
 if(colourKey)return ['umbrellaColour',colourKey];
 if(/^(?:내|우리)?우산(?:이|은)?무슨색(?:이었지|이더라|이었어)$/.test(t)){
  for(let i=recent.length-1;i>=0;i--){
   const child=normal(recent[i].child);
   const colour=umbrellaKey(child.match(umbrella)?.[1]);
   if(colour)return ['umbrellaRecall',colour];
   if(/우산.*색/.test(child)&&!child.includes('무슨'))break;
  }
 }
 const pet=t.match(petStatement);
 if(pet&&petNames.includes(pet[2]))return ['pet',pet[2]];
 if(stage==='pet'&&/^소리(?:를)?흔들(?:어|고있어)$/.test(t))return ['checkWag'];
 if(stage==='pet'&&/^(?:지금)?꼬리(?:를)?흔들(?:어|고있어)$/.test(t))return ['wag'];
 const recall=t.match(/^(?:그|우리|아까)?(강아지|고양이|토끼|공룡)(?:의)?이름(?:이|은)?뭐(?:였지|였어|더라|야)$/);
 const colour=/^(?:내가|나|나는|난)(?:어떤|무슨)색(?:깔)?을?좋아한다고(?:말)?했(?:지|어|더라)$/.test(t);
 if(!recall&&!colour)return;
 for(let i=recent.length-1;i>=0;i--){
  const child=normal(recent[i].child);
  if(colour){
   if(likedColour.test(child))return ['recallColour',vocabulary(child)[1]];
   if(/색.*(?:좋아|싫어)/.test(child))return;
  }else if(child.includes(recall[1])&&child.includes('이름')){
   const fact=child.match(petStatement);
   if(fact?.[1]===recall[1]&&petNames.includes(fact[2]))return ['petRecall',fact[2]];
   if(!/뭐|기억/.test(child))return;
  }
 }
}
// Spoken, no-reading actions for a completed picture. Only shipped
// labels can be narrated. A sticker says nothing about pronunciation.
const moves={
 strawberry:'딸기를 손바닥에 올려서 한 입, 냠!',apple:'사과를 반으로 쪼개자. 쩍!',banana:'껍질을 한 장씩 벗겨 보자. 쏙쏙!',
 grapes:'포도를 한 알씩 톡톡 따자!',pizza:'따끈한 피자를 후후 불어 보자!','ice cream':'아이스크림이 녹기 전에 한 입, 냠!',
 bread:'빵이 부풀어 올라! 두 손을 둥글게, 더 크게!',cheese:'치즈가 쭉 늘어나! 두 손을 쭉 벌리자.',
 tree:'두 팔을 나뭇가지처럼 쭉 펴자!',flower:'향기를 살짝 맡아 보자. 킁킁!',umbrella:'빗방울이 톡톡! 손으로 우산을 활짝 펴자.',
 ball:'내가 공을 굴릴게. 두 손으로 받아! 데굴데굴!',train:'손으로 터널을 만들자. 기차가 지나간다, 칙칙폭폭!',
 bus:'버스 문이 열려! 두 손을 양옆으로 슥!',airplane:'두 팔을 날개처럼 펴면 슈웅!',car:'운전대를 살짝 돌려 보자. 부릉부릉!',
 cat:'손등으로 고양이 세수, 야옹!',dog:'두 손을 강아지 귀처럼 팔랑팔랑!',rabbit:'손가락 토끼가 무릎 위로 깡충!',
 dinosaur:'두 손가락으로 공룡 발자국을 찍자. 쿵쿵!',crab:'손으로 게 집게를 만들어 보자. 딱딱!',
 wave:'손으로 파도를 만들자. 출렁출렁!',fish:'두 손을 붙여서 꼬리처럼 살랑살랑!',beach:'모래 위에 손가락으로 동그라미를 그리자.',
 moon:'두 팔로 보름달을 둥글게 만들자!',sun:'해가 뜬다! 두 손을 하늘로 번쩍!',star:'손가락으로 별빛을 반짝반짝!',
 cloud:'폭신한 구름을 두 손으로 꼭 안아 보자!'
};
// A child joining a story mid-scene can keep listening, make one
// movement, or recognise a feature without naming anything.
const clues={
 train:'기차가 터널 밖으로 쏙! 네모난 창문이 줄줄이 보여.',
 dinosaur:'쿵쿵 소리 뒤에 긴 꼬리가 쓱! 공룡이 지나갔어.',
 cat:'고양이 코 옆을 보자. 가느다란 수염이 삐죽삐죽!',
 car:'자동차가 멈췄어. 동그란 바퀴도 딱 멈췄네!',
 dog:'강아지가 반가운가 봐. 꼬리가 살랑살랑!',
 bunny:'토끼가 풀숲에 숨었어. 긴 귀만 빼꼼!'
};
const hasClue=key=>Object.prototype.hasOwnProperty.call(clues,key);
function stickerLine(stage,topic){
 const card=pictureWords.find(c=>c.word===(topic==='bunny'?'rabbit':topic));
 if(!card||!Object.prototype.hasOwnProperty.call(moves,card.word))return null;
 const text=stage==='sticker'?card.ko+' 스티커를 찾았네! '+moves[card.word]:
  stage==='stickerHelp'?'내가 먼저 해 볼게. '+(ideaLine('demo',topic)?.text||moves[card.word]):
  topic==='bunny'?'토끼가 깡충! Hop, bunny!':card.meaning+' '+card.example;
 return {text,ko:'',examples:[],landing:{stage,topic}};
}
const row=(en,ko)=>({en,ko});
export function landingLine(stage='start',topic='hello',buddy=TALKY){
 if(stage==='aside'||typeof stage==='string'&&stage.startsWith('act-'))return contextLine(stage,topic);
 if(['sticker','stickerHelp','stickerWord'].includes(stage))return stickerLine(stage,topic);
 if(playingIdea(stage))return ideaLine(stage,topic);
 if(stage==='motion'||stage==='clue'){
  if(!hasClue(topic))return null;
  const text=stage==='motion'?moves[topic==='bunny'?'rabbit':topic]:clues[topic];
  return {text,ko:'',examples:[],landing:{stage,topic}};
 }
 if(stage==='played'){
  const text=Object.prototype.hasOwnProperty.call(playAlong,topic)?playAlong[topic][1]:isTheme(topic)?themes[topic][3]:null;
  return text?{text,ko:'',examples:[],landing:{stage,topic}}:null;
 }
 if(stage==='pet'||stage==='petRecall'){
  if(!petNames.includes(topic))return null;
  const call=topic+(topicParticle(topic)==='은'?'이':'');
  const text=stage==='pet'?call+'구나! 내가 먼저 인사할게. '+topic+(topicParticle(topic)==='은'?'아':'야')+', 안녕!':call+'라고 했지!';
  return {text,ko:'',examples:[],landing:{stage,topic}};
 }
 if(['interest','interestHello','interestPlay','discover'].includes(stage)){
  if(!isTheme(topic))return null;
  const [ko,,play,react]=themes[topic];
  const intro='안녕! 난 영어 선생님 '+friends[buddy].name+'야. ';
  const text=stage==='discover'?react+' '+ko+topicParticle(ko)+' 영어로 뭐라고 하는지 들어 볼래?':
   stage==='interestHello'?'안녕, 반가워! '+play:stage==='interestPlay'?play:intro+ko+' 놀이 해 볼까?';
  return {text,ko:'',examples:[],landing:{stage,topic}};
 }
 if(['meaning','helpWord','lessonIdea','practised','dislike','colour','offerTerm','shareTerm','favouriteColour','recallColour','umbrellaColour','umbrellaRecall','whichColour','drawing','bookAnimal','bloom','journey','destination','sight','wordAgain'].includes(stage)){
  const word=everyday.find(([,en])=>en===topic);
  if(!word)return null;
  const [ko,en,example]=word;
  const say=text=>({text,ko:'',examples:[],landing:{stage,topic}});
  if(stage==='favouriteColour')return ko.endsWith('색')?say(ko+'이 좋구나! 내가 그 색 연필을 꺼낼게.'):null;
  if(stage==='recallColour')return ko.endsWith('색')?say(ko+'을 좋아한다고 했어!'):null;
  if(stage==='umbrellaColour')return ko.endsWith('색')?say(ko+' 우산이구나! 빗속에서도 눈에 쏙 띄겠다.'):null;
  if(stage==='whichColour')return ko.endsWith('색')&&en!=='gray'?say('아까 말한 '+ko+'은 '+en+', 회색은 gray!'):null;
  if(stage==='umbrellaRecall')return ko.endsWith('색')?say('우산은 '+ko+'이었어!'):null;
  if(stage==='drawing')return say(ko+' 그림이구나! 난 옆에 노란색 별을 그려 볼게.');
  if(stage==='bookAnimal')return say('그림책에 '+ko+(topicParticle(ko)==='은'?'이':'가')+' 나오는구나! '+example);
  if(stage==='sight')return say('우와! '+example);
  if(stage==='bloom')return en==='flower'?say('손바닥을 펴서 꽃을 만들자. 나비가 팔랑팔랑 날아와!'):null;
  if(stage==='journey')return place(ko)?say('좋아! '+example):null;
  if(stage==='destination')return place(ko)?say('우리 '+ko+'에 가기로 했어!'):null;
  if(stage==='wordAgain')return {...say('응, '+ko+'! 영어로는 '+en+'.'),samples:[row(en,ko)]};
  if(stage==='shareTerm')return say(ko+' 좋아하는구나! '+(en==='butterfly'?'내 손이 나비가 됐어. 팔랑팔랑!':example));
  if(stage==='offerTerm')return {text:(en==='butterfly'?'팔랑팔랑! ':'')+ko+topicParticle(ko)+' 영어로 뭐라고 하는지 들어 볼래?',ko:'',examples:[],landing:{stage,topic}};
  if(stage==='colour'){
   // Give true possibilities without claiming to see what the child sees.
   const pair=['dog','cat','rabbit'].includes(en)?'하얀색도 있고 갈색도 있어.':'노란색도 있고 빨간색도 있어.';
   return say(ko+topicParticle(ko)+' 여러 색이 있어. '+pair);
  }
  if(stage==='lessonIdea')return say('오늘은 '+ko+' 놀이로 시작하자. '+example+' 영어로도 듣고 싶으면 “응” 해 줘.');
  if(stage==='practised')return say(example);
  if(stage==='helpWord')return say('괜찮아. 듣기만 해도 돼. '+example);
  if(stage==='dislike')return say(ko+topicParticle(ko)+' 별로구나. 그건 빼고 네 얘기를 들을게.');
  return {text:ko+topicParticle(ko)+' 영어로 '+en+'!',ko:'',examples:[],landing:{stage,topic},samples:[row(en,ko)]};
 }
 if(typeof topic!=='string'||!Object.prototype.hasOwnProperty.call(topics,topic))return null;
 const [ko,sound,,,phrase,meaning,question,ask]=topics[topic];
 const name=friends[buddy].name;
 const here=topic==='bunny'&&buddy===TALKY;
 const rabbit=buddy===TALKY;
 const game=rabbit?'토끼 인사':'손뼉 인사';
 const line=(text,...samples)=>({text,ko:'',examples:[],landing:{stage,topic},samples});
 switch(stage){
  case 'start':case 'returning':return line((stage==='start'?'안녕! 난 ':'또 만났네! ')+'영어 선생님 '+name+'야. '+firstPlay(stage,buddy));
  case 'korean':return line('응, 우리말로 얘기하자. 네 얘기를 듣고 있어.');
  case 'japanese':return line('こんにちは！会えてうれしいな。');
  case 'mandarin':return line('你好！很高兴见到你。');
  case 'englishChat':return topic!=='hello'?
    line(phrase+' '+ask,row('Yes!','응!'),row('No, thanks.','아니, 괜찮아.')):
    line('Hi! I’m happy to talk with you. How are you?',row('I’m happy!','기분이 좋아!'),row('I’m sleepy.','졸려.'));
  case 'rain':return line('톡톡톡! 우산 위에서 빗방울이 춤추네.');
  case 'bookCheck':return line('친구 이름만 살짝 들려줘. 내가 목소리를 맡을게.');
  case 'bookChat':return line('우리 둘 다 그림책을 좋아하네! 내가 첫 장을 펼칠게. 팔락!');
  case 'checkWag':return line('혹시 꼬리를 흔든다고 했어?');
  case 'wag':return line('꼬리를 살랑살랑! 나도 손을 흔들며 인사할게.');
  case 'landed':return line('나비가 꽃에 살포시 앉았구나! 우리도 손을 살짝 모아 보자.');
  case 'shareSnack':return line('같이 먹으면 더 맛있겠다! 엄마한테도 한 입 줄까?');
  case 'trainPlay':return line('칙칙폭폭! 기차에 탔어. 첫 정거장은 바닷가야!');
  case 'busy':return line(rabbit?'네 얘기를 들으려고 귀를 세웠어. 같이 쫑긋!':'네 얘기를 듣고 있었어. 손뼉으로 인사하자. 짝짝!');
  case 'compliment':return line('고마워! 부끄러워서 내 볼이 발그레해졌어.');
  case 'back':return line('돌아왔구나! 다시 만나서 반가워. 손바닥 짝!');
  case 'friend':return line('좋아, 우리 친구 하자! 나는 '+name+' 선생님이야.');
  case 'favourite':return line('나는 그림책 보는 걸 좋아해. 특히 동물 목소리를 흉내 내는 게 재밌어!');
  case 'storySound':return line('나도! 책에서 강아지가 나오면 이렇게 읽어. 멍멍!');
  case 'near':return line('응, 여기 있어. 네 목소리가 잘 들려!');
  case 'morning':return line('아침에 눈을 뜨면 기지개부터 쭉! 좋은 아침!');
  case 'morningModel':return line('이렇게 인사해도 돼. 안녕, 좋은 아침!');
  case 'joinModel':return line('이렇게 말해도 돼. “나도 같이 할래!”');
  case 'together':return line('좋아! 우리말로 시작하자. 손을 흔들며 인사부터 할게. 안녕!');
  case 'picnic':return {text:'What would you like?',ko:'뭐 먹고 싶어?',examples:[]};
  case 'snackIdea':return snack(topic)?line('간식 가게 놀이에선 이렇게 말해 봐. '+ko+' 주세요!'):null;
  case 'hungry':return line('배고프구나. 이렇게 말해 봐. 간식 주세요!');
  case 'clarify':return line('궁금한 낱말만 들려줘. 예를 들면 사과!');
  case 'ears':return line('내 긴 귀는 작은 소리도 잘 듣게 도와줘. 쫑긋!');
  case 'meet':return line('안녕, 반가워! '+name+' 선생님이 먼저 '+game+' 할게! '+(rabbit?'쫑긋!':'짝짝!'));
  case 'called':return line('안녕! '+name+' 선생님 여기 있어. '+(rabbit?'나처럼 귀를 쫑긋!':'같이 손뼉을 짝짝!'));
  case 'wave':return line(rabbit?'안녕! 토키 선생님이 손으로 토끼 귀를 만들게. 쫑긋!':'안녕! '+name+' 선생님이랑 손뼉 인사 하자. 짝짝!');
  case 'namedWave':return line(rabbit?'안녕! 토키 선생님 귀가 쫑긋! 두 손으로도 할 수 있어.':'안녕! '+name+' 선생님을 불렀구나. 손뼉 인사 해 볼까?');
  case 'who':return line('난 '+(rabbit?'호주에서 온 토끼 ':'')+'영어 선생님 '+name+'야. 내가 먼저 '+game+' 할게!');
  case 'again':return line(rabbit?'또 안녕! 이번엔 토끼 귀를 살랑살랑 흔들며 인사해 볼까?':'또 안녕! 이번엔 손뼉을 치며 인사해 볼까?');
  case 'gesture':return line(rabbit?'두 손을 머리 위로, 토끼 귀를 쫑긋! 안녕!':'짝! 손뼉을 치며 인사하자. 안녕!');
  case 'watch':return line(rabbit?'괜찮아, 듣기만 해도 돼. 토끼가 풀잎 뒤로 쏙 숨었어!':'괜찮아, 듣기만 해도 돼. 내가 먼저 살짝 짝짝!');
  case 'offerWord':return line(rabbit?'안녕, 아기 토끼야! 토끼를 영어로도 불러 볼까?':'짝! 안녕을 영어로도 해 볼까?');
  case 'restHello':return line('안녕! '+name+' 선생님 여기 있어. 우리말로 편하게 얘기하자.');
  case 'notice':return line((here?'맞아, 난 귀가 긴 토끼야!':sound)+' '+playAlong[topic][0]);
  case 'invite':return line(playAlong[topic][1]+' '+ko+topicParticle(ko)+' 영어로 뭐라고 하는지 들어 볼래?');
  case 'snackCheck':return topic==='apple'?line('사과 얘기구나! 어떤 색인지 한 번 더 들려줘.'):null;
  case 'snackDetail':return snack(topic)?line('맛있겠다! '+ko+' 한 입 나눠 먹을까?'):null;
  case 'snack':return snack(topic)?line(ko+'가 먹고 싶구나! '+(topic==='apple'?'빨간색 사과를 먹는 흉내부터 내자. 아삭!':topic==='banana'?'껍질을 쏙 벗겨 볼까?':'커다란 딸기 하나는 어때?')):null;
  case 'listeningOnly':return line('편하게 들어 봐. 작은 새가 파란 하늘을 날고 있어.');
  case 'whyPlay':return line(['dog','cat','bunny','dinosaur'].includes(topic)?ko+'랑 인사해 보려고 그랬어. '+sound:'너랑 같이 놀고 싶어서 그랬어!');
  case 'justPlay':return line(sound+' 같이 놀자!');
  case 'justSound':return line(playAlong[topic][1]);
  case 'role':return line('좋아! 네가 '+ko+' 역할이구나. 난 네 친구 할게!');
  case 'babyRole':return line('내가 아기 '+ko+' 할게. '+sound);
  case 'stomp':return topic==='dinosaur'?line('나도 뒤따라갈게! 아기 공룡 발로 콩콩, 쿵쿵!'):null;
  case 'rest':return line('알겠어. 우리말로 편하게 얘기하자. 네 얘기를 들을게.');
  case 'quiet':return line('알겠어. 말하고 싶을 때 불러 줘.');
  case 'easy':return line('괜찮아. 듣기만 해도 돼. 우리말로 얘기하자!');
  case 'word':return line(ko+topicParticle(ko)+
   ' 영어로 '+topic+'! '+(here?'그렇게 나를 불러도 돼.':'천천히 따라 해도 돼.'),row(topic,ko));
  case 'listen':return line('우리말로 해도 좋아. '+ko+', '+topic+'!',row(topic,ko));
  case 'phrase':return line(here?'응, 여기 있어! 안녕, 토끼야! 영어로는 '+phrase:meaning+' 영어로는 '+phrase,row(phrase,meaning));
  case 'play':return line((here?'반가워! ':'좋아! ')+question+' '+ask,row('Yes!','응!'),row('No, thanks.','아니, 괜찮아.'));
  case 'agree':return line('응, 좋아! 영어로는 Yes! 같이 해 볼래?',row('Yes!','응!'));
  case 'english':return snack(topic)?
    line('냠냠! 나무 아래에 앉을까, 꽃 옆에 앉을까?',row('Under the tree.','나무 아래에.'),row('By the flowers.','꽃 옆에.')):
    line('빠르게 아니면 천천히, 골라 봐. Fast or slow?',row('Fast!','빠르게!'),row('Slow!','천천히!'));
  case 'fast':return line('슝! 바람처럼 빠르다! 손가락으로 결승선을 쏙 지나가자.');
  case 'slow':return line('살금살금, 천천히 가자. 손가락으로 한 걸음씩 콕콕!');
  case 'tree':return line('나무 그늘이 시원하네! 내가 돗자리를 펼칠게.');
  case 'flowers':return line('꽃향기가 솔솔 나네! 내가 간식 바구니를 열어 볼게.');
 }
}

// Do not turn an uncertain fragment into a name, an interest or assent.
// Only demonstrate the current action. Leave ordinary conversations,
// topic changes, opt-outs, study commands and grading to their own paths.
export function modelCurrentPlay(line){
 const {stage,topic}=line?.landing||{};
 if(stage==='start'||stage==='returning'||opening(stage)||stage==='again')
  return landingLine('gesture',line.buddy===TALKY?'bunny':'hello',line.buddy);
 if(['notice','idea','invite','offerWord','gesture','interest','interestHello'].includes(stage))
  return ideaLine('demo',topic);
 if(stage==='demo')return landingLine('played',topic,line.buddy);
 return null;
}

// A rejected live question must not require another child turn or a new
// open-ended generation. Only a local, known script can be narrated.
export function repairQuestion(child,prior){
 const t=normal(child);
 if(!t||resting(prior?.stage)||refuse.test(t)||safetyRisk(child)||supportive(child))
  return landingLine('quiet');
 if(/^(?:나|난|나는|오늘|아침에|일찍|벌써|방금|이제)*(?:눈을?떴어|일어났어|깼어)(?:요)?$/.test(t))
  return landingLine('morning');
 const word=vocabulary(child.split(/말고|아니라|아니고|대신/).at(-1));
 return word?landingLine('practised',word[1]):landingLine('easy');
}

// At the door, "how do I do this?" asks for a demonstration. In a
// lesson the same words may ask for a hint. Never match a longer story.
function openingCue(input){
 const cue=input.replace(/^(?:토끼야|토키야|토키쌤|토키선생님|선생님(?!이)|저기요?|음+|어+음+|그냥|오늘은?|우리도?)+/,'');
 if((/^(?:안녕|안뇽|안녕하세요)$/.test(cue)&&input.startsWith('저기'))||/^(?:할룽|안[녕뇽]나?와[써따])$/.test(cue))return 'greeting';
 // Polite requests and reduced endings are common when a parent and
 // child speak together. Normalise only an entire, topic-free opening.
 const bare=cue.replace(/(?:주세요|주라|죠)$/,'줘').replace(/(?:요|우리)$/,'');
 if(/^(?:(?:어|음)?저그|몰루|뭐해주면돼|뭐해도돼|모르겠는데어떡하지|어떻게시작해|시작해줘)$/.test(bare))return 'gesture';
 if(/^(?:(?:난|나도)?몰라)?(?:선생님이|쌤이|토키가|너가|네가)(?:먼저)?해줘$/.test(bare))return 'gesture';
 if(/^(?:무슨|어떤)?(?:얘기|이야기)하고놀까$/.test(bare))return 'story';
 if(/^(?:나|난|나는)?(?:놀아줘|너하고놀래|할거없어|할얘기(?:가)?없어|아무거나해(?:봐|도돼)|뭐(?:할지모르겠는데|하면재밌을까|하고싶냐구|알려줄거야|하지)|(?:무슨|어떤)놀이할거야)$/.test(bare)||
    /^(?:(?:난|나도)?몰라)?(?:선생님이|쌤이|토키가|너가|네가)(?:먼저)?(?:정해|골라)줘$/.test(bare)||
    /^(?:이제|오늘은?)뭐해(?:요)?$/.test(input))return 'play';
 if(/^(?:아까랑|아까하고|그거랑)다른(?:거|게임|놀이)해줘$/.test(bare))return 'another';
 if(/^(?:(?:나|난|나도)?몰랑|(?:내가|나)뭐(?:해|하면돼)|뭐(?:라고)?말해야(?:해|돼|되지)|어떻게놀면돼|(?:너|네가|너가|선생님이|토키가)먼저해(?:봐|줘)?)(?:요)?$/.test(cue))return 'gesture';
 if(/^(?:어뭐지|뭐야이거|이게뭐지|뭐하는거야)(?:요)?$/.test(cue))return 'who';
 if(/^(?:뭐(?:부터)?해야(?:돼|해)|뭐말해|뭐라고(?:말|얘기)해야(?:돼|해)|무슨말을?할까|어떻게놀아|(?:나)?(?:게임|놀이)?할줄몰라|(?:나도?|난|나는)?(?:잘)?(?:몰라여?|모르겠어)|먼저해주세요)(?:요)?$/.test(cue))return 'gesture';
 if(/^(?:(?:선생님이|토키가|네가|너가)?(?:먼저)?말해(?:줘|주세요|봐)|아무말이나해(?:줘|봐)|(?:무슨|어떤)(?:얘기|이야기)부터해볼까)(?:요)?$/.test(cue))return 'story';
 if(/^(?:(?:나|난|나는)?(?:할게없어|아무거나(?:좋아|해줘|해주세요))|뭐가있어|뭔가(?:재미있는|재밌는)거해줘|재밌게해줘|(?:나랑)?놀(?:자|아|아주세요)|(?:뭐|머|모)(?:하까|할깡|로놀까|하[고구](?:노까|놀아|놀까|노는거야)))(?:요)?$/.test(cue))return 'play';
 return null;
}

// Return null to leave ordinary English chat, commands, and exercises alone.
// Only authored lines cross the narration boundary. Never interpolate input.
export function landingTurn(line,text,cmd,recent=[],thread={},memory){
 if(!line||!welcoming(line)||line.math||line.study||line.safety||line.care||safetyRisk(text)||supportive(text))return null;
 const active=line.landing;
 if(line.lang===0&&!active)return null;
 // Limit common child pronunciations to the play router. The original
 // words remain intact for captions, safety, commands and progress.
 const t=normal(text).replace(/^(칙칙폭폭|멍멍|야옹|부릉부릉|깡충깡충)\1$/,'$1')
  .replace(/강아디(?=가|는|랑|를|이름|좋|조아|$)/g,'강아지')
  .replace(/공뇽(?=이|을|할|좋|조아|$)/g,'공룡').replace(/조아(해|요|해요)?$/,'좋아$1')
  .replace(/^우야(?=토끼|토키)/,'우와').replace(/^(나|난|조금|좀)?뿌끄러워(요)?$/,'$1부끄러워$2')
  .replace(/영어로모야$/,'영어로뭐야').replace(/시퍼$/,'싶어')
  .replace(/^(?:나|난)?(?:이거|그거|하기|하기가|놀기)?(?:시러|시로|실어)(?:요)?$/,'싫어')
  .replace(/^영어(?:는|를|가|란|랜|린)?시러(?:요)?$/,'영어싫어').replace(/^해써$/,'했어');
 const {stage}=active||{};
 const arrival=stage==='start'||stage==='returning';
 const social=arrival||opening(stage)||['back','busy','near','compliment','friend','ears','again'].includes(stage);

 // A request for a suggestion is not assent to a pending lesson. The last
 // child turn can refresh a free-chat subject, never a disowned one.
 const request=ideaRequest(text);
 const story=(!cmd||['greet','next'].includes(cmd.action))&&storyTurn(line,text,request,thread,memory?.stories);
 if(story)return story;
 const context=contextTurn(active,t,cmd,request,thread,memory);
 if(context?.demo)return {line:ideaLine('demo',context.demo),credit:false};
 if(context)return context;
 const deciding=(asksForHelp(text)||yes.test(t)||englishYes.test(t))&&bounces(line.text||'');
 // Prefer the specific decision already in front of the child. A request
 // for help with a word or an either-or is not a request to change games.
 if(active&&(!cmd||cmd.action==='hint'||cmd.action==='example')){
  const input=t.replace(/^(?:토키야|선생님|토키선생님)/,'');
  const show=(s,key=active.topic)=>({line:landingLine(s,key,line.buddy),credit:false});
  const choose=handsOver(text),help=asksForHelp(input);
  if(/^(?:나|난|나는)?(?:오늘은?|지금은|지금|아직)?(?:잠깐(?:만)?기다려(?:줘|주세요)?|안하고싶어|하고싶은게없어|졸려|좀쉬고싶어)(?:요)?$/.test(input))
   return show('quiet','hello');
  if(/^(?:나|난|나는)?(?:오늘은?|지금|이제)?(?:좀)?(?:기다려(?:줘|주세요)?|쉴래|쉬었다(?:가)?할래|그만할래|쉬자)(?:요)?$/.test(input))
   return show('quiet','hello');
  if(/^(?:그냥|나|난)?들어볼래(?:요)?$/.test(input))return show('listeningOnly','hello');
  if(!request&&hasClue(active.topic)&&['idea','demo','played','motion','clue'].includes(stage)){
   const shy=/^(?:나|난|좀|조금|나좀)?(?:부끄러워|쑥스러워)(?:요)?$/.test(input);
   const unsure=help||choose||shy||openingCue(t)==='gesture'||/^(?:저기요?|(?:나|난)?모르게써|모르께써|그냥|글쎄요?)$/.test(input);
   if(unsure&&stage==='clue')return show('easy','hello');
   if(unsure||stage==='motion'&&(yes.test(input)||englishYes.test(input))){
    const next=show(({idea:'demo',demo:'played',played:'motion',motion:'clue'})[stage]);
    if(stage==='idea'&&/^(?:나|난|나는)?(?:몰라|몰랑|모르게써|모르께써|몰루)(?:요)?$/.test(input)){
     next.line.text=active.topic==='train'?'내가 둘 다 해 볼게. 칙칙, 폭폭! 손만 흔들어도 돼.':
      '듣기만 해도 돼. '+next.line.text;
    }else if(stage==='demo'&&help)next.line.text=active.topic==='train'?
      '기차가 쏙! 손으로 터널만 만들어도 돼.':'같이 해 볼게. '+next.line.text;
    if(shy)next.line.text='듣기만 해도 돼. '+next.line.text;
    return next;
   }
  }
  if(social&&!request){
   // Answer the greeting AND the request when they arrive in one turn.
   const joined=input.match(/^(?:안녕(?:하세요)?|안뇽|하이|hello|hi)(?:토키야?|토끼야|talky)?(.+)$/);
   const asked=joined&&ideaRequest(joined[1]);
   const cue=asked||openingCue(t);
   const friend=line.buddy===TALKY?'bunny':'hello';
   if(cue==='greeting')return show('meet',friend);
   if(cue==='who'||cue==='gesture')return show(cue,friend);
   if(['story','play','lead','another'].includes(cue)){
    const key=pickIdea(line,recent,cue==='play'?'lead':cue,arrival?'':active.topic,thread);
    const next=ideaLine('idea',key,cue==='story');
    if(asked)next.text='안녕! '+next.text;
    return {line:next,credit:false};
   }
  }
  // A fragment at the door can mean “you start”. Never guess the
  // subject of a longer utterance or act on words from a declined game.
  if(social&&!request&&/^(?:(?:어+|음+)?(?:그냥|저기|저기요|모르게써|모르께써|뭐|글쎄|그냥그래)|이제뭐)$/.test(input))
   return show('idea',pickIdea(line,recent,'lead',arrival?'':active.topic,thread));
  if(arrival&&/^(?:너|이게|이건)?(?:뭐야|모야)$/.test(input))return show('who','hello');
  if(arrival&&/^(?:나|난|좀|조금|나좀)?(?:부끄러워|쑥스러워)(?:요)?$/.test(input))
   return show('watch',line.buddy===TALKY?'bunny':'hello');
  const wordKey=active.topic==='bunny'?'rabbit':active.topic;
  if(/^(?:우리|나|오늘)?(?:뭘|뭐)(?:그릴까|그려볼까|그리지)$/.test(input))
   return show('practised',wordKey==='rainbow'?'star':stage==='favouriteColour'?wordKey:'rainbow');
  if(/^(?:우리|오늘|이제)?어디(?:로|에)?(?:가볼까|갈까|가지)$/.test(input))
   return show('journey',wordKey==='sea'?'beach':'sea');
  if(/^(?:나|우리|오늘)?(?:무슨간식|(?:간식|간식으로)?(?:뭘|뭐))(?:먹을까|먹지|먹으면좋을까)$/.test(input))
   return show('snackIdea',snack(wordKey)&&stage!=='dislike'?wordKey:'apple');
  const newWord=/^(?:오늘|우리|이제)?(?:영어)?(?:낱말|단어)(?:한개|하나|좀)?(?:추천해줘|알려줘|가르쳐줘)$/.test(input);
  if(newWord||/^(?:오늘은?|우리|이제|영어로?)*(?:뭘|뭐|무엇을)(?:부터)?(?:배워|배울까|배우지|배울거야|공부해|공부할까)(?:요)?$/.test(input)){
   const useTopic=everyday.some(([,en])=>en===wordKey)&&!['dislike','rest','quiet'].includes(stage)&&(newWord||stage!=='lessonIdea');
   const key=useTopic?wordKey:wordKey==='star'?'moon':'star';
   return show(newWord?'meaning':'lessonIdea',key);
  }
  if(!request&&['sticker','stickerHelp','stickerWord'].includes(stage)){
   const key=active.topic;
   const mimic=Object.prototype.hasOwnProperty.call(playAlong,key)&&playAlong[key][2].test(input)||
    isTheme(key)&&themes[key][4].test(input)||/^(?:됐어|했어|다했어|나도했어|해써|나두|해볼래|같이해|한번더)$/.test(input);
   if(stage==='sticker'&&(help||choose))return show('stickerHelp');
   if(stage!=='stickerWord'&&(mimic||yes.test(input)||englishYes.test(input)||hearWord.test(input)||input===key))
    return show('stickerWord');
   if(help||choose||yes.test(input)||englishYes.test(input)||mimic)
    return show('idea',pickIdea(line,recent,'another',key,thread));
  }
  // An unsure child can watch another action without agreeing to English.
  // Never route a stop, a specific question or an exercise answer here.
  if(!request&&(undecided(input)||/^(?:음+|몰랑|모르게써|글쎄요?)$/.test(input))){
   if(stage==='gesture')return show('watch',active.topic);
   if(['watch','offerWord','invite','discover'].includes(stage)){
    const key=wordKey==='rabbit'?'bunny':wordKey;
    if(ideaLine('demo',key))return show('demo',key);
    if(key==='hello')return show('idea','music');
   }
  }
  if(help||choose){
   // Provide the existing language model only when an English sample was
   // already requested. No scoring for assistance or for a decision.
   if(help&&line.lang===1&&/말해|말하면|뭐라고|대답|예시/.test(input)){
    if(['word','listen'].includes(stage))return show('listen');
    if(['meaning','wordAgain'].includes(stage))return show('wordAgain');
    if(stage==='phrase')return show('phrase');
   }
   if(stage==='english')return show(snack(wordKey)?'tree':'slow',wordKey);
   if(['hungry','snack','snackCheck'].includes(stage))return show('snackIdea',snack(wordKey)?wordKey:'apple');
   if(stage==='snackIdea')return show('played',wordKey);
   if(stage==='trainPlay')return show('journey','sea');
   if(['favourite','bookChat','bookCheck'].includes(stage))return show('storySound','dog');
   if(help&&!deciding&&stage==='chat'){
    const last=recent.at(-1)?.child||'';
    const item=!refuse.test(normal(last))&&vocabulary(last);
    if(item)return show('practised',item[1]);
    return show('joinModel','hello');
   }
   if(help&&stage==='morning')return show('morningModel','hello');
   if(help&&['joinModel','morningModel'].includes(stage))return show('easy','hello');
   if(!request&&(social||stage==='together'))
    return show('gesture',line.buddy===TALKY?'bunny':'hello');
   if(playingIdea(stage)&&!request)return show(stage==='idea'?'demo':'played');
   if(!request&&['notice','justPlay','interest','interestPlay','interestHello'].includes(stage)){
    const key=wordKey==='rabbit'?'bunny':wordKey;
    if(ideaLine('demo',key))return show('demo',key);
   }
   if(['word','phrase','meaning','wordAgain','listen'].includes(stage)&&everyday.some(([,en])=>en===wordKey))
    return show('helpWord',wordKey);
   if(['drawing','sight','bookAnimal','bloom','colour','shareTerm','lessonIdea'].includes(stage))return show('practised',wordKey);
   if(['practised','helpWord','journey','favouriteColour','played'].includes(stage))return show('easy','hello');
  }
 }
 if((request||deciding||handsOver(text))&&(!cmd||cmd.action==='hint'||cmd.action==='switch'&&cmd.buddy===line.buddy&&cmd.lang==null)){
  const last=recent.at(-1)?.child||'';
  const subject=stage==='chat'?vocabulary(last)?.[1]:active?.topic;
  const avoid=['dislike','rest','quiet','played','practised','phrase','play'].includes(stage)||refuse.test(normal(last));
  const key=pickIdea(line,recent,avoid?'another':request||'lead',subject,thread);
  return {line:ideaLine('idea',key,request==='story'),credit:false};
 }
 const topic=Object.prototype.hasOwnProperty.call(topics,active?.topic)?active.topic:'hello';
 // Resolve a demonstrative only from a currently active word, never from
 // a past topic after a switch. Keep an explicit noun ahead of a pronoun.
 const referent=['idea','demo','played','motion','clue','justPlay','justSound','bookAnimal','bloom','shareTerm','offerTerm','lessonIdea','favouriteColour','notice','invite','word','meaning','practised'].includes(stage)&&
  /^(?:그거|그건|그걸|이거|이건|이걸|이것|그것|그색|그색깔|그말|그단어|이단어)(?:은|는|을)?영어로(?:뭐야|뭐지|뭐라고해|어떻게말해|알려줘)$/.test(t)&&
  everyday.find(([ko,en])=>(active.topic===en||active.topic==='bunny'&&ko==='토끼')&&(!t.includes('색')||ko.endsWith('색')));
 const followup=['idea','demo','played','motion','clue','justSound','invite','offerWord','offerTerm','lessonIdea'].includes(stage)&&
  /^(?:영어로|영어론)(?:뭐야|뭐지|뭐라고해|뭔데|뭐라고하지|어떻게말해)$/.test(t)&&
  everyday.find(([ko,en])=>active.topic===en||active.topic==='bunny'&&ko==='토끼');
 const explicit=lookupWord(t);
 // "그 색" and "회색" can sound alike. Give both instead of silently
 // changing a specific colour or awarding practice credit.
 if(stage==='favouriteColour'&&active.topic!=='gray'&&explicit?.[1]==='gray')
  return {line:landingLine('whichColour',active.topic),credit:false};
 const clarified=stage==='whichColour'&&everyday.find(([ko,en])=>ko.endsWith('색')&&
  (t===ko||t===ko+'이야'||en===active.topic&&/^(그색|아까말한색|아까그색|처음거)$/.test(t)));
 const direct=explicit||referent||followup||clarified||(stage==='clarify'&&everyday.find(([ko])=>normal(ko)===t));
 if(direct){
  const key=Object.keys(topics).find(k=>topics[k][0]===direct[0]);
  return {line:key?landingLine('word',key,line.buddy):landingLine('meaning',direct[1]),credit:false};
 }
 // A malformed noun must not become a lesson about a different word.
 // Only ask for clarification, never award credit for an inferred word.
 const unclear=t.match(/^(?:그럼|이제)?([가-힣]+?)(?:은|는|을|를)?영어로(?:뭐야|뭐지|뭐라고해)$/);
 if(unclear&&['justPlay','justSound','notice','invite','pet','petRecall','wag','bookAnimal','chat'].includes(stage)){
  const current=['pet','petRecall','wag','chat'].includes(stage)?storyAnimal(recent):vocabulary(topic);
  const noun=unclear[1];
  if(current&&/^(?:이(?:사|단|화면|판|표현|단어)|입사면|이게|이거는)$/.test(noun))
   return {line:landingLine('clarify'),credit:false};
  // Compare the first two vowels too. A shared suffix (오렌지) is not enough.
  const rime=ch=>(ch.charCodeAt(0)-0xac00)%588;
  if(current&&noun.length>=3&&noun.length===current[0].length&&!vocabulary(noun)&&
     noun.slice(2)===current[0].slice(2)&&rime(noun[1])===rime(current[0][1])&&
     Math.floor(rime(noun[0])/28)===Math.floor(rime(current[0][0])/28)){
   return {line:landingLine('clarify'),credit:false};
  }
 }
 if(/^(?:그래|응|어|저기)?영어로(?:뭐야|뭐지|뭐라고해|어떻게말해)$/.test(t))
  return {line:landingLine('clarify'),credit:false};
 if(active&&(!cmd||['greet','hint','example','play','slow'].includes(cmd.action))){
  const cue=storyCue(t,active,recent);
  if(cue)return {line:landingLine(cue[0],cue[1],line.buddy),credit:false};
 }
 if(active&&/(?:뭐였|누구였|어디였|이름이뭐|이름은뭐|기억나|색이었|말했지|했더라|간다고했|가고있었|좋아한다고했)/.test(t)&&!greeting.test(t)&&!/^(?:토키|너|선생님|네)(?:야|의)?이름/.test(t))return {free:true};
 if(stage==='helpWord'&&!cmd&&/^(?:영어로|영어로도|영어로다시|다시알려줘|한번더알려줘)$/.test(t))
  return {line:landingLine('meaning',active.topic,line.buddy),credit:false};
 if(stage==='meaning'||stage==='wordAgain'){
  if(asksToRepeat(text)||['play','slow'].includes(cmd?.action))return {replay:true};
  if(t===normal(active.topic))return {line:landingLine('practised',active.topic),credit:true};
  if(everyday.some(([ko,en])=>active.topic===en&&normal(ko)===t)){
   if(stage==='wordAgain')return {line:landingLine('practised',active.topic),credit:false};
   return {line:landingLine('wordAgain',active.topic),credit:false};
  }
  // Everyday words are not identifiers in the scripted invitation bank.
  return landingTurn({...line,landing:{stage:'chat',topic:'hello'}},text,cmd,recent,thread,memory);
 }
 const next=(s,key=topic,credit=false)=>({line:landingLine(s,key,line.buddy),credit});
 if(stage==='english'){
  const options=snack(topic)?
   {underthetree:'tree',나무아래:'tree',나무아래에:'tree',bytheflowers:'flowers',꽃옆:'flowers',꽃옆에:'flowers'}:
   {fast:'fast',빠르게:'fast',빨리:'fast',slow:'slow',천천히:'slow',느리게:'slow'};
  if(Object.prototype.hasOwnProperty.call(options,t))return next(options[t],topic,/^[a-z]/.test(t));
 }
 // An English animal word can also be a character alias. In a direct
 // imitation, the target wins over a bare alias, never over "디노 불러줘".
 if((stage==='word'||stage==='listen')&&(t===topic||t===(/^[aeiou]/.test(topic)?'an':'a')+topic))return next('phrase',topic,true);
 // Resolve self-corrections before matching the first noun or a general "no".
 // A plain animal name in a lesson is a topic, not a request to change tutor.
 // Strip an initial address for topic matching only. "안녕 토키야, 나비가 보여"
 // is about the butterfly, not a request to learn the word bunny.
 const idea=t.replace(/^(?:안녕하세요|안녕|하이|헬로우?|hello|hi)?(?:토키야|토키선생님|토키쌤|talky|talkie)/,'');
 const subject=idea.replace(/^아니(?:야)?/,'').split(/말고|아니고|아니라|대신/).at(-1);
 const named=Object.keys(topics).find(k=>topics[k][2].test(subject));
 const correction=subject!==idea&&subject.length&&!refuse.test(subject);
 const alias=active&&cmd?.buddy!=null&&cmd.lang==null&&/^(?:공룡|강아지|멍멍이)(?:이야|야)?$/.test(subject);
 const sameFriend=cmd?.action==='switch'&&cmd.lang==null&&cmd.buddy===line.buddy;
 if(cmd&&!alias&&!sameFriend&&!['greet','hint','example','play','slow'].includes(cmd.action))return null;
 if(active&&/^(?:나|난)?(?:지금은|그냥)?(?:듣고싶어|듣기만할래|들을래|듣기만하고싶어)(?:요)?$/.test(idea))return stage==='listeningOnly'?next('quiet'):next('listeningOnly');
 if(active&&(asksToRepeat(text)||['play','slow'].includes(cmd?.action)))return {replay:true};
 const practisingBunny=topic==='bunny'&&['word','listen','phrase','play'].includes(stage);
 const bunnyHello=!practisingBunny&&line.buddy===TALKY&&/^(?:(?:hi|hello|하이|헬로우?|안녕)(?:bunny|rabbit|버니|바니|토끼야?)|토끼야?안녕)$/.test(t);
 const calledRabbit=line.buddy===TALKY&&resting(stage)&&/^(?:토끼야|토끼선생님)$/.test(t);
 const hello=salutation(t)||(calledRabbit?'called':bunnyHello?'wave':null);
 const joining=opening(stage)||stage==='again'||stage==='gesture';
 const agreed=yes.test(idea)||englishYes.test(idea)||
  (social||playingIdea(stage)||['played','gesture','watch'].includes(stage))&&/^(?:아라써|알았어|알겠어|조아|나두|나도할게|해볼게|그래그래)$/.test(idea);
 const animal=line.buddy===TALKY?'bunny':'hello';
 const mimic=animal==='bunny'?/^(?:쫑긋|쫑끗|쫑긋쫑긋|귀쫑긋|깡충깡충|살랑살랑|까꿍|깍꿍)$/:/^(?:짝|짝짝|손뼉)$/;
 const echoesGesture=/^(?:까꿍|깍꿍|귀쫑긋|쫑긋|짝짝)(?:나도)?(?:했어|해써|해봤어)(?:요)?$/.test(idea);
 if((social||stage==='gesture')&&echoesGesture)return next('offerWord',animal);
 if(stage==='gesture'&&animal==='bunny'&&/^(?:아니|아니야)?(?:나도)?토끼(?:귀|도|귀도)(?:했어|해써)(?:요)?$/.test(idea))
  return next('offerWord',animal);
 if(social&&!joining&&!hello){
  if(mimic.test(idea)||/^(?:다|나도)?(?:했어|했어요|해봤어)$/.test(idea))return next('offerWord',animal);
  if(agreed||/^(?:나도|같이|어떻게|어떻게해|보여줘|해봐)$/.test(idea))return next('gesture',animal);
 }
 if(stage==='watch'&&agreed)return animal==='bunny'?next('demo',animal):next('gesture',animal);
 if((stage==='offerWord'||stage==='invite')&&/^(?:또|또해줘|또할래|한번더해줘)$/.test(idea))
  return next(topic==='hello'?'gesture':'demo',topic);
 if(stage==='gesture'&&/^(?:또|한번더해줘|또해줘)$/.test(idea))return next('again',animal);
 if(['played','motion','clue'].includes(stage)&&agreed){
  if(line.lang===0)return next('demo',active.topic);
  const core=Object.prototype.hasOwnProperty.call(playAlong,active.topic);
  if(core||isTheme(active.topic)){
   // They already heard the sound effect. Offer the word without
   // narrating the previous sentence again.
   const offer=next(core?'invite':'discover',active.topic);
   const prior=landingLine('played',active.topic).text+' ';
   if(offer.line.text.startsWith(prior))offer.line.text=offer.line.text.slice(prior.length);
   return offer;
  }
 }
 if(['played','motion','clue'].includes(stage)&&hearWord.test(idea))return next(Object.prototype.hasOwnProperty.call(playAlong,active.topic)?'word':'meaning',active.topic);
 if(playingIdea(stage)){
  const key=active.topic,core=Object.prototype.hasOwnProperty.call(playAlong,key);
  if(!core&&!isTheme(key))return null;
  if(/^(?:왜|왜요|왜그래|왜하는데)$/.test(idea))return next(core?'whyPlay':'demo',key);
  const played=core?playAlong[key][2].test(idea)||key==='train'&&/^(?:칙칙|치치)?(?:포포|폭포|폭폭)$/.test(idea):themes[key][4].test(idea);
  const done=played||/^(?:다|나도)?(?:했어|했어요|됐다|됐어|해봤어|따라했어|이렇게)$/.test(idea);
  if(hearWord.test(idea))return next(core?'word':'meaning',key);
  if(done){
   // Enact the play before asking permission to introduce one word.
   if(line.lang===0)return next('played',key);
   return next(core?'invite':'discover',key);
  }
  if(agreed||undecided(idea)||/^(?:너부터|네가먼저|어떻게|어떻게해|해봐|보여줘|해줘|같이하자|같이해줘|같이해보자|나도하고싶어|나도할래|나도|뭐라고해야돼)$/.test(idea)){
   if(stage==='idea')return next('demo',key);
   return next('played',key);
  }
 }
 // A parent's suggestion is an invitation. Follow the child's own ideas.
 if(['interest','interestHello','interestPlay','discover'].includes(stage)&&isTheme(active.topic)){
  const key=active.topic,[ko,,,,imitate]=themes[key];
  if(hello&&stage==='interest')return next('interestHello',key);
  if(hearWord.test(idea)||stage==='discover'&&agreed)return next('meaning',key);
  if(!correction&&!refuse.test(t)&&stage!=='discover'){
   const joined=agreed||imitate.test(idea)||/^(했어|해봤어|나도했어|이렇게|같이하자|해봐|나도할래)$/.test(idea);
   if(stage==='interest'&&!imitate.test(idea)&&(joined||idea===ko||idea===ko+'좋아'||idea===ko+'좋아해'))
    return next('interestPlay',key);
   if(joined)return next('discover',key);
  }
 }
 if(hello){
  if(playingIdea(stage)){
   const demo=modelCurrentPlay(line);
   if(demo)return {line:{...demo,text:'안녕! '+demo.text},credit:false};
  }
  if(stage==='gesture')return next('offerWord',animal);
  if(resting(stage))return next('restHello','hello');
  if(joining)return next(stage==='again'?'gesture':'again',animal);
  return next(hello,animal);
 }
 if(active&&/^(?:(?:너|네|선생님|토키)(?:의)?)?이름(?:이|은)?뭐(?:야|예요|니)$/.test(idea))return next('who','hello');
 if(active&&/^(?:나|저)?(?:다시|또)?왔어(?:요)?$/.test(idea))return next('back','hello');
 if(active&&/^(?:나랑|우리|같이|우리둘이)?친구(?:하자|할래|해줘|해줄래|해요|가되자)$/.test(idea))return next('friend','hello');
 if(active&&line.buddy===TALKY&&/^(?:너는?|넌|토키는|토끼는|포키는|호키는|선생님은|(?:또)?혹시(?:는|넌|너는)?)?(?:뭐|뭘|무엇을)(?:가|를)?좋아(?:해|하니|해요)$/.test(idea))return next('favourite','hello');
 if(stage==='together'&&agreed)return next('gesture',animal);
 if(stage==='whyPlay'&&agreed)return next('justSound');
 if(stage==='favourite'&&(agreed||/^(?:나도|나도좋아|나도좋아해)$/.test(idea)))return next('storySound','dog');
 if(active&&/^(?:지금|너|너는|선생님|토키는)?(?:지금)?뭐(?:하고있어|해|하니|하세요|해요)$/.test(idea))return next('busy','hello');
 if(active&&/^(?:너|너는|너무|진짜|토끼)?(?:예쁘다|귀엽다|귀여워|귀여워요)$/.test(idea))return next('compliment','hello');
 if(active&&/^(?:내목소리|네목소리|목소리|내말|나)?(?:잘)?들려(?:요)?$/.test(idea))return next('near','hello');
 // A distinct sound can re-establish the topic even if the preceding
 // noun was lost. Use whole utterances only, never mentions or refusals.
 if(active&&['watch','chat','rest','restHello','listeningOnly','easy','quiet','justPlay','justSound','notice','invite'].includes(stage)&&
    named&&/^(?:칙칙폭폭|멍멍|야옹|부릉부릉|깡충깡충)$/.test(idea)&&
    !(stage==='notice'&&named===topic))
  return next('justSound',named);
 const joined=agreed||/^(?:했어|다했어|해봤어|나도|같이하자|나도할래|해볼게|따라했어|이렇게|해봐|나도했어)$/.test(idea);
 if(stage==='notice'&&/^(?:왜){1,3}(?:요)?$/.test(idea))return next('whyPlay');
 if(stage==='notice'&&(joined||/^(맞아|맞아요)$/.test(idea)||playAlong[topic][2].test(idea)))return next('invite');
 if(stage==='shareTerm'){
  if(hearWord.test(idea))return next('meaning',active.topic);
  if(joined||active.topic==='butterfly'&&/^(?:팔랑|팔랑팔랑)$/.test(idea))return next('offerTerm',active.topic);
 }
 if((stage==='offerTerm'||stage==='lessonIdea')&&(agreed||hearWord.test(idea)))return next('meaning',active.topic);
 if(stage==='offerWord'&&animal==='bunny'&&/^(?:pony|포니)$/.test(t))return next('notice',animal);
 if(joining||stage==='watch'){
  const played=/^(?:나도|나도했어|했어|됐어|다했어|했어요|이렇게|이렇게요|따라했어|해봤어|나도했지|ididit)$/.test(t)||
   mimic.test(idea);
  if(played||stage==='gesture'&&agreed)return next('offerWord',animal);
  if(stage==='watch'&&named&&!refuse.test(t)&&!/영어|어디|왜|이름|어떻게/.test(t))return next('notice',named);
  if(stage==='watch'&&!/영어/.test(t)&&!refuse.test(t))return {free:true};
  if(stuck.test(t)&&!refuse.test(t)&&!/영어/.test(t))return next('watch',animal);
  if(agreed||/^(?:어떻게|어떻게해|어떻게하는데|뭔데|뭐야|해봐|보여줘|같이하자|나도할래|어떻게해요)$/.test(t))return next('gesture',animal);
 }
 if((stage==='offerWord'||stage==='invite'||stage==='notice')&&(agreed||hearWord.test(idea)))return next('word');
 if(active&&!resting(stage)&&!/영어|공부|퀴즈|놀이/.test(t)&&/(?:안좋아|싫어|좋아하지않)/.test(t)){
  const item=vocabulary(text);
  if(item)return next('dislike',item[1]);
 }
 if(active&&correction&&!named&&vocabulary(subject)&&!t.includes('영어말고'))return {free:true};
 if(active&&/^(?:나|난|우리)?(?:이제)?그냥(?:얘기|이야기|대화)(?:만)?(?:할래|하자|하고싶어)(?:요)?$/.test(idea))return next('rest');
 if((active||/영어|우리말/.test(t))&&refuse.test(t)&&!(correction&&named&&!/영어말고/.test(t)))return next(stage==='rest'||stage==='quiet'?'quiet':'rest');
 if(['role','babyRole'].includes(stage)&&topic==='dinosaur'&&
    /^(?:우리|같이)?(?:쿵쿵|콩콩|쿵쾅쿵쾅)(?:같이)?(?:걸어가자|걷자|걸어보자|가자|따라와)?$/.test(idea))
  return next('stomp','dinosaur');
 // Answer personal news and role assignments before keyword-based play.
 if(active&&/(?:이름[은이]|이름을|나오는책|나온책|그림책|꼬리를|살고있|우리집|우리반|내가키우|라고했|무슨뜻이야)/.test(subject))return {free:true};
 if(active&&named&&!refuse.test(t)){
  if(/^(?:나|내가|나는|난).+(?:역할|역)?(?:할래|할게|할거야|이다)$/.test(subject))return next('role',named);
  if(/^(?:토키는|너는|넌|선생님은)아기.+(?:야|이야|해줘)$/.test(subject))return next('babyRole',named);
 }
 if(active&&snack(named)&&(stage==='hungry'||!['start','returning'].includes(stage)&&/먹고싶어(?:요)?$/.test(idea))&&!refuse.test(t)&&!/영어|왜|어떻게/.test(t))return next('snack',named);
 if(['tree','flowers'].includes(stage)&&/^(?:우리)?엄마(?:랑|하고)(?:같이)?먹을래$/.test(idea))return next('shareSnack');
 if(stage==='snack'&&(!named||named===topic)&&/빨간|노란|초록|빨강|파란|빨갛|초록색/.test(idea)&&!/영어|무슨/.test(t))return next('snackDetail');
 if(stage==='snack'&&topic==='apple'&&named===topic&&/^[가-힣]{1,4}사과(?:야|요)?$/.test(idea)&&!refuse.test(t))return next('snackCheck');
 if(stage==='snackCheck'&&/^(?:빨간|빨강|노란|초록|파란|녹)(?:색|사과)?(?:이야|야|요)?$/.test(idea))return next('snackDetail');
 if(active&&resting(stage)&&!requestsEnglish(text)&&!hearWord.test(t)){
  if(stage==='justPlay'&&(joined||playAlong[topic][2].test(idea)))return next('justSound',topic);
  if(named&&/^(?:나|나는|난)?(?:강아지|토끼|공룡|고양이|기차|자동차|공|사과|바나나|딸기)(?:이|가|을|를|도)?(?:다|너무|진짜|정말)?좋아(?:해|요|해요)?$/.test(idea))return next('justPlay',named);
  return {free:true};
 }
 // We cannot see the child's surroundings. Don't guess a particular colour.
 const colour=subject.match(/^(?:그|저|이)?(나비|강아지|고양이|풍선|자동차|버스|공|토끼|우산|꽃)(?:은|는|이|가)?무슨색(?:이야|일까|이지|이에요|이니)$/);
 if(colour)return next('colour',vocabulary(colour[1])[1]);
 if((active||/영어/.test(t))&&stuck.test(t))return next('easy');
 if(/^(?:(?:토키|토끼|선생님|너|넌)(?:는|가|은)?)?누구(?:야|세요|니|예요)$/.test(idea))return next('who','hello');
 if(line.buddy===TALKY&&/^(?:너는|토키는|토끼는|토키야)?(?:왜귀가|귀가왜)(?:그렇게|이렇게)?길/.test(t))return next('ears','bunny');
 if(/^(?:나|나는|나지금)?배(?:가)?고파(?:요)?$/.test(t))return next('hungry','hello');
 if(active&&likedColour.test(idea))return next('favouriteColour',vocabulary(idea)[1]);
 if(greeting.test(t)||sameFriend){
  if(/누구|이름/.test(t))return next('who','hello');
  return next('meet',animal);
 }
 // Questions and personal stories need an answer, not a vocabulary invitation.
 if(active&&!/영어로/.test(t)&&(/어디|얼마나|무슨색|왜|어떻게|몇마리|뭐먹|보여줄까|생겼|누가|몇살|언제|무슨소리|기억나/.test(subject)||
    /두마리|세마리|키우|다녀왔|만났|죽었|다쳤|잃어|넘어졌|가지고있|봤어|그렸어|먹었어/.test(subject)))return {free:true};
 if(active&&correction&&!named&&/말고|아니고|아니라|대신/.test(t))return {free:true};
 // Follow an explicit interest. Never guess a subject from a longer story.
 if(active&&!resting(stage)&&!named&&stage!=='offerTerm'){
  const liked=subject.match(/^(.+?)(?:이|가|을|를|도)?(?:너무|진짜|정말)?좋아(?:해|요|해요)?$/);
  const item=liked&&everyday.find(([ko])=>['','나','나는','난'].some(prefix=>prefix+normal(ko)===liked[1]));
  if(item)return next('shareTerm',item[1]);
 }
 if(active&&!resting(stage)&&!['word','listen','phrase','play'].includes(stage)){
  const want=t.match(/^(?:iwant|idlike|iwouldlike)(?:an?|some)?(apple|banana|strawberry|strawberries)(?:please)?$/);
  if(want)return next('snack',want[1]==='strawberries'?'strawberry':want[1],true);
 }
 if(!active&&!named)return null;
 if(!active&&!/토끼야|우와|안녕/.test(t))return null;
 if(!active&&refuse.test(t))return null;
 if(named&&(correction||named!==topic||!['word','listen','phrase','notice','play'].includes(stage))){
  if(!/영어로/.test(t)&&!invitesPlay(subject))return {free:true,story:true};
  return next(/영어로/.test(t)?'word':'notice',named);
 }
 if(!active)return null;
 const [, , ,sounds,phrase]=topics[topic];
 if(stage==='phrase'&&/^hi/.test(normal(phrase))&&/^(?:pie|hai|하이)(?:dog|cat|bunny|도그|캣|버니)$/.test(t)&&
    t.replace(/^(?:pie|hai|하이)/,'')===topic)return next('play',topic,false);
 const known=['word','listen','phrase','play'].includes(stage);
 if(known&&(t===normal(phrase)||topic==='bunny'&&/^(?:hello|hi|하이|헬로우?)(?:bunny|rabbit|버니|바니)$/.test(t)))return next('play',topic,stage!=='play');
 // A near-homophone is not evidence of a correct answer.
 if((stage==='word'||stage==='listen')&&topic==='bunny'&&/^(?:pony|포니)$/.test(t))return next('listen');
 if(known&&(t===topic||sounds.test(t)||topic==='bunny'&&t==='rabbit')){
  return next('phrase',topic,stage==='word'||stage==='listen');
 }
 if((stage==='play'||stage==='agree')&&englishYes.test(t))return next('english',topic,true);
 if(stage==='play'&&yes.test(t))return next('agree');
 if(stage==='agree'&&yes.test(t))return next('easy');
 if(stage==='notice'&&named)return {free:true};
 if(known&&named)return next(stage==='listen'?'easy':'listen');
 if(stage==='english'&&(yes.test(t)||englishYes.test(t)))return {replay:true};
 const wantsEnglish=hearWord.test(t);
 if(resting(stage)&&!wantsEnglish)return {free:true};
 if(['played','chat','back','friend','favourite','storySound','busy','near','compliment','snack','fast','slow','tree','flowers','together','hungry','ears','practised','dislike','colour','clarify'].includes(stage)&&!named&&!wantsEnglish)return /[가-힣]/.test(t)?{free:true}:null;
 if(agreed||wantsEnglish){
  if(stage==='word'||stage==='listen'||stage==='phrase')return next(stage==='listen'?'easy':'listen');
  return wantsEnglish?next('word'):{free:true};
 }
 if(cmd?.action==='hint'||cmd?.action==='example')return next('easy');
 if(!/[가-힣]/.test(t))return null;
 return {free:true};
}

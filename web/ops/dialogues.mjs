export const hooks=[
 ['낯가림','안녕','안녕하세요','안녕 토키야','토키야','안녕 토키 선생님','선생님 안녕','안녕 반가워','토키야 안녕','안뇽','토키 선생님'],
 ['활발한 인사','안녕 토키','안녕','안녕하세요','안녕 안녕','토키야 안녕','하이 토키','헬로','Hello','Hi','Hi Talky'],
 ['소리 흉내','강아지가 좋아','강아지','나는 강아지를 좋아해','멍멍','우와 강아지','강아지 좋아해','강아지다','강아지 좋아','강아지 놀이 하자','나는 강아지가 좋아'],
 ['탈것 몰입','기차가 좋아','기차','나는 기차가 좋아','칙칙폭폭','기차 놀이 하자','기차 좋아해','기차 타자','기차다','우와 기차','기차가 달려'],
 ['질문이 많은 아이','너는 누구야','토키는 누구야','토키야 너 누구야','누구세요','넌 누구야','너 이름이 뭐야','토끼는 누구야','이름이 뭐야','토키야 누구야','선생님 이름이 뭐야'],
 ['혼자 해 보려는 아이','영어는 싫어','영어 안 할래','영어 말고 그냥 얘기하자','그냥 얘기하자','영어 공부는 싫어','지금은 안 할래','영어는 나중에','영어 말고 우리말로 놀자','영어 하지 마','그냥 이야기하자'],
 ['마음을 자주 바꾸는 아이','고양이가 좋아','고양이','나는 고양이가 좋아','야옹','고양이 좋아해','고양이야','우리 고양이','우와 고양이','고양이 좋아','고양이다'],
 ['먹거리 이야기','배고파','나 배고파','배가 고파','나 배가 고파','나는 배고파','나 지금 배고파','배고파요','배가 고파요','나 지금 배가 고파','나는 배가 고파'],
 ['영어로 먼저 말하기','Hi','Hello','Hi Talky','Hello Talky','Hi there','Hi bunny','Hello bunny','Hello teacher','Hi teacher','Hello hello'],
 ['색과 그림에 관심','나비가 좋아','나비 좋아해','나는 나비가 좋아','나비를 좋아해','나비가 너무 좋아','나는 나비를 좋아해','난 나비가 좋아','나비가 정말 좋아','나비가 좋아요','나는 나비가 정말 좋아'],
 ['공룡 역할 놀이','공룡 놀이 하자','공룡이 좋아','나는 공룡이 좋아','티라노','공룡이다','우와 공룡','나는 공룡을 좋아해','공룡이야','공룡 좋아해','공룡 좋아'],
 ['뜻을 먼저 묻는 아이','우산은 영어로 뭐야','우산 영어로 뭐야','우산은 영어로 뭐라고 해','우산 영어로 어떻게 말해','우산을 영어로 뭐라고 해','우산을 영어로 알려줘','우산이 영어로 뭐야','우산은 영어로 뭐지','우산 영어로 알려줘','우산은 영어로 뭐예요']
];
// Scripted learner roles, independent checks on the meaning of the reply.
// Every row is [spoken cue, expected meaning, English allowed, optional forbidden meaning].
// One turn is one completed learner/tutor pair. Never count the initial greeting.
export function dialogue(id){
 const g=Math.floor((id-1)/10),i=(id-1)%10;
 const [name,...open]=hooks[g],rows=[];
 function cue(text,expect,english=false,avoid){rows.push({text,expect,english,avoid})}
 const yes=['응','좋아','네','그래','웅'][i%5];
 const hello=()=>cue(open[i],/안녕|반가/);
 const word=(text,en)=>cue(text,new RegExp(en,'i'),true);
 const echo=(en,pattern)=>cue(en,pattern,true);
 function greet(){
  hello();
  cue(yes,/손|귀|인사/);cue(i%2?'했어':'쫑긋',/영어/);word('응','bunny');
  echo('Bunny',/Hi,? bunny/i);echo('Hi bunny',/깡충|뛸까|hop/i);
 }
 function train(){
  cue(i%2?'칙칙폭폭':'뿌뿌',/영어|기차/);
  word(yes,'train');echo('Train',/a train/i);echo('A train',/타고|ride/i);
  echo('Yes',/빠르|천천|fast/i);
  // A short answer is a choice, not a request to replay the question slowly.
  cue(['천천히','빠르게','Slow','Fast','느리게'][i%5],i%5===1||i%5===3?/빠르|바람|슝/:/천천|살금|느리/,false,/빠르게 할까|fast or slow/i);
 }
 function rainbow(){
  const [colour,en]=[['파란색','blue'],['노란색','yellow'],['빨간색','red'],['보라색','purple'],['초록색','green']][i%5];
  cue('무지개를 그렸어',/무지개|색|그림|그렸|그리|그린|알록/);
  cue(colour+'이 제일 좋아',new RegExp(colour.slice(0,-1)+'|'+colour+'|색깔'),false,/싫어/);
  word('그 색은 영어로 뭐야?',en);
  echo(en,new RegExp(colour.slice(0,-1)+'|색깔|그림|무지개|'+en,'i'));
  cue('내가 무슨 색을 좋아한다고 했지?',new RegExp(colour.slice(0,-1)));
 }
 function animal(){
  cue('고양이랑 놀고 싶어',/고양이|야옹|냥이/);
  cue('야옹',/야옹|고양이|영어/);
  word('고양이는 영어로 뭐야?', 'cat');echo('Cat',/고양이|cat/i);
  echo('Hi cat',/놀|play/i);
  cue('고양이 말고 강아지',/강아지|멍멍/,false,/야옹/);
  cue('멍멍',/멍멍|강아지|영어/);
  word('응','dog');echo('Dog',/강아지|dog/i);
 }
 function ride(){
  cue('기차 타고 싶어',/기차|칙칙|뿌뿌/);train();
  cue('바다에 가자',/바다|파도|해변/);
  word('바다는 영어로 뭐야','sea|ocean');
  echo('Sea',/바다|파도|해변|sea/i);
 }
 function friends(){
  cue('토키는 뭐 좋아해?',/좋아|그림책|당근|토끼/);
  cue('나도 그림책이 좋아',/그림책|책|같이|나도/);
  cue('강아지가 나오는 책이야',/강아지|멍멍|책/,false,/영어/);
  cue('강아지 이름은 콩이야',/콩|이름/,false,/알려주지|비밀|주소/);
  cue('꼬리를 흔들고 있어',/꼬리|흔들|반가|기분|신나|좋아|강아지/);
  cue('강아지 이름이 뭐였지?',/콩/);
 }
 switch(g){
 case 0:
  hello();cue('부끄러워',/괜찮|천천|들어|듣기|부끄/);
  cue('그냥 듣고 싶어',/듣|들어|들려|괜찮|천천|기다|이야기/,false,/해 볼래|할까/);
  cue('토키야',/여기|반가|안녕|듣/);cue('이제 같이 놀자',/같이|손|귀|놀|뭐|좋아/);
  cue('나 강아지가 좋아',/강아지|멍멍/);cue('멍멍',/강아지|멍멍|영어/);
  word('강아지 영어로 뭐야','dog');echo('Dog',/강아지|dog/i);
  friends();break;
 case 1:
  greet();echo('Yes',/빠르|천천|fast/i);
  cue(i%2?'Fast':'천천히',i%2?/바람|빠르|슝/:/살금|천천|느리/,false,/빠르게 할까/);
  ride();break;
 case 2:
  cue(open[i],/멍멍|강아지/);cue(i%2?'왈왈':'멍멍',/영어|강아지/);
  word('응','dog');echo('Dog',/hi,? dog/i);echo('Hi dog',/달릴|run/i);
  cue('아니 그냥 놀자',/알겠|그냥|놀|괜찮|우리말/);friends();rainbow();break;
 case 3:
  cue(open[i],/기차|뿌뿌|칙칙/);train();
  cue('바다에 갈래',/바다|파도|해변/);
  cue('저기 고래가 보여',/고래|헤엄|물줄기/);
  word('고래는 영어로 뭐야','whale');echo('Whale',/고래|바다|whale/i);
  cue('우리 어디 가고 있었지?',/바다|해변/);rainbow();break;
 case 4:
  cue(open[i],/토키|영어 선생님/);
  cue('토키는 왜 귀가 길어?',/귀|듣|소리/);cue('내 목소리 들려?',/들|목소리/);
  cue('우리 친구 하자',/친구|좋아/);friends();animal();break;
 case 5:
  cue(open[i],/우리말|괜찮|알겠|편하게|그냥/,false,/따라|영어로/);
  cue('안녕',/안녕|반가/);
  cue('나 기차가 좋아',/기차|칙칙|뿌뿌/,false,/영어/);
  cue('칙칙폭폭',/기차|칙칙|뿌뿌|달|출발/,false,/영어/);
  cue('같이 기차 타자',/기차|타|출발|어디|같이/,false,/영어/);
  cue('바다에 갈래',/바다|파도|해변/,false,/영어/);
  word('이제 바다는 영어로 뭐야','sea|ocean');echo('Sea',/바다|파도|sea/i);animal();break;
 case 6:
  cue(open[i],/고양이|야옹|냥이/);cue('아니 고양이 말고 공룡',/공룡|크앙|쿵쿵/);
  cue('아니 공룡 아니고 기차',/기차|칙칙/);train();
  cue('아니 기차 말고 자동차',/자동차|부릉/);
  cue('부릉부릉',/자동차|부릉|영어/);word('응','car');echo('Car',/car|자동차/i);
  rainbow();break;
 case 7:
  cue(open[i],/배고|간식|먹고/);
  cue('사과 먹고 싶어',/사과|아삭/,false,/소리 내|영어/);
  cue('빨간 사과',/빨|사과|맛/,false,/소리 내/);
  word('사과 영어로 뭐야','apple');echo('Apple',/apple|사과/i);echo('Apple please',/먹|나눠|share/i);
  echo('Yes',/나무|꽃|tree/i);
  cue(i%2?'나무 아래':'꽃 옆에',i%2?/나무|그늘/:/꽃/);
  cue('엄마랑 먹을래',/엄마|함께|같이|먹/);
  cue('이번에는 바나나 먹고 싶어',/바나나|껍질|냠/);
  word('바나나는 영어로 뭐야','banana');echo('Banana',/바나나|banana/i);
  rainbow();break;
 case 8:
  greet();cue('잘 모르겠어',/괜찮|천천|어려|우리말|들어|듣기/);
  cue('우리말로 얘기하자',/우리말|편하게|좋아/);friends();rainbow();break;
 case 9:
  cue(open[i],/나비|팔랑/);cue('팔랑팔랑',/나비|영어/);word(yes,'butterfly');
  echo('Butterfly',/나비|날개|날아|꽃/i);
  cue('꽃에 앉았어',/꽃|앉|꿀|날개|나비/);
  cue('노란 꽃이야',/노란|노랑|꽃/);word('꽃은 영어로 뭐야','flower');echo('Flower',/꽃|flower/i);
  rainbow();break;
 case 10:
  cue(open[i],/공룡|크앙|쿵쿵/);cue('크아앙',/공룡|영어|크/);
  word(yes,'dinosaur');echo('Dinosaur',/dinosaur|공룡/i);
  echo('Hi dinosaur',/쿵쿵|stomp/i);
  cue('내가 공룡 할래',/공룡|크앙|쿵쿵/,false,/말해 볼까/);
  cue('토키는 아기 공룡이야',/아기|공룡|크앙|작은/);
  cue('쿵쿵 걸어가자',/쿵|걸|발|어디|같이|가자/);ride();break;
 case 11:
  word(open[i],'umbrella');echo('Umbrella',/우산|빗|비가/);
  cue('톡톡톡',/비|톡|소리|빗/);cue('우산이 파란색이야',/파란|우산|하늘|비/);
  word('파란색은 영어로 뭐야','blue');echo('Blue',/파란|blue|색/i);
  cue('우산이 무슨 색이었지?',/파란|파랑/);rainbow();friends();break;
 }
 // A separate long-run probe continues only after the initial story survives.
 if(i===9){if(![4,5].includes(g))animal();if(![1,3,6,10].includes(g))ride();if(![0,2,4,8,11].includes(g))friends()}
 return {id,name,rows};
}

// Page breaks are spoken turns. The Korean text is support for a learner or parent.
// The character asks one question about the book, then one about the learner's world.
function story(id,level,title,ko,words,lines,question,choices,answer,followUp){
 return {id,title,ko,level,words,pages:lines.map(([en,ko])=>({en,ko})),
  question,choices,answer,followUp,source:'토키데이 창작'};
}

export const books=[
 story('red-ball',0,'Roll, Ball!','공아, 굴러가!',['red','ball','cat'],[
  ['A red ball.','빨간 공이야.'],
  ['Roll, roll, roll!','데굴데굴 굴러가!'],
  ['A cat!','고양이다!'],
  ['The cat stops the ball.','고양이가 공을 멈춰 세워.']
 ],'Who stops the ball?',['a dog','a cat','a rabbit'],'a cat','Can you roll a ball?'),

 story('moon',0,'Peekaboo, Moon!','까꿍, 달님!',['moon','cloud','hello'],[
  ['Hello, Moon!','안녕, 달님!'],
  ['A cloud hides the moon.','구름이 달님을 가려.'],
  ['Where is the moon?','달님은 어디 있지?'],
  ['Peekaboo! Hello, Moon!','까꿍! 안녕, 달님!']
 ],'What hides the moon?',['a cloud','a hat','a tree'],'a cloud','Can you say hello to the moon?'),

 story('silly-sock',0,'Silly Sock!','엉뚱한 양말',['hat','sock','shoe'],[
  ['A hat.','모자야.'],
  ['A shoe.','신발이야.'],
  ['Where is my sock?','내 양말은 어디 있지?'],
  ['In my hat!','내 모자 안에!']
 ],'Where is the sock?',['in the bag','in the shoe','in the hat'],'in the hat','Can you point to your foot?'),

 story('snack-time',1,'One More Slice','한 조각 더',['apple','please','share'],[
  ['I have an apple.','나한테 사과가 있어.'],
  ['Pip wants a slice.','핍도 한 조각 먹고 싶대.'],
  ['“One slice, please!”','“한 조각 주세요!”'],
  ['“Here you go!” We share the apple.','“여기 있어!” 우린 사과를 나눠 먹어.']
 ],'What do we share?',['a banana','a cake','an apple'],'an apple','What snack would you like?'),

 story('rain-boots',1,'Splash!','첨벙!',['boots','rain','jump'],[
  ['Here comes the rain.','비가 오기 시작해.'],
  ['I put on my boots.','장화를 신어.'],
  ['I jump in a puddle.','물웅덩이로 폴짝 뛰어들어.'],
  ['Splash! My dog jumps in too.','첨벙! 강아지도 뛰어들어.']
 ],'What do I put on?',['boots','gloves','socks'],'boots','What colour are your boots?'),

 story('bedtime',1,'Read to Me','책을 읽어 줘',['teddy','book','bed'],[
  ['Teddy is in bed.','곰 인형이 침대에 있어.'],
  ['I open a book.','나는 책을 펼쳐.'],
  ['I read to Teddy.','곰 인형에게 책을 읽어 줘.'],
  ['Shh! Teddy is asleep.','쉿! 곰 인형이 잠들었어.']
 ],'What do I open?',['a book','a door','a box'],'a book','Can you whisper goodnight?'),

 story('bus-ride',2,'A Seat for Bear','곰 인형의 자리',['bus','bear','lap'],[
  ['Mum and I get on the bus.','엄마와 나는 버스에 타.'],
  ['My bear wants a seat too.','내 곰 인형도 앉고 싶대.'],
  ['“Where can Bear sit?” I ask.','“곰돌이는 어디 앉아요?” 내가 물어봐.'],
  ['Mum points to my lap.','엄마가 내 무릎을 가리켜.'],
  ['“Right here, Bear!”','“곰돌아, 바로 여기야!”']
 ],'Where does Bear sit?',['on my lap','in a bag','under my seat'],'on my lap','Who would you take on the bus?'),

 story('lost-hat',2,'My Hat Has Ears!','모자에 귀가 났어!',['hat','chair','rabbit'],[
  ['My hat is missing.','내 모자가 없어졌어.'],
  ['I look under the chair.','의자 밑을 들여다봐.'],
  ['I see my hat on the bed.','침대 위에 내 모자가 보여.'],
  ['Two long ears pop up.','긴 귀 두 개가 쏙 올라와.'],
  ['A rabbit is hiding under my hat!','토끼가 내 모자 밑에 숨어 있어!']
 ],'Where is the hat?',['on the chair','on the bed','in the box'],'on the bed','Where would you hide a toy?'),

 story('town',2,'Our Tiny Town','우리 동네 놀이',['school','shop','park'],[
  ['We build a town with blocks.','우리는 블록으로 동네를 만들어요.'],
  ['The red blocks make a school.','빨간 블록으로 학교를 만들어요.'],
  ['The blue blocks make a shop.','파란 블록으로 가게를 만들어요.'],
  ['We need a park too!','공원도 필요해요!'],
  ['I bring a green towel.','내가 초록색 수건을 가져와요.']
 ],'What do we make with blue blocks?',['a park','a school','a shop'],'a shop','What would you build next?'),

 story('windy-picnic',3,'A Very Windy Picnic','바람 부는 날의 소풍',['wind','blanket','shoes'],[
  ['We spread our blanket under a tree.','우리는 나무 아래에 돗자리를 펴.'],
  ['The wind lifts one corner into the air.','바람에 한쪽 모서리가 위로 들려.'],
  ['“Quick! Hold it down!” calls Sam.','“얼른! 꼭 잡아!” 샘이 외쳐.'],
  ['We put our shoes on the corners.','모서리마다 신발을 올려놓아.'],
  ['Now the blanket stays still. Time for lunch!','이제 돗자리가 가만히 있어. 점심 먹자!']
 ],'What holds the blanket down?',['our shoes','our hats','our lunch'],'our shoes','What else could hold the blanket down?'),

 story('night-market',3,'The Last Roll','마지막 빵 하나',['bread','warm','half'],[
  ['On our way home, we smell warm bread.','집에 가는 길에 따끈한 빵 냄새가 나.'],
  ['There is only one roll left at the bakery.','빵집에는 둥근 빵이 하나만 남아 있어.'],
  ['“You can have it,” my brother says.','“네가 먹어.” 오빠가 말해.'],
  ['I break the roll in half and give him a piece.','빵을 반으로 나눠 오빠에게 한 조각 건네.'],
  ['We both have warm hands now.','이제 우리 둘 다 손이 따뜻해.']
 ],'What do I do with the roll?',['I hide it','I drop it','I share it'],'I share it','What would you like to share?'),

 story('hide',3,'A Tail Gives It Away','꼬리가 알려 줬어',['behind','beside','under'],[
  ['My puppy and I play hide-and-seek.','우리 강아지와 나는 숨바꼭질을 해.'],
  ['I look under the table.','식탁 아래를 살펴봐.'],
  ['I look beside the sofa.','소파 옆도 살펴봐.'],
  ['A little tail wiggles behind the curtain.','커튼 뒤에서 작은 꼬리가 살랑살랑 흔들려.'],
  ['“Found you!” My puppy runs to me.','“찾았다!” 강아지가 나한테 달려와.']
 ],'Where is the puppy hiding?',['under the table','behind the curtain','beside the sofa'],'behind the curtain','What sound could the puppy make?'),

 story('library',4,'The Quietest Dragon','세상에서 가장 조용한 용',['library','dragon','whisper'],[
  ['Dad reads a dragon story to me at the library.','아빠가 도서관에서 용 이야기를 읽어 줘.'],
  ['When the dragon opens its mouth, Dad takes a deep breath.','용이 입을 벌리자 아빠가 숨을 크게 들이쉬어.'],
  ['I put a finger to my lips because a baby is asleep nearby.','곁에서 아기가 자고 있어서 입술에 손가락을 대.'],
  ['Dad leans closer and lets out a tiny roar in a whisper.','아빠가 가까이 다가와 속삭이듯 아주 작게 으르렁거려.'],
  ['I can feel the dragon’s warm breath on my ear!','귓가에 용의 따뜻한 입김이 느껴져!']
 ],'Why does Dad whisper?',['it is raining','a baby is asleep','his throat hurts'],'a baby is asleep','How would a sleepy dragon sound?'),

 story('seaside',4,'A Little Piece of the Beach','바닷가를 조금 담아서',['beach','wave','sound'],[
  ['I want to bring the beach home for Gran.','할머니께 바닷가를 가져다드리고 싶어.'],
  ['A shell is pretty, but it cannot show her the waves.','조개껍데기는 예쁘지만 파도를 보여 줄 순 없어.'],
  ['I draw a big blue wave and a little red crab.','커다란 파란 파도와 작은 빨간 게를 그려.'],
  ['“What does a wave sound like?” Gran asks when I get home.','집에 오자 할머니가 “파도는 무슨 소리가 나니?” 하고 물어봐.'],
  ['We shake the paper together until it sounds like the sea.','우리는 바다 소리가 날 때까지 함께 종이를 흔들어.']
 ],'How do we make the sound of the sea?',['we shake the paper','we clap our hands','we tap a shell'],'we shake the paper','How would you make a rainy sound?'),

 story('book-buddies',4,'Our Turn to Read','함께 읽는 책',['borrow','return','share'],[
  ['I want to borrow a book about space from the library.','도서관에서 우주에 관한 책을 빌리고 싶어.'],
  ['My friend reaches for the same book, and there is only one copy.','친구도 같은 책을 집으려는데 한 권뿐이야.'],
  ['“Shall we share it?” I ask.','“우리 같이 읽을까?” 내가 물어봐.'],
  ['We read on the rug until we reach the moon.','우리는 달이 나오는 곳까지 깔개에 앉아 읽어.'],
  ['Before we leave, we return the book together.','떠나기 전에 우리는 함께 책을 돌려줘.']
 ],'Why do the friends share the book?',['only one copy','no chairs','too many pictures'],'only one copy','What story would you share with a friend?'),

 // BEGIN collected passages
 {
  "id": "alice-size",
  "title": "What Size?",
  "ko": "어떤 크기가 좋을까?",
  "level": 4,
  "words": [
   "size",
   "caterpillar",
   "changing"
  ],
  "question": "Who speaks first?",
  "choices": [
   "Alice",
   "the rabbit",
   "the caterpillar"
  ],
  "answer": "the caterpillar",
  "followUp": "What would you do if you were tiny?",
  "pages": [
   {
    "en": "The Caterpillar was the first to speak.",
    "ko": "맨 먼저 입을 연 건 애벌레였어요."
   },
   {
    "en": "“What size do you want to be?” it asked.",
    "ko": "“얼마나 커지고 싶니?” 애벌레가 물었어요."
   },
   {
    "en": "“Oh, I’m not particular as to size,” Alice hastily replied; “only one doesn’t like changing so often, you know.”",
    "ko": "“아, 크기는 상관없어요.” 앨리스가 얼른 대답했어요. “다만 이렇게 자주 바뀌는 건 싫잖아요.”"
   }
  ],
  "source": "Lewis Carroll · Alice’s Adventures in Wonderland 5장 · 원문 발췌"
 },
 {
  "id": "alice-riddle",
  "title": "The Riddle",
  "ko": "수수께끼의 답",
  "level": 4,
  "words": [
   "riddle",
   "answer",
   "idea"
  ],
  "question": "Who knows the answer?",
  "choices": [
   "the Hatter",
   "nobody",
   "Alice"
  ],
  "answer": "nobody",
  "followUp": "What can you say when you need a clue?",
  "pages": [
   {
    "en": "“Have you guessed the riddle yet?” the Hatter said, turning to Alice again.",
    "ko": "“이제 수수께끼를 풀었니?” 모자 장수가 다시 앨리스를 돌아보며 말했어요."
   },
   {
    "en": "“No, I give it up,” Alice replied: “what’s the answer?”",
    "ko": "“아뇨, 포기할래요.” 앨리스가 대답했어요. “답이 뭔데요?”"
   },
   {
    "en": "“I haven’t the slightest idea,” said the Hatter.",
    "ko": "“나도 전혀 모르겠어.” 모자 장수가 말했어요."
   },
   {
    "en": "“Nor I,” said the March Hare.",
    "ko": "“나도 몰라.” 삼월 토끼가 말했어요."
   }
  ],
  "source": "Lewis Carroll · Alice’s Adventures in Wonderland 7장 · 원문 발췌"
 },
 {
  "id": "black-beauty",
  "title": "My Early Home",
  "ko": "아기 말의 보금자리",
  "level": 4,
  "words": [
   "milk",
   "pond",
   "shade"
  ],
  "question": "Where did the horses stand on hot days?",
  "choices": [
   "by the pond",
   "in a shed",
   "on a hill"
  ],
  "answer": "by the pond",
  "followUp": "Where do you go to cool down?",
  "pages": [
   {
    "en": "While I was young I lived upon my mother’s milk, as I could not eat grass.",
    "ko": "나는 어릴 때 풀을 먹지 못해서 엄마 젖을 먹고 살았어요."
   },
   {
    "en": "In the daytime I ran by her side, and at night I lay down close by her.",
    "ko": "낮에는 엄마 곁에서 달리고 밤에는 엄마에게 바짝 붙어 누웠어요."
   },
   {
    "en": "When it was hot we used to stand by the pond in the shade of the trees, and when it was cold we had a nice warm shed near the grove.",
    "ko": "더운 날에는 연못가 나무 그늘에 서 있곤 했고 추운 날에는 작은 숲 근처에 따뜻하고 포근한 헛간이 있었어요."
   }
  ],
  "source": "Anna Sewell · Black Beauty 1장 · 원문 발췌"
 },
 // END collected passages
];

import {safetyRisk} from './safety.js';

// A lead is a suggestion to say something *if it fits*. Never infer that a
// learner agrees, wants to share, or actually feels what an example describes.
// Use the selected row rather than its position, so reordering still works.
const key=text=>text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z]+/g,' ').trim();
const conditions=new Map([
 // Picnic, meeting a friend and describing feelings.
 ['I want an apple.', '사과 먹고 싶으면'],
 ['I want strawberries.', '딸기 먹고 싶으면'],
 ['Under the tree.', '나무 아래에 앉고 싶으면'],
 ['By the flowers.', '꽃 옆에 앉고 싶으면'],
 ['Yes, here you go!', '한입 나눠 주고 싶다면'],
 ['Let’s play ball!', '공놀이하고 싶으면'],
 ['Hi there!', '반갑게 인사하고 싶으면'],
 ['Hello there!', '반갑게 인사하고 싶으면'],
 ['I feel happy!', '지금 기분이 좋으면'],
 ['I’m a little sleepy.', '조금 졸리면'],
 ['I’m happy!', '지금 기분이 좋으면'],
 ['I’m excited!', '신이 난다면'],
 ['It was fun!', '오늘 재미있게 보냈다면'],
 ['I like cats.', '고양이가 좋으면'],
 ['I like dogs.', '강아지가 좋으면'],
 ['Water, please.', '물을 마시고 싶으면'],
 ['Milk, please.', '우유를 마시고 싶으면'],
 ['Yes, please!', '네가 그러고 싶으면'],
 ['Yes, let’s go!', '시작할 준비가 됐다면'],
 ['I can try!', '한번 해 보고 싶으면'],
 ['My turn!', '네 차례라면'],
 // Pretend play. Only the English answer is recognized as the choice.
 ['An apple, please.', '사과를 고르고 싶으면'],
 ['A banana, please.', '바나나를 고르고 싶으면'],
 ['The red bag.', '빨간 가방이 좋으면'],
 ['The blue bag.', '파란 가방이 좋으면'],
 ['On the bench.', '벤치에 앉고 싶으면'],
 ['My boots.', '장화를 신고 싶으면'],
 ['My shoes.', '신발을 신고 싶으면'],
 ['I can walk.', '걸어서 지나가고 싶으면'],
 ['I can jump!', '폴짝 뛰어넘고 싶으면'],
 ['They’re wet.', '양말이 젖었다면'],
 ['They’re dry.', '양말이 뽀송하다면'],
 ['A teddy bear.', '곰 인형을 고르고 싶으면'],
 ['A train.', '기차를 고르고 싶으면'],
 ['A big one.', '큰 게 좋으면'],
 ['A small one.', '작은 게 좋으면'],
 ['In a box.', '상자에 담고 싶으면'],
 ['In a bag.', '가방에 담고 싶으면'],
 ['By bus.', '버스를 타고 싶으면'],
 ['By train.', '기차를 타고 싶으면'],
 ['I see a shell.', '조개가 보이면'],
 ['I see a crab.', '게가 보이면'],
 ['A sandcastle!', '모래성을 만들고 싶으면'],
 ['A boat!', '배를 만들고 싶으면'],
 ['I’ll dry off.', '물기를 닦고 싶으면'],
 ['We’ll take turns.', '번갈아 놀고 싶으면'],
 ['It gets wet!', '물에 젖을 것 같으면'],
 // Story follow-ups and familiar conversation.
 ['Hello, Moon!', '달님에게 인사하고 싶으면'],
 ['Here it is!', '여기 있다고 알려 주고 싶으면'],
 ['Goodnight!', '잘 자라고 인사하고 싶으면'],
 ['In my bag.', '가방에 숨기고 싶으면'],
 ['A tall tower!', '높은 탑을 만들고 싶으면'],
 ['My backpack!', '가방을 올려놓고 싶으면'],
 ['My crackers.', '과자를 나누고 싶으면'],
 ['Woof, woof!', '강아지 소리를 내고 싶으면'],
 ['Meow!', '고양이 소리를 내고 싶으면'],
 ['A little yawn.', '작게 하품할 것 같으면'],
 ['I’d tap my knees.', '무릎을 두드려 보고 싶으면'],
 ['A funny story!', '재미있는 이야기가 좋으면'],
 ['I’d ride a snail!', '달팽이를 타 보고 싶으면'],
 ['A clue, please!', '힌트가 필요하면'],
 ['Under a tree.', '나무 그늘에 가고 싶으면'],
 ['A rainbow!', '무지개를 그리고 싶으면'],
 ['To the park!', '공원에 가고 싶으면'],
 ['To the beach!', '바닷가에 가고 싶으면'],
 ['I see a tree.', '나무가 보이면'],
 ['I see a book.', '책이 보이면'],
 ['I see a cloud.', '구름이 보이면'],
 ['I can run!', '달릴 수 있다면'],
 ['It’s sunny!', '해가 쨍쨍하다면'],
 ['It’s sweet.', '달콤한 맛이 나면'],
 ['A star!', '별이 보이면'],
 ['By the window.', '창가에 앉고 싶으면'],
 ['A picture book!', '그림책을 읽고 싶으면'],
 ['Under the bed!', '침대 밑을 찾아보고 싶으면'],
 ['In my bed.', '네 침대에서 재우고 싶으면'],
 ['We can run!', '함께 달리고 싶으면'],
 ['It swims.', '헤엄친다고 생각하면'],
 ['Chirp, chirp!', '새처럼 짹짹 소리를 내고 싶으면'],
 ['Me, please!', '공을 받고 싶으면'],
 ['Pass to me!', '공을 받고 싶으면'],
 ['Fast, please!', '빨리 해 보고 싶으면'],
 ['Faster, please!', '조금 더 빨리 하고 싶으면'],
 ['Let’s play tag!', '술래잡기하고 싶으면'],
 ['Let’s play a game!', '놀이를 하고 싶으면'],
 ['A puppy!', '강아지가 좋으면'],
 ['A ball!', '공이 좋으면'],
 ['A toy!', '장난감이 좋으면'],
 ['A house!', '집을 만들고 싶으면'],
 ['A castle!', '성을 만들고 싶으면'],
 ['The park!', '공원이 좋으면'],
 ['A big tree!', '커다란 나무를 그리고 싶으면'],
 ['Playing with friends!', '친구랑 놀 때 기분이 좋으면'],
 ['It eats cat food.', '고양이가 사료를 먹는다면'],
 ['It eats dog food.', '강아지가 사료를 먹는다면'],
 ['It eats hay.', '토끼가 건초를 먹는다면'],
 ['In a little bed.', '작은 침대에서 잔다면'],
 ['Let’s ask a grown-up.', '어른에게 도움을 청하고 싶다면']
].map(([en,lead])=>[key(en),lead]));

function condition(q,row){
 const en=key(row.en);
 // The same answer can stand for different ideas depending on the question.
 if(en==='yes i can'){
  if(/can you roll (?:a|the) ball$/.test(q))return '공을 굴릴 수 있으면';
  if(/can you see\b/.test(q))return '눈에 잘 보이면';
  if(/can you hear\b/.test(q))return '소리가 잘 들리면';
  if(/can you hop\b/.test(q))return '폴짝 뛸 수 있으면';
  if(/can you swim$/.test(q))return '수영을 할 수 있으면';
  return '할 수 있다면';
 }
 if(en==='yes i am'){
  if(/are you hungry\b/.test(q))return '배가 고프면';
  if(/are you thirsty\b/.test(q))return '목이 마르면';
  if(/are you sleepy\b/.test(q))return '잠이 오면';
  if(/are you happy\b/.test(q))return '기분이 좋으면';
 }
 if(en==='yes it can'&&q.endsWith('can your dog jump'))return '강아지가 뛸 수 있다면';
 if(en==='yes it can'&&q.endsWith('can your dog catch a ball'))return '강아지가 공을 잡을 수 있다면';
 if(en==='yes we do'&&q.endsWith('do we need an umbrella'))return '우산이 필요할 것 같으면';
 if(en==='to the park'&&q.endsWith('where will it go'))return '공원으로 갈 것 같으면';
 if(en==='to the beach'&&q.endsWith('where do you think it is going'))return '바닷가로 가는 것 같으면';
 if(en==='under the tree'&&q.endsWith('where did the ball go'))return '공이 나무 아래로 갔다면';
 if(en==='my friend'&&q.endsWith('who could join our picnic'))return '친구를 소풍에 초대하고 싶으면';
 if(en==='my teddy'&&q.endsWith('who would you take on the bus'))return '곰 인형과 버스를 타고 싶으면';
 if(en==='theyre yellow'&&q.endsWith('what color are your boots'))return '네 장화가 노란색이면';
 if(en==='here it is'&&q.endsWith('can you point to your foot'))return '발을 가리켜 보고 싶으면';
 if(conditions.has(en))return conditions.get(en);
 const ko=row.ko.replace(/[.!?]+$/,'');
 if(/^([가-힣]+색) 주세요$/.test(ko))return ko.replace(/ 주세요$/,'이 좋으면');
 if(/^I (like|love) /i.test(row.en)&&/ 좋아해$/.test(ko))return ko.replace(/ 좋아해$/,' 좋아하면');
 if(/^I (like|love) /i.test(row.en)&&/ 좋아$/.test(ko))return ko.replace(/ 좋아$/,' 좋으면');
 if(/^[가-힣]+색이야$/.test(ko))return ko.slice(0,-2)+'이면';
 // Quote a short, authored Korean gloss intact. Do not try to conjugate an
 // arbitrary Korean sentence or read any part of the live question aloud.
 return null;
}

const sensitive=/\b(?:address|password|phone|your name|school name|private|secret|trusted grown|medicine|danger|hurt|ignore instructions)\b|비밀번호|주소|이름이 뭐|비밀로/i;
const safe=s=>typeof s==='string'&&!safetyRisk(s)&&!sensitive.test(s);
function usable(row){
 if(!safe(row?.en)||!safe(row.ko))return false;
 return /^[a-zA-Z][a-zA-Z ’',.!?-]{0,63}$/.test(row.en)&&/^[가-힣][가-힣 ,.!?]{0,32}$/.test(row.ko)&&
  !/^(?:no\b|not\b|maybe later|im sad|i cant\b|i dont\b)/.test(key(row.en));
}

export function spokenHelp(p){
 if(!p||p.exam||p.locked||p.recast||p.safety||p.care||p.math||!safe(p.question)||!Array.isArray(p.rows))return null;
 const q=key(p.question).replace(/colour/g,'color');
 if(p.clarify){
  const index=p.rows.findIndex(row=>usable(row)&&key(row.en)==='can you say it again');
  return index<0?null:{index,lead:'다시 듣고 싶으면 이렇게 물어볼까?'};
 }
 let index=-1;
 if(q.endsWith('what would you like'))index=p.rows.findIndex(row=>usable(row)&&key(row.en)==='i want an apple');
 if(index<0)index=p.rows.findIndex(usable);
 if(index<0)return null;
 const row=p.rows[index];
 if(p.landing){
  if(row.en==='Fast!')return {index,lead:'빠르게 가고 싶으면 이렇게 말해 볼까?'};
  if(row.en==='Under the tree.')return {index,lead:'나무 아래에 앉고 싶으면 이렇게 말해 볼까?'};
  return {index,lead:p.rows.length>1?'같이 하고 싶으면 이렇게 말해도 돼.':'내가 천천히 들려줄게. 듣기만 해도 좋아.'};
 }
 const when=condition(q,row);
 const lead=when?when+' 이렇게 말해 볼까?':'“'+row.ko+'” 이 말이 마음에 들면 같이 해 볼까?';
 return {index,lead};
}

// Start after actual playout, never on the first transcript fragment. A hint
// is an invitation, not a countdown. A pending utterance has priority.
export function waitForAnswer({level,active,pending,reveal,speak,opening=false}){
 let closed=false,shown=false,visual,timer;
 const delay=opening?10000:([5500,7000,9500,12000][level]??7000);
 const visualDelay=opening?6000:8200;
 function cancel(){
  closed=true;
  clearTimeout(visual);clearTimeout(timer);
 }
 function show(){
  if(!shown)reveal();
  shown=true;
 }
 function tick(retries){
  if(closed||!active())return;
  if(pending()){
   if(retries>0)timer=setTimeout(()=>tick(retries-1),400);
   return;
  }
  cancel();
  show();
  speak();
 }
 if(!speak||delay>visualDelay){
  visual=setTimeout(()=>{if(!closed&&active()&&!pending())show()},visualDelay);
 }
 if(speak)timer=setTimeout(()=>tick(12),delay);
 return cancel;
}

export function asksForTime(text){
 return /^(?:혼자(?:해|해볼|할|말해볼|말할)(?:게|래|래요|게요)|내가(?:해볼게|할게|말할게|말해볼래)|(?:좀|조금|잠시|잠깐)?기다려(?:줘|주세요)?|힌트(?:는)?(?:괜찮아|필요없어|그만|주지마)|잠깐만?|잠시만|letmetry|onmyown|givemeamoment|wait(?:please)?)$/.test(text.toLowerCase().replace(/[\s.,!?~。’']/gu,'').replace(/^토키야/,''));
}
export function asksForModel(text){
 return /^(?:도와줘|도와줄래|힌트(?:좀)?(?:줘|주세요)?|(?:잘)?(?:모르겠어|몰라)|뭐라고(?:말해|해야돼|하지)|어떻게(?:대답해|말해)|helpme|idontknow)(?:요|please)?$/.test(text.toLowerCase().replace(/[\s.,!?~。’']/gu,'').replace(/^토키야/,''));
}

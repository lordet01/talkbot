import {safetyRisk} from './safety.js';

// This workbook lives only for the current conversation. Each row is a checked
// illustration, four labels, a Korean clue, and a sentence to use after discovery.
const cards=[
 ['fruit',0,'딸기','strawberry','いちご','草莓','빨간 열매 겉에 작은 씨가 콕콕 있어.','딸기 먹고 싶어.','I want strawberries.','いちごが食べたい。','我想吃草莓。','strawberries|イチゴ|스트로베리'],
 ['fruit',1,'사과','apple','りんご','苹果','아삭아삭! 꼭지에 잎이 한 장 달렸어.','사과 한 개 주세요.','An apple, please.','りんごを一つください。','请给我一个苹果。','apples|リンゴ|林檎|蘋果|애플'],
 ['fruit','🍌','바나나','banana','バナナ','香蕉','노랗고 길쭉해. 껍질을 벗겨 먹어.','바나나를 좋아해.','I like bananas.','バナナが好き。','我喜欢香蕉。','bananas|ばなな'],
 ['fruit','🍇','포도','grapes','ぶどう','葡萄','동글동글한 알이 한 송이에 모여 있어.','포도를 나눠 먹자.','Let’s share some grapes.','ぶどうを分けよう。','我们一起吃葡萄吧。','grape|ブドウ'],
 ['snack','🍕','피자','pizza','ピザ','披萨','치즈가 쭉 늘어나는 세모난 조각이야.','피자 한 조각 주세요.','One slice of pizza, please.','ピザを一切れください。','请给我一块披萨。','pizzas|比萨'],
 ['snack','🍦','아이스크림','ice cream','アイスクリーム','冰淇淋','차갑고 달콤해. 더우면 녹아.','아이스크림 먹을래?','Want some ice cream?','アイスクリーム食べる？','想吃冰淇淋吗？','icecream|アイス'],
 ['snack','🍞','빵','bread','パン','面包','오븐에서 구워서 폭신폭신해.','빵 한 조각 먹자.','Let’s have some bread.','パンを食べよう。','吃点面包吧。','식빵|麵包'],
 ['snack','🧀','치즈','cheese','チーズ','奶酪','노란 조각에 구멍이 숭숭 있어.','치즈를 더 넣자.','Let’s add cheese.','チーズをのせよう。','加点奶酪吧。','芝士'],
 ['outside',3,'나무','tree','木','树','튼튼한 줄기 위에 초록 잎이 많아.','나무 아래 앉자.','Let’s sit under the tree.','木の下に座ろう。','坐在树下吧。','trees|樹|트리'],
 ['outside',4,'꽃','flower','花','花','향기가 솔솔 나고 꽃잎이 활짝 폈어.','꽃 냄새를 맡아 봐.','Smell the flowers.','花の香りをかいで。','闻闻花香吧。','flowers|お花|플라워'],
 ['outside','☂️','우산','umbrella','傘','雨伞','비 오는 날 머리 위에 펼쳐.','우산을 같이 쓰자.','Let’s share an umbrella.','一緒に傘に入ろう。','我们一起打伞吧。','umbrellas|かさ|雨傘'],
 ['outside','⚽','공','ball','ボール','球','동글동글해. 발로 뻥 찰 수 있어.','공을 차자.','Let’s kick the ball.','ボールを蹴ろう。','我们踢球吧。','balls|축구|공놀이|soccer|football|足球|サッカー'],
 ['ride','🚂','기차','train','電車','火车','칙칙폭폭! 긴 철길을 달려.','기차를 타자.','Let’s take the train.','電車に乗ろう。','坐火车吧。','trains|열차|汽車|火車|でんしゃ|트레인'],
 ['ride','🚌','버스','bus','バス','公交车','여러 사람이 타고 정류장마다 멈춰.','버스가 왔어!','The bus is here!','バスが来たよ！','公交车来了！','buses|巴士|公车'],
 ['ride','✈️','비행기','airplane','飛行機','飞机','두 날개를 펴고 구름 위로 날아.','비행기가 보여.','I see an airplane.','飛行機が見えるよ。','我看到飞机了。','airplanes|plane|planes|ひこうき|飛機'],
 ['ride','🚗','자동차','car','車','汽车','바퀴가 네 개야. 가족과 드라이브를 가.','빨간 자동차야.','It’s a red car.','赤い車だよ。','这是一辆红色的汽车。','cars|승용차|くるま|小汽车'],
 ['pet','🐱','고양이','cat','猫','猫','야옹! 수염이 길고 살금살금 걸어.','고양이가 좋아.','I like cats.','猫が好き。','我喜欢猫。','cats|kitten|kittens|ねこ|ネコ|야옹|캣'],
 ['pet','🐶','강아지','dog','犬','狗','멍멍! 꼬리를 흔들며 반겨 줘.','강아지와 산책하자.','Let’s walk the dog.','犬と散歩しよう。','去遛狗吧。','dogs|puppy|puppies|いぬ|멍멍|小狗|개'],
 ['pet','🐰','토끼','rabbit','うさぎ','兔子','귀가 길고 깡충깡충 뛰어.','토끼가 뛰네!','The rabbit is hopping!','うさぎが跳ねてる！','兔子在跳！','rabbits|bunny|bunnies|ウサギ|兔|래빗'],
 ['pet','🦖','공룡','dinosaur','恐竜','恐龙','크앙! 아주 먼 옛날에 살았어.','공룡처럼 걸어 보자.','Let’s walk like dinosaurs.','恐竜みたいに歩こう。','我们学恐龙走路吧。','dinosaurs|きょうりゅう|恐龍|티라노'],
 ['shore','🦀','게','crab','カニ','螃蟹','집게발 두 개로 옆으로 걸어.','게가 보여!','I see a crab!','カニが見えるよ！','我看到螃蟹了！','crabs|꽃게|かに|蟹'],
 ['shore','🌊','파도','wave','波','海浪','바닷가에서 철썩철썩 밀려와.','파도를 봐!','Look at the waves!','波を見て！','看海浪！','waves|なみ'],
 ['shore','🐟','물고기','fish','魚','鱼','물속에서 지느러미로 헤엄쳐.','물고기가 헤엄쳐.','The fish is swimming.','魚が泳いでる。','鱼在游泳。','fishes|さかな|魚'],
 ['shore','🏖️','바닷가','beach','海辺','海边','모래사장에 파라솔이 있어.','바닷가에 가자.','Let’s go to the beach.','海辺に行こう。','我们去海边吧。','해변|바다|beaches|海に|海へ|沙滩|海邊'],
 ['sky','🌙','달','moon','月','月亮','밤하늘에 뜨는 노란 초승달이야.','달이 보여.','I see the moon.','月が見えるよ。','我看见月亮了。','초승달|つき'],
 ['sky','☀️','해','sun','太陽','太阳','낮에 따뜻한 빛을 비춰.','해가 쨍쨍해.','The sun is shining.','太陽が輝いているよ。','阳光灿烂。','태양|おひさま|太陽'],
 ['sky','⭐','별','star','星','星星','밤하늘에서 반짝반짝 빛나.','별이 반짝여.','The stars are twinkling.','星がきらきらしてる。','星星在闪烁。','stars|ほし'],
 ['sky','☁️','구름','cloud','雲','云','하늘에 둥둥 떠다니는 솜사탕 같아.','구름이 폭신해 보여.','The clouds look fluffy.','雲がふわふわだね。','云看起来软绵绵的。','clouds|くも|雲']
].map(([group,image,...row])=>({
 group,image,labels:row.slice(0,4),clue:row[4],examples:row.slice(5,9),aliases:row[9].split('|')
}));
const normalize=t=>t.normalize('NFKC').toLowerCase().trim().replace(/[.?!…。！？,，~“”"']/gu,'');
const numbers=[/^(?:1|일|첫|하나|one|first|一|いち)$/,/^(?:2|이|두|둘|two|second|二|に)$/,/^(?:3|삼|세|셋|three|third|三|さん)$/];
const refuse=/(?:퀴즈|문제|그림|공부|낱말|맞히기|맞추기).*(?:싫|말고|그만|안\s*할|하지\s*마)|(?:no (?:more )?|dont want (?:a )?|stop the )quiz|just talk|クイズはいや|不想答题|그냥\s*(?:얘기|이야기|대화)/i;
const skip=/^(?:아니|아니야|no|안 할래|싫어|다음에|됐어|패스|넘어가자|건너뛰기|나중에|skip|pass|no thanks|やめる|跳过)$/i;
const request=/퀴즈|문제\s*(?:내|줘|풀)|(?:단어|낱말)\s*(?:놀이|맞[추히혀춰])|그림\s*(?:찾|놀이)|quiz|guess the word|picture game|クイズ|猜词|找图片/iu;
const named=(text,term)=>{
 if(/^[a-z]/.test(term))return new RegExp('\\b'+term+'\\b','i').test(text);
 if(/^[가-힣]$/u.test(term))return new RegExp('(?:^|\\s)'+term+'(?:가|이|을|를|은|는|도|야|이다|이야|이요)?(?:$|\\s)').test(text);
 return text.includes(term);
};
const invitation=/quiz|picture|guess|find the|그림|퀴즈|맞[혀히추]|クイズ|絵を|猜|找图/i;
const follows={
 fruit:['어떤 과일을 더 챙길까?', 'What other fruit should we pack?', 'ほかにどんな果物を持っていく？', '还要带什么水果？'],
 snack:['같이 뭘 마실까?', 'What should we drink with it?', '一緒に何を飲もうか？', '配点什么喝呢？'],
 outside:['밖에 또 뭐가 보여?', 'What else can you see outside?', '外にほかに何が見える？', '外面还能看到什么？'],
 ride:['어디로 갈까?', 'Where shall we go?', 'どこに行こうか？', '我们去哪儿？'],
 pet:['이 친구 이름을 뭐라고 지을까?', 'What shall we name this animal?', 'この子にどんな名前をつけようか？', '给这只小动物起什么名字呢？'],
 shore:['바닷가에서 뭘 하고 놀까?', 'What shall we do at the beach?', '海辺で何して遊ぼうか？', '我们在海边玩什么？'],
 sky:['하늘에 또 뭐가 보여?', 'What else is in the sky?', '空にほかに何が見える？', '天上还有什么？']
};
export function followUp(word,lang){
 const card=cards.find(c=>c.labels[1]===word);
 if(!card)return;
 const q=follows[card.group];
 return {text:q[lang],ko:q[0],examples:[]};
}
function match(text){
 const t=normalize(text).replace(/(어로|말로|같이|다시) 해$/,'$1');
 // Prefer 電車 over 車 regardless of the shuffled order of choices.
 let best,length=0;
 for(const card of cards){
  for(const term of [...card.labels,...card.aliases]){
   if(term.length>length&&named(t,term)){best=card;length=term.length}
  }
 }
 return best;
}
function shuffle(items){
 for(let n=items.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[items[j],items[n]]=[items[n],items[j]]}
 return items;
}
function ordinal(t){
 const n=t.replace(/^(?:number|the|정답은|제)\s*/,'').replace(/\s*(?:번째|번|号|ばん|番|번째 그림| one|번이야|번이요|번 그림)$/,'').trim()||t;
 return numbers.findIndex(re=>re.test(n));
}
export class Workbook {
 constructor(){
  this.last=null;this.offer=null;this.round=null;this.reward=null;
  this.turns=0;this.after=0;this.wins=new Set();
  this.recent=[];this.challenge=false;
 }
 notice(text,reply,canInvite=true){
  this.reward=null;this.offer=null;this.turns++;
  const card=match(text)||match(reply);
  if(card)this.last=card;
  if(!card||!canInvite||this.turns<this.after||refuse.test(text)||safetyRisk(text))return;
  if(this.recent.includes(card)&&this.turns<this.after+2)return;
  this.offer=card;this.after=this.turns+2;
 }
 hearInvitation(question){
  if(!invitation.test(question)||this.round||this.reward||this.turns<this.after)return;
  const card=match(question)||this.offer||this.last;
  if(card)this.offer=card;
 }
 kind(card){return this.wins.has(card)||this.challenge?'word':'picture'}
 start(mode,card=this.offer||this.last||cards[0]){
  const options=shuffle(cards.filter(c=>c!==card&&c.group===card.group)).slice(0,2);
  this.offer=null;this.reward=null;this.last=card;
  this.round={card,mode:mode||this.kind(card),options:shuffle([card,...options]),misses:[],hint:false};
 }
 startPicnic(index){
  const words=['apple','train','dog','sun','umbrella','tree','cat','moon','car','rabbit','wave','ball'];
  const card=cards.find(c=>c.labels[1]===words[index%words.length]);
  this.start('picture',card);
  this.round.direct=true;
 }
 prompt(lang){
  const {mode,card}=this.round;
  const w=card.labels[lang];
  return mode==='picture'?['“'+w+'” 그림을 찾아볼까?','Can you find the '+w+'?','「'+w+'」はどれかな？','哪个是“'+w+'”？'][lang]:
    ['이 그림을 뭐라고 할까?','What’s this called?','これは何かな？','这是什么？'][lang];
 }
 nextQuestion(question,lang){
  if(this.reward&&(this.reward.direct||invitation.test(question)))return followUp(this.reward.card.labels[1],lang);
 }
 hint(lang){
  const {mode,card}=this.round;
  const w=card.labels[lang];
  return mode==='picture'?card.clue:card.clue+' 첫 글자는 “'+w[0].toUpperCase()+'”야.';
 }
 leave(){
  this.after=this.turns+3;this.round=null;this.offer=null;this.reward=null;
 }
 choose(index){
  const r=this.round;
  if(!r||!r.options[index])return;
  const selected=r.options[index];
  if(selected!==r.card){
   if(!r.misses.includes(index))r.misses.push(index);
   r.hint=true;
   if(r.misses.length<2)return 'retry';
  }
  const won=selected===r.card;
  if(won)this.wins.add(r.card);
  this.challenge=won&&r.mode==='picture'&&!r.hint;
  this.recent=[...this.recent,r.card].slice(-3);
  this.leave();
  this.reward={card:r.card,won,mode:r.mode,direct:r.direct};
  return won?'won':'show';
 }
 interpret(raw,lang,action,question=''){
  if(safetyRisk(raw.normalize('NFKC'))){this.leave();this.last=null;return}
  const t=normalize(raw),r=this.round;
  const invited=this.offer&&invitation.test(question);
  if((r||this.offer)&&refuse.test(t)&&/말고.+(?:얘기|이야기)|instead/.test(t)){this.leave();return}
  if((r||this.offer)&&(refuse.test(t)||((r||invited)&&skip.test(t)))){this.leave();return 'skip'}
  if(refuse.test(t)){this.leave();return}
  if(invited&&/^(응|네|좋아|그래|yes|sure|ok|okay|うん|はい|好|好的)$/.test(t)){this.start();return 'start'}
  if(request.test(t)){
   const card=match(t)||r?.card||this.offer||this.last;
   const mode=/단어|낱말|word|ことば|猜词/.test(t)?'word':/그림|picture|絵|图片/.test(t)?'picture':undefined;
   const direct=r?.direct||!this.offer||card!==this.offer;
   this.start(mode,card||undefined);this.round.direct=direct;return 'start';
  }
  if(!r){
   if(this.offer&&/^(?:해볼래|해 볼래|퀴즈하자|좋아 해보자|let’s play|lets play|yes please|やってみる|试试看)$/.test(t)){this.start();return 'start'}
   return;
  }
  if(['next','undo','restart'].includes(action)){this.leave();return action==='restart'?undefined:'skip'}
  if(['hint','example','slow','play'].includes(action)||/힌트|모르겠|도와줘|hint|help|わからない|提示/.test(t)){
    r.hint=true;return 'hint';
  }
  const n=ordinal(t);
  if(n>=0)return this.choose(n);
  const candidate=match(t);
  const found=r.options.includes(candidate)?candidate:null;
  if(['stop','quiet','friend'].includes(action)||action==='switch'&&!found?.labels.includes(t))return;
  if(/이야기|얘기|바꾸|하고 싶|타고 싶|가고 싶|talk about|instead/.test(t)){this.leave();return}
  if(found&&!/말고|아니|싫|않|dont|not |아닌/.test(t)){
   if(r.mode==='word'&&found===r.card&&!named(t,found.labels[lang])&&
      !found.aliases.some(a=>[/^[가-힣]/,/^[a-z]/,/^[ぁ-ヿ]/,/^[一-龥]/][lang].test(a)&&named(t,a))){
    r.hint=true;return 'translate';
   }
   return this.choose(r.options.indexOf(found));
  }
  if(candidate||t.length>13||/다른/.test(t)){this.leave();return}
  r.hint=true;return 'hint';
 }
}

// Give the on-device games the same word keys and illustrations as the
// workbook, without exposing mutable cards or their answer aliases.
export const pictureWords=cards.map(({group,image,labels,examples})=>({group,image,ko:labels[0],word:labels[1],example:examples[1],meaning:examples[0]}));

// Brief, reviewed turns for common everyday interests. Keep the topic when switching languages.
const subjects = {
 pizza:[/피자|\bpizza\b|ピザ|披萨/iu,
  ['피자에 뭘 올릴까?', 'What shall we put on our pizza?', 'ピザに何をのせようか？', '我们在披萨上放什么？'],
  ['치즈를 올리자!', 'Let’s add cheese!', 'チーズをのせよう！', '放芝士吧！']],
 rabbit:[/토끼|\b(rabbits?|bunny|bunnies)\b|うさぎ|ウサギ|兔子/iu,
  ['깡충깡충! 토끼 털은 무슨 색일까?', 'Hop, hop! What color is the bunny?', 'ぴょんぴょん！うさぎは何色かな？', '蹦蹦跳跳！小兔子是什么颜色的？'],
  ['하얀색이야.', 'It’s white.', '白だよ。', '是白色的。']],
 train:[/기차|열차|전철|지하철|\btrains?\b|汽車|電車|火车|地铁/iu,
  ['칙칙폭폭! 기차를 타고 어디로 갈까?', 'Choo choo! Where shall we go by train?', 'シュッポシュッポ！電車でどこへ行こうか？', '呜呜！我们坐火车去哪儿？'],
  ['바다에 가자!', 'Let’s go to the beach!', '海に行こう！', '去海边吧！']],
 beach:[/바다|해변|모래성|\b(beach|sea|ocean|sandcastle)\b|海辺|海に|海へ|海边|大海/iu,
  ['파도가 찰랑찰랑! 모래로 뭘 만들까?', 'Splash! What can we make with sand?', 'ざぶーん！砂で何を作ろうか？', '哗啦！我们用沙子做什么？'],
  ['모래성을 만들자!', 'Let’s build a sandcastle!', '砂のお城を作ろう！', '我们堆沙堡吧！']],
 castle:[/모래성|sandcastle|sand castle|砂のお城|沙堡/iu,
  ['모래성에 누가 살까?', 'Who lives in our sandcastle?', '砂のお城には誰が住んでいるの？', '谁住在我们的沙堡里？'],
  ['작은 게가 살아.', 'A little crab lives there.', '小さなカニだよ。', '一只小螃蟹住在里面。']],
 bus:[/버스|\b(bus|buses)\b|バス|公交车|巴士/iu,
  ['버스가 왔어! 어디에 앉고 싶어?', 'Our bus is here! Where do you want to sit?', 'バスが来たよ！どこに座りたい？', '公交车来了！你想坐哪儿？'],
  ['창가에 앉고 싶어.', 'I want a window seat.', '窓のそばに座りたい。', '我想坐在窗边。']],
 dino:[/공룡|티라노|\b(dinosaurs?|t-rex)\b|恐竜|恐龙/iu,
  ['크앙! 어떤 공룡을 좋아해?', 'Roar! Which dinosaur do you like?', 'ガオー！どの恐竜が好き？', '嗷呜！你喜欢哪种恐龙？'],
  ['티라노가 좋아.', 'I like T. rex.', 'ティラノサウルスが好き。', '我喜欢霸王龙。']],
 cat:[/고양이|야옹|\b(cats?|kittens?)\b|ねこ|ネコ|猫/iu,
  ['야옹! 고양이랑 뭘 하고 놀까?', 'Meow! What shall we play with the cat?', 'にゃー！猫と何して遊ぼうか？', '喵！我们和小猫玩什么？'],
  ['공놀이하자!', 'Let’s play ball!', 'ボールで遊ぼう！', '玩球吧！']],
 dog:[/강아지|멍멍|\b(dogs?|puppy|puppies)\b|犬|いぬ|狗/iu,
  ['멍멍! 강아지랑 어디로 산책 갈까?', 'Woof! Where shall we walk our puppy?', 'ワンワン！子犬とどこへ散歩に行こうか？', '汪汪！我们带小狗去哪儿散步？'],
  ['공원에 가자!', 'Let’s go to the park!', '公園に行こう！', '去公园吧！']],
 park:[/공원|\bpark\b|公園|公园/iu,
  ['공원이다! 그네 탈까, 미끄럼틀 탈까?', 'We’re at the park! Swings or slide?', '公園だ！ブランコと滑り台、どっちがいい？', '到公园了！想荡秋千还是滑滑梯？'],
  ['그네 탈래.', 'I want to go on the swings.', 'ブランコに乗りたい。', '我想荡秋千。']],
 ball:[/공놀이|축구|\b(ball|football|soccer)\b|サッカー|ボール|足球|玩球/iu,
  ['공을 굴릴까, 찰까?', 'Shall we roll the ball or kick it?', 'ボールを転がす？それとも蹴る？', '我们滚球还是踢球？'],
  ['공을 차자!', 'Let’s kick it!', '蹴ろう！', '踢球吧！']],
 food:[/배고파|배가\s*고파|\bhungry\b|おなかすいた|饿了/iu,
  ['우리 간식 먹자. 뭐가 먹고 싶어?', 'Let’s have a snack! What would you like?', 'おやつにしよう！何が食べたい？', '我们吃点心吧！你想吃什么？'],
  ['사과가 먹고 싶어.', 'I want an apple.', 'りんごが食べたい。', '我想吃苹果。']],
 ice:[/아이스크림|\bice\s*cream\b|アイスクリーム|冰淇淋/iu,
  ['아이스크림은 어떤 맛이 좋아?', 'What flavor of ice cream do you like?', '何味のアイスクリームが好き？', '你喜欢什么口味的冰淇淋？'],
  ['딸기 맛이 좋아.', 'I like strawberry ice cream.', 'いちご味が好き。', '我喜欢草莓味。']],
 rain:[/비가\s*와|비\s*오는|\brain(y|ing)?\b|雨が|下雨/iu,
  ['톡톡톡! 무슨 색 우산을 쓸까?', 'Pitter-patter! What color umbrella shall we use?', 'ぽつぽつ！何色の傘にしようか？', '滴答滴答！我们用什么颜色的伞？'],
  ['노란 우산을 쓰자.', 'Let’s use a yellow umbrella.', '黄色い傘にしよう。', '用黄色的伞吧。']],
 hello:[/^(안녕(하세요)?|hello|hi|こんにちは|你好)[,!.?。！ ]*$/iu,
  ['안녕! 오늘 기분은 어때?', 'Hi! How do you feel today?', 'こんにちは！今日はどんな気分？', '你好！今天心情怎么样？'],
  ['기분이 좋아!', 'I feel happy!', '楽しいよ！', '我很开心！']]
};
export function topicFor(text,previous){
 if(text.length>55||/싫어|아니|말고|하지마|무서워|아파|안\s?좋아|어떻게|왜|뭐야|알려\s?줘|번역|뜻|영어로|日本語で|吗|？|[?]|\b(don't|not|hate|why|what|who|where|how|can|do you)\b/i.test(text))return;
 if(subjects.castle[0].test(text))return previous==='castle'?undefined:'castle';
 const match=Object.keys(subjects).find(k=>subjects[k][0].test(text));
 return match!==previous?match:undefined;
}
export function topicLine(key,lang){
 const [,question,answer]=subjects[key];
 return {text:question[lang],ko:question[0],examples:[{answer:answer[lang],ko:answer[0]}]};
}

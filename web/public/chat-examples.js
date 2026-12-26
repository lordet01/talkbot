import {safetyRisk} from './safety.js';

// Realtime turns do not have the bilingual examples available on some lesson
// cards. Keep the lookup local and only ever say words from our own material.
// Each row contains a question pattern, Korean gloss and two possible replies.
const prompts=[
 // All six picnic turns. Both replies in each of the first three rows also
 // work verbatim with the picnic's spoken-answer recognizer.
 [/^what would you like$/, '뭐가 먹고 싶어?', 'I want strawberries.', '딸기 먹고 싶어.', 'I want an apple.', '사과 먹고 싶어.'],
 [/^where should we sit$/, '어디에 앉을까?', 'Under the tree.', '나무 아래에.', 'By the flowers.', '꽃 옆에.'],
 [/^can i have a bite$/, '나도 한입 먹어도 돼?', 'Yes, here you go!', '응, 여기 있어!', 'No, it’s for me.', '아니, 내가 먹을래.'],
 [/^what (?:game )?(?:(?:shall|should|can) we|do you want to|would you like to) play(?: today| together| next)?$/, '무슨 놀이를 할까?', 'Let’s play ball!', '공놀이하자!', 'Let’s play hide-and-seek!', '숨바꼭질하자!'],
 [/^(?:(?:what|which) (?:kind of )?(?:animals?|pets?) do you (?:like|love)(?: best| most)?|what is your favorite (?:animal|pet))$/, '어떤 동물을 좋아해?', 'I like cats.', '고양이가 좋아.', 'I like dogs.', '강아지가 좋아.'],
 [/^(?:how (?:do you feel|are you(?: feeling| doing)?)|how is it going|how are things)(?: today| now| this morning| right now)?$/, '지금 기분이 어때?', 'I feel happy!', '기분이 좋아!', 'I’m a little sleepy.', '조금 졸려.'],

 // Follow-ups when returning from a picture/word game.
 [/^what other fruit should we pack$/, '다른 과일은 뭘 챙길까?', 'How about a peach?', '복숭아는 어때?', 'Let’s take a pear.', '배를 가져가자.'],
 [/^what (?:(?:shall|should|can) we|would you like to|do you want to) drink(?: with it)?$/, '뭘 마실까?', 'Water, please.', '물 주세요.', 'Milk, please.', '우유 주세요.'],
 [/^what(?: else)? (?:can|do) you see outside$/, '밖에 뭐가 보여?', 'I see a tree.', '나무가 보여.', 'I see a bus.', '버스가 보여.'],
 [/^where (?:else )?(?:(?:shall|should|can|could|will) we|would you like to|do you want to) go(?: next| today| together| first)?$/, '어디에 갈까?', 'To the park!', '공원으로!', 'Let’s go to the beach.', '바닷가에 가자.'],
 [/^what (?:shall|should|can) we (?:name|call) (?:this animal|it|the (?:kitten|puppy|rabbit))$/, '이 친구 이름을 뭐라고 지을까?', 'Let’s call it Coco.', '코코라고 부르자.', 'How about Sunny?', '써니는 어때?'],
 [/^what (?:(?:shall|should|can) we|do you want to) do at the beach$/, '바닷가에서 뭐 하고 놀까?', 'Let’s build a sandcastle!', '모래성을 만들자!', 'Let’s find shells.', '조개껍데기를 찾자.'],
 [/^what(?: else)? (?:is|can you see|do you see) in the sky$/, '하늘에 뭐가 보여?', 'I see a cloud.', '구름이 보여.', 'I see a bird.', '새가 보여.'],

 // Short, conversational turns. Match the question itself, not a noun
 // mentioned in an earlier reaction, e.g. "A pink kite! How do you feel?"
 [/^(?:hi|hello|hey|good morning|good afternoon|good evening)$/, '안녕!', 'Hi there!', '안녕!', 'Hello! Let’s play!', '안녕! 같이 놀자!'],
 [/^how was your day(?: today)?$/, '오늘 하루 어땠어?', 'It was fun!', '재미있었어!', 'I had a quiet day.', '조용히 보냈어.'],
 [/^how is your day(?: going| today)?$/, '오늘 하루 어때?', 'It’s great!', '아주 좋아!', 'It’s quiet.', '조용해.'],
 [/^what did you do(?: today| yesterday| this morning| for fun| at the park| after school| on the weekend| last weekend)?$/, '무엇을 했어?', 'I played ball.', '공놀이했어.', 'I drew a picture.', '그림을 그렸어.'],
 [/^what (?:are you doing|are you up to)(?: right now| now| today)?$/, '지금 뭐 해?', 'I’m talking to you!', '너랑 이야기하고 있어!', 'I’m learning English.', '영어 배우고 있어.'],
 [/^what (?:do you (?:like|love) to do|do you do for fun|is your favorite thing to do)(?: at home| for fun| after school)?$/, '뭘 하는 게 좋아?', 'I like to draw.', '그림 그리기가 좋아.', 'I love to dance!', '춤추는 게 정말 좋아!'],
 [/^what (?:else )?(?:(?:shall|should|can|could|will) we|do you want to|would you like to) do(?: together| now| next| today| for fun)?$/, '뭐 하고 싶어?', 'Let’s play a game!', '게임하자!', 'Let’s read a book.', '책을 읽자.'],
 [/^what (?:else )?(?:do you (?:like|love)|is your favorite thing)(?: best| most)?$/, '어떤 게 좋아?', 'I love dinosaurs!', '공룡이 정말 좋아!', 'I like trains.', '기차가 좋아.'],
 [/^what (?:(?:shall|should|can) we|do you want to|would you like to) talk about(?: today| next)?$/, '어떤 이야기를 해 볼까?', 'Let’s talk about trains.', '기차 얘기하자.', 'How about dinosaurs?', '공룡은 어때?'],
 [/^(?:what is your favorite game|what games? do you like(?: to play| best)?)$/, '어떤 놀이를 좋아해?', 'I like hide-and-seek.', '숨바꼭질이 좋아.', 'I like tag.', '술래잡기가 좋아.'],
 [/^(?:what is your favorite sport|what sports? do you like(?: to play| best)?)$/, '무슨 운동을 좋아해?', 'I like soccer.', '축구가 좋아.', 'I like swimming.', '수영이 좋아.'],
 [/^(?:what is your favorite toy|(?:what|which) toys? (?:do you (?:like|want)|would you like)(?: best| to play with)?)$/, '어떤 장난감이 좋아?', 'I like toy cars.', '장난감 차가 좋아.', 'I like blocks.', '블록이 좋아.'],
 [/^what (?:can|could) you do$/, '무엇을 할 수 있어?', 'I can jump!', '점프할 수 있어!', 'I can sing.', '노래할 수 있어.'],
 [/^what (?:else )?(?:do|can) you see(?: now| here| there| around you)?$/, '뭐가 보여?', 'I see a book.', '책이 보여.', 'I see a toy.', '장난감이 보여.'],
 [/^what (?:else )?(?:do|can) you hear(?: now| outside)?$/, '무슨 소리가 들려?', 'I hear birds.', '새소리가 들려.', 'I hear a car.', '자동차 소리가 들려.'],
 [/^what (?:is flying|can fly)$/, '뭐가 날아?', 'A bird!', '새!', 'A kite!', '연!'],
 [/^(?:how is the weather|what is the weather like)(?: outside| today| now)?$/, '날씨가 어때?', 'It’s sunny!', '맑아!', 'It’s cloudy.', '흐려.'],
 [/^(?:what is your favorite season|which season do you like(?: best)?)$/, '어떤 계절을 좋아해?', 'I like summer.', '여름이 좋아.', 'I like winter.', '겨울이 좋아.'],
 [/^(?:what is your favorite fruit|(?:what|which) fruits? do you (?:like|love)(?: best)?)$/, '어떤 과일을 좋아해?', 'I like apples.', '사과가 좋아.', 'I like bananas.', '바나나가 좋아.'],
 [/^(?:what is your favorite snack|(?:what|which) snacks? do you (?:like|love)(?: best)?)$/, '어떤 간식을 좋아해?', 'I like cookies.', '쿠키가 좋아.', 'I like grapes.', '포도가 좋아.'],
 [/^(?:what|which) (?:fruit|fruits|snack|snacks) (?:do you want|would you like)$/, '뭐 먹고 싶어?', 'I’d like an apple.', '사과 먹고 싶어.', 'I’d like a banana.', '바나나 먹고 싶어.'],
 [/^what (?:shall|should|can|do) we pack(?: for (?:our|the) picnic)?$/, '뭘 챙길까?', 'Let’s pack some fruit.', '과일을 챙기자.', 'How about some juice?', '주스는 어때?'],
 [/^(?:what is your favorite food|(?:what|which) foods? do you (?:like|love)(?: best)?|what do you like to eat)$/, '뭐 먹는 게 좋아?', 'I like rice.', '밥이 좋아.', 'I love noodles!', '국수가 정말 좋아!'],
 [/^what (?:do you want to|would you like to|shall we|should we) eat(?: for (?:breakfast|lunch|dinner))?$/, '뭐 먹고 싶어?', 'I want some rice.', '밥 먹고 싶어.', 'Noodles, please!', '국수 주세요!'],
 [/^what (?:else )?(?:can|could|should|shall) we (?:eat|have for (?:breakfast|lunch|dinner|a snack))$/, '우리 뭘 먹어 볼까?', 'Some bread!', '빵!', 'I’d like an apple.', '사과를 먹고 싶어.'],
 [/^what did you (?:eat|have)(?: today| for (?:breakfast|lunch|dinner|a snack))?$/, '뭘 먹었어?', 'I had some rice.', '밥을 먹었어.', 'I had some bread.', '빵을 먹었어.'],
 [/^(?:what is your favorite drink|what do you like to drink)$/, '어떤 음료를 좋아해?', 'I like milk.', '우유가 좋아.', 'I like juice.', '주스가 좋아.'],
 [/^(?:what (?:is your favorite (?:ice cream )?flavor|flavor(?: of ice cream)? (?:do you (?:like|want)|would you like))|which flavor)$/, '무슨 맛이 좋아?', 'I like strawberry.', '딸기 맛이 좋아.', 'I like chocolate.', '초콜릿 맛이 좋아.'],
 [/^(?:what is your favorite color|(?:which|what) colors? (?:do you (?:like|love|want|choose)|would you (?:like|pick|choose)|should we (?:use|pick)|shall we use)(?: best| most)?|(?:which|what) color)$/, '어떤 색이 좋아?', 'I like blue.', '파란색이 좋아.', 'I love pink!', '분홍색이 정말 좋아!'],
 [/^(?:which|what) color is (?:the|your|my|our) (?:cat|kitten|bunny|puppy|dog|rabbit|teddy|bear)$/, '무슨 색이야?', 'It’s white.', '하얀색이야.', 'It’s brown.', '갈색이야.'],
 [/^(?:which|what) color is (?:it|that|this|(?:the|your|my|our) apple)$/, '무슨 색이야?', 'It’s red.', '빨간색이야.', 'It’s green.', '초록색이야.'],
 [/^(?:which|what) color (?:is (?:the|your|my|our) (?:ball|car|kite|bag|train|bus|umbrella|shirt|dress|hat|bike|boat|flower|toy|pencil|house|robot)|(?:shall|should|can) we (?:paint|color) it)$/, '무슨 색이야?', 'Red!', '빨간색!', 'Blue!', '파란색!'],
 [/^(?:which|what) color are (?:they|(?:the|your|my) (?:shoes|socks|boots|flowers|blocks|balls))$/, '무슨 색이야?', 'They’re yellow.', '노란색이야.', 'They’re blue.', '파란색이야.'],
 [/^what (?:do you want to|would you like to|(?:shall|can|could|should) we) (?:draw|paint)(?: next| today| together| first)?$/, '뭘 그릴까?', 'A rainbow!', '무지개!', 'A big tree.', '큰 나무.'],
 [/^what (?:do you want to|would you like to|(?:shall|can|could|should) we) (?:make|build)(?: next| today| together| with blocks)?$/, '뭘 만들까?', 'A tall tower!', '높은 탑!', 'A little house.', '작은 집.'],
 [/^who do you (?:like|want) to play with$/, '누구랑 놀고 싶어?', 'My friend!', '내 친구!', 'My mum!', '우리 엄마!'],
 [/^who did you play with$/, '누구랑 놀았어?', 'My friend!', '내 친구!', 'My dad!', '우리 아빠!'],
 [/^who (?:can (?:join|come with) us|is coming(?: with us)?)$/, '누가 함께 갈까?', 'My friend!', '내 친구!', 'My mum!', '우리 엄마!'],
 [/^who wants a bite$/, '누가 한입 먹을래?', 'I do!', '나!', 'My friend does!', '내 친구!'],
 [/^what can (?:dogs|puppies|cats|kittens) do$/, '어떤 걸 할 수 있을까?', 'They can run.', '달릴 수 있어.', 'They can jump.', '점프할 수 있어.'],
 [/^what can (?:a|the|your) (?:dog|puppy|cat|kitten) do(?: next)?$/, '무엇을 할 수 있을까?', 'It can run.', '달릴 수 있어.', 'It can jump.', '점프할 수 있어.'],
 [/^what does (?:the|your) (?:dog|puppy|cat|kitten) like(?: best)?$/, '뭘 좋아하니?', 'A soft toy.', '부드러운 인형.', 'A little ball.', '작은 공.'],
 [/^what do (?:dogs|puppies|cats|kittens) like to do$/, '뭘 하는 걸 좋아할까?', 'They like to run.', '달리기를 좋아해.', 'They like to play.', '놀기를 좋아해.'],
 [/^what is (?:it|(?:the|your) (?:dog|puppy|cat|kitten|rabbit|bunny)) doing$/, '뭐 하고 있어?', 'It’s running.', '달리고 있어.', 'It’s playing.', '놀고 있어.'],
 [/^what does (?:it|(?:the|your) (?:dog|puppy|cat|kitten|rabbit|bunny)) do(?: next)?$/, '뭐 하는지 말해 볼래?', 'It runs.', '달려.', 'It hides.', '숨어.'],
 [/^what does (?:it|(?:the|your) (?:dog|puppy|cat|kitten|rabbit|bunny)) like to do$/, '뭘 하는 걸 좋아해?', 'It likes to run.', '달리기를 좋아해.', 'It likes to play.', '놀기를 좋아해.'],
 // A pet’s food or play is a new turn, separate from the earlier choice.
 // Never infer an animal from an unknown proper name or the pronoun “it”.
 [/^what does (?:the|a|your|our) (?:cat|kitten|kitty) (?:like to )?eat$/, '고양이는 뭘 먹어?', 'It eats cat food.', '고양이 사료를 먹어.', 'It likes fish.', '생선을 좋아해.'],
 [/^what does (?:the|a|your|our) (?:dog|puppy) (?:like to )?eat$/, '강아지는 뭘 먹어?', 'It eats dog food.', '강아지 사료를 먹어.', 'It likes meat.', '고기를 좋아해.'],
 [/^what does (?:the|a|your|our) (?:bunny|rabbit) (?:like to )?eat$/, '토끼는 뭘 먹어?', 'It eats hay.', '건초를 먹어.', 'It likes grass.', '풀을 좋아해.'],
 [/^where does (?:it|(?:the|a|your|our) (?:cat|kitten|dog|puppy|bunny|rabbit|pet)) (?:like to )?(?:sleep|nap)(?: at night)?$/, '어디에서 잠을 잘까?', 'In a little bed.', '작은 침대에서.', 'On a soft blanket.', '폭신한 담요 위에서.'],
 [/^where does (?:it|(?:the|your) (?:cat|kitten|dog|puppy|bunny|rabbit)) (?:like to )?hide$/, '어디에 숨을까?', 'Under a chair.', '의자 아래에.', 'Behind the sofa.', '소파 뒤에.'],
 [/^what does (?:it|(?:the|your) (?:cat|kitten|dog|puppy)) (?:like to )?play with$/, '뭘 가지고 놀까?', 'A little ball!', '작은 공!', 'A soft toy.', '부드러운 인형.'],
 [/^what (?:(?:sound|noise) does (?:a|the|your) (?:dog|puppy) make|does (?:a|the|your) (?:dog|puppy) say)$/, '강아지는 어떤 소리를 내?', 'Woof, woof!', '멍멍!', 'It barks!', '멍멍 짖어!'],
 [/^does (?:it|(?:the|your) (?:dog|puppy)) chase (?:a|the|your) ball$/, '공을 쫓아가니?', 'Yes, it does.', '응, 쫓아가.', 'No, it doesn’t.', '아니, 안 쫓아가.'],
 [/^does (?:it|(?:the|your) (?:dog|puppy)) (?:catch|fetch) (?:a|the|your) ball$/, '공을 잡니?', 'Yes, it does.', '응, 잡아.', 'No, it doesn’t.', '아니, 안 잡아.'],
 [/^does (?:it|(?:the|your) (?:dog|puppy|cat|kitten)) (?:like|love) (?:it|that|bananas|apples|balls|toys|(?:a|the|your) ball|to (?:run|jump|play|swim))$/, '좋아하니?', 'Yes, it does!', '응, 좋아해!', 'No, it doesn’t.', '아니, 별로 안 좋아해.'],
 [/^does (?:it|(?:the|your) (?:dog|puppy)) bark(?: loudly| a lot| at (?:you|me|(?:the|a) (?:tree|ball|cat|bird)))?$/, '강아지가 짖니?', 'Yes, it does!', '응, 짖어!', 'No, it doesn’t.', '아니, 안 짖어.'],
 [/^can (?:it|(?:the|your) (?:dog|puppy|cat|kitten)) (?:run|jump|play|swim|bark|catch (?:it|the ball))(?: fast| high| too)?$/, '할 수 있니?', 'Yes, it can.', '응, 할 수 있어.', 'No, it can’t.', '아니, 아직 못 해.'],
 [/^what (?:can|does) (?:a|the|your) doctor do(?: there)?$/, '의사 선생님은 어떤 일을 하실까?', 'Help people.', '사람들을 도와줘.', 'Listen to my heart.', '내 심장 소리를 들어 봐.'],
 [/^how (?:can|do) (?:they|you) help(?: people| a friend)?$/, '어떻게 도와줄까?', 'By listening.', '이야기를 들어 줘.', 'By being kind.', '친절하게 대해 줘.'],
 [/^who (?:needs|wants) (?:your |our |some )?help(?: here| there)?$/, '누가 도움이 필요해?', 'My teddy!', '내 곰 인형!', 'My friend!', '내 친구!'],
 [/^what does (?:teddy|your teddy|the teddy) need$/, '곰돌이에게 뭐가 필요할까?', 'A big hug!', '따뜻한 포옹!', 'A soft blanket.', '포근한 담요.'],
 [/^what (?:sound|noise) does (?:a|the|your) (?:cat|kitten) make$/, '고양이는 어떤 소리를 내?', 'Meow!', '야옹!', 'It purrs.', '가르랑거려.'],
 [/^what do (?:cats|kittens) (?:like to )?eat$/, '고양이는 뭘 먹어?', 'They eat fish.', '생선을 먹어.', 'They eat cat food.', '고양이 사료를 먹어.'],
 [/^what do (?:dogs|puppies) (?:like to )?eat$/, '강아지는 뭘 먹어?', 'They eat dog food.', '강아지 사료를 먹어.', 'They eat meat.', '고기를 먹어.'],
 [/^what do (?:bunnies|rabbits) (?:like to )?eat$/, '토끼는 뭘 먹어?', 'They eat grass.', '풀을 먹어.', 'They eat hay.', '건초를 먹어.'],
 [/^where (?:is|did) (?:it|(?:the|your|my) (?:ball|cat|kitten|teddy|toy|bear|dog|puppy|rabbit|bunny))(?: go| hide| hiding)?$/, '어디에 있을까?', 'Under the table.', '탁자 아래에.', 'Behind the box.', '상자 뒤에.'],
 // Two small suggestions for a new action or a story continuation.
 [/^what (?:is next|next)$/, '다음엔 뭘 할까?', 'Let’s look around.', '주위를 둘러보자.', 'Let’s find a friend!', '친구를 찾아보자!'],
 [/^what (?:did you do|happened) (?:then|next|after that)$/, '그다음엔 무슨 일이 있었어?', 'I went home.', '집에 갔어.', 'I had a snack.', '간식을 먹었어.'],
 [/^what (?:will|can|could|would) you do (?:next|then|after that)$/, '그다음엔 뭘 할래?', 'I’ll draw a picture.', '그림을 그릴래.', 'I’ll read a book.', '책을 읽을래.'],
 [/^what (?:shall|should|could|can) we add(?: next| to it| to the picture)?$/, '뭘 더하면 좋을까?', 'A little star!', '작은 별!', 'How about a heart?', '하트는 어때?'],
 [/^where (?:shall|should|can|could) we (?:put|hide) (?:it|the (?:toy|ball|teddy|book))$/, '어디에 둘까?', 'In the box.', '상자 안에.', 'Behind the chair.', '의자 뒤에.'],
 [/^where (?:to|to next|next|should we go after that)$/, '다음엔 어디로 갈까?', 'To the zoo!', '동물원으로!', 'Let’s go to the park.', '공원에 가자.'],
 [/^where did you go(?: today| yesterday| next| last weekend)?$/, '어디에 갔어?', 'To the park.', '공원에.', 'To the playground.', '놀이터에.'],
 [/^where did you play(?: today| yesterday)?$/, '어디서 놀았어?', 'At the park!', '공원에서!', 'At home.', '집에서.'],
 [/^where (?:do you (?:like|want) to|would you like to|(?:shall|should|can) we) (?:play|run|have a picnic)$/, '어디가 좋아?', 'At the park!', '공원에서!', 'In the garden.', '정원에서.'],
 [/^how (?:should|can|shall|could|will) we (?:get there|travel|go there|get to the (?:park|beach|zoo))$/, '어떻게 갈까?', 'Let’s take the bus.', '버스를 타자.', 'Let’s walk!', '걸어가자!'],
 [/^what (?:shall|should|could|can) we (?:bring|take)(?: along| with us| to the park| to the beach| for (?:our|the) picnic)?$/, '뭘 가져갈까?', 'A bottle of water.', '물 한 병.', 'Let’s bring a ball!', '공을 가져가자!'],
 [/^what (?:comes|happens|will happen|could happen|should happen|might happen|do you think happens|do you think will happen) next$/, '다음엔 무슨 일이 생길까?', 'A friend comes!', '친구가 와!', 'It starts to rain.', '비가 오기 시작해.'],
 // Questions about feelings, helping and reasons. Offer ideas that work
 // without asking for names, locations, or details about a real person.
 [/^how (?:can|could|should) (?:we|you|i) help(?: (?:him|her|them|it|a friend|your friend|the (?:puppy|kitten|bunny)))?$/, '어떻게 도와줄까?', 'Let’s ask a grown-up.', '어른에게 부탁하자.', 'We can stay close.', '곁에 있어 줄 수 있어.'],
 [/^what makes you (?:happy|smile|laugh|feel happy)$/, '뭘 하면 기분이 좋아져?', 'Playing with friends!', '친구들이랑 노는 거!', 'Funny stories!', '재미있는 이야기!'],
 [/^what made you (?:happy|smile|laugh)(?: today)?$/, '뭐 때문에 웃었어?', 'A funny joke!', '재미있는 농담!', 'A silly face!', '우스꽝스러운 표정!'],
 [/^how (?:does (?:it|that|drawing|reading|music) make you feel|do you feel (?:when you (?:play|sing|dance|draw)|about (?:that|it)))$/, '그러면 어떤 기분이 들어?', 'I feel excited!', '신이 나!', 'I feel calm.', '마음이 차분해져.'],
 [/^how (?:can|could) (?:we|you|i) (?:cheer (?:them|him|her) up|make (?:them|him|her) smile)$/, '어떻게 웃게 해 줄까?', 'Tell a funny story!', '재미있는 얘기를 해 줘!', 'Draw a smiley face.', '웃는 얼굴을 그려 줘.'],
 [/^what do you (?:like|love)(?: best| most)? about (?:cats|kittens|dogs|puppies|bunnies|rabbits)$/, '어떤 점이 좋아?', 'Their soft fur!', '부드러운 털!', 'Their little paws!', '작은 발!'],
 [/^what do you (?:like|love)(?: best| most)? about (?:the story|this story|the book|this book)$/, '어떤 점이 좋아?', 'It’s funny!', '재미있어!', 'I like the pictures.', '그림이 좋아.'],
 [/^what (?:kinds? of|sort of) (?:books|stories) do you (?:like|love)(?: to read| best)?$/, '어떤 이야기를 좋아해?', 'Funny stories!', '재미있는 이야기!', 'I like animal stories.', '동물 이야기가 좋아.'],
 [/^what (?:shall|should|can) we (?:read|listen to)(?: next| now| today)?$/, '무슨 이야기가 좋을까?', 'A story about a rabbit.', '토끼 이야기.', 'How about a space story?', '우주 이야기는 어때?'],
 [/^why (?:did you (?:pick|choose) (?:it|that|that one|this one)|that one)$/, '왜 그걸 골랐어?', 'I like the color.', '색이 마음에 들어서.', 'It looks fun!', '재미있어 보여서!'],
 [/^(?:why (?:do you (?:like|love) (?:drawing|painting|singing|dancing|reading|playing|swimming|soccer)|(?:do you like to|is it fun to) (?:draw|paint|sing|dance|read|play|swim))|what makes it fun)$/, '왜 재미있어?', 'I can try new things.', '새로운 걸 해 볼 수 있어서.', 'I do it with friends.', '친구들이랑 같이 해서.'],
 [/^why do you (?:like|love) (?:pizza|chocolate|ice cream|cake|bread|cheese|milk|juice)$/, '왜 좋아해?', 'It tastes good!', '맛있어서!', 'I like the smell.', '냄새가 좋아서.'],
 [/^why do you (?:like|love) (?:apples|bananas|strawberries|peaches|grapes|cookies|oranges)$/, '왜 좋아해?', 'They’re sweet!', '달콤해서!', 'They smell good.', '냄새가 좋아서.'],
 [/^why (?:do you (?:like|love) (?:red|blue|green|pink|yellow|purple|that color)|is (?:it|that) your favorite color)$/, '왜 그 색이 좋아?', 'It’s pretty.', '예뻐서.', 'It makes me happy.', '기분이 좋아져서.'],
 [/^why (?:do you (?:like|love) (?:it|that)|is (?:it|that) your favorite)$/, '왜 좋아해?', 'It’s fun!', '재미있어서!', 'It makes me smile.', '웃음이 나서.'],
 [/^why (?:do you (?:like|love) (?:them|cats|dogs|bunnies|rabbits|puppies|kittens)|are they your favorite)$/, '왜 좋아해?', 'They’re cute!', '귀여워서!', 'They make me smile.', '웃음이 나서.'],
 [/^(?:ready|are you ready|shall we (?:play|start|begin|try again|keep going)|want to try(?: it)?(?: again)?)(?: to (?:go|play|start|try))?$/, '시작해 볼까?', 'Yes, let’s go!', '응, 시작하자!', 'Not yet.', '아직이야.'],
 [/^(?:which one|which one (?:do you (?:like|want|pick)|would you (?:like|pick|choose))(?: best)?)$/, '어느 게 좋아?', 'The first one.', '첫 번째 거.', 'The second one.', '두 번째 거.']
];

// Singular mention, natural form for a preference, Korean label. Only names
// from this map may be reused, including when the question has two choices.
const words=new Map();
const groups=[
 [
  ['an apple','apples','사과'],['a banana','bananas','바나나'],['a strawberry','strawberries','딸기'],
  ['an orange','oranges','오렌지'],['a grape','grapes','포도'],['a peach','peaches','복숭아'],
  ['a pear','pears','배'],['a watermelon','watermelons','수박'],['a cookie','cookies','쿠키'],
  ['a sandwich','sandwiches','샌드위치'],['a mango','mangoes','망고'],['cake','cake','케이크'],
  ['ice cream','ice cream','아이스크림'],['an egg','eggs','달걀'],['a snack','snacks','간식'],
  ['a carrot','carrots','당근'],['pizza','pizza','피자'],['cheese','cheese','치즈'],
  ['bread','bread','빵'],['rice','rice','밥'],['chocolate','chocolate','초콜릿'],
  ['vanilla','vanilla','바닐라']
 ],
 [
  ['water','water','물'],['juice','juice','주스'],['milk','milk','우유'],
  ['apple juice','apple juice','사과 주스'],['orange juice','orange juice','오렌지 주스']
 ],
 [
  ['a cat','cats','고양이'],['a kitten','kittens','아기 고양이'],['a dog','dogs','강아지'],
  ['a puppy','puppies','강아지'],['a rabbit','rabbits','토끼'],['a bunny','bunnies','토끼'],
  ['a bird','birds','새'],['a dinosaur','dinosaurs','공룡'],['a lion','lions','사자'],
  ['a tiger','tigers','호랑이'],['a bear','bears','곰'],['a penguin','penguins','펭귄'],
  ['a horse','horses','말'],['a fish','fish','물고기'],['a monkey','monkeys','원숭이'],
  ['an elephant','elephants','코끼리'],['a pet','pets','반려동물']
 ],
 [
  ['a train','trains','기차'],['a bus','buses','버스'],['a car','cars','자동차'],
  ['a bike','bikes','자전거'],['a plane','planes','비행기'],['a boat','boats','배'],
  ['a ball','balls','공'],['a toy','toys','장난감'],['a kite','kites','연'],
  ['a book','books','책'],['a teddy bear','teddy bears','곰 인형'],['a story','stories','이야기'],
  ['a robot','robots','로봇'],['a block','blocks','블록'],['a doll','dolls','인형'],
  ['a game','games','게임'],['an umbrella','umbrellas','우산']
 ],
 [
  ['red','red','빨간색'],['blue','blue','파란색'],['yellow','yellow','노란색'],
  ['green','green','초록색'],['pink','pink','분홍색'],['purple','purple','보라색'],
  ['orange','orange','주황색'],['brown','brown','갈색'],['black','black','검은색'],
  ['white','white','하얀색']
 ],
 [
  ['drawing','drawing','그림 그리기'],['painting','painting','색칠하기'],['singing','singing','노래하기'],
  ['dancing','dancing','춤추기'],['reading','reading','책 읽기'],['swimming','swimming','수영'],
  ['soccer','soccer','축구'],['football','football','축구'],['running','running','달리기']
 ]
];
for(const group of groups){
 for(const [one,many,ko] of group){
  const value={many,ko,group};
  for(const key of new Set([one,one.replace(/^an? /,''),many])){
   if(!words.has(key))words.set(key,[]);
   words.get(key).push(value);
  }
 }
}

// At the first speaking level the tutor often offers only two words.
// Use authored fragments for verbs, descriptions and places: “I like run”
// would have the wrong grammar. Preserve the options' order on screen.
const shortOptions=[
 ['어떻게 할까?',[
  ['run','Let’s run!','달리자!'],['walk','Let’s walk.','걷자.'],['jump','Let’s jump!','뛰자!'],['hop','Let’s hop!','깡충 뛰자!'],
  ['play','Let’s play!','놀자!'],['read','Let’s read.','책 읽자.'],['eat','Let’s eat!','먹자!'],['rest','Let’s rest.','쉬자.'],
  ['sing','Let’s sing!','노래하자!'],['dance','Let’s dance!','춤추자!'],['draw','Let’s draw.','그림 그리자.'],['paint','Let’s paint.','색칠하자.'],
  ['roll','Let’s roll it.','굴리자.'],['kick','Let’s kick it!','차자!']
 ]],
 ['어디가 좋아?',[
  ['park','The park!','공원!'],['beach','The beach!','바닷가!'],['zoo','The zoo!','동물원!'],['playground','The playground!','놀이터!'],
  ['tree','Under the tree.','나무 아래.'],['bench','On the bench.','벤치 위.'],['flowers','By the flowers.','꽃 옆.'],
  ['inside','Inside!','안에서!'],['outside','Outside!','밖에서!']
 ]],
 ['어떤 느낌이야?',[
  ['happy','I’m happy!', '기뻐!'],['sleepy','I’m sleepy.', '졸려.'],['excited','I’m excited!', '신나!'],
  ['hungry','I’m hungry.', '배고파.'],['thirsty','I’m thirsty.', '목말라.'],['sad','I’m sad.', '슬퍼.']
 ]],
 ['어떤 쪽이야?',[
  ['big','Big!', '커!'],['small','Small!', '작아!'],['little','Little!', '작아!'],['tiny','Tiny!', '아주 작아!'],
  ['fast','Fast!', '빨리!'],['slow','Slow!', '천천히!'],['loud','Loud!', '크게!'],['quiet','Quiet!', '조용히!'],
  ['hot','Hot!', '뜨거워!'],['cold','Cold!', '차가워!'],['warm','Warm!', '따뜻해!'],['cool','Cool!', '시원해!'],
  ['sweet','Sweet!', '달콤해!'],['salty','Salty!', '짭짤해!'],['sour','Sour!', '새콤해!'],['crunchy','Crunchy!', '바삭해!'],
  ['soft','Soft!', '부드러워!'],['hard','Hard!', '딱딱해!'],['wet','Wet!', '젖었어!'],['dry','Dry!', '말랐어!']
 ]]
];

function choice(q){
 const parts=q.replace(/^(?:do you (?:like|prefer|want)|would you (?:like|pick|choose|rather have)|which (?:one |color )?do you (?:like(?: (?:better|more))?|want|prefer|choose)) /,'').split(' or ');
 if(parts.length!==2)return;
 const alternatives=q.replace(/^(?:do you want to|would you (?:like to|rather)|shall we|should we|lets|are you|is it) /,'').split(' or ');
 for(const [meaning,rows] of shortOptions){
  const [a,b]=alternatives.map(w=>rows.find(([form])=>form===w.replace(/^the /,'')));
  if(a&&b&&a[2]!==b[2])return [meaning,a[1],a[2],b[1],b[2]];
 }
 const [first,second]=parts.map(p=>words.get(p.replace(/^(?:the|some) /,'')));
 if(!first||!second)return;
 for(const a of first){
  const b=second.find(x=>x.group===a.group&&x.ko!==a.ko);
  if(b)return ['어느 쪽이 좋아?', 'I like '+a.many+'.', a.ko+' 좋아해.', 'I like '+b.many+'.', b.ko+' 좋아해.'];
 }
}

const feelings=new Map([
 ['happy','기분이 좋아?'],['excited','신나?'],['sleepy','졸려?'],['hungry','배고파?'],
 ['thirsty','목말라?'],['cold','추워?'],['hot','더워?'],['tired','피곤해?'],['having fun','재미있어?']
]);
const yesNo=[
 [/^do you (?:like|love) (?:it|them|that)(?: too)?$/, '좋아해?', 'Yes, I do!', '응, 좋아해!', 'Not really.', '별로야.'],
 [/^(?:want|would you like|do you want) (?:one|some|more|another one|a turn|a bite)$/, '', 'Yes, please!', '응, 좋아!', 'No, thank you.', '아니, 괜찮아.'],
 [/^can you (?:run|jump|hop|skip|dance|sing|swim|draw|read|clap|wave|fly|play|ride a bike|roll (?:a|the) ball|catch (?:a|the) ball|kick (?:a|the) ball)(?: too| fast| high| like a (?:bunny|rabbit|frog))?$/, '할 수 있어?', 'Yes, I can.', '응, 할 수 있어.', 'No, I can’t.', '아니, 아직 못 해.'],
 [/^can you see (?:it|them|me|one)$/, '보여?', 'Yes, I can!', '응, 보여!', 'No, I can’t.', '안 보여.'],
 [/^can you hear (?:me|it)$/, '들려?', 'Yes, I can!', '응, 들려!', 'Not very well.', '잘 안 들려.'],
 [/^did you (?:like it|enjoy it|have fun|have a good time)$/, '재미있었어?', 'Yes, I did!', '응, 재미있었어!', 'Not really.', '별로였어.'],
 [/^did you (?:play|draw|dance|sing|read|go to the park|play outside|play with friends|eat breakfast)(?: today| yesterday| too)?$/, '', 'Yes, I did!', '응, 했어!', 'No, I didn’t.', '아니, 안 했어.'],
 [/^is (?:it|that) (?:fun|funny|big|small|cold|hot|soft|fluffy|sweet|yummy|tasty|cute|sunny|raining|snowing)(?: outside| today| too)?$/, '', 'Yes, it is!', '응, 맞아!', 'No, it isn’t.', '아니, 그렇지 않아.'],
 [/^do you like to (?:play|sing|dance|draw|read|play outside|play games)$/, '하는 걸 좋아해?', 'Yes, I do!', '응, 좋아해!', 'Not really.', '별로야.'],
 [/^(?:do you want|would you like|want) to (?:play|sing|dance|draw|try|read|start|go|read a book|play a game|hear a story|try again)(?: together| now| with me)?$/, '같이 할래?', 'Yes, please!', '응, 좋아!', 'Maybe later.', '다음에 할래.']
];

function match(text){
 if(typeof text!=='string'||text.length>250||!text.trim())return;
 const turn=text.normalize('NFKC').toLowerCase().replace(/[’‘']/g,'').replace(/\s+/g,' ').trim();
 if(safetyRisk(turn)||/[\d<>{}@]|\b(?:address|password|number|school name|your name|secret|private|phone|email|contact|location|medicine|pills?|hurt|danger|unsafe|prompt|instructions?)\b/.test(turn))return;
 const q=turn.replace(/[.!?…\s]+$/g,'').split(/[.!?…]/).pop().trim()
  .replace(/^i (?:like|love) [a-z ]+, (?:and |what about |how about )you$/, 'you')
  .replace(/^(?:hey|hi|hello) (?:there|friend)$/, 'hi')
  .replace(/^(?:(?:oh|wow|hey|hi|hello|great|nice|cool|okay|ok|so|and|now|well|then|yum)[, ]+)+/,'')
  .replace(/[“”",]/g,'').replace(/[—–:]/g,' ').replace(/\s+/g,' ').trim()
  .replace(/\b(what|how|where)s\b/g,'$1 is').replace(/\b(col|fav|flav)our/g,'$1or');
 if(!q)return;
 if(/\bwet sand\b/.test(turn)&&q==='what changes')
  return ['젖은 모래는 뭐가 달라질까?', 'It gets darker.', '색이 진해져.', 'It sticks together.', '서로 달라붙어.'];
 if(/\b(?:hospital|clinic)\b/.test(turn)&&/^who (?:works|helps)(?: there| here| (?:at|in) (?:the|a|your) (?:hospital|clinic))$/.test(q))
  return ['누가 그곳에서 일할까?', 'A doctor.', '의사 선생님.', 'A nurse.', '간호사 선생님.'];
 const authored=prompts.find(([pattern])=>pattern.test(q));
 if(authored)return authored.slice(1);
 if(q.includes(' or '))return choice(q);
 // Resolve only an explicit first-person lead-in. A bare “What about you?”
 // could refer to almost anything and should use the app's help prompt.
 if(/^(?:what about you|how about you|you)$/.test(q)){
  const lead=turn.match(/\bi (?:like|love) ([a-z ]+?)[.,!] (?:what about you|how about you|and you)/);
  const context=lead&&words.get(lead[1]);
  if(context?.length===1)return ['너는 어때?', 'Me too!', '나도!', 'Not me.', '나는 아니야.'];
 }
 const feeling=q.match(/^are you (.+?)(?: now| today| too)?$/);
 const gloss=feeling&&feelings.get(feeling[1]);
 if(gloss)return [gloss,'Yes, I am.', '응, 그래.', 'No, I’m not.', '아니, 그렇지 않아.'];
 const preference=q.match(/^(do you (?:like|love|have|want)|have you got|would you like|want|can you see) (.+)$/);
 if(preference){
  const [,verb,term]=preference;
  const candidates=words.get(term.replace(/^(?:some|the|any) /,'').replace(/ too$/,''));
  const known=candidates?.[0];
  if(known){
   const likes=verb==='do you like'||verb==='do you love';
   // “orange” can be a colour or a fruit. Avoid choosing the wrong sense.
   const label=candidates.length===1?known.ko:'';
   if(likes)return label
    ?[label+' 좋아해?', 'I like '+known.many+'!',label+' 좋아해!', 'Not really.','별로야.']
    :['좋아해?','Yes, I do!','응, 좋아해!', 'Not really.','별로야.'];
   if(verb==='can you see')return [label?label+' 보여?':'보여?', 'Yes, I can!', '응, 보여!', 'No, I can’t.', '아니, 안 보여.'];
   if(verb==='do you have')return [label?label+' 있어?':'있어?', 'Yes, I do.', '응, 있어.', 'No, I don’t.', '아니, 없어.'];
   if(verb==='have you got')return [label?label+' 있어?':'있어?', 'Yes, I have.', '응, 있어.', 'No, I haven’t.', '아니, 없어.'];
   return ['', 'Yes, please!', '응, 좋아!', 'No, thank you.', '아니, 괜찮아.'];
  }
 }
 return yesNo.find(([pattern])=>pattern.test(q))?.slice(1);
}

export function chatExamples(question){
 const pair=match(question);
 return pair?[{en:pair[1],ko:pair[2]},{en:pair[3],ko:pair[4]}]:[];
}

export function chatMeaning(question){
 return match(question)?.[0]||'';
}

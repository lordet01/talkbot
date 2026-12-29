// The same pedagogical contract is assembled for text and Realtime.
// Do not put transcripts or names into instructions.
const ladder=[
 'Use 2–5 words. Offer two concrete alternatives. Accept pointing or one word.',
 'Use 3–6 words. Model a short phrase. Accept one key word.',
 'Use 4–8 words. Recast a short sentence or respond to one detail.',
 'Use 5–10 words. Build on what happened or ask why, not both.',
 'Use 6–12 words. Invite a prediction, a reason or a different ending.'
];
export const stages=['듣고 고르기','낱말로 답하기','짧은 문장','경험 이야기','이유와 상상'];
export function teacherPlan(state){
 const level=state.english?.level;
 if(state.lang!==1)return '';
 return [
  'A young Korean learner is practising everyday English at home. Be warm and specific.',
  'For English practice only: '+(ladder[level]||ladder[1]),
  'Respond to meaning before form. Quietly model one correction in context. Never label an accent or repeat a mistake as correct.',
  'If they say 모르겠어 or ask for help, simplify the same idea. If they are upset, acknowledge it and offer a break. Do not drill.',
  'Lead with an answer, a small example or a concrete next step based on the latest idea. Do not ask learners to supply the plan. Save questions for explicit practice or essential clarification. No marks, placement answers, promises of fluency or requests for identity.',
  'Keep pretend play safe. No medicines, medical advice, dangerous activities or chasing animals. For real danger seek a trusted adult.',
  'Do not quote or continue named books or songs. Offer a new everyday pretend situation.',
  state.english?.focus?'Support '+state.english.focus+' naturally.':'',
  state.english?.targets?.length?'Where relevant, reuse one of these familiar words: '+state.english.targets.join(', ')+'.':''
 ].filter(Boolean).join(' ');
}

// Each choice supplies a meaningful response to the child's last idea rather
// than an evaluation. Unknown answers are invitations to clarify, never passes.
const scenes=[
 ['소풍 가방','🧺',[
  ['Apple or banana?', 'What fruit shall we pack?', 'Which fruit should we pack for our picnic?', '소풍에 어떤 과일을 가져갈까?', ['apple','사과','An apple!'],['banana','바나나','A banana!']],
  ['Red bag or blue bag?', 'Which bag will you use?', 'Which colour bag will be easier to spot?', '어떤 가방에 담을까?', ['red','빨강|빨간(?:색|가방)?|빨갛게','The red bag!'],['blue','파랑|파란(?:색|가방)?|파랗게','The blue bag!']],
  ['Tree or bench?', 'Where shall we sit?', 'Where would you sit for a shady picnic?', '어디에 앉을까?', ['tree','나무(?:밑|아래|그늘)?','Under the tree!'],['bench','벤치','On the bench!']]
 ],'Who could join our picnic?','누구를 소풍에 초대할까?'],
 ['비 오는 날','🌦️',[
  ['Boots or shoes?', 'What will you wear outside?', 'What would keep your feet dry outside?', '비 오는 날 무엇을 신을까?', ['boots','장화','Boots on!'],['shoes','신발|운동화','Shoes on!']],
  ['Walk or jump?', 'How will you cross the puddle?', 'How could you get across that puddle?', '물웅덩이를 어떻게 건널까?', ['walk','걸어(?:서|가|갈래|가자)?|걷(?:자|기|고|고싶어|는)','Walking past it!'],['jump','뛰(?:자|기|고|는|어|어가|어서|어가자|어넘자|어갈래|어넘을래)?|점프(?:하자|할래|해)?','A big jump!']],
  ['Wet or dry?', 'Are your socks wet or dry?', 'How do your socks feel after that?', '양말이 젖었을까?', ['wet','젖(?:은|어|었(?:어|다|네)?|을래)?','Wet socks!'],['dry','마른|말랐(?:어|다|네)?|(?:뽀송|보송)(?:뽀송|보송)?(?:해)?','Still dry!']]
 ],'What will you do when you get home?','집에 오면 뭘 할까?'],
 ['장난감 가게','🧸',[
  ['Bear or train?', 'Which toy would you like?', 'Which toy would you pick for a friend?', '어떤 장난감을 고를까?', ['bear','곰(?:돌이|인형)?','A teddy bear!'],['train','기차','A little train!']],
  ['Big or small?', 'What size shall we pick?', 'What size would fit in your bag?', '크기는 어떤 게 좋을까?', ['big','큰(?:거|걸|것)?|커(?:다란)?|크게','A big one!'],['small','작(?:은(?:거|걸|것)?|아|게|다)','A small one!']],
  ['Box or bag?', 'What shall we put it in?', 'How shall we wrap this new toy?', '장난감을 어디에 담을까?', ['box','상자','Into the box!'],['bag','가방|봉투','Into the bag!']]
 ],'How will you play together?', '어떻게 함께 놀까?'],
 ['바닷가 여행','🐚',[
  ['Bus or train?', 'How will we reach the beach?', 'How would you travel to the seaside?', '무엇을 타고 바다로 갈까?', ['bus','버스','On the bus!'],['train','기차','By train!']],
  ['Shell or crab?', 'What can you see on the sand?', 'What have you spotted near the waves?', '모래 위에 뭐가 보일까?', ['shell','조개(?:껍질)?','A little shell!'],['crab','꽃게|게','A tiny crab!']],
  ['Castle or boat?', 'What shall we make from sand?', 'What could we build before the tide comes in?', '모래로 뭘 만들까?', ['castle','모래성|왕궁|성','A sandcastle!'],['boat','보트|배|모래배','A sand boat!']]
 ],'What happens when a wave comes?', '파도가 오면 어떻게 될까?']
];
export function sceneCard(task,level){
 const [title,art,parts,end,gloss]=scenes[task.scene%scenes.length];
 const part=parts[task.index];
 const reply=task.reply?task.reply+' ':'';
 const text=reply+(part?part[level<2?0:level===2?1:2]:end);
 const choices=part?part.slice(4).map(a=>a[0]):[];
 return {kind:'scene',title,art,en:text,say:text,ko:part?part[3]:gloss,
  progress:{done:task.index,total:parts.length},choices:level<2||task.help?choices:[],
  hint:choices.join(' / '),final:!part};
}
// Match whole words. In particular, "training" is not a train and the
// first syllable of "배고파" says nothing about building a boat.
const spokenForms={
 apple:'apples?',banana:'bananas?',tree:'trees?',bench:'bench(?:es)?',
 boots:'boots?',shoes:'shoes?',walk:'walk(?:s|ed|ing)?',jump:'jump(?:s|ed|ing)?',
 bear:'bears?|teddy|teddies',train:'trains?',box:'box(?:es)?',bag:'bags?',
 bus:'bus(?:es)?',shell:'(?:sea)?shells?',crab:'crabs?',castle:'(?:sand)?castles?',boat:'boats?'
};
const ending='(?:은|는|이|가|을|를|에|에서|으로|로|랑|하고|도|이?야|예요|이에요|이?다|이?지|이?네|이?래|입니다|할래|줘)?요?';
const decline=/\b(?:no|not|neither|never|hate|dislike|cannot|dont|cant|without)\b|n['’]t\b|말고|싫|아니|않|못\s|안\s*(?:먹|할|해|좋|골|갈|가|뛸|고를|담|젖|신|쓸|탈|만들)/u;
export function sceneTurn(task,text){
 const part=scenes[task.scene%scenes.length][2][task.index];
 if(!part)return null;
 const t=text.normalize('NFKC').trim().toLowerCase();
 if(decline.test(t)||/사과해|배가?\s*(?:고파|고프|아파)/u.test(t))return null;
 const tokens=t.match(/[a-z]+|[가-힣]+/gu)||[];
 const matches=part.slice(4).filter(([word,ko])=>{
  const form=new RegExp('^(?:'+(spokenForms[word]||word)+'|(?:'+ko+')'+ending+')$','u');
  return tokens.some(token=>form.test(token));
 });
 if(matches.length!==1)return null;
 const [word,,reply]=matches[0];
 return {kind:'scene',scene:task.scene,index:task.index+1,reply,word,selected:[...(task.selected||[]),word]};
}
export {supportive} from './public/safety.js';
// No untrusted text is copied into these offline prompts.
export function recover(before){
 const t=before.text;
 const choices=[
  [/roll a ball/i,'Fast or slow?','빠르게 굴릴까, 천천히 굴릴까?'],
  [/moon/i,'Can you wave hello?','손을 흔들어 인사할래?'],
  [/your foot/i,'Where is your sock?','양말은 어디 있니?'],
  [/goodnight/i,'Goodnight, teddy! Your turn?','잘 자, 곰돌아! 너도 말해 볼래?'],
  [/join our picnic/i,'A friend or a puppy?','친구일까, 강아지일까?'],
  [/get home/i,'Dry socks or a bath?','마른 양말을 신을까, 목욕할까?'],
  [/wave comes/i,'Will the sand wash away?','모래가 씻겨 갈까?'],
  [/share/i,'A toy or a book?','장난감이 좋아, 책이 좋아?'],
  [/build/i,'A house or a shop?','집을 지을까, 가게를 만들까?'],
  [/sound|puppy/i,'Loud or quiet?','크게 소리 낼까, 작게 낼까?'],
  [/tiny/i,'Could you hide in a cup?','컵 안에 숨을 수 있을까?'],
  [/clue/i,'Can you say “Help, please”?','도와주세요, 하고 말해 볼래?'],
  [/colour|color/i,'Red or blue?','빨강일까, 파랑일까?'],
  [/where|place|go\b/i,'The park or the beach?','공원으로 갈까, 바다로 갈까?'],
  [/who\b/i,'A friend or a puppy?','친구일까, 강아지일까?'],
  [/eat|snack|fruit|hungry/i,'An apple or a banana?','사과를 먹을까, 바나나를 먹을까?'],
  [/play|toy/i,'A ball or a train?','공이 좋아, 기차가 좋아?']
 ];
 const match=choices.find(([re,en])=>re.test(t)&&en!==t);
 if(match)return {text:match[1],ko:match[2],examples:[]};
 return t.startsWith('Can you show')?{text:'Shall we try a different story?',ko:'다른 이야기를 해 볼까?',examples:[]}:
  {text:'Can you show me with one word?',ko:'한 단어로 말해 볼래?',examples:[]};
}

// A small, authored conversation bank for dropped or unhelpful generations.
// Reuse the learner's idea, never their verbatim text. Avoid repeating a prompt.
const conversation=[
 [/\b(?:teddy|plush|bear)\b|곰인형|곰돌이/iu,
  ['Teddy needs a hug. Can you help?','곰돌이가 포옹을 원해. 도와줄래?','A big hug!'],
  ['Where can Teddy rest?','곰돌이가 어디서 쉴 수 있을까?','In bed.']],
 [/\b(?:doctors?|nurses?)\b|의사|간호사/iu,
  ['Who can the doctor help?','의사는 누구를 도와줄 수 있을까?','My teddy.'],
  ['What might a doctor say?','의사가 뭐라고 할까?','How do you feel?']],
 [/\bhospitals?\b|병원/iu,
  ['A hospital! Who works there?','병원이구나! 누가 일할까?','A doctor.'],
  ['What colour is your hospital?','네 병원은 무슨 색이야?','It is blue.']],
 [/\b(?:balls?|football|soccer)\b|공놀이|축구|빨간 공/iu,
  ['Shall we roll the ball or kick it?','공을 굴릴까, 찰까?','Roll it.'],
  ['Where did the ball go?','공이 어디로 갔지?','Under the tree.']],
 [/\b(?:catch|catches|caught|fetch)\b|잡았|잡을 수/iu,
  ['Great catch! Whose turn is next?','잘 잡았어! 다음은 누구 차례야?','My turn!'],
  ['Can you throw it back?','다시 던져 줄 수 있니?','Yes, I can.']],
 [/\b(?:run|running|runs|ran|fast|race)\b|달리|달려|빨라/iu,
  ['Can you run like a rabbit?','토끼처럼 달릴 수 있어?','I can run!'],
  ['Where shall we race?','어디서 달리기 시합을 할까?','At the park.']],
 [/\b(?:dog|puppy|dogs|puppies)\b|강아지|멍멍/iu,
  ['What does your puppy like to do?','강아지는 뭘 좋아해?','Run!'],
  ['Can your dog catch a ball?','강아지는 공을 잡을 수 있니?','Yes, she can.']],
 [/\b(?:cat|kitten|kitty)\b|고양이/iu,
  ['What sound does a cat make?','고양이는 어떻게 울까?','Meow!'],
  ['Where is the kitten hiding?','아기 고양이는 어디에 숨었을까?','Behind the box.']],
 [/\b(?:apple|banana|berries|peach|strawberry|fruit|grapes)\b|사과|바나나|딸기|복숭아/iu,
  ['Who would you share it with?','누구와 나눠 먹고 싶어?','My friend.'],
  ['What does it taste like?','어떤 맛일까?','It is sweet.']],
 [/\b(?:train|car|bus|bike)\b|기차|자동차|버스|자전거/iu,
  ['Where shall we go?','어디로 갈까?','To the beach.'],
  ['Who is coming along?','누가 같이 갈까?','My family.']],
 [/\b(?:rain|wet|puddle)\b|젖었|비가 와/iu,
  ['Do you have an umbrella?','우산이 있니?','Yes, a yellow one.'],
  ['What will keep you dry?','비에 젖지 않으려면 뭐가 필요할까?','My raincoat.']]
];
export function followIdea(input,before,history){
 if(decline.test(input.toLowerCase()))return;
 const rows=conversation.find(([re])=>re.test(input));
 const choice=rows?.slice(1).find(([text])=>text!==before.text&&!history.some(m=>m.content===text));
 if(!choice)return;
 const [text,ko,answer]=choice;
 return {text,ko,examples:[{answer,ko:''}],study:!!before.study};
}

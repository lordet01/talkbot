import {safetyRisk} from './safety.js';

// Original TalkyDay prompts. Each scene supplies three choices that can be
// distinguished by the question alone. Split the model and the conversation
// so a teacher can wait for the child to try the model before asking more.
const vocabulary=[];
const words=new Map();
function scene(level,topic,rows){
 const options=rows.map(r=>r[0]);
 for(const [word,picture,meaning,clue,example,followUp] of rows){
  const card={word,picture,meaning,clue,example,followUp};
  words.set(word,card);
  vocabulary.push({id:'vocab-'+word,mode:'vocab',level,topic,word,options});
 }
}
scene(0,'pets',[
 ['cat','🐱','고양이','Which pet says meow?','I see a cat.','What colour is your cat?'],
 ['dog','🐶','강아지','Which pet barks?','The dog can run.','Can your dog jump?'],
 ['fish','🐟','물고기','Which pet has fins?','The fish can swim.','How does a fish move?']
]);
scene(0,'getting-ready',[
 ['hat','🧢','모자','What goes on your head?','My hat is blue.','What colour is your hat?'],
 ['sock','🧦','양말','What goes inside a shoe?','I need a sock.','Can you find a matching one?'],
 ['shoe','👟','신발','What goes over a sock?','I lost a shoe.','Where should we look?']
]);
scene(0,'breakfast',[
 ['apple','🍎','사과','Which fruit has a core?','I want an apple.','Red or green?'],
 ['milk','🥛','우유','What can we pour on cereal?','Some milk, please.','Warm or cold?'],
 ['egg','🥚','달걀','What do we crack for breakfast?','I like my egg soft.','How do you like yours?']
]);
scene(0,'sky',[
 ['sun','☀️','해','What warms us in the daytime?','The sun is up.','What can we do outside?'],
 ['moon','🌙','달','What looks like a banana at night?','I see the moon.','What else can you see?'],
 ['rain','🌧️','비','What makes puddles?','Here comes the rain.','Do we need an umbrella?']
]);
scene(0,'travel',[
 ['bus','🚌','버스','Which one stops at a bus stop?','Here comes the bus.','Where shall we sit?'],
 ['car','🚗','자동차','Which little vehicle has four wheels?','My toy car is red.','Where will it go?'],
 ['boat','⛵','배','Which one has a sail?','The boat floats.','Who is on the boat?']
]);
scene(1,'snacks',[
 ['bread','🍞','빵','What can we put in a toaster?','I like warm bread.','What goes on top?'],
 ['carrot','🥕','당근','Which vegetable is orange?','My carrot is crunchy.','What else goes crunch?'],
 ['cheese','🧀','치즈','What melts on top of pizza?','More cheese, please.','What else goes on our pizza?']
]);
scene(1,'playtime',[
 ['ball','⚽','공','What can bounce?','Roll the ball to me.','Who gets the ball next?'],
 ['train','🚂','기차','Which toy runs on tracks?','My train stops here.','Who gets on?'],
 ['kite','🪁','연','Which toy flies on a string?','My kite is high.','Can you see the tail?']
]);
scene(1,'bedroom',[
 ['bed','🛏️','침대','Where do we put a pillow to sleep?','My bed is soft.','Where should Teddy sleep?'],
 ['chair','🪑','의자','What do we sit on at the table?','Here is your chair.','Who sits next to me?'],
 ['lamp','💡','전등','What gives us light at bedtime?','Turn on the lamp.','What shall we read?']
]);
scene(1,'pond',[
 ['bird','🐦','새','Who chirps in the tree?','I hear a bird.','Can you chirp too?'],
 ['duck','🦆','오리','Who says quack?','The duck is swimming.','Where is it going?'],
 ['frog','🐸','개구리','Who hops and says ribbit?','I see a green frog.','Can you hop like a frog?']
]);
scene(1,'toy-box',[
 ['teddy','🧸','곰 인형','Which toy bear can I hug?','My teddy is sleepy.','Where should Teddy sleep?'],
 ['drum','🥁','북','What makes a beat when you tap it?','I can play the drum.','Fast or slow?'],
 ['book','📕','책','Which one has pages?','I found a book.','What is on the cover?']
]);
scene(2,'lunch',[
 ['spoon','🥄','숟가락','What can I stir my soup with?','I need a spoon.','What is in your soup?'],
 ['plate','🍽️','접시','What goes under my sandwich?','Put it on my plate.','What else goes on your plate?'],
 ['cup','☕','컵','What can I drink from?','Fill my cup, please.','What would you like to drink?']
]);
scene(2,'bathroom',[
 ['soap','🧼','비누','My hands are dirty. What makes bubbles?','Pass the soap, please.','What do the bubbles look like?'],
 ['towel','🧺','수건','I am wet. What can dry me?','My towel is fluffy.','What colour would you like?'],
 ['brush','🪥','솔','What has bristles to clean my teeth?','Here is my brush.','When do you clean your teeth?']
]);
scene(2,'winter',[
 ['shirt','👕','셔츠','Which one has sleeves?','My shirt has stripes.','What is on your shirt?'],
 ['scarf','🧣','목도리','What can I wrap around my neck?','My scarf is warm.','How long is your scarf?'],
 ['boots','🥾','장화','What keeps my feet dry in puddles?','I put on my boots.','Where will you splash?']
]);
scene(2,'town',[
 ['park','🌳','공원','Where can I find swings and a slide?','Let’s go to the park.','What shall we play there?'],
 ['school','🏫','학교','Where do children go for lessons?','The school has a garden.','What should we grow there?'],
 ['shop','🏪','가게','Where can I buy a snack?','I found a little shop.','What would you buy?']
]);
scene(2,'helpers',[
 ['doctor','🩺','의사','Who helps me when I feel sick?','The doctor helps me.','Which toy needs a check-up?'],
 ['teacher','📚','선생님','Who helps a class learn to read?','I can be the teacher.','What would you teach me?'],
 ['baker','🥖','제빵사','Who makes bread early in the morning?','The baker makes rolls.','What would you bake?']
]);
scene(3,'games',[
 ['climb','🧗','기어오르다','How can we get up a ladder?','I can climb the ladder.','What can you see from the top?'],
 ['kick','⚽','발로 차다','How do we send a ball into the goal with a foot?','I can kick the ball.','Who should I pass to next?'],
 ['swim','🏊','헤엄치다','How does a fish move through water?','I can swim like a fish.','Which animal swims beside you?']
]);
scene(3,'feelings',[
 ['hungry','🍲','배고픈','I missed lunch and want food. How do I feel?','I feel hungry.','What would you like for lunch?'],
 ['tired','🥱','피곤한','I keep yawning and need a rest. How do I feel?','I feel tired.','What helps you relax?'],
 ['thirsty','💧','목마른','My mouth feels dry and I want water. How do I feel?','I feel thirsty.','What drink would you choose?']
]);
scene(3,'picnic',[
 ['pack','🎒','짐을 싸다','What do we do when we put snacks in a bag for a trip?','Let’s pack our snacks.','What shall we bring to share?'],
 ['open','📦','열다','The lunch box is shut. What should we do first to see inside?','Can you open it?','What do you hope is inside?'],
 ['wash','🚰','씻다','The apples are muddy. What should we do with water?','Let’s wash the apples.','What else needs a rinse?']
]);
scene(3,'hide-and-seek',[
 ['behind','🫣','뒤에','I hide at your back. Where am I?','I am behind you.','Where will you hide next?'],
 ['beside','👫','옆에','I am right next to you. Where am I?','Come sit beside me.','Who else can join us?'],
 ['under','🪑','아래에','I am below the table. Where am I?','I hid under the table.','How could you find me?']
]);
scene(3,'playground',[
 ['swing',null,'그네를 타다','I sit on a seat that moves back and forth. What do I do?','I like to swing.','What can you see as you go up?'],
 ['slide','🛝','미끄러지다','I sit at the top and glide down a smooth slope. What do I do?','I can slide down.','What is waiting at the bottom?'],
 ['jump','🦘','뛰어오르다','I push off with both feet and land again. What do I do?','Watch me jump.','Which animal could jump with us?']
]);
scene(4,'library',[
 ['borrow','📚','빌리다','May I keep this book for a week and then bring it back? What would I like to do?','May I borrow this book?','Which book would you choose and why?'],
 ['return','📖','돌려주다','I am taking a book back to the library. What do I need to do?','I will return the book today.','How did the story end?'],
 ['share','🤲','함께 나누다','We have one book. How can we both enjoy it at the same time?','Let’s share this book.','How can we both see the pictures?']
]);
scene(4,'sequence',[
 ['first','🥇','맨 먼저','I put on socks before anything else. Which step is that?','I put my socks on first.','What do you put on next?'],
 ['next','➡️','바로 다음에','I washed my hands. Which word introduces the step after that, before the final step?','What comes next?','Can you explain how to make a sandwich?'],
 ['last','🏁','맨 마지막에','I tie my shoes after everything else. Which step is that?','I tie my shoes last.','What would you do before that?']
]);
scene(4,'kindness',[
 ['quiet','🤫','조용한','The baby is asleep. Which word means making very little noise?','Let’s be quiet.','What could we play without making noise?'],
 ['careful','🥛','조심하는','I watch every step so I do not spill my drink. Which word means paying close attention?','I am careful with my cup.','What could you do to stop a spill?'],
 ['gentle','🐰','부드럽고 다정한','Which word describes a soft, kind touch?','I am gentle with my rabbit.','How would you help a shy rabbit feel safe?']
]);
scene(4,'motion',[
 ['catch','🧤','받다','The ball is coming towards me. What can I do with both hands to stop it?','I can catch the ball.','What happens if the ball bounces first?'],
 ['throw','🥎','던지다','How can I send the ball through the air with my hand?','I can throw it high.','Where do you think it will land?'],
 ['carry','👜','들고 가다','How can I move the ball across the room without letting go of it?','I can carry it in my bag.','What else could fit in your bag?']
]);
scene(4,'choices',[
 ['choose','🍓','고르다','You can have one of three snacks. What do you need to do?','I choose the berries.','Why did you pick that snack?'],
 ['trade','🔄','맞바꾸다','I give you my pear and you give me your apple. What do we do?','Let’s trade snacks.','What else could we swap?'],
 ['save','📦','남겨 두다','I want some crackers tomorrow. What can I do with the ones left over?','I will save some for later.','When would you eat the rest?']
]);

// Additional words for decodable patterns. Each has its own prompt for the
// next turn so the child can use the sound pattern in everyday speech.
for(const [word,example,followUp] of [
 ['red','My balloon is red.','What colour is yours?'],
 ['run','I can run fast.','Can you run like a rabbit?'],
 ['leg','I can stand on one leg.','Can you balance too?'],
 ['sit','Let’s sit together.','Where would you like to sit?'],
 ['pet','A turtle is my pet.','What pet would you like?'],
 ['hop','Watch me hop.','Can you hop like me?'],
 ['big','That box is big.','What could be inside?'],
 ['beach','Let’s go to the beach.','What shall we build in the sand?'],
 ['three','I found three shells.','Where can I put my shells?'],
 ['bath','Time for a bath.','What toy goes in the water?'],
 ['song','Let’s make up a song.','What could it be about?'],
 ['shell','I found a shell.','What colour is your shell?'],
 ['sky','Look at the sky.','What do you see up there?'],
 ['star','I see a star.','What else comes out at night?'],
 ['crab','The crab walks sideways.','Can you move like a crab?'],
 ['clap','Let’s clap together.','Should we go faster or slower?'],
 ['black','My puppy has black ears.','What else could we draw?'],
 ['smile','That made me smile.','What makes you smile?'],
 ['plane','I see a plane.','Where do you think it is going?'],
 ['bike','I ride my bike.','What do you wear on your head?'],
 ['cake','I made a cake.','How would you decorate it?'],
 ['game','I know a new game.','How would you play with a ball?'],
 ['home','Let’s go home.','What should we do when we get there?'],
 ['stone','I found a smooth stone.','What could you make with it?'],
 ['leaf','A leaf fell on my hat.','How do you think it got there?'],
 ['green','I like green apples.','What else is green around us?']
])words.set(word,{word,example,followUp});

// Never feed isolated phonemes or letter names to a generic TTS engine.
// Rows contain a spoken model, a target and two checked foils. For blending
// each foil matches exactly one clue, so both parts of the clue are needed.
const phonics=[];
function sound(level,kind,rows){
 for(const [cue,word,a,b] of rows){
  phonics.push({id:'phonics-'+kind+'-'+word,mode:'phonics',level,topic:kind,word,cue,options:[word,a,b]});
 }
}
sound(0,'first',[
 ['key','cat','sun','hat'],['map','moon','dog','fish'],['see','sun','car','bed'],
 ['doll','dog','milk','hat'],['fan','fish','cat','lamp'],['mouse','milk','kite','sock'],
 ['hop','hat','bed','fish'],['sea','sock','bus','moon'],['ball','bed','hat','kite'],
 ['lion','lamp','cat','sun'],['king','kite','dog','fish'],['cake','car','moon','lamp']
]);
sound(1,'blend',[
 ['cup hat','cat','cap','bat'],['bus red','bed','bag','fed'],['sock run','sun','sit','fun'],
 ['ball pig','big','bin','dig'],['duck log','dog','dot','frog'],['cat pup','cup','cap','up'],
 ['run bed','red','rat','fed'],['rat sun','run','rug','fun'],['lamp peg','leg','lid','beg'],
 ['sun kit','sit','sad','hit'],['pig net','pet','pan','wet'],['hat top','hop','hen','mop']
]);
sound(2,'startPair',[
 ['ship','shoe','sock','chair'],['sheep','shop','top','chop'],['shark','shirt','skirt','bird'],
 ['chip','chair','share','care'],['chalk','cheese','tree','sheep'],['thumb','three','tree','bee'],
 ['shut','shell','bell','sell']
]);
sound(2,'endPair',[
 ['dish','brush','bus','beach'],['wish','fish','fin','fit'],['lunch','beach','bee','beak'],
 ['teeth','bath','bat','bag'],['king','swing','swim','sit'],['ring','song','sock','soap']
]);
sound(3,'cluster',[
 ['fruit','frog','fog','dog'],['truck','train','rain','tail'],['spin','spoon','moon','soon'],
 ['sleep','slide','side','ride'],['sweet','swim','sun','win'],['skip','sky','spy','kite'],
 ['stop','star','scar','tar'],['cry','crab','cab','rabbit'],['cloud','clap','cap','lap'],
 ['blue','black','back','leaf'],['dress','drum','duck','run'],['small','smile','mile','sun']
]);
sound(4,'vowel',[
 ['light','kite','kit','cat'],['rain','plane','plan','pin'],['fly','bike','book','back'],
 ['day','cake','kick','cook'],['train','game','gum','gym'],['snow','home','hum','hat'],
 ['road','stone','star','sun'],['goat','boat','boot','bat'],['play','rain','run','ring'],
 ['blue','moon','men','man'],['tree','leaf','life','laugh'],['sea','green','grain','grin']
]);

const banks={vocab:vocabulary,phonics};
const cards=new Map([...vocabulary,...phonics].map(item=>[item.id,item]));
export const practiceTotal=cards.size;
const sounds={
 first: ['Which starts like','첫소리가 같은 낱말을 찾아봐.','첫소리'],
 blend: ['','첫소리와 뒷부분의 소리를 이어 봐.',''],
 startPair: ['Which starts like','두 글자가 함께 내는 첫소리를 들어 봐.','맨 앞 두 글자의 소리'],
 endPair: ['Which ends like','끝소리가 같은 낱말을 골라 봐.','끝소리'],
 cluster: ['Which starts with the same two sounds as','맨 앞 두 자음 소리가 모두 같은 낱말은 뭘까?','처음 두 자음 소리'],
 vowel: ['Which has the same vowel sound as','모음 소리가 같은 낱말을 골라 봐.','가운데 모음 소리']
};
function soundPrompt({topic,cue,word},choices){
 const [question,ko,label]=sounds[topic];
 const [first,rime]=cue.split(' ');
 const blend=topic==='blend';
 const en=blend?'It starts like “'+first+'” and rhymes with “'+rime+'”. What is it?':question+' “'+cue+'”?';
 const say=en+' '+choices[0]+', '+choices[1]+', or '+choices[2]+'?';
 const hint=blend?first+'의 첫소리에 '+rime+'의 뒷소리를 붙여 봐. '+word[0]+' + '+word.slice(1):
  '“'+cue+'”의 '+label+'에 귀를 기울여 봐.';
 return {en,ko,say,hint,answer:word,choices,format:topic};
}

function vocabPrompt({word,level},choices,review){
 const {picture,meaning,clue,example}=words.get(word);
 const hint=meaning+' · 첫 글자는 '+word[0].toUpperCase()+'야.';
 if(level<=1){
  if(!review?.right){
   const say='Can you find the '+word+'?';
   return {en:say,ko:'듣고 그림을 골라 봐.',say,choices:choices.map(w=>words.get(w).picture),
    hint:meaning+' 그림을 찾아봐.',answer:picture,format:'listen'};
  }
  return {en:picture,ko:'그림을 보고 영어로 말해 볼까?',say:'What do you see?',
   hint,choices,answer:word,format:'name'};
 }
 if(review?.right){
  const gap=example.replace(new RegExp('\\b'+word+'\\b','i'),'___');
  // Retain the semantic clue when several choices would fit the frame.
  return {en:clue+' '+gap,ko:'빈칸에 어울리는 낱말을 넣어 말해 봐.',say:clue+' Which word fits?',
   hint,choices,answer:word,format:'complete'};
 }
 return {en:clue,ko:'이야기를 듣고 어울리는 낱말을 찾아봐.',say:clue,hint,choices,answer:word,format:'clue'};
}

const minute=60_000,day=1440*minute;
const intervals=[10*minute,day,3*day,7*day,14*day,28*day,56*day];
const cap=n=>Math.min(4,Math.max(0,Math.round(n)));

function visited(profile,mode){
 return Object.keys(profile.review||{}).map(id=>cards.get(id)).filter(c=>c&&profile.review[c.id]&&(!mode||c.mode===mode));
}
function overdue(profile,now,mode){
 const rows=profile.review;
 return visited(profile,mode).filter(c=>rows[c.id].due<=now)
  .sort((a,b)=>rows[a.id].due-rows[b.id].due);
}

function selectCard(profile,mode,now){
 const due=overdue(profile,now,mode);
 if(due.length)return due[0];
 const rows=profile.review;
 const recent=visited(profile,mode).reverse().sort((a,b)=>rows[b.id].last-rows[a.id].last);
 const skill=profile.skills?.[mode];
 const placement=cap(Number.isFinite(skill)?skill:Number.isFinite(profile.level)?profile.level:0);
 // Three clean attempts allow one stretch level. Further increases require
 // independent answers on a later review, even in a long single sitting.
 let base=placement;
 while(base<4&&recent.filter(c=>c.level===base+1&&rows[c.id].stage>=2).length>=3)base++;
 const misses=recent.length>=2&&recent.slice(0,2).every(c=>rows[c.id].missed);
 const ready=recent.length>=3&&recent.slice(0,3).every(c=>c.level>=base&&!rows[c.id].missed);
 const level=cap(base+(misses?-1:ready?1:0));
 // Never unlock harder material simply by running out of beginner items.
 const fresh=banks[mode].filter(c=>c.level<=level&&!rows?.[c.id]);
 // A book is an opportunity to reuse a familiar word. Keep due reviews
 // first and do not exceed the learner's level just to match a story.
 if(mode==='vocab'&&profile.storyWords?.length){
  const related=fresh.filter(c=>profile.storyWords.includes(c.word));
  if(related.length)return related.sort((a,b)=>b.level-a.level)[0];
 }
 if(!fresh.length){
  // Voluntary extra practice must not advance the next due date.
  return recent.filter(c=>c.level<=level)
   .sort((a,b)=>rows[a.id].last-rows[b.id].last||rows[a.id].due-rows[b.id].due)[0];
 }
 const nearest=Math.min(...fresh.map(c=>Math.abs(c.level-level)));
 const pool=fresh.filter(c=>Math.abs(c.level-level)===nearest);
 const varied=pool.filter(c=>c.topic!==recent[0]?.topic);
 const candidates=varied.length?varied:pool;
 return candidates[(Math.floor(now/day)+recent.length*7)%candidates.length];
}

export function nextPractice(profile,mode,now=Date.now()){
 if(mode!=='vocab'&&mode!=='phonics')throw new RangeError('Unknown practice mode');
 return exercise(profile,selectCard(profile,mode,now),now);
}

// An explicit request spans both skills. Only completed exercises count,
// even if a book or conversation changed the learner's last word.
export function nextReview(profile,now=Date.now()){
 const entry=overdue(profile,now)[0]||
  visited(profile).reverse().sort((a,b)=>profile.review[b.id].last-profile.review[a.id].last)[0]||
  selectCard({level:0},'vocab',now);
 return exercise(profile,entry,now);
}

function exercise(profile,entry,now){
 const {id,mode,level,word,options}=entry;
 const {example,followUp}=words.get(word);
 const review=profile.review?.[id];
 // Deterministic for an unchanged exercise, rotating the correct position
 // with attempts. Reconnects should not reorder a child's active choices.
 const seed=Array.from(id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
 const index=Number.isInteger(review?.position)?(review.position+1)%3:
  (seed+Math.floor(now/day)+(review?.right||0)+(review?.wrong||0))%3;
 const choices=options.filter(choice=>choice!==word);
 if(seed%2)choices.reverse();
 choices.splice(index,0,word);
 const prompt=mode==='phonics'?soundPrompt(entry,choices):vocabPrompt(entry,choices,review);
 return {id,mode,level,word,example,followUp,...prompt};
}

const normal=t=>t.normalize('NFKC').toLowerCase().trim().replace(/[\uFE0F.!?,…。！？“”"’']/gu,'').replace(/\s+/g,' ');
const positions=[
 /^(?:1|하나|한|첫|일|one|first|1st)$/,
 /^(?:2|둘|두|이|two|second|2nd)$/,
 /^(?:3|셋|세|삼|three|third|3rd)$/
];
export function spokenPosition(input){
 const position=normal(String(input)).replace(/^(?:i choose |i pick |i think |its |it is |the answer is |정답은\s*|답은\s*)/,'')
  .replace(/^the /,'').replace(/^(?:option |choice |number |보기\s*)/,'')
  .replace(/ please$/,'').replace(/^(first|second|third|1st|2nd|3rd) (?:one|choice|option)$/,'$1')
  .replace(/\s*(?:번\s*째|번|째)?\s*(?:예요|이요|이에요|입니다|이야|요)?$/,'');
 return positions.findIndex(re=>re.test(position));
}
const KoreanNames={dog:['개','멍멍이'],cat:['야옹이'],fish:['생선'],egg:['계란'],sun:['태양'],sock:['양말 한 짝'],shoe:['운동화'],car:['차'],lamp:['램프','전구'],teddy:['곰돌이','곰인형'],drum:['드럼']};
const verbalTopics=new Set(['games','picnic','playground','library','motion','choices']);
const ending=/^(?:입니다|이에요|예요|이요|이야|야|요)?$/;
function pluralOf(word){
 if(['milk','rain','bread','cheese','fish','boots'].includes(word))return null;
 return {teddy:'teddies',bus:'buses',brush:'brushes'}[word]||word+'s';
}

export function scorePractice(item,input){
 const card=cards.get(item?.id);
 if(!card||typeof input!=='string'&&typeof input!=='number')return null;
 const t=normal(String(input));
 if(!t||t.length>150||safetyRisk(t))return null;
 if(normal(item.example)===t)return true;
 const explicit=item.choices.find(c=>normal(c)===t);
 if(explicit!==undefined)return explicit===item.answer;
 const index=spokenPosition(t);
 if(index>=0)return item.choices[index]===item.answer;
 let answer=t.replace(/^(?:i think |정답은\s*)/,'')
  .replace(/^(?:it is |its |is it |thats |that is |i choose |i see |i want |the answer is |i pick |i like )/,'')
  .replace(/^(?:a |an |the |some )/,'').replace(/ please$/,'');
 if(verbalTopics.has(card.topic))answer=answer.replace(/^(?:i can |we can |i will |lets |we should |can i |may i )/,'');
 if(card.topic==='feelings')answer=answer.replace(/^(?:i feel |i am |im |you are |youre |you feel )/,'');
 if(!answer)return null;
 for(const option of card.options){
  if(answer.startsWith(option)&&ending.test(answer.slice(option.length).trim())||
    card.mode==='vocab'&&card.level<=2&&pluralOf(option)===answer)return option===card.word;
  if(item.format==='listen'){
   // 고양이요 ends in 요. Stripping 이요 first would cut off part of the noun.
   const names=[words.get(option).meaning,...(KoreanNames[option]||[])];
   if(names.some(name=>answer.startsWith(name)&&ending.test(answer.slice(name.length).trim())))return option===card.word;
  }
 }
 // Don't turn ASR noise, negation, two guesses, or an unrelated turn into a miss.
 return null;
}

export function recordPractice(profile,item,success,now=Date.now()){
 if(typeof success!=='boolean'||!cards.has(item?.id))return profile;
 const old=profile.review?.[item.id]||{stage:0,right:0,wrong:0};
 const position=item.choices.indexOf(item.answer);
 if(success&&old.due>now){
  return {...profile,review:{...profile.review,[item.id]:{...old,position,last:now}}};
 }
 const stage=success?Math.min(intervals.length-1,old.stage+1):0;
 // A voluntary miss can bring a review closer, never postpone one that
 // was already scheduled within the next ten minutes.
 const due=Math.min(now+intervals[stage],old.due>now?old.due:Infinity);
 const row={stage,right:old.right+Number(success),wrong:old.wrong+Number(!success),
  last:now,due,position,missed:!success};
 return {...profile,review:{...profile.review,[item.id]:row}};
}

export function dueWords(profile,now=Date.now()){
 return [...new Set(overdue(profile,now).map(c=>c.word))];
}

export function dueMode(profile,now=Date.now()){
 return overdue(profile,now)[0]?.mode??null;
}

export function reviewSummary(profile,now=Date.now()){
 const seen=visited(profile);
 return {due:overdue(profile,now).length,mastered:seen.filter(c=>profile.review[c.id].stage>=3).length,total:seen.length};
}

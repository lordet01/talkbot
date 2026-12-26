// Server-side placement. Never serve the bank or the working state to a browser.
// Each prompt is original. A slash separates acceptable names of one choice.
import {safetyRisk} from './safety.js';
import {foreignScript} from './speech-gate.js';

const skills=['listening','vocab','phonics','speaking','reading'];
const total=skills.length*3;
const listen=(say,...options)=>({say,en:'Listen and choose.',ko:'잘 듣고 그림을 하나 골라 봐.',options});
const word=(picture,...options)=>({en:picture,ko:'그림과 어울리는 영어 낱말을 골라 봐.',say:'Which word fits the picture?',options,readOptions:true});
const sound=(say,ko,...options)=>({say,en:'Listen to the sounds.',ko,options});
const read=(passage,say,...options)=>({en:passage.endsWith('.')?passage+' '+say:passage,ko:'영어를 읽고 알맞은 그림을 골라 봐.',say,options});
const speak=(en,say,ko,samples,...targets)=>({en,say,ko,samples,targets,options:[]});
const same='첫소리가 같은 그림을 찾아 봐.';
const start='들은 낱말의 첫소리를 나타내는 글자를 찾아 봐.';
const end='들은 낱말과 끝소리가 어울리는 낱말을 찾아 봐.';

// The first option is the key in this private bank. A stable per-attempt
// permutation lets refresh/reconnect keep the order without storing any text.
const bank={
 listening:[
  [listen('Sun.','☀️/sun/해/태양','🌙/moon/달','☁️/cloud/구름'),
   listen('Ball.','⚽/ball/football/공/축구공','🚗/car/차/자동차','🎈/balloon/풍선')],
  [listen('Can you find the dog?','🐶/dog/puppy/강아지/개','🐱/cat/kitten/고양이','🐰/rabbit/bunny/토끼'),
   listen('Show me the banana.','🍌/banana/바나나','🍓/strawberry/딸기','🍇/grapes/포도')],
  [listen('I want the red apple.','🍎/red apple/빨간사과','🍏/green apple/초록사과','🍒/cherries/체리'),
   listen('Find the blue heart.','💙/blue heart/파란하트','💛/yellow heart/노란하트','🟦/blue square/파란네모')],
  [listen('Pack the pear and the milk together.','🍐🥛/pear and milk/배와우유','🍐💧/pear and water/배와물','🍊🥛/orange and milk/오렌지와우유'),
   listen('The bus comes first. The train comes next.','🚌🚂/bus then train/버스기차','🚂🚌/train then bus/기차버스','🚌🚗/bus then car/버스자동차')],
  [listen('I fed the fish. Before that, I fed the cat. Who ate earlier?','🐱/cat/고양이','🐟/fish/물고기','🐶/dog/강아지'),
   listen('I took off my hat before I put on my coat. What did I put on?','🧥/coat/jacket/코트','🧢/hat/cap/모자','👟/shoes/신발')]
 ],
 vocab:[
  [word('🐟','fish','car','hat'),word('🌙','moon','milk','hand')],
  [word('🥛','milk','water','juice'),word('🍞','bread','cake','rice')],
  [word('🪥','toothbrush','fork','comb'),word('🎒','backpack/school bag','basket','pocket')],
  [word('🧊','frozen','hot','empty'),word('🐌','slow','loud','fast')],
  [word('🥱','sleepy/tired','surprised','angry'),word('🪂','parachute','helicopter','suitcase')]
 ],
 phonics:[
  [sound('Cat. Which sounds like cat at the end?','끝소리가 어울리는 그림을 찾아 봐.','🧢/hat/모자','🦆/duck/오리','🐮/cow/소'),
   sound('Bee. Which sounds like bee at the end?','끝소리가 어울리는 그림을 찾아 봐.','🌳/tree/나무','🐶/dog/개','🐷/pig/돼지')],
  [sound('Milk. Which starts like milk?',same,'🌙/moon/달','🐟/fish/물고기','☀️/sun/해'),
   sound('Ball. Which starts like ball?',same,'🚌/bus/버스','🐱/cat/고양이','☀️/sun/해')],
  [sound('Sun. Which letter starts sun?',start,'s/ess/에스','m/em/엠','t/tee/티'),sound('Pig. Which letter starts pig?',start,'p/pee/피','b/bee/비','d/dee/디')],
  [sound('Ship. Which letters start ship?',start,'sh','ch','th'),sound('Chair. Which letters start chair?',start,'ch','sh','th')],
  [sound('Which word rhymes with night?',end,'light','lift','nice'),sound('Which word rhymes with train?',end,'rain','tree','ran')]
 ],
 speaking:[
  [speak('☀️','Say sun.','들리는 낱말을 따라 말해 봐.',
    [['Sun.','해.'],['I see the sun.','해가 보여.']],'sun'),
   speak('🐟','Say fish.','들리는 낱말을 따라 말해 봐.',
    [['Fish.','물고기.'],['I see a fish.','물고기가 보여.']],'fish')],
  [speak('🐱','What animal is this?','어떤 동물인지 영어로 말해 봐.',
    [['A cat.','고양이.'],["It's a cat.",'고양이야.']],'cat|cats|kitty|kitten|kittens|kitty cat'),
   speak('🐶','What animal is this?','어떤 동물인지 영어로 말해 봐.',
    [['A dog.','강아지.'],["It's a dog.",'강아지야.']],'dog|dogs|doggy|doggie|puppy|puppies|pup')],
  [speak('🔴 🚗','What is it? Tell me its colour, too.','색깔과 물건을 영어로 함께 말해 봐.',
    [['A red car.','빨간 자동차.'],["It's a red car.",'빨간 자동차야.']],'red','car|auto|automobile'),
   speak('🟢 🍏','What fruit is this? Tell me its colour, too.','색깔과 과일을 영어로 함께 말해 봐.',
    [['A green apple.','초록 사과.'],["It's a green apple.",'초록 사과야.']],'green','apple|apples')],
  [speak('🏃','What is this person doing?','무엇을 하는지 영어 한 문장으로 말해 봐.',
    [["They're running.",'달리고 있어.'],['That person is running.','저 사람이 달리고 있어.']],'running|jogging|racing|sprinting|going for a run|runs|jogs|run'),
   speak('🏊','What is this person doing?','무엇을 하는지 영어 한 문장으로 말해 봐.',
    [["They're swimming.",'수영하고 있어.'],['That person is swimming.','저 사람이 수영하고 있어.']],'swimming|going for a swim|swims|swim')],
  [speak('🥛 + 🍪','Ask me for both snacks in one sentence.','두 간식을 한 문장으로 부탁해 봐.',
    [['Milk and a cookie, please.','우유랑 쿠키 하나 주세요.'],['Can I have milk and a cookie?','우유랑 쿠키 하나 줄래요?']],'milk','cookie|cookies|biscuit|biscuits'),
   speak('🍌 + 🍞','Ask me for both snacks in one sentence.','두 간식을 한 문장으로 부탁해 봐.',
    [['A banana and bread, please.','바나나 하나랑 빵 주세요.'],['Can I have a banana and some bread?','바나나 하나랑 빵 좀 줄래요?']],'banana|bananas','bread|toast')]
 ],
 reading:[
  [read('cat','Which picture matches?','🐱/cat/고양이','🚗/car/차','🐶/dog/개'),
   read('bus','Which picture matches?','🚌/bus/버스','🚂/train/기차','🚲/bike/자전거')],
  [read('a red heart','Which picture matches?','❤️/red heart/빨간하트','💙/blue heart/파란하트','🔴/red circle/빨간동그라미'),
   read('a yellow star','Which picture matches?','⭐/yellow star/노란별','🟡/yellow circle/노란동그라미','💛/yellow heart/노란하트')],
  [read('I ride my bike.','What do I ride?','🚲/bike/bicycle/자전거','🛴/scooter/킥보드','🐴/horse/말'),
   read('I eat an egg.','What do I eat?','🥚/egg/달걀/계란','🍊/orange/오렌지','🍪/cookie/쿠키')],
  [read('I see a duck. It has a hat.','What does the duck have?','🧢/hat/cap/모자','🦆/duck/오리','👟/shoe/신발'),
   read('My dog sees a ball. The cat sees a bird.','What does the cat see?','🐦/bird/새','⚽/ball/공','🐶/dog/강아지')],
  [read('I leave my boots at home. It starts to rain. My socks get wet.','What should I have worn on my feet?','🥾/boots/shoes/장화','🧤/gloves/장갑','🧢/hat/모자'),
   read('Mia lends Ben a pencil. He gives it back after drawing a kite.','What does Mia get back?','✏️/pencil/연필','🪁/kite/연','🖍️/crayon/크레용')]
 ]
};

export function startPlacement({seed=Math.floor(Math.random()*0x100000000)}={}){
 return {seed:seed>>>0,trials:[]};
}
export function placementProgress(state){
 return {done:state.trials.length,total};
}

function nextLevel(rows){
 if(!rows.length)return 1;
 const unknown=r=>r.outcome==='unclear'||r.outcome==='skipped';
 if(rows.length===1)return unknown(rows[0])?1:rows[0].outcome==='correct'?3:0;
 const second=rows[1];
 if(second.level===1)return second.outcome==='correct'?2:0;
 if(unknown(second))return second.level;
 if(second.level===3)return second.outcome==='correct'?4:2;
 return second.outcome==='correct'?1:0;
}

// Deterministic ordering from a stored, non-personal random seed.
function task(state){
 const i=state.trials.length;
 if(i>=total)return null;
 const skill=skills[i%skills.length],rows=state.trials.filter(row=>row.skill===skill);
 const level=nextLevel(rows);
 let bits=state.seed^Math.imul(i%skills.length+1,0x9e3779b9);
 function draw(n){
  bits=Math.imul(bits^(bits>>>16),0x45d9f3b);
  bits=Math.imul(bits^(bits>>>16),0x45d9f3b);
  return Math.floor((bits>>>0)*n/0x100000000);
 }
 // Each recognition skill has three trials. Balance the answer positions
 // within that skill so tapping only one position cannot show mastery.
 const positions=[0,1,2];
 for(let j=2;j>0;j--){
  const k=draw(j+1);
  [positions[j],positions[k]]=[positions[k],positions[j]];
 }
 bits^=Math.imul(i+1,0x41c64e6d);
 let variant=draw(2);
 const prefix=skill+'-'+level+'-';
 if(rows.some(row=>row.id===prefix+variant))variant=1-variant;
 const entry=bank[skill][level][variant];
 const options=entry.options.map(item=>item.split('/'));
 const key=options[0]?.[0];
 if(options.length){
  const answer=options.shift();
  if(draw(2))options.reverse();
  options.splice(positions[rows.length],0,answer);
 }
 const choices=options.map(row=>row[0]);
 const names=entry.readOptions?choices:skill==='phonics'&&level<2?options.map(row=>row[1]):null;
 const say=names?entry.say+' '+names[0]+', '+names[1]+' or '+names[2]+'?':entry.say;
 return {view:{id:prefix+variant,skill,level,en:entry.en,ko:entry.ko,say,choices},key,options,targets:entry.targets,samples:entry.samples};
}

export function placementItem(state,{assisted=false}={}){
 const item=task(state);
 if(!item)return null;
 // Only a server-recorded hint unlocks model answers for this speaking item.
 if(assisted&&item.view.skill==='speaking')item.view.samples=item.samples.map(([en,ko])=>({en,ko}));
 return item.view;
}

// For server simulations only. Never include in an HTTP response.
export function placementExample(state){
 const item=task(state);
 if(!item)return null;
 if(item.key)return item.key;
 const [a,b]=item.targets.map(x=>x.split('|')[0]);
 return [a,a,a+' '+b,'She is '+a,a==='milk'?'Can I have some milk and a cookie, please?':'Can I have a banana and some bread, please?'][item.view.level];
}

const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[’']/gu,'').replace(/[.,!?，。！？…~\uFE0F]/gu,'').replace(/\s+/gu,' ').trim();
const abstain=/^(?:i (?:dont know|do not know|am not sure|cant tell)|not sure|pass|skip|모르겠(?:어|어요)?|몰라요?|모름|넘어가자|다음|패스|건너뛰기|잘 모르겠어)$/u;
const ordinal=[/^(?:1|one|first|첫|하나|일)$/u,/^(?:2|two|second|두|둘|이)$/u,/^(?:3|three|third|세|셋|삼)$/u];
function choose(item,answer){
 if(typeof answer==='number')return item.options[answer]?.[0];
 const a=normalize(answer);
 const index=ordinal.findIndex(re=>re.test(a.replace(/^(?:the |number |정답은 |제)/u,'').replace(/\s*(?:번|번째|번이야|번이요|번째요|번 그림|번째 그림| one)$/u,'')));
 if(index!==-1)return item.view.choices[index];
 const term=a.replace(/^(?:(?:i (?:pick|choose|want|see)|its|it is|the answer is|thats|this is) )?(?:a |an |the )?/u,'')
  .replace(/(?: please|이야|이요|요|야)$/u,'').replace(/\s/g,'');
 return item.options.find(row=>row.some(label=>normalize(label).replace(/\s/g,'')===term))?.[0];
}

function spoken(item,text){
 const level=item.view.level;
 const words=normalize(text);
 if(/\b(?:not|dont|no|never|cant|isnt|arent|or)\b|아니|말고|싫/u.test(words))return 'unclear';
 if(level===1&&/\b(?:cats?|kitty|kittens?)\b/u.test(words)&&/\b(?:dogs?|doggy|doggie|puppy|puppies|pup)\b/u.test(words))return 'unclear';
 const found=item.targets.map(pattern=>new RegExp('\\b(?:'+pattern+')\\b','u').test(words));
 // A free response outside this small rubric needs a fresh opportunity, not
 // a judgement about a child's intelligibility or ability to pronounce sounds.
 if(!found.some(Boolean))return 'unclear';
 if(!found.every(Boolean))return 'partial';
 if(level===3&&!/\b(?:i|im|he|hes|she|shes|they|theyre|you|we|were|kid|child|person|boy|girl|man|woman|swimmer|runner)\b/u.test(words))return 'partial';
 if(level===4){
  const request=/\b(?:please|want|need|give|bring|pass|(?:id|wed|would) like|(?:may|can|could) (?:i|we) (?:have|get))\b/u;
  if(!/\b(?:and|also|too|with)\b/u.test(words)||!request.test(words))return 'partial';
 }
 return 'correct';
}

function evaluate(item,answer,mode,meta){
 if(mode==='skip')return 'skipped';
 if(meta.unclear||meta.uncertain||meta.uncertainNumber)return 'unclear';
 if(typeof answer==='string'){
  if(!answer.trim()||answer.length>200||safetyRisk(answer)||foreignScript(answer))return 'unclear';
  if(abstain.test(normalize(answer)))return 'skipped';
 }else if(mode!=='choice'||!Number.isInteger(answer))return 'unclear';
 if(item.view.skill==='speaking'){
  if(mode==='choice')return 'unclear';
  return spoken(item,answer);
 }
 const selected=choose(item,answer);
 if(!selected)return 'unclear';
 return selected===item.key?'correct':'miss';
}

export function advancePlacement(state,answer,meta={}){
 const item=task(state);
 if(!item)return state;
 const {id,skill,level}=item.view;
 const mode=['voice','text','choice','skip'].includes(meta.mode)?meta.mode:'text';
 const result=evaluate(item,answer,mode,meta);
 const aided=meta.helped&&['correct','miss','partial'].includes(result);
 const trial={id,skill,level,mode,outcome:aided?'helped':result};
 if(aided)trial.aidedCorrect=result==='correct';
 return {seed:state.seed,trials:[...state.trials,trial]};
}

function summarize(rows){
 const count=type=>rows.filter(r=>r.outcome===type).length;
 const correct=rows.filter(r=>r.outcome==='correct');
 const scored=rows.filter(r=>['correct','miss','partial'].includes(r.outcome));
 const evidence={
  attempted:scored.length,independent:correct.length,helped:count('helped'),
  aidedCorrect:rows.filter(r=>r.aidedCorrect).length,
  skipped:count('skipped'),unclear:count('unclear'),partial:count('partial'),
  voice:scored.filter(r=>r.mode==='voice').length
 };
 // A single lucky picture match is insufficient for the advanced tracks.
 const demonstrated=Math.max(0,...correct.map(r=>r.level));
 const level=Math.min(demonstrated,correct.length<2?1:4);
 return {level,evidence};
}

export function placementResult(state){
 if(state.trials.length!==total)return null;
 const results={},evidence={};
 let observed=0,covered=0;
 for(const skill of skills){
  const summary=summarize(state.trials.filter(r=>r.skill===skill));
  results[skill]=summary.level;
  evidence[skill]=summary.evidence;
  observed+=summary.evidence.attempted;
  if(summary.evidence.attempted>=2)covered++;
 }
 const unassessed=skills.filter(s=>evidence[s].attempted===0);
 const core=['listening','speaking','vocab'];
 const usable=core.filter(s=>evidence[s].attempted);
 const score=usable.reduce((sum,s)=>sum+results[s],0)/Math.max(1,usable.length);
 const level=Math.min(Math.round(score),...usable.map(s=>results[s]+1),usable.length<3?2:4);
 const confidence=covered<3||usable.length<3?'low':
  covered===5&&observed>=13&&evidence.speaking.voice>=2?'high':'medium';
 const focus=unassessed.find(s=>core.includes(s))||[...core,'phonics','reading']
  .filter(s=>!unassessed.includes(s)).sort((a,b)=>results[a]-results[b])[0]||'listening';
 return {level,skills:results,confidence,evidence,focus,unassessed,provisional:confidence==='low'};
}

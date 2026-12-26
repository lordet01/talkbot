// The first few genuine turns double as a low-stakes conversation sample.
// These counters govern prompts only. They are not formal placement evidence.
export const observations=['quick','read','steady','supported','stuck','unknown'];
export function initialSupport(result){
 return {seen:result?3:0,level:Math.min(3,result?.skills?.speaking??0),streak:0,strain:0};
}
export function adjustSupport(state,signal){
 if(!observations.includes(signal))return state;
 let {seen,level,streak,strain}=state;
 if(signal==='unknown')return {...state,streak:0};
 seen=Math.min(3,seen+1);
 const ready=signal==='quick'||(level===0&&signal==='read');
 if(ready){
  strain=0;
  if(++streak>=3){level=Math.min(3,level+1);streak=0}
 }else{
  streak=0;
  if(signal==='supported'||signal==='stuck'){
   if(++strain>=2){level=Math.max(0,level-1);strain=0}
  }else strain=0;
 }
 return {seen,level,streak,strain};
}
const normalize=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z ]+/g,' ').replace(/\s+/g,' ').trim();
// Treat a new answer as evidence only when the *whole* phrase fits a
// familiar question. Other plausible answers still go to the conversation.
const fruit=/^(?:apples?|bananas?|pears?|strawberr(?:y|ies)|grapes?|cherr(?:y|ies)|peach(?:es)?|oranges?|mango(?:es)?|watermelons?)$/;
const food=/^(?:bread|cake|rice|sandwich(?:es)?|pizza|cheese|cookies?|crackers?|ice cream|noodles?|soup|carrots?)$/;
const drink=/^(?:water|milk|(?:apple |orange )?juice|tea|lemonade|smoothie)$/;
const animal=/^(?:cats?|dogs?|kittens?|pupp(?:y|ies)|rabbits?|bunn(?:y|ies)|birds?|dinosaurs?|lions?|tigers?|fish|horses?|bears?|penguins?)$/;
const colour=/^(?:red|orange|yellow|green|blue|purple|pink|white|black|brown|gr[ae]y)$/;
const place=/^(?:here|there|home|outside|inside|(?:by|under|behind|beside|near|on|at|in|next to) (?:the|my|a) (?:tree|bench|flowers|table|chair|sofa|bed|box|window|door|park|garden|beach|lake|sea))$/;
const preference=/^(?:(?:i (?:really )?(?:like|love|want|choose|prefer|would like)|id like|ill have|lets pick) )?(?:(?:a|an|the|some) )?(.+?)(?: please)?$/;
const polar=[
 [/^can you\b/,/^(?:yes )?i can$/],
 [/^can i\b/,/^(?:yes )?(?:you can|here you go)$/],
 [/^do you\b/,/^(?:yes )?i do$/],
 [/^did you\b/,/^(?:yes )?i did$/],
 [/^are you\b/,/^(?:yes )?i am$/],
 [/^is it\b/,/^(?:yes )?it is$/]
];
function fitsQuestion(q,a){
 if(q.includes(' or ')){
  // A related third option or a bare yes doesn't answer a choice.
  const alternatives=q.replace(/^(?:do you (?:like|prefer|want)|would you like|which one do you like) /,'').split(' or ');
  const item=preference.exec(a)?.[1];
  return !!item&&alternatives.some(x=>/^(?:an? |the |some )?[a-z]+$/.test(x)&&x.replace(/^(?:an?|the|some) /,'')===item);
 }
 if(/^(?:can|do|does|are|is|shall|would|could|will|have|did|want|ready)\b/.test(q)){
  return /^(?:(?:yes|yeah|yep)(?: of course| please| sure)?|of course|sure|(?:no|nope)(?: thanks| thank you)?)$/.test(a)||
   polar.some(([prompt,reply])=>prompt.test(q)&&reply.test(a));
 }
 if(/^how (?:are you|do you feel|are things|is it going)\b/.test(q))
  return /^(?:(?:i am|im|i feel|feeling) )?(?:(?:really|very|a little) )?(?:fine|good|great|happy|okay|excited|sleepy|hungry|wonderful)(?: thanks| thank you)?$/.test(a);
 if(/^where\b/.test(q)){
  if(/\bsit\b/.test(q))return place.test(a.replace(/^(?:lets|we can|i want to|id like to) sit /,'').replace(/ please$/,''));
  if(/\bgo\b/.test(q))return /^(?:(?:lets|we can|i want to|id like to) go )?(?:home|outside|inside|to the (?:park|zoo|beach|shop|playground|garden|lake))$/.test(a);
  return place.test(a.replace(/^(?:its|it is|they are|theyre) /,''));
 }
 if(/^who\b/.test(q))
  return /^(?:me|you|talky|(?:with )?(?:my )?(?:mum|dad|mom|mummy|daddy|family|friends?|brother|sister|teddy|grandma|grandpa))$/.test(a);
 if(!/^(?:what|which)\b/.test(q))return false;
 if(/^(?:what|which) (?:(?:is your )?favou?rite )?colou?rs?\b/.test(q)){
  const subject=q.match(/colou?r (is|are) (?:your|my|the|our) ([a-z]+)$/);
  const named=a.match(/^(?:my|the|your|our) ([a-z]+) (is|are) ([a-z]+)$/);
  if(named)return named[1]===subject?.[2]&&named[2]===subject[1]&&colour.test(named[3]);
  const frame=/\bcolou?r (?:is|are)\b/.test(q)?/^(?:its|it is|theyre|they are|mine is) /:/^(?:i like|i love|i want) /;
  return colour.test(a.replace(frame,'').replace(/ please$/,''));
 }
 const item=preference.exec(a)?.[1];
 if(!item)return false;
 // Keep similar prompts separate. 'What would you like to draw?' is
 // not a food prompt, and 'What does your pet like?' needs no animal.
 if(/^(?:what|which) (?:is your favou?rite |other |kind of )?fruits?\b/.test(q))return fruit.test(item);
 if(/^(?:what|which) (?:is your favou?rite |kind of )?(?:animal|pet)s?\b/.test(q))return animal.test(item);
 if(/^(?:what|which) (?:is your favou?rite |kind of )?drinks?\b/.test(q)||/\b(?:to|we) drink$/.test(q))return drink.test(item);
 if(/^(?:what|which) (?:is your favou?rite |kind of )?(?:foods?|snacks?)\b/.test(q)||/\b(?:(?:to|we) eat|for (?:lunch|dinner|breakfast))$/.test(q))
  return fruit.test(item)||food.test(item);
 return /^(?:what would you like|what do you want)$/.test(q)&&(fruit.test(item)||food.test(item)||drink.test(item));
}
export function evidence({question,examples,value,assisted,elapsed,spoken,hidden=false}){
 if(typeof value!=='string'||typeof question!=='string'||value.length>200)return 'unknown';
 const raw=value.trim();
 if(/^(?:몰라|모르겠어|어려워|도와\s*줘|i (?:don[’']?t|do not) know|help me)[.!? ]*$/i.test(raw))return 'stuck';
 if(/[가-힣]/u.test(raw))return 'supported';
 // Don't let normalisation silently discard a number or another language.
 if(/[^a-z\s’',.!?…-]/i.test(raw))return 'unknown';
 const a=normalize(raw),q=normalize(question.split(/[.!?…]+/).filter(s=>s.trim()).at(-1)||'')
  .replace(/^(what|who|where|how)s\b/,'$1 is');
 if(!a||!q)return 'unknown';
 const copy=Array.isArray(examples)&&examples.some(x=>typeof x?.en==='string'&&normalize(x.en)===a);
 if(!copy){
  if(raw.includes('?')||/\b(?:not|never|dont|cant|cannot|wont|isnt|didnt|hate|but|or)\b/.test(a))return 'unknown';
  if(!fitsQuestion(q,a))return 'unknown';
 }
 if(assisted)return 'supported';
 if(!spoken||!Number.isFinite(elapsed)||elapsed<0||elapsed>5000)return 'steady';
 return copy&&!hidden?'read':'quick';
}
export function difficulty(level){
 return [
  'Use two to five easy words and give a concrete either-or question. A one-word reply is enough.',
  'Use one short, familiar question about a thing or action. Accept a phrase.',
  'Ask one everyday what, who or where question, connected to the last reply. Encourage a short sentence.',
  'Have a natural conversation. Follow one detail with a why, how or what-next question when it fits. Up to eight words.'
 ][level];
}
// Preserve the meaning of a simple answer. Other ideas go to the conversation
// model instead of being forced down a scripted path.
export function picnicNext(question,value){
 const a=normalize(value);
 if(/\b(?:not|no|dont|never|or|but|hate|instead|cant)\b/.test(a)||value.includes('?'))return null;
 const q=normalize(question);
 if(q.endsWith('what would you like')){
  const nouns=[['apple','An apple!','사과구나!'],['strawberr(?:y|ies)','Strawberries!','딸기구나!'],['bananas?','A banana!','바나나구나!']];
  const match=nouns.find(([noun])=>new RegExp('^(?:(?:i want|i like|i love|i would like|id like) )?(?:(?:a|an|some) )?'+noun+'(?: please)?$').test(a));
  if(match)return {text:match[1]+' Where should we sit?',ko:match[2]+' 어디에 앉을까?'};
 }
 if(q.endsWith('where should we sit')){
  const hit=a.match(/^(?:(?:lets|we can|i want to) sit )?(under the tree|by the flowers|on the bench|here)(?: please)?$/);
  if(hit)return {text:'Lovely spot! Can I have a bite?',ko:'좋은 자리다! 나도 한입 먹어도 돼?'};
 }
 return null;
}

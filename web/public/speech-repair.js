import {vocabulary} from './landing.js';
import {safetyRisk,supportive} from './safety.js';

// Keep at most one short utterance's frame energies. Do not classify
// playback, trailing fragments of long speech or isolated cafe clicks.
export function shortSpeech(onWord){
 let decoder,inFlight=false;
 try{decoder=new Worker(new URL('./speech-decoder.js',import.meta.url),{type:'module'})}
 catch{return null}
 let rows=[],lead=[],active=0,quiet=0,epoch=0,overflow=false;
 function clear(){rows=[];lead=[];active=quiet=0;overflow=false}
 function reset(){clear();epoch++;inFlight=false}
 function close(){reset();decoder?.terminate();decoder=null}
 decoder.onerror=close;
 decoder.onmessage=({data})=>{if(epoch===data.epoch){inFlight=false;if(data.text)onWord(data)}};
 function frame(data,now){
  if(!decoder)return;
  if(!data.bands){reset();return}
  const near=data.active&&data.db>data.limit+1;
  const row={...data,t:now};
  if(!rows.length&&!near){
   lead.push(row);
   if(lead.length>8)lead.shift();
   return;
  }
  if(!rows.length){rows=lead;lead=[]}
  if(rows.length<160)rows.push(row);
  else overflow=true;
  if(near){
   quiet=0;
   // A brief clink must not invalidate the preceding worker result.
   if(++active===6){epoch++;inFlight=false}
  }
  else if(++quiet===16){
   if(!overflow&&active>=6){
    const end=rows[rows.length-quiet-1].t;
    inFlight=true;decoder.postMessage({rows:rows.slice(0,-8),start:rows[0].t,end,epoch});
   }
   clear();
  }
 }
 return {frame,close,reset,get waiting(){return inFlight||active>=6&&!overflow}};
}

const playSounds={'강아지':'멍멍','고양이':'야옹','공룡':'크아앙','기차':'칙칙폭폭','자동차':'부릉부릉','토끼':'깡충깡충'};
const matchesTopic=(sound,topic)=>playSounds[topic]===sound||topic==='기차'&&sound==='뿌뿌';

// Closed-set evidence is a second opinion, never a command or a graded
// answer. Prefer explicit corrections, refusals and any sensitive speech.
function checkMatch(hit){
 const other=hit.check;
 const key=s=>s.replace(/^(나는|나도|나|난) /,'').replace(/좋아해$/,'좋아');
 if(!other?.text||key(other.text)!==key(hit.text))return false;
 // When the first two hypotheses almost tie, insist on two matching
 // durations and a clear winner from the larger vocabulary.
 if(hit.cost<.165&&other.cost<.17&&other.margin>.007&&
    Math.abs(hit.ratio-other.ratio)<.035&&Math.abs(other.ratio-.92)<.06)return true;
 return hit.cost<.165&&hit.margin>.002&&
  other.cost<.16&&other.ratio>.78&&other.ratio<1.06&&
  (other.margin>.005||hit.margin>.004&&hit.cost<.125&&other.cost<.13);
}

// Some initial consonants disappear or move across a syllable boundary.
// Require support at two speaking rates and the same spoken vowels.
// Keep other words, comparisons and names.
function nearNoun(hit,noun,raw,uncertain){
 if(!hit.check?.text||vocabulary(raw)||/이름|친구|누나|동생|언니|누구|오빠|보다|대신|말고|더좋/.test(raw.replace(/\s/g,'')))return false;
 const expected=hit.text.split(' ').at(-2).slice(0,-1);

 const vowels=s=>[...s].map(x=>Math.floor((x.charCodeAt(0)-44032)%588/28)).join('/');
 // If a short noun lost its first consonant, require both acoustic
 // passes and the transcript to agree on the full vowel sequence.
 // Compare these confusable sounds directly against the spoken
 // noun, also when it is outside the lesson's dictionary. Reject a
 // near match to the literal noun before considering a local repair.
 const distance=hit.distances?.[noun];
 if(noun.length===2&&Number.isFinite(distance)&&noun!=='이차'&&
    !raw.includes(noun[0]+' ')&&vowels(expected)===vowels(noun)&&
    distance>=hit.cost-.018&&hit.margin>.035&&hit.cost<.18&&
    hit.ratio>.84&&hit.ratio<1.04&&hit.check.margin<.03&&
    (uncertain||hit.margin>.045))return true;
 if(/^(?:치타|기타|기사|비파|피파|이차|치마|피자|시차|모양|쿠키)$/.test(noun))return false;
 const aspirated=ch=>/[차-핗]/.test(ch);
 if(expected.length===2&&noun.length===2&&(uncertain||hit.margin>.055||/^[이아오우어]/.test(noun))&&
    !raw.includes(noun[0]+' ')&&noun[1]!==expected[1]&&aspirated(noun[1])&&aspirated(expected[1])&&
    hit.margin>(uncertain ? .03 : .035)&&hit.cost<(uncertain ? .2 : .18)&&hit.ratio>.84&&hit.ratio<1.04&&
    hit.check.margin<.015&&hit.check.cost<(uncertain ? .2 : .16)){
  const other=hit.check.text.split(' ').at(-2)?.slice(0,-1);
  return !!other&&vowels(other)===vowels(noun)&&vowels(noun)===vowels(expected);
 }
 if(expected.length<3||!checkMatch(hit)||hit.cost>.14||hit.margin<.006)return false;
 const heard=noun.length===expected.length+1?noun.replace(/^나/,''):noun;
 return vowels(heard)===vowels(expected)&&[...heard].some((s,i)=>s===expected[i]);
}

export function recoverWord(hit,raw,stage,topic,uncertain=false){
 if(!stage||!hit||safetyRisk(raw)||supportive(raw))return null;
 const {cost,margin,ratio}=hit;
 // A noisy voice can be far from every candidate yet still clearly
 // distinct from its nearest competitor at a comparable speaking rate.
 const separated=!!hit.check?.text&&margin>.045&&cost<.21&&ratio>.84&&ratio<1.04&&
  hit.check.cost>.16&&hit.check.margin<.02&&/ 좋아$/.test(hit.text);
 if(!((cost<.194||separated)&&ratio>.72&&ratio<1.12&&margin>.001))return null;
 const compact=raw.toLowerCase().replace(/[^가-힣a-z0-9]/gu,'');
 if(/\d|그만|멈춰|중지|싫|안할|안해|하지마|아니|이름|말고|대신|저장|프로필|계정|바꿔|도와|학교|주소|엄마|아빠|stop|no$|help|don't/.test(compact))return null;
 const text=hit.text.replace(/^안뇽/,'안녕').replace(/토끼야$/,'토키야');

 const opening=/^(?:안녕(?:하세요)?(?: (?:토키야|선생님))?|토키야|선생님)$/.test(text);
 const feeling=/^(?:(?:나도|나|나는|난) )?(?:부끄러워|쑥스러워|배고파)$/.test(text);
 const listen=/^(?:그냥 |지금 |나 )?듣고 싶어$/.test(text);
 const preference=/가 좋아(?:해)?$|이 좋아(?:해)?$/.test(text);
 const request=/ 영어로 (?:뭐야|뭐지|알려줘)$/.test(text);
 const sound=/^(멍멍|야옹|칙칙폭폭|부릉부릉|깡충깡충|크아앙|뿌뿌)$/.test(text);
 // With no transcript there is no way to veto a different intent later.
 // Reject ambiguous acoustic matches to greetings or animal sounds.
 if(!compact&&(opening&&margin<.012||sound&&cost>.11&&margin<.05))return null;
 if(sound&&/뭐|누구|언제|어디|해줘|오늘|할까|친구|안녕|왜|같이|싫|아파/.test(compact))return null;
 if(opening&&/나비|친구|누구|뭐|어디|왜|오늘/.test(compact))return null;
 // Even a noun outside the learning vocabulary can be a valid
 // preference. Do not substitute a known word in a complete sentence.
 const stated=preference&&compact.match(/^(?:나는|나도|난)?([가-힣]{2,})[이가는은](?:더)?[좋조]아(?:해)?(?:요)?$/);
 if(stated&&!text.split(' ').some(token=>token.slice(0,-1)===stated[1])&&
    !nearNoun(hit,stated[1],raw,uncertain))return null;
 if(preference&&/오늘|날씨|비가와|비가온|눈이와|눈이온|보다|말고|나비|피자|팽이|비행기|사과|바나나|친구|동생|얼마|요즘|음료|계산|사탕|나비야|커피|장난감|가격|주세요/.test(compact))return null;
 // A recognisable alternate, language request or correction always wins.
 if(/(?:먹고|자고|보고|읽고|가고)싶|싫어|무서워|하지마|잠깐|다른거|기다려|대신|nope|dont|거절/.test(compact))return null;
 if(!opening&&!feeling&&!listen&&!preference&&!request&&!sound)return null;
 if(!listen&&!preference&&!request&&margin<.004)return null;
 if(text.endsWith('배고파')&&(cost>.15||margin<.03))return null;
 if((opening||feeling||listen)&&cost>(margin>.02 ? .18 : .145))return null;
 if(listen&&hit.check&&hit.check.margin>.015&&hit.check.cost<.14&&
    !hit.check.text.includes('듣고'))return null;
 if(listen&&/영어|책|동화|소리|음악|게임/.test(compact))return null;
 if(listen&&stage==='chat'&&(cost>.131||margin<.01))return null;
 if(preference&&!/^(?:(?:나|난|나는|나도) )?(?:강아지|고양이|기차|공룡|토끼|자동차|그림책)[가이] 좋아(?:해)?$/.test(text))return null;
 if(preference&&ratio<.805)return null;
 // A guessed preference can steer a whole exchange. With no transcript
 // require both a consistent duration and separation from alternatives.
 // These short preferences have common near-homophones even across
 // two template banks. Require some transcript evidence or a very
 // close match. Never create a personal interest on an uncertain word.
 if(preference&&!compact&&hit.check&&/(?:기차가|공룡이|그림책이|토끼가) /.test(text)&&
    (!checkMatch(hit)||cost>.09))return null;
 if(preference&&!compact&&ratio<.85&&cost>=.135)return null;
 const confirmed=preference&&(checkMatch(hit)||(!compact||uncertain)&&separated);
 if(preference&&!compact&&!confirmed){
  const clear=cost<.135&&margin>.03;
  const durationMatch=ratio>=.90&&cost<=.16&&margin>=.012;
  if(margin<.006||ratio<(clear ? .82 : .85))return null;
  if(cost>.14&&margin<.035&&!durationMatch)return null;
 }
 if(request&&cost>.15&&margin<.025&&(!topic||!text.startsWith(topic)))return null;
 if(sound&&!['notice','justPlay','justSound','invite','role','babyRole'].includes(stage))return null;
 if(preference&&!confirmed&&(cost>.18&&margin<.033||cost>.14&&margin<.006||cost>.125&&margin<.004&&!topic&&!!compact))return null;
 if(request&&(ratio>1.04||margin<.009)&&(!topic||!text.startsWith(topic)))return null;
 if(sound&&topic&&!matchesTopic(text,topic))return null;
 if(!sound&&/^(?:멍멍|야옹|칙칙폭폭|부릉부릉|깡충깡충)$/.test(compact))return null;
 if(listen&&!['watch','easy','quiet','rest','start','returning','gesture','called','meet','chat'].includes(stage))return null;
 if(preference&&/싫|말고|못|안좋|좋지|아니|어디|왜|뭐|얼마|자막/.test(compact))return null;
 // Never invent a switch based on acoustic distance alone.
 if(request&&topic&&!text.startsWith(topic))return null;
 if(request&&/일본어|중국어|우리말|한국말|한국어|불어|스페인어|독일어/.test(compact))return null;
 if(!request&&/영어|우리말|한국어|그림책|뭐야|뭘|어디|할래|말해|아파/.test(compact))return null;
 if(!/^[가-힣 ]+$/.test(text)||compact.length>text.length+5)return null;
 // A brief acknowledgement and a sustained request to listen can
 // both yield one syllable. Require duration, phase and two readings.
 if(listen&&stage==='watch'&&/^(네|응)$/.test(compact)&&
    hit.end-hit.start>1400&&hit.cost<.12&&hit.margin>.006&&
    hit.check?.text===text&&hit.check.cost<.16&&hit.check.margin>0&&
    (hit.check.margin>.003||hit.cost<.10&&hit.margin>.008&&Math.abs(hit.ratio-hit.check.ratio)<.1))return text;
 if(/^(dog|cat|car|train|apple|banana|bunny|rabbit|yes|hi|hello|응|네)$/.test(compact))return null;
 return text;
}

// When the recognizer returns just an animal sound for a long utterance,
// require separate high-confidence acoustic evidence for the whole question.
export function soundFragment(hit,raw,stage,topic){
 return !!topic&&['invite','justSound'].includes(stage)&&
  hit.cost<.135&&hit.margin>.008&&hit.end-hit.start>=1450&&
  hit.text.startsWith(topic)&&hit.text.includes(' 영어로 ')&&
  matchesTopic(raw.replace(/[ ?!.,~]/g,''),topic);
}

// Only an unrecognised noun inside a translation question may borrow the
// current play subject. Do not apply to names, quiz answers or a new topic.
export function contextQuestion(raw,stage,topic,uncertain=false,hit){
 if(!['justSound','invite','justPlay','notice'].includes(stage)||!topic||
    /싫|그만|아니|이름|엄마|아빠|불러|도와|다른|말고|멈춰|대신/.test(raw)||safetyRisk(raw)||supportive(raw))return null;
 const words=raw.replace(/[ ?.!]/g,'');
 const q=words.match(/^([가-힣]+?)(?:는|은|이|가)?영어로(?:뭐야|뭐지|모야|알려줘)$/);
 if(!q||(!uncertain&&q[1]===topic))return null;
 if(q[1]!==topic&&(vocabulary(raw)||topic.length<3||q[1].length!==topic.length||q[1].slice(2)!==topic.slice(2)))return null;
 // Only allow a nasal onset in place of an elided nasal final.
 const initial=s=>Math.floor((s.charCodeAt(1)-44032)/588);
 if(q[1][1]!==topic[1]&&((topic.charCodeAt(0)-44032)%28!==21||initial(topic)!==11||initial(q[1])!==2))return null;
 const vowels=w=>[...w].map(k=>Math.floor((k.charCodeAt(0)-44032)%588/28)).join('/');
 if(vowels(q[1])!==vowels(topic)){
  // Different initial vowel needs independent near-match evidence,
  // including the same suffix and a nasal boundary. Never use this to
  // resolve an arbitrary name or a known word.
  if(!hit?.questions?.includes(topic)||q[1][1]===topic[1]||
     vowels(q[1].slice(1))!==vowels(topic.slice(1)))return null;
 }
 return topic+((topic.charCodeAt(topic.length-1)-44032)%28?'은':'는')+' 영어로 뭐야';
}

// When a low-confidence, isolated syllable was already rejected, allow
// only a matching play sound. A valid transcript or request takes priority.
export function playSound(hit,raw,stage,topic){
 if(!['notice','justPlay'].includes(stage)||!topic||!hit||hit.cost>=.14||hit.margin<=.04||
    hit.end-hit.start>1450||!/^([가-힣]{1,3}|[a-z]{1,5})[.!,? ]*$/i.test(raw)||
    /싫|아니|그만|멈|아파|엄마|아빠|도와|안해|잘가|바꿔|하지|지마|거절|안돼|안되|stop|no|help|bye/i.test(raw)||
    safetyRisk(raw)||supportive(raw))return null;
 const named=vocabulary(raw);
 if(named&&named[0]!==topic)return null;
 if(!matchesTopic(hit.text,topic))return null;
 return recoverWord(hit,'',stage,topic);
}

// A split greeting can leave only a vocative in the accepted fragment.
// Join it only to a near, high-confidence acoustic greeting, never to
// an action, rejection, number or extended utterance.
export function greetingFragment(hit,stage,raw,name){
 if(!['start','returning'].includes(stage)||!hit||hit.cost>=.125||hit.margin<.02||
    !/^안[녕뇽] (토키야|토끼야|선생님)$/.test(hit.text))return false;
 const compact=s=>s.toLowerCase().replace(/[ .,!?~]/g,'');
 const call=compact(name);
 return ['토키야','토끼야','토기야','선생님'].includes(call)&&
  /^(?:hi|hello|yes|안녕|안뇽|안녕하세요|네|응)?(?:선생님)?(?:토키야|토끼야|토기야|선생님)$/.test(compact(raw));
}

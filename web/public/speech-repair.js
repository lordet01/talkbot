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

// Closed-set evidence is a second opinion, never a command or a graded
// answer. Prefer explicit corrections, refusals and any sensitive speech.
export function recoverWord(hit,raw,stage,topic){
 if(!stage||!hit||safetyRisk(raw)||supportive(raw))return null;
 const {cost,margin,ratio}=hit;
 if(!(cost<.194&&ratio>.72&&ratio<1.12&&margin>.001))return null;
 const compact=raw.toLowerCase().replace(/[^가-힣a-z0-9]/gu,'');
 if(/\d|그만|멈춰|중지|싫|안할|안해|하지마|아니|이름|말고|대신|저장|프로필|계정|바꿔|도와|학교|주소|엄마|아빠|stop|no$|help|don't/.test(compact))return null;
 const text=hit.text.replace(/^안뇽/,'안녕').replace(/토끼야$/,'토키야');

 const opening=/^(?:안녕(?:하세요)?(?: (?:토키야|선생님))?|토키야|선생님)$/.test(text);
 const feeling=/^(?:(?:나도|나|나는|난) )?(?:부끄러워|쑥스러워|배고파)$/.test(text);
 const listen=/^(?:그냥 |지금 |나 )?듣고 싶어$/.test(text);
 const preference=/가 좋아(?:해)?$|이 좋아(?:해)?$/.test(text);
 const request=/ 영어로 (?:뭐야|뭐지|알려줘)$/.test(text);
 const sound=/^(멍멍|야옹|칙칙폭폭|부릉부릉|깡충깡충|크아앙|뿌뿌)$/.test(text);
 if(preference&&/얼마|요즘|음료|계산|사탕|나비야|커피|장난감|가격|주세요/.test(compact))return null;
 // A recognisable alternate, language request or correction always wins.
 if(/(?:먹고|자고|보고|읽고|가고)싶|싫어|무서워|하지마|잠깐|다른거|기다려|대신|nope|dont|거절/.test(compact))return null;
 if(!opening&&!feeling&&!listen&&!preference&&!request&&!sound)return null;
 if(!listen&&!preference&&!request&&margin<.004)return null;
 if(text.endsWith('배고파')&&(cost>.15||margin<.03))return null;
 if((opening||feeling||listen)&&cost>(margin>.02 ? .18 : .145))return null;
 if(listen&&/영어|책|동화|소리|음악|게임/.test(compact))return null;
 if(listen&&stage==='chat'&&(cost>.131||margin<.01))return null;
 if(preference&&!/^(?:(?:나|난|나는|나도) )?(?:강아지|고양이|기차|공룡|토끼|자동차|그림책)[가이] 좋아(?:해)?$/.test(text))return null;
 if(preference&&ratio<.805)return null;
 if(request&&cost>.15&&margin<.025&&(!topic||!text.startsWith(topic)))return null;
 if(sound&&!['notice','justPlay','justSound','invite','role','babyRole'].includes(stage))return null;
 if(preference&&(cost>.18&&margin<.033||cost>.14&&margin<.006||cost>.125&&margin<.004&&!topic&&!!compact))return null;
 if(request&&(ratio>1.04||margin<.009)&&(!topic||!text.startsWith(topic)))return null;
 if(sound&&topic){
  const animal={'강아지':'멍멍','고양이':'야옹','공룡':'크아앙','기차':'칙칙폭폭','자동차':'부릉부릉','토끼':'깡충깡충'};
  if(animal[topic]!==text&&!(topic==='기차'&&text==='뿌뿌'))return null;
 }
 if(!sound&&/^(?:멍멍|야옹|칙칙폭폭|부릉부릉|깡충깡충)$/.test(compact))return null;
 if(listen&&!['watch','easy','quiet','rest','start','returning','gesture','called','meet','chat'].includes(stage))return null;
 if(preference&&/싫|말고|못|안좋|좋지|아니|어디|왜|뭐|얼마|자막/.test(compact))return null;
 if(!request&&/영어|우리말|한국어|그림책|뭐야|뭘|어디|할래|말해|아파/.test(compact))return null;
 if(!/^[가-힣 ]+$/.test(text)||compact.length>text.length+5)return null;
 if(/^(dog|cat|car|train|apple|banana|bunny|rabbit|yes|hi|hello|응|네)$/.test(compact))return null;
 return text;
}

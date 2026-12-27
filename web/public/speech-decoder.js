export function features(rows){
 const peak=Math.max(...rows.map(r=>r.db));
 // Ignore a lone cup click at either edge. Keep one neighbouring frame
 // for the quiet consonant before and after the vowel.
 const useful=r=>r.db>Math.max(peak-14,r.limit-.5);
 let start=rows.findIndex((r,i)=>useful(r)&&rows.slice(i+1,i+4).some(useful)),end=rows.length;
 if(start<0)return [];
 while(end>start+2&&(!useful(rows[end-1])||!rows.slice(Math.max(start,end-4),end-1).some(useful)))end--;
 start=Math.max(0,start-1);end=Math.min(rows.length,end+1);
 const vecs=[];
 for(let i=start;i<end;i++){
  const vec=new Float32Array(19);
  let avg=0;
  for(let b=0;b<18;b++){
   const s=rows[i].bands[b]+(.4*(rows[i+1]?.bands[b]||0)+.4*(rows[i-1]?.bands[b]||0));
   vec[b]=Math.log(s+10**(peak/10)*.021);
   avg+=vec[b]/18;
  }
  let norm=0;
  for(let b=0;b<18;b++)norm+=(vec[b]-=avg)**2;
  norm=Math.sqrt(norm+1);
  for(let b=0;b<18;b++)vec[b]/=norm;
  vec[18]=Math.max(-.7,(rows[i].db-peak)/25);
  vecs.push(vec);
 }
 return vecs;
}
export function distance(a,b){
 let sum=0;
 for(let i=0;i<19;i++){const d=a[i]-b[i];sum+=d*d}
 return sum;
}
// Competing weather, food and comparative phrases can veto an
// acoustic preference. The dialogue allow-list never emits these.
const alternatives=['나비가','사과가','토끼가','기차가','강아지가','고양이가'];
const blockers=[
 [['오늘','지금',''],['비가','눈이'],['와','온다']],
 [['기차','강아지','나비','토끼'],['보다'],alternatives,['좋아']],
 ...alternatives.map(noun=>[[noun],[noun],['좋아']])
];
export const families=[
 ...blockers,
 [['','나','나는','난','나도'],['부끄러워','무서워','배고파','피곤해','쑥스러워','슬퍼','행복해','심심해','졸려','신나','배불러','더워','아파','재밌어']],
 [['','나','지금','그냥'],['듣고 싶어','먹고 싶어','자고 싶어','가고 싶어','보고 싶어','읽고 싶어','하고 싶어','놀고 싶어','알고 싶어','갖고 싶어','말하고 싶어','사고 싶어']],
 [['','안녕','안뇽','안녕하세요'],['토키야','토끼야','선생님','친구야']],
 [['','나는','난','나도','나'],['강아지가','고양이가','공룡이','기차가','사과가','자동차가','비행기가','바다가','그림책이','나비가','오리가','딸기가','토끼가'],['좋아','싫어','좋아해']],
 [['강아지는','고양이는','공룡은','기차는','사과는','자동차는','비행기는','바다는','나비는','오리는','딸기는','토끼는'],['영어로 뭐야','영어로 뭐지','영어로 알려줘','한국말로 뭐야']],
 [['멍멍','야옹','음매','꽥꽥','꼬끼오','칙칙폭폭','부릉부릉','크아앙','깡충깡충','뿌뿌','안녕','반가워','잘가','그만','싫어','아니야','뭐해','놀자','맞아','할래','해줘','안녕하세요']]
];
export function decode(input,bank,patterns=families){
 const words=new Map(),n=input.length;
 for(const [word,frames]of Object.entries(bank)){
  const d=frames.map(f=>{
   const scores=new Float32Array(n);
   for(let j=0;j<n;j++)scores[j]=distance(input[j],f);
   return scores;
  });
  words.set(word,d);
 }
 const out=[];
 for(const family of patterns){
  const walk=(depth,list,prev,count)=>{
   if(depth===family.length){
    if(count<n*.62||count>n*1.6)return;
    const text=list.filter(Boolean).join(' '),cost=prev[n]/n+.65*(count/n-.91)**2;
    out.push([text,cost,count]);
    return;
   }
   for(const word of family[depth]){
    if(!word){walk(depth+1,list,prev,count);continue}
    const d=words.get(word);
    if(!d||count+d.length>n*1.35||depth===family.length-1&&count+d.length<n*.65)continue;
    let a=prev.slice(),b=new Float32Array(n+1);
    for(const row of d){
     b[0]=100;
     for(let j=1;j<=n;j++){
      b[j]=row[j-1]+Math.min(a[j-1],a[j]+.035,b[j-1]+.035);
     }
     [a,b]=[b,a];
    }
    walk(depth+1,list.concat(word),a,count+d.length);
   }
  };
  const scores=new Float32Array(n+1).fill(100);scores[0]=0;
  walk(0,[],scores,0);
 }
 return out.sort((a,b)=>a[1]-b[1]);
}

// Quantised, speaker-independent search over units, not a list of utterances.
// Decode in a separate worker so a slow tablet never stalls audio playback.
import {prototypes,checks,near} from './speech-lexicon.js';
function unpack(s){
 const bytes=atob(s),out=[];
 for(let i=0;i<bytes.length;i+=19){
  const v=new Float32Array(19);
  for(let j=0;j<19;j++)v[j]=(bytes.charCodeAt(i+j)-127)/120;
  out.push(v);
 }
 return out;
}
// Alternate speaking pace and a wider set of competing words. This
// pass can corroborate a local word, never supply an utterance alone.
let models,checksAtPace,nearBanks;
const closeNouns=[
 [['','나','나는','난'],['기차가','기타가','치타가','기사가','비파가','피파가','리파가','이 차가','이차가','피자가','김밥이','치마가','시계가','치즈가','공룡이','모양이','이 책이','그림책이','음악이','버스가','사자가','쿠키가','토끼가'],['좋아','좋아해','싫어']],
 [['비파를'],['연주할래']]
];
const likes=[
 [['','나','나는','나도','난'],['강아지가','고양이가','기차가','토끼가','자동차가','공룡이','그림책이','비행기가','딸기가','바다가','사과가','나비가','오리가',
   '피자가','쿠키가','사자가','바나나가','아기가','버스가','기사가','오빠가','친구가','아빠가','케이크가','기린이','나무가','이사가','치즈가','편지가','로봇이','닌자가','치마가','코끼리가','토마토가','엄마가','아이스크림이','과자가'],['좋아','싫어','좋아해']],
 ...blockers
];
const wishes=[[['','그냥','나','지금'],['듣고','보고','하고','가고','놀고','먹고','타고','자고','읽고','쉬고','알고','마시고'],['싶어','싶어요']]];
function comparePace(input,first){
 const intent=/ 좋아/.test(first.text)?likes:first.text.endsWith('듣고 싶어')?wishes:null;
 if(!intent||first.cost>.21)return;
 checksAtPace??=checks.map(bank=>Object.fromEntries(Object.entries(bank).map(([k,b])=>[k,unpack(b)])));
 const all=checksAtPace.flatMap(bank=>decode(input,bank,intent)).sort((a,b)=>a[1]-b[1]);
 if(!all.length)return;
 const [text,cost,count]=all[0],key=canonical(text);
 const rival=all.find(([alt])=>canonical(alt)!==key);
 first.check={text,cost,margin:(rival?.[1]??cost)-cost,ratio:count/input.length};
 if(/기차가 |공룡이 |그림책이 |토끼가 /.test(first.text)){
  nearBanks??=near.map(bank=>Object.fromEntries(Object.entries(bank).map(([k,b])=>[k,unpack(b)])));
  const list=nearBanks.flatMap(bank=>decode(input,bank,closeNouns)).sort((a,b)=>a[1]-b[1]);
  const evidence=Object.create(null);
  for(const [label,dist] of list){
   const n=canonical(label).split(' ').at(-2).slice(0,-1);
   evidence[n]??=dist;
  }
  first.distances=evidence;
 }
}

const canonical=text=>text.replace(/^(나는|나도|나|난) /,'').replace(/안뇽|안녕하세요/,'안녕')
 .replace(/토끼야$/,'토키야').replace(/좋아해$/,'좋아').replace(/영어로 (뭐지|알려줘)$/,'영어로 뭐야');
export function bestMatch(input){
 if(input.length<14||input.length>128)return null;
 models??=prototypes.map(bank=>Object.fromEntries(Object.entries(bank).map(([k,b])=>[k,unpack(b)])));
 const all=models.flatMap(bank=>decode(input,bank)).sort((a,b)=>a[1]-b[1]);
 if(!all.length)return null;
 const [text,cost,count]=all[0],key=canonical(text);
 const rival=all.find(([t])=>canonical(t)!==key);
 // Fast speakers compress an entire noun and particle into a few
 // frames. Keep close alternatives for a translation question only.
 // No topic or guessed answer is given to the acoustic search.
 const questions=[];
 if(text.includes(' 영어로 ')&&cost<.25){
  const scores=new Map();
  for(const [label,score,frames]of all){
   if(!label.includes(' 영어로 '))continue;
   const noun=label.split(' ')[0].slice(0,-1);
   const ratio=frames/input.length;
   const adjusted=score-.65*(ratio-.91)**2+.65*Math.max(0,ratio-1.15)**2;
   scores.set(noun,Math.min(scores.get(noun)??Infinity,adjusted));
  }
  const best=Math.min(...scores.values());
  for(const [noun,score] of [...scores].sort((a,b)=>a[1]-b[1])){
   if(questions.length===3||score>best+.028||score>.235)break;
   questions.push(noun);
  }
 }
 return {text,cost,ratio:count/input.length,margin:(rival?.[1]??cost)-cost,questions};
}
// A small, fast voice may shift energy to higher bands while compressing
// the vowels in time. Try a second feature scale only on uncertain matches.
// Never retime the actual audio or change what goes to the server.
import {bandCentres} from './speech-bands.js';
const scale=1.16;
const shifts=bandCentres.map(centre=>{
 const freq=centre*scale;
 const next=bandCentres.findIndex(v=>v>=freq);
 if(next<1)return [bandCentres.length-1,0];
 const prev=next-1;
 return [prev,(freq-bandCentres[prev])/(bandCentres[next]-bandCentres[prev])];
});
export function recognize(rows){
 const vectors=features(rows);
 const first=bestMatch(vectors);
 if(first)comparePace(vectors,first);
 if(!first||first.cost<.18||vectors.length<28||vectors.length>108)return first;
 const remapped=rows.map(r=>({...r,bands:shifts.map(([i,w])=>
  r.bands[i]*(1-w)+(r.bands[i+1]||0)*w)}));
 const slowed=Array.from({length:Math.round(remapped.length*scale)},
  (_,i)=>remapped[Math.min(remapped.length-1,Math.floor(i/scale))]);
 const other=bestMatch(features(slowed));
 if(!other||other.cost>=.15||other.cost>first.cost-.055||other.margin<.008)return first;
 // Never turn a negative or unrelated word into a positive preference.
 if(!/^(안녕|안뇽)|부끄러워$|듣고 싶어$| 영어로 (뭐야|뭐지|알려줘)$/.test(other.text))return first;
 return other;
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=({data:{rows,start,end,epoch}})=>{
  const hit=recognize(rows);
  self.postMessage({...hit,start,end,epoch});
 };
}

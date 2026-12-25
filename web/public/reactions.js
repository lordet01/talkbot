import {safetyRisk} from './safety.js';

// Use confirmed text and workbook results only. No recording, emotion inference
// from the child's voice, or extra model request is needed for a reaction.
const sensitive=/슬프|슬퍼|속상|울었|울고|아프|아파|다쳤|무섭|무서|걱정|싫어|미안|화났|괴롭|죽었|잃어|좋아하지\s*않|안\s*좋아|기쁘지\s*않|재미없|안\s*(좋|웃|신나|기뻐)|좋지\s*않|\b(?:sad|hurt|sick|scared|afraid|worried|angry|crying|lost|sorry|died|unhappy|don['’]t like|didn['’]t like|not (?:happy|funny|good))\b|悲し|怖い|痛い|心配|寂し|つらい|嫌い|楽しくない|伤心|难过|害怕|生气|不喜欢|不开心|不好|受伤|担心/iu;
const amazed=/우와|와아|깜짝|놀라|놀랐|대박|세상에|어머|믿기지|신기|상상해|마법|발견했|갑자기|날아다니|\b(?:wow|whoa|surprise[ds]?|incredible|amazing|unbelievable|guess what|magic|suddenly)\b|びっくり|すごい|まさか|わあ|魔法|哇|惊喜|厉害|没想到|竟然|神奇/iu;
const happy=/기쁘|기뻐|즐겁|즐거|행복|신나|신났|웃겨|웃긴|재밌|재미있|하하|헤헤|히히|[ㅋㅎ]{2}|고마워|사랑해|좋아|해냈|성공했|최고|잘했|멋지|축하|생일|웃어|\b(?:happy|yay|funny|fun|haha|great|excellent|love|thanks|thank you|well done|you did it|smile|birthday)\b|うれし|嬉し|楽しい|やった|おもしろ|ありがとう|大好き|笑って|开心|高兴|哈哈|谢谢|好棒|喜欢|真棒|生日|[😄😆😂🥳]/iu;
const agree=/^(?:응(?=$|[\s.!?,])|네(?=$|[\s.!?,])|그래(?=$|[\s.!?,])|맞아|알겠|끄덕|그렇구나|아하|좋구나|yes\b|sure\b|right\b|ok(?:ay)?\b|i see\b|うん|はい|そうだ|なるほど|对|好呀|好的|嗯)/iu;
export function cueFor(user='',reply='',action=''){
 const u=user.normalize('NFKC').trim(),a=reply.normalize('NFKC').trim();
 if(action==='safety'||safetyRisk(u)||sensitive.test(u)||sensitive.test(a))return 'care';
 if(/화나|울고\s*싶|기분이?\s*나빠|(?:신나|행복하|즐겁|웃기|재밌|재미있)지\s*않|\b(?:not excited|no fun|don't smile|do not like)\b|嬉しくない|不高兴/iu.test(u))return 'care';
 if(action==='won'||action==='translate')return 'joy';
 if(['hint','retry','show','calculation'].includes(action))return 'gentle';
 if(action==='start')return 'curious';
 if(action==='skip')return 'nod';
 if(amazed.test(u))return 'surprise';
 if(happy.test(u))return 'joy';
 if(agree.test(u))return 'nod';
 if(['repeat','fallback'].includes(action))return 'gentle';
 if(amazed.test(a))return 'surprise';
 if(happy.test(a))return 'joy';
 if(agree.test(a))return 'nod';
 if(/[?？]$|왜|뭐야|어떻게|궁금/.test(u))return 'curious';
 // Simple acknowledgements for longer statements. A question or a number
 // alone must not be treated as a correct answer.
 return u.length>=7&&!/^\d/.test(u)?'nod':'';
}

const unit=n=>Math.min(1,Math.max(0,n));
function smooth(t){
 const k=unit(t);
 return k*k*(3-2*k);
}
const pulse=(t,start,peak,end)=>smooth((t-start)/(peak-start))*smooth((end-t)/(end-peak));
const duration={joy:1820,surprise:1600,care:1830,curious:1410,gentle:1210,nod:1060,listen:15000};
export const neutral=()=>({pitch:0,roll:0,lean:0,smile:0,wow:0,brow:0,squint:0});
export function poseAt(cue,ms,side=1){
 const p=neutral();
 if(!duration[cue]||ms<=0||ms>=duration[cue])return p;
 const beat=(a,b,c)=>pulse(ms,a,b,c);
 switch(cue){
  case 'listen':{
   const inPose=smooth(ms/430)*smooth((15000-ms)/500);
   p.roll=side*inPose*(.083+.009*Math.sin(ms/640));
   p.lean=inPose*.042;
   p.pitch=-.025*inPose+.058*beat(1100,1400,1810)+.048*beat(3910,4160,4540);
   p.brow=inPose*.42;
   break;
  }
  case 'nod':
   p.pitch=-.023*beat(0,95,185)+.121*beat(100,324,595)+.054*beat(535,700,955);
   p.lean=.015*beat(40,390,940);
   p.squint=.26*beat(120,310,520);
   break;
  case 'joy':
   p.smile=smooth(ms/210)*smooth((1780-ms)/600);
   p.pitch=-.072*beat(0,224,500)+.072*beat(415,580,792)+.04*beat(814,965,1220);
   p.roll=side*.035*beat(50,510,1430);
   p.squint=Math.min(1,1.19*beat(75,310,720))+.27*beat(785,955,1250);
   p.lean=.019*beat(240,686,1590);
   break;
  case 'surprise':
   p.wow=smooth(ms/146)*smooth((1520-ms)/760);
   p.pitch=-.107*beat(0,200,642)+.036*beat(627,830,1220);
   p.lean=-.039*beat(0,235,1050);
   p.brow=p.wow;
   p.roll=side*.037*beat(355,770,1480);
   break;
  case 'curious':
  case 'care':
  case 'gentle':{
   const v=beat(0,380,duration[cue]);
   p.roll=side*v*(cue==='curious' ? .07:.047);
   p.lean=v*.024;
   p.pitch=v*(cue==='care' ? .04:-.016);
   p.brow=cue==='care'?-.32*v:.35*v;
   break;
  }
 }
 return p;
}

// Ease from the pose actually on screen, including a mid-sentence interruption.
export function choreography(){
 let cue='',start=-Infinity,from=neutral(),side=1;
 function at(now){
  const t=now-start;
  const target=poseAt(cue,t,side);
  const weight=1-smooth(t/270);
  if(weight>0)for(const key in target){
   if(from[key])target[key]+=(from[key]-target[key])*weight;
  }
  return target;
 }
 function set(next,now,direction=1){
  if(next===cue&&now-start<(cue==='listen'?15000:700))return;
  from=at(now);start=now;cue=next;side=direction;
 }
 return {set,at,get cue(){return cue},active:now=>now-start<(duration[cue]||310),
  reset(){cue='';start=-Infinity;from=neutral()}};
}

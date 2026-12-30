// Offline acceptance tests. A "free" verdict checks routing, never the
// quality of a generated reply. Write only these synthetic transcripts.
import {begin,turn,view} from '../lesson.mjs';
import {sceneOf} from '../public/play-context.js';

const train='오늘은 뭘 할까',bus='공룡 버스 놀이 하자',dog='강아지가 좋아';
const rows=[
 // Take my turn vs end the activity.
 [train,'whistle','pause',
 '아니 내가 칙칙 할래|아니 안 할래','내가 할게|난 안 할게','나는 기관사야|기관사 하기 싫어','내가 먼저 할래|나 지금 안 할래',
 '아냐 내가 먼저야|아냐 지금은 싫어','칙칙은 내가 할게|칙칙은 안 할래','내가 칙칙 소리 낼래|나 소리 내기 싫어','아니 내가 할 거야|아니 나 안 할 거야',
 '내가 먼저 할게|하지 마','내가 칙칙 하고 싶어|기차 안 하고 싶어'],
 [train,'whistle','engine',
 '내가 칙칙 할래|내가 폭폭 할래','나는 칙칙이야|나는 폭폭이야','내가 먼저 칙칙 할게|내가 먼저 폭폭 할게','아니 나는 칙칙 낼래|아니 나는 폭폭 낼래',
 '난 칙칙 소리를 낼게|난 폭폭 소리를 낼게','내가 칙칙 너가 폭폭|내가 폭폭 너가 칙칙','나는 칙칙이고 토키는 폭폭이야|나는 폭폭이고 토키는 칙칙이야',
 '폭폭 말고 내가 칙칙 할래|칙칙 말고 내가 폭폭 할래','아냐 난 칙칙 할 거야|아냐 난 폭폭 할 거야','토키야 내가 치치 할래|토키야 내가 폭폭 할래'],
 [bus,'driver','dino',
 '내가 기사야|공룡이 기사야','내가 운전할래|공룡이 운전할래','내가 운전할게|공룡이 운전할게','나는 버스 기사야|공룡은 버스 기사야',
 '나는 운전기사야|나는 손님이야','내가 기사님이야|공룡이 기사님이야','내가 운전하는 거야|공룡이 운전하는 거야',
 '아니 내가 기사야|아니 공룡이 기사야','내가 할래|아기 공룡이 운전할 거야','토키는 손님이야|내가 손님 할래'],
 [bus,'act-narrow','act-open',
 '공룡이 너무 커서 못 타|공룡 문 열어','버스가 너무 작아|지붕 열었어','문이 너무 좁아|문 열었어','근데 얘 못 타 너무 커|내가 지붕 열래',
 '안 들어가|지붕 열어','못 타|열자','문에 걸렸어|문을 열어','아기 공룡이 안 들어가|내가 열었어',
 '공룡이 버스에 못 타|내가 문을 열게','공룡이 너무 커|지붕을 열면 돼'],
 [bus,'move','halt',
 '가자|멈춰','출발|정지','출발해|버스 멈춰','다시 출발|버스 스톱','부릉부릉|스탑',
 'go|스톱','고고|멈춰','고|정지','토키야 가자|토키야 스톱','그럼 출발|그럼 멈춰'],
 [train,'play','free',
 '기차가 좋아|엄마가 기차 좋아해','기차 타자|아빠가 기차에서 잠들었어','공룡|아빠랑 공룡 보러 갔어','나 기차 좋아해|외할아버지도 기차가 좋아',
 '야옹|고양이가 내 모자를 가져갔어','토끼가 좋아|동생이 토끼 좋아해','강아지|강아지가 물을 안 먹어',
 '소방차|소방차가 내 앞에 섰어','자동차 좋아|자동차가 안 움직여','같이 기차 타자|기차에서 신발을 잃어버렸어'],
 [dog,'puppy','free',
 '토키가 강아지 해|우리 집 강아지가 잠들었어','너는 강아지야|우리 친구 강아지야','네가 강아지 해줘|강아지가 밥을 안 먹어',
 '강아지 그림책 놀이 하자|강아지가 사라졌어','토키는 강아지야|강아지가 내 기차를 물었어','토키가 강아지 역할 해|토키야 강아지가 너무 조용해',
 '너가 강아지 해|엄마가 강아지를 키워','우리 강아지 그림책 보자|내가 키우는 강아지야','선생님이 강아지 해줘|강아지가 짖지 않아','넌 강아지 해|강아지가 싫어하는 건 물이야'],
 [train,'red','blue',
 '아니 빨간 거|아니 파란 거','난 빨간 기차|난 파란 기차','빨강으로 할래|파랑으로 할래','빨간색으로 바꿔줘|파란색으로 바꿔줘',
 '빨간색이야|파란색이야','아니 빨간색 거|아니 파란색 거','파란 거 말고 빨간 거|빨간 거 말고 파란 거',
 'I want a red train|I want a blue train','I would like the red train|I would like the blue train','난 빨간 기차가 좋아|난 파란 기차가 좋아'],
 [train,'help','participate',
 '몰라|응','나 폭폭 못 해|폭폭','칙칙 어려워|칙칙','잘 모르겠어|했어','나 몰랑|나도 했어',
 '나는 칙칙이 어렵단 말이야|다 했어','너부터 해|기차 소리','부끄러워|칙칙폭폭','폭폭 할 줄 몰라|뿌뿌','나 모르게써|해봤어'],
 [train,'pause','switch',
 '아니 그만할래|아니 공룡이 좋아','지금은 싫어|다른 거 하자','그냥 옆에 있어 줘|공룡 버스 하자','기다려|기차 말고 소방차',
 '쉬었다 할래|나는 강아지가 좋아','그냥 얘기하자|고양이 놀이 하자','놀이 안 하고 얘기만 할래|소방차로 할래',
 '엄마랑 얘기할래 잠깐만|기차 말고 공룡이 운전할래','하지 마|아니 고양이 할래','이제 좀 쉴래|아니 나는 강아지 할래']
];
const match=(kind,{stage,topic,text,free,action})=>{
 const scene=sceneOf({stage,topic});
 switch(kind){
  case 'free':return free;
  case 'pause':return !free&&!scene&&(['rest','quiet','dislike'].includes(stage)||['decline','chatOnly','beside','mumWait','quiet'].includes(topic));
  case 'play':return !free&&(['notice','role','invite','trainPlay'].includes(stage)||topic==='fire');
  case 'switch':return !free&&topic!=='train'&&(['notice','role','idea'].includes(stage)||scene||topic==='fire');
  case 'red':case 'blue':return !free&&text.includes(kind==='red'?'빨간':'파란');
  case 'participate':return !free&&['demo','invite','played'].includes(stage)&&!/듣기만|둘 다|터널만/.test(text);
  case 'help':return !free&&(stage==='demo'||/터널만|둘 다|듣기만/.test(text));
  case 'move':return !free&&/출발|달려/.test(text);
  case 'halt':return !free&&/멈췄|섰어/.test(text)&&action!=='stop';
  default:return !free&&(kind.startsWith('act-')?stage===kind:topic===kind&&!!scene);
 }
};
async function speak(s,input){
 let free=false;
 const res=await turn(s,input,async()=>{free=true;return {text:'응, 듣고 있어.'}});
 const {text,landing}=view(s);
 return {input,text,...landing,action:res.action,free,credit:!!res.count};
}
export async function evaluate(){
 const pairs=[],roles=[],stops=[];
 for(const [first,a,b,...items] of rows){
  for(const pair of items){
   const results=[];
   for(const [i,input] of pair.split('|').entries()){
    const expected=i?b:a;
    const s=begin({welcome:true});
    await speak(s,first);
    const out=await speak(s,input);
    const pass=!!match(expected,out)&&!out.credit;
    results.push({expected,...out,pass});
    if(['whistle','engine','puppy','driver','dino'].includes(expected)){
     const next=[];
     for(const word of ['응',({whistle:'칙칙',engine:'폭폭',puppy:'멍멍',driver:'출발',dino:'출발'})[expected]])next.push(await speak(s,word));
     const signal={whistle:/^폭폭/,engine:/칙칙/,puppy:/멍/,driver:/버스/,dino:/버스/};
     const kept=pass&&next.every(r=>!r.credit&&!r.free&&r.topic===expected)&&signal[expected].test(next[1].text);
     roles.push({first,input,expected,next,pass:kept});
    }
   }
   pairs.push({first,pair,results,pass:results.every(r=>r.pass)});
  }
 }
 for(const first of [train,bus,'내가 기사야','내가 칙칙 할래','토키가 강아지 해','내가 선생님 할래']){
  for(const word of ['그만','그만해','그만하자','이제 그만','끝','끝내자','Stop','bye','종료','그만할래']){
   const s=begin({welcome:true});await speak(s,first);
   const out=await speak(s,word);
   stops.push({first,word,pass:out.action==='stop'&&!out.free&&!out.credit});
  }
 }
 return {pairs,roles,stops};
}

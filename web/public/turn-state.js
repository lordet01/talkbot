// One call only. Store scene keys, never transcripts, guesses or identity.
// Keep the last meaningful beat under a hint, role check or colour change.
const overlay=/^act-(?:roles|greet|listen|wait|help|wave|echo|cars|how|sound|.*Word)$/;
const excluded={skipTrain:'train',noDog:'dog',noRabbit:'bunny'};

export function advance(thread,result,sceneOf){
 if(!result||result.replay||result.silent)return thread;
 const act=result.line?.landing;
 const fresh=sceneOf(act);
 const prior=thread.scene||thread.held;
 const next={offers:thread.offers||[],avoid:thread.avoid||[]};
 if(thread.storyMuted||result.muteStory||Object.hasOwn(result,'eraseStory'))next.storyMuted=true;
 if(result.storyItem)next.storyItem=result.storyItem;
 if(thread.recalled||result.past)next.recalled=true;
 if(thread.noRecall||Object.hasOwn(result,'forget'))next.noRecall=true;
 if(result.dismiss)next.avoid=[...new Set([...next.avoid,result.dismiss])];
 if(result.storyItem)return {...next,held:prior,color:thread.color,personal:true,talkOnly:thread.talkOnly};
 if(result.detour){
  return {...next,held:prior,color:thread.color,personal:true,talkOnly:thread.talkOnly};
 }
 if(result.free)return thread;
 if(fresh){
  const same=!result.past&&prior?.topic===act.topic;
  const color=['act-red','act-blue'].includes(act.stage);
  const position=same&&(overlay.test(act.stage)||color)?prior:act;
  return {...next,scene:position,color:result.restoreColor|| (color?act.stage.slice(4):same?thread.color:undefined)};
 }
 if(act?.stage==='idea'){
  next.offers=[act.topic,...next.offers.filter(t=>t!==act.topic)].slice(0,3);
 }
 if(act?.stage==='rest'||act?.stage==='dislike'){
  const avoid=sceneOf(prior)?.card||thread.activity;
  if(avoid&&!next.avoid.includes(avoid))next.avoid=[...next.avoid,avoid];
 }
 if(act?.stage==='aside'){
  const avoid=result.dismiss||(Object.hasOwn(excluded,act.topic)?excluded[act.topic]:
   ['different','decline'].includes(act.topic)?sceneOf(prior)?.card||thread.activity:null);
  if(avoid&&!next.avoid.includes(avoid))next.avoid=[...next.avoid,avoid];
  if(['school','friend','alone','chatOnly','quiet','beside','mumWait'].includes(act.topic)){
   return {...next,held:prior,color:thread.color,personal:true,talkOnly:act.topic==='chatOnly'||thread.talkOnly};
  }
 }
 if(['idea','demo','played','interest','notice'].includes(act?.stage))next.activity=act.topic;
 return next;
}

export function describe(thread,sceneOf){
 if(thread?.talkOnly)return '아이가 자기 얘기를 하는 중. 놀이를 권하지 말고, 할 말을 못 찾으면 일상 이야기 한 문장을 먼저 들려줘.';
 if(thread?.personal)return '아이의 실제 이야기에만 반응해. 이전 상상 놀이의 역할이나 질문을 끌어오지 마.';
 const current=thread?.scene,scene=sceneOf(current);
 if(!scene)return '';
 const beat=current.stage.slice(4);
 const details=[scene.role];
 if(scene.card==='train'){
  if(thread.color)details.push(thread.color==='blue'?'파란 기차':'빨간 기차');
  if(beat==='2')details.push('터널을 지났어');
  if(beat==='3')details.push('다리를 건넜어');
 }
 if(scene.card==='dog'&&/^\d$/.test(beat))details.push(scene.lines[Number(beat)]);
 if(scene.card==='dinosaur'){
  if(beat==='narrow'||beat==='2'&&current.topic==='driver')details.push('공룡은 아직 못 탔어. 좁은 문 문제를 해결해 줘');
  if(['roof','open'].includes(beat))details.push('지붕을 열어 공룡이 탔어');
  if(['stop','listenStop'].includes(beat))details.push('버스는 멈춘 상태야');
  if(['go','listenGo'].includes(beat))details.push('버스가 출발했어');
 }
 return details.join('. ');
}

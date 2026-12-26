// Only use the public card. Images, answer keys and child transcripts are never
// needed for narration. The ordering of spoken options must match the screen.
const clean=text=>typeof text==='string'
 ?text.replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu,'').replace(/\s+/g,' ').trim():'';
const line=(...parts)=>parts.filter(Boolean).join(' ');
const pictureNumbers='왼쪽부터 1번, 2번, 3번이야. 그림 번호를 말해 줘.';
const upperFirst=text=>text.charAt(0).toUpperCase()+text.slice(1);
function alternatives(choices){
 if(choices.length<2)return '';
 return upperFirst(choices.slice(0,-1).join(', '))+(choices.length>2?', or ':' or ')+choices[choices.length-1]+'?';
}

function testPrompt(u,cue,choices){
 const simple=u.level<=1||u.help;
 switch(u.skill){
  case 'listening':
   return line(!u.progress?.done?pictureNumbers:simple?'그림 번호를 말해 줘.':'Say the picture number.',cue);
  case 'reading':
   // Read only the task instruction. The child reads the passage visually.
   return line(simple?'화면 글을 읽고 그림 번호를 말해 줘.':'Read the words on screen. Say the picture number.',cue);
  case 'speaking':
   return line(simple&&clean(u.ko),cue);
  case 'vocab':
   // These cues already include the three words in shuffled order.
   return line(simple&&'그림에 맞는 낱말을 말해 봐.',cue);
  case 'phonics':{
   if(u.level<=1)return line(clean(u.ko),cue); // Already names the pictures.
   if(u.level<=3){
    const letters=choices.map(c=>c.toUpperCase().split('').join(' '));
    return line('글자나 번호를 말해 줘.',cue,alternatives(letters));
   }
   return line(cue,alternatives(choices));
  }
  default:return cue;
 }
}

export function spokenCard(u){
 if(!u)return '';
 const cue=clean(u.say)||clean(u.en);
 const choices=(u.choices||[]).map(clean).filter(Boolean);
 const hint=u.help?clean(u.hint).replace(/\s*·\s*/g,'. ').replace(/\. [a-z]+ \+ [a-z]+$/i,'.'):'';
 switch(u.kind){
  case 'test':return testPrompt(u,clean(u.say),choices);
  case 'read':return u.help&&u.ko?clean(u.ko):cue;
  case 'check':return line(cue,alternatives(choices));
  case 'phonics':return line(hint||u.level<=1&&clean(u.ko),cue);
  case 'vocab':{
   if(!choices.length)return line(hint||pictureNumbers,cue);
   const question=u.en?.includes('___')?clean(u.en).replace('___','blank'):cue;
   return line(hint,question,alternatives(choices));
  }
  case 'scene':{
   if(u.final)return cue;
   // Advanced role plays hide buttons but still recognise a limited set of
   // responses. Offer those words aloud without repeating an existing pair.
   const pair=choices.length?choices:clean(u.hint).split(' / ');
   const offer=pair.length===2&&!/\bor\b/i.test(cue)?alternatives(pair):'';
   return line(u.help&&clean(u.ko),cue,offer);
  }
  case 'feedback':{
   const model=cue?upperFirst(cue)+(/[.!?]$/.test(cue)?'':'.'):'';
   return line(u.won&&'Yes!',model,clean(u.followUp));
  }
  case 'care':return line(u.stop&&clean(u.ko),cue);
  default:return '';
 }
}

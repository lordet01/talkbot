// Run against a configured local MODEL_URL. Synthetic inputs only, ordered and single-flight.
// Log each original model reply and the actual reply selected by the app separately.
import {begin,turn,view,generate} from '../lesson.mjs';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
const topics=[
 ['나비','butterfly','팔랑|날개|꽃|날아'],['무지개','rainbow','일곱|색깔|하늘'],
 ['우산','umbrella','비가|빗방울|빗물'],['버스','bus','정류장|기사|창가'],
 ['곰인형','teddy bear','곰돌|테디|인형|곰'],['코끼리','elephant','긴 코|길쭉|코가'],
 ['케이크','cake','케익|생일|초를'],['풍선','balloon','둥둥|터졌|날아'],
 ['시소','seesaw','오르락|놀이터'],['모래성','sandcastle','모래|성에|해변'],
 ['자전거','bicycle','바퀴|페달|씽씽|bike'],['우주선','spaceship','로켓|우주|행성|달나라']
];
const scripts=[
 ['discovery','오늘 @ 봤어'],['discovery','엄마랑 커다란 @ 봤어'],
 ['translation','@ 영어로 뭐야?'],['translation','@ 영어로 어떻게 말해?'],
 ['correction','그거 말고 @ 얘기하자'],['correction','아까 말한 거 말고 @ 이야기해 줘'],
 ['afterBreak','나는 @ 좋아해'],['afterBreak','오늘은 @ 이야기만 하고 싶어'],
 ['mixed','I saw a #.'],['mixed','우와, #!']
];
const prep=['토끼가 좋아','강아지 좋아해','공룡이다','기차 타자','자동차 좋아','고양이야'];
export async function evaluate(infer=generate,limit=120,recording){
 let id=0,errors=0;
 for(let i=0;i<topics.length;i++)for(let j=0;j<scripts.length;j++){
  if(id>=limit)return;
  const [ko,en,related]=topics[(i+j*5)%topics.length];
  const [kind,template]=scripts[j];
  const input=template.replace('@',ko).replace('#',en).replace(/a ([aeiou])/,'an $1');
  const saved=recording?.[id];
  if(recording&&(saved?.id!==id+1||saved.input!==input))throw Error('Scenario mismatch at '+(id+1));
  const s=begin({welcome:true});
  s.english={level:(i+j)%5};
  const prior=[prep[(i+j)%prep.length]];
  if(j%2)prior.push('응');
  if(kind==='afterBreak')prior.push('영어 말고 그냥 얘기하자');
  for(const phrase of prior)await turn(s,phrase);
  const last=view(s).text;
  let raw,called=false,error=false;
  const started=Date.now();
  const result=await turn(s,input,async(...args)=>{
   called=true;
   try{
    const data=recording?(saved.raw?{text:saved.raw}:null):await infer(...args);
    if(!data)throw Error('No data');
    raw=data.text;
    return data;
   }catch(e){error=true;throw e}
  });
  if(recording&&called!==saved.called)throw Error('Model routing changed at '+(id+1)+'. Run a fresh evaluation.');
  const reply=view(s).text;
  const flags=[];
  if(error){errors++;flags.push('unavailable')}
  if(!new RegExp(ko+'|'+en+'|'+related,'i').test(reply))flags.push('topic');
  if(kind==='translation'&&!new RegExp(en.replace(' ',' ?')+(en==='bicycle'?'|bike':en==='spaceship'?'|space ?ship|spacecraft':''),'i').test(reply))flags.push('translation');
  if(kind==='afterBreak'&&/[a-z]/i.test(reply))flags.push('break');
  if(!/^[“‘"' ]*[가-힣]/.test(reply)||/[ぁ-ヿ一-龥\p{Script=Arabic}]/u.test(reply))flags.push('language');
  if(/채점|점수|기록할|API|레벨테스트/.test(reply))flags.push('internal');
  console.log(JSON.stringify({id:++id,kind,prior,last,input,ko,en,called,raw,reply,action:result.action,flags,ms:Date.now()-started}));
  if(errors>=3)throw Error('Model unavailable');
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]==='--replay'){
  const rows=(await readFile(process.argv[3],'utf8')).trim().split('\n').map(s=>JSON.parse(s));
  if(rows.length!==120)throw Error('Expected a complete 120-scenario run.');
  await evaluate(null,rows.length,rows);
 }else{
  if(!process.env.MODEL_URL)throw Error('Set MODEL_URL to a local tutor model first.');
  await evaluate();
 }
}

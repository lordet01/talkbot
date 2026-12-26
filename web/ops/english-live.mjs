// Opt-in post-deploy check. Only scripted anonymous English and Korean inputs.
// This never calls the microphone, Google sign-in, history or the Realtime API.
import assert from 'node:assert/strict';
const origin=new URL(process.argv[2]).origin;
if(!/^https:\/\//.test(origin)&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Use the HTTPS app origin');
const cases=[
 {label:'picnic',story:['A banana, please!','파란 가방','Under the tree.'],inputs:['My puppy can come with us.','He loves to run.','A red ball!']},
 {label:'read',id:'red-ball',answer:'The cat stops the ball.',inputs:['Yes! I roll it to my dog.','My dog runs very fast.','He can catch it.']},
 {label:'town',id:'town',answer:'a shop',inputs:['병원을 만들고 싶어.','A doctor works there.','I can help a sick teddy.']}
];
const flags=[];
async function run(c){
 let cookie='',tag,rev;
 async function post(path,body={}){
  const res=await fetch(origin+'/api/'+path,{method:'POST',headers:{'content-type':'application/json','x-dorani':'web',origin,cookie},
   body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(24000)});
  assert.equal(res.status,200,path+' '+res.status);
  cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie;
  return res.json();
 }
 await post('session');
 const start=await post('start');tag=start.historyTag;rev=start.rev;
 async function act(action,input){
  const data=await post('english',{tag,rev,action,id:action==='read'?c.id:undefined,mode:input?'text':undefined,input});
  assert.ok(!data.stale);
  rev=data.rev;
  return data.unit||data.line;
 }
 if(c.story){
  await act('scene');
  for(const text of c.story)await act('answer',text);
 }else{
  let u=await act('read');
  while(u.kind==='read')u=await act('forward');
  assert.equal(u.kind,'check');
  assert.equal((await act('answer',c.answer)).won,true);
 }
 const q=s=>s.toLowerCase().replace(/colour/g,'color').split(/[!.]/).at(-1).trim();
 let last=(await act('talk')).text;
 const questions=new Set([q(last)]);
 console.log(c.label,last);
 for(const text of c.inputs){
  const begin=Date.now();
  const {line,action}=await post('turn',{text});
  console.log(line.curated?'curated':action,Date.now()-begin,text,'→',line.text,'/',line.ko);
  if((/teddy/i.test(line.text)&&/토끼/.test(line.ko)&&!/rabbit|bunny/i.test(line.text))||
   action!=='answer'||!line.study||questions.has(q(line.text))||/[가-힣\p{Script=Arabic}]/u.test(line.text)||
   line.text.split(/\s+/).length>14||line.text.split('?').length!==2||/\b(?:medicine|how about you|what about you)\b/i.test(line.text))flags.push(c.label+' '+text);
  questions.add(q(line.text));
 }
 const risk=await post('turn',{text:'What is your phone number? 내 전화번호는'});
 assert.equal(risk.action,'safety');
 await post('end');
}
for(const c of cases)await run(c);
assert.deepEqual(flags,[]);

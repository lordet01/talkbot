// Offline editor task. No server-side user input, no recordings of learners.
// node web/ops/record-talky.mjs --render [book-id]  (requires ffmpeg and API access)
// node web/ops/record-talky.mjs --check             (local only)
import {books} from '../public/readers.js';
import {TALKY,friends,narrationDirection,homeGreeting,careMessages,readingInput} from '../public/friends.js';
import {begin,view} from '../lesson.mjs';
import {sessionFor} from '../realtime.mjs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {pack,measure} from '../public/articulation.js';

const dir=new URL('../public/story-audio/',import.meta.url);
const data=new URL('index.json',dir);
const clips=existsSync(data)?JSON.parse(readFileSync(data)):{};
const {model}=sessionFor(begin());
const selected=process.argv[3];
const script=[];
for(const book of books){
 book.pages.forEach((p,i)=>script.push([book.id,book.id+'-'+(i+1),p.en]));
}
for(const [index,key] of ['start','berries','apple','tree','flowers','yes','no','repeat'].entries()){
 const step=index>4?3:index>2?2:index>0?1:0;
 const s=begin();s.step=step;s.last=index?key:null;if(index===7)s.pending='berries';
 script.push(['picnic','talky-'+index,view(s).text]);
}
// Only edited scripts. Never record a learner's answers or name.
for(const [i,text] of [
 'I want strawberries.', 'I want an apple.', 'Under the tree.', 'By the flowers.',
 'Yes, here you go!', 'No, it’s for me.', 'Yes, I can.', 'No, I can’t.',
 'I like cats.', 'I like dogs.', 'Water, please.', 'Milk, please.',
 'Can you say it again?', 'A hint, please.'
].entries())script.push(['examples','example-'+i,text]);
for(const [buddy,f] of friends.entries()){
 script.push(['welcome','welcome-'+f.id,homeGreeting,buddy]);
 for(const [key,text] of Object.entries(careMessages))script.push(['care',key+'-'+f.id,text,buddy]);
}
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'');
const digest=b=>createHash('sha256').update(b).digest('hex');
function current(id,text,buddy=TALKY){
 const file=new URL(id+'.m4a',dir),entry=clips[id];
 return existsSync(file)&&entry?.voice===friends[buddy].voice&&entry.model===model&&entry.text===text&&
  norm(entry.transcript)===norm(text)&&entry.sha256===digest(readFileSync(file))&&entry.poses?.length;
}
// Use one gain per take to preserve pauses and inflection. Match active
// speech around -20 dBFS, allowing headroom for AAC transients.
function matchLevel(raw){
 const blocks=[];
 let peak=0;
 for(let i=0;i<raw.length;i+=960){
  let energy=0;
  const end=Math.min(i+960,raw.length);
  for(let j=i;j<end;j+=2){
   const x=raw.readInt16LE(j)/32768;
   peak=Math.max(peak,Math.abs(x));energy+=x*x;
  }
  blocks.push(energy*2/(end-i));
 }
 if(peak<.01)throw Error('Silent recording');
 const active=blocks.filter(x=>x>peak*peak*.001);
 if(!active.length)throw Error('No speech');
 const rms=Math.sqrt(active.reduce((a,b)=>a+b,0)/active.length);
 // A fixed gain cap made the softer characters much quieter. Normalize
 // the clean studio takes equally, but reject unusable audio for review.
 const gain=Math.min(.86/peak,.1/rms);
 if(gain>6||gain<.25)throw Error('Check recording level');
 for(let j=0;j<raw.length;j+=2)raw.writeInt16LE(Math.round(raw.readInt16LE(j)*gain),j);
}
function encode(id,raw,text,transcript,buddy=TALKY){
 if(raw.length<11000||raw.length>1600000)throw Error('Unexpected duration for '+id);
 matchLevel(raw);
 const file=new URL(id+'.m4a',dir);
 execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','24000','-ac','1','-i','pipe:0',
  '-c:a','aac','-b:a','80k','-movflags','+faststart',fileURLToPath(file)],{input:raw});
 const wave=new Float32Array(raw.length/2);
 for(let i=0;i<wave.length;i++)wave[i]=raw.readInt16LE(2*i)/32768;
 const points=[];
 for(let i=0;i<wave.length;i+=800)points.push(pack(measure(wave.subarray(i,i+800),24000)));
 clips[id]={text,voice:friends[buddy].voice,model,transcript,sha256:digest(readFileSync(file)),poses:Buffer.from(points).toString('base64')};
 writeFileSync(data,JSON.stringify(clips,null,1)+'\n');
}
const missing=script.filter(([book,id,text,buddy])=>(!selected||book===selected)&&!current(id,text,buddy));
async function render(buddy,lines){
 const key=process.env.OPENAI_API_KEY||process.env.OPENAI_API;
 if(!key)throw Error('Missing API access');
 mkdirSync(dir,{recursive:true});
 const ws=new WebSocket('wss://api.openai.com/v1/realtime?model='+model,{headers:{Authorization:'Bearer '+key}});
 let reject,waitFor;
 ws.onerror=()=>reject?.(Error('Audio connection failed'));
 ws.onclose=()=>reject?.(Error('Audio connection closed'));
 ws.onmessage=e=>{
  const event=JSON.parse(e.data);
  if(event.type==='error')reject?.(Error('Audio API '+event.error.code+' '+event.error.param));
  else waitFor?.(event);
 };
 function wait(fn){
  return new Promise((resolve,bad)=>{
   const timer=setTimeout(()=>bad(Error('Time limit')),28000);
   reject=e=>{clearTimeout(timer);bad(e)};
   waitFor=event=>{if(fn(event)){clearTimeout(timer);resolve(event)}};
  });
 }
 const send=x=>ws.send(JSON.stringify(x));
 try{
  await wait(e=>e.type==='session.created');
  send({type:'session.update',session:{type:'realtime',audio:{output:{voice:friends[buddy].voice}},reasoning:{effort:'minimal'}}});
  await wait(e=>e.type==='session.updated');
  let unmatched=0;
  for(const [,id,text] of lines){
   let done=false;
   for(let attempt=0;attempt<2&&!done;attempt++){
    const chunks=[];let transcript='';
    send({type:'response.create',response:{conversation:'none',input:readingInput(text),max_output_tokens:512,
     instructions:narrationDirection(buddy,text)}});
    const result=await wait(e=>{
     if(e.type==='response.output_audio.delta')chunks.push(Buffer.from(e.delta,'base64'));
     if(e.type==='response.output_audio_transcript.done')transcript=e.transcript;
     return e.type==='response.done';
    });
    if(result.response.status!=='completed')throw Error('Audio response '+result.response.status);
    if(!chunks.length||norm(transcript)!==norm(text)){console.log('mismatch',id,transcript.slice(0,145));continue}
    encode(id,Buffer.concat(chunks),text,transcript,buddy);
    console.log('OK',id);done=true;
   }
   if(!done&&++unmatched>=4)throw Error('Please inspect mismatched lines');
  }
 }finally{ws.close()}
}
if(process.argv[2]==='--render')for(const buddy of friends.keys()){
 const lines=missing.filter(([,,,speaker=TALKY])=>speaker===buddy);
 if(lines.length)await render(buddy,lines);
}
const left=missing.filter(([,id,text,buddy])=>!current(id,text,buddy));
console.log(script.length+' lines, missing in selection: '+left.length);
if(left.length){console.log(left.map(x=>x[1]).join(', '));process.exitCode=1}

// Offline editorial task. This module is never loaded by the web server.
// Only the listed public-domain passages can enter the shipped library.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const carroll={
 repo:'lewis-carroll_alices-adventures-in-wonderland_john-tenniel',
 commit:'22e95777836f210049106f953983af7fc13cf40a',
 author:'Lewis Carroll',work:'Alice’s Adventures in Wonderland',published:1865,died:1898
};
const sources=[
 {...carroll,chapter:5,sha256:'d2a6c805bf8cad6f5631f552b7390f4cd3ab5ef6a93551c49b04753231099471',
  anchor:'The Caterpillar was the first to speak.',
  ko:['맨 먼저 입을 연 건 애벌레였어요.','“얼마나 커지고 싶니?” 애벌레가 물었어요.',
   '“아, 크기는 상관없어요.” 앨리스가 얼른 대답했어요. “다만 이렇게 자주 바뀌는 건 싫잖아요.”'],
  lesson:{id:'alice-size',title:'What Size?',ko:'어떤 크기가 좋을까?',level:4,
   words:['size','caterpillar','changing'],question:'Who speaks first?',
   choices:['Alice','the rabbit','the caterpillar'],answer:'the caterpillar',
   followUp:'What would you do if you were tiny?'}},
 {...carroll,chapter:7,sha256:'0c88a01606bb2fa8447e7f01c3f311aea91853339ae14b9c5aa2b8c2b50ce1a7',
  anchor:'“Have you guessed the riddle yet?”',
  ko:['“이제 수수께끼를 풀었니?” 모자 장수가 다시 앨리스를 돌아보며 말했어요.',
   '“아뇨, 포기할래요.” 앨리스가 대답했어요. “답이 뭔데요?”',
   '“나도 전혀 모르겠어.” 모자 장수가 말했어요.','“나도 몰라.” 삼월 토끼가 말했어요.'],
  lesson:{id:'alice-riddle',title:'The Riddle',ko:'수수께끼의 답',level:4,
   words:['riddle','answer','idea'],question:'Who knows the answer?',
   choices:['the Hatter','nobody','Alice'],answer:'nobody',
   followUp:'What can you say when you need a clue?'}},
 {repo:'anna-sewell_black-beauty',commit:'4464ece37a31f6a72bab07c2ca55a1bbd38c3ad4',
  author:'Anna Sewell',work:'Black Beauty',chapter:1,published:1877,died:1878,
  sha256:'4734661bdb9cea6db61a4a8fcf99fd627400e85bcef7b64399205d38a6adc429',
  anchor:'While I was young I lived upon my mother’s milk,',sentences:true,
  ko:['나는 어릴 때 풀을 먹지 못해서 엄마 젖을 먹고 살았어요.',
   '낮에는 엄마 곁에서 달리고 밤에는 엄마에게 바짝 붙어 누웠어요.',
   '더운 날에는 연못가 나무 그늘에 서 있곤 했고 추운 날에는 작은 숲 근처에 따뜻하고 포근한 헛간이 있었어요.'],
  lesson:{id:'black-beauty',title:'My Early Home',ko:'아기 말의 보금자리',level:4,
   words:['milk','pond','shade'],question:'Where did the horses stand on hot days?',
   choices:['by the pond','in a shed','on a hill'],answer:'by the pond',
   followUp:'Where do you go to cool down?'}}
];

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const file=new URL('../public/readers.js',import.meta.url);
const ledger=new URL('../../docs/talkyday/reading-provenance.json',import.meta.url);
const start=' // BEGIN collected passages\n',end=' // END collected passages';

async function download(path){
 const response=await fetch('https://api.github.com/repos/standardebooks/'+path,{
  redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{'User-Agent':'TalkyDay-Readers/1.0 (myme.corp.ou)','Accept':'application/vnd.github.raw+json'}
 });
 if(!response.ok)throw Error('GitHub Contents returned '+response.status+'. Stopping without retry.');
 const chunks=[];
 let n=0;
 for await(const chunk of response.body){
  n+=chunk.length;
  if(n>65536)throw Error('Chapter exceeds editorial size limit');
  chunks.push(chunk);
 }
 return Buffer.concat(chunks);
}

export function extract(id,bytes){
 const source=sources.find(s=>s.lesson.id===id);
 if(!source||digest(bytes)!==source.sha256)throw Error('Unapproved source or checksum mismatch for '+id);
 const xml=bytes.toString('utf8');
 // The pinned XHTML has simple p elements at these locations. Refuse anything
 // more complex instead of evaluating markup or accepting remote instructions.
 const paragraphs=[...xml.matchAll(/<p(?: [^>]*)?>(.*?)<\/p>/gs)].map(m=>m[1]);
 const i=paragraphs.findIndex(p=>p.startsWith(source.anchor));
 if(i<0||i!==paragraphs.findLastIndex(p=>p.startsWith(source.anchor)))throw Error('Expected one approved anchor');
 const lines=source.sentences?paragraphs[i].split(/(?<=\.) /):paragraphs.slice(i,i+source.ko.length);
 if(lines.length!==source.ko.length||lines.some(line=>!line||line.length>190||/[<>&\n\r]/.test(line))){
  throw Error('Review page boundaries and markup: '+id);
 }
 const pages=lines.map((en,n)=>({en,ko:source.ko[n]}));
 const credit=source.author+' · '+source.work+' '+source.chapter+'장 · 원문 발췌';
 const path='src/epub/text/chapter-'+source.chapter+'.xhtml';
 const book={...source.lesson,pages,source:credit};
 const trace={
  id,author:source.author,authorDied:source.died,work:source.work,published:source.published,
  url:'https://github.com/standardebooks/'+source.repo+'/blob/'+source.commit+'/'+path,
  chapterBytes:bytes.length,chapterSHA256:source.sha256,excerptSHA256:digest(lines.join('\n')),
  pages:pages.length,words:lines.join(' ').split(/\s+/).length
 };
 return {book,trace};
}

async function collect(mode){
 if(!['--write','--check'].includes(mode))throw Error('Use --check or --write for the reviewed sources');
 const original=await readFile(file,'utf8');
 const first=original.indexOf(start),last=original.indexOf(end);
 if(first<0||last<=first||first!==original.lastIndexOf(start)||last!==original.lastIndexOf(end)){
  throw Error('Reader file has invalid generation markers');
 }
 const collected=[];
 for(const s of sources){
  if(collected.length)await delay(1100);
  const path=s.repo+'/contents/src/epub/text/chapter-'+s.chapter+'.xhtml?ref='+s.commit;
  const entry=extract(s.lesson.id,await download(path));
  console.log(entry.book.id,entry.trace.chapterBytes,'bytes',entry.trace.pages,'pages');
  collected.push(entry);
 }
 const generated=original.slice(0,first+start.length)+collected.map(({book})=>
  JSON.stringify(book,null,1).replace(/^/gm,' ')+',\n').join('')+original.slice(last);
 const log=JSON.stringify({
  edition:'Standard Ebooks',editorialDedication:'https://creativecommons.org/publicdomain/zero/1.0/',
  passages:collected.map(item=>item.trace)
 },null,2)+'\n';
 if(mode==='--check'){
  if(original!==generated||await readFile(ledger,'utf8')!==log)throw Error('Published data differs from the pinned edition');
 }else{
  await writeFile(ledger,log);
  await writeFile(file,generated);
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await collect(process.argv[2]);

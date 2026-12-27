import {execFile} from 'node:child_process';
import {isTheme,maxTopics} from './public/interests.js';

// A line counts at most once per topic. Prefer repeated evidence, then
// first visible match. Ignore promotional text and never return raw OCR.
const clues={
 train:/기차|기관차|철도|지하철|전철|고속열차|띠띠뽀|칙칙폭폭|트레인|\b(trains?|railway|railroad|subway|locomotive|ktx)\b/,
 dinosaur:/공룡|티라노|트리케라|브라키오|쥬라기|쥐라기|다이노|\b(dinosaurs?|dinos?|t[ -]?rex|jurassic|triceratops|tyrannosaurus)\b/,
 robot:/로봇|로보트|카봇|또봇|미니특공대|변신합체|\b(robots?|robotics|transformers|carbot)\b/,
 car:/자동차|경찰차|소방차|구급차|탈것|꼬마버스|타요버스|타요와|타요의|타요노래|타요놀이|레이싱|붕붕카|\b(cars?|racecars?|vehicles?|racing|buses|bus|fire ?trucks?|ambulance)\b/,
 excavator:/굴착기|굴삭기|포클레인|중장비|덤프트럭|불도저|크레인|공사장|\b(excavators?|bulldozers?|construction|dump trucks?)\b/,
 airplane:/비행기|항공기|헬리콥터|공항|\b(airplanes?|planes?|airports?|helicopters?)\b/,
 rocket:/로켓|우주|행성|태양계|달나라|\b(rockets?|space|astronauts?|planets?|spaceships?)\b/,
 dog:/강아지|멍멍|댕댕|퍼피구조대|\b(dogs?|pupp(y|ies)|paw patrol)\b/,
 cat:/고양이|야옹|아기냥|냥이|\b(cats?|kittens?|kitty)\b/,
 rabbit:/토끼|토깽|\b(rabbits?|bunny|bunnies)\b/,
 shark:/상어|\bsharks?\b/,
 whale:/고래|바다동물|해양동물|바닷속|\b(whales?|dolphins?|ocean|sea animals?)\b/,
 butterfly:/나비|곤충|애벌레|\b(butterfl(y|ies)|insects?|caterpillars?)\b/,
 ball:/축구|공놀이|농구|야구|\b(football|soccer|basketball|baseball|ball games?)\b/,
 block:/블록|블럭|레고|마인크래프트|\b(blocks?|lego|minecraft)\b/,
 princess:/공주|티니핑|하츄핑|요정|\b(princess(es)?|fair(y|ies)|teenieping)\b/,
 cake:/케이크|케익|요리|베이킹|쿠키만들기|\b(cakes?|baking|cooking|birthday)\b/,
 music:/음악|동요|노래|율동|댄스|악기|피아노|\b(music|songs?|dance|nursery rhymes?|piano)\b/,
 rainbow:/무지개|그리기|색칠|그림그려|미술|그려요|색깔|\b(rainbows?|draw(ing)?|colou?ring|painting)\b/,
 book:/그림책|동화|전래동화|책읽|\b(storybooks?|bedtime stories|read aloud|fairy tales?)\b/
};
export function suggest(text){
 const scores=new Map();
 for(const line of text.normalize('NFKC').toLowerCase().split(/[\r\n]+/)){
  const clean=line.replace(/[^가-힣a-z0-9 -]/g,' ').replace(/ +/g,' ');
  const compact=clean.replaceAll(' ','');
  if(/광고|후원|스폰서/.test(compact)||/\b(sponsored|advertisement|ad)\b/.test(clean))continue;
  for(const [key,re] of Object.entries(clues)){
   if(isTheme(key)&&(re.test(clean)||re.test(compact)))scores.set(key,(scores.get(key)||0)+1);
  }
 }
 return [...scores].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([key])=>key);
}
function fail(status,code){throw Object.assign(Error(code),{status})}
export function raster({width,height,pixels,consent}){
 if(consent!==true)fail(400,'CONSENT');
 if(![width,height].every(n=>Number.isInteger(n)&&n>=96&&n<=1920)||width*height>1500000||
    typeof pixels!=='string'||pixels.length!==4*Math.ceil(width*height/3))fail(400,'IMAGE');
 const raw=Buffer.from(pixels,'base64');
 if(raw.length!==width*height||raw.toString('base64')!==pixels)fail(400,'IMAGE');
 // Construct a fixed-size graymap ourselves. No uploaded filenames, encoded
 // image parsers, metadata, paths, URLs or command line options from users.
 return Buffer.concat([Buffer.from('P5\n'+width+' '+height+'\n255\n'),raw]);
}
export function recognize(image){
 return new Promise((resolve,reject)=>{
  const child=execFile('tesseract',['stdin','stdout','-l','kor+eng','--psm','6'],{
   env:{PATH:process.env.PATH,TESSDATA_PREFIX:process.env.TESSDATA_PREFIX,OMP_THREAD_LIMIT:'1'},
   timeout:11000,maxBuffer:65536,killSignal:'SIGKILL'
  },(error,text)=>error?reject(Error('OCR')):resolve(text));
  child.stdin.on('error',()=>child.kill());
  child.stdin.end(image);
 });
}
export function interestStore(db,atomic){
 db.exec(`CREATE TABLE IF NOT EXISTS conversation_interests(
   owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
   topics TEXT NOT NULL, revision INTEGER NOT NULL, cursor INTEGER NOT NULL DEFAULT 0)`);
 const get=db.prepare('SELECT topics, revision, cursor FROM conversation_interests WHERE owner=?');
 function read(owner){
  const row=get.get(owner);
  return {topics:row?JSON.parse(row.topics).filter(isTheme):[],revision:row?.revision??0};
 }
 function save(owner,{topics,revision}){
  if(!Array.isArray(topics)||topics.length>maxTopics||!topics.every(isTheme)||new Set(topics).size!==topics.length)
   fail(400,'TOPICS');
  return atomic(()=>{
   if(revision!==read(owner).revision)fail(409,'TOPICS_CHANGED');
   db.prepare(`INSERT INTO conversation_interests(owner,topics,revision) VALUES(?,?,1)
     ON CONFLICT(owner) DO UPDATE SET topics=excluded.topics,revision=revision+1,cursor=0`).run(owner,JSON.stringify(topics));
   return read(owner);
  });
 }
 function next(owner){
  if(!owner)return;
  const row=get.get(owner);
  if(!row)return;
  const topics=JSON.parse(row.topics).filter(isTheme);
  if(!topics.length)return;
  const index=row.cursor%topics.length;
  if(topics.length>1)db.prepare('UPDATE conversation_interests SET cursor=? WHERE owner=?').run((index+1)%topics.length,owner);
  return topics[index];
 }
 return {read,save,next};
}

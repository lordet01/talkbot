import {beginGame,gameChoose} from './public/picnic-games.js';
import {todayKey} from './growth.mjs';
import {pictureWords} from './public/worksheet.js';

const stickerWords=new Set(pictureWords.map(c=>c.word));

const scenes=[
 {name:'소풍 준비',item:'사과',art:'🍎'},
 {name:'공원 도착',item:'꽃',art:'🌼'},
 {name:'친구 만나기',item:'강아지',art:'🐶'},
 {name:'간식 시간',item:'빵',art:'🍞'},
 {name:'함께 놀기',item:'공',art:'⚽'},
 {name:'집으로',item:'기차',art:'🚂'}
];
export {scenes};
export function rewardsStore(db,atomic){
 db.exec(`CREATE TABLE IF NOT EXISTS picnic_rewards(
 owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
 event TEXT NOT NULL, day TEXT NOT NULL, awarded INTEGER NOT NULL CHECK(awarded IN (0,1)),
 PRIMARY KEY(owner,event));
 CREATE INDEX IF NOT EXISTS picnic_rewards_day ON picnic_rewards(owner,day);
 CREATE TABLE IF NOT EXISTS picnic_outfits(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,wear TEXT NOT NULL CHECK(wear IN ('hat','scarf')));
 CREATE TABLE IF NOT EXISTS picnic_preferences(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,personal INTEGER NOT NULL DEFAULT 0 CHECK(personal IN (0,1)));
 CREATE TABLE IF NOT EXISTS picnic_interests(owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,topic TEXT NOT NULL,day TEXT NOT NULL,PRIMARY KEY(owner,topic,day));`);
 if(!db.prepare("PRAGMA table_info(picnic_rewards)").all().some(col=>col.name==='game'))
  db.exec('ALTER TABLE picnic_rewards ADD COLUMN game TEXT');
 if(!db.prepare("PRAGMA table_info(picnic_rewards)").all().some(col=>col.name==='learning_word'))
  db.exec('ALTER TABLE picnic_rewards ADD COLUMN learning_word TEXT');
 // A piece records participation. A later choice can finish that same
 // activity, but never grants another piece or teaches the wrong word.
 db.exec(`CREATE TABLE IF NOT EXISTS picnic_attempts(
   owner TEXT NOT NULL,event TEXT NOT NULL,choices TEXT NOT NULL,
   review TEXT,assisted INTEGER NOT NULL,finished INTEGER NOT NULL,
   PRIMARY KEY(owner,event), FOREIGN KEY(owner,event)
    REFERENCES picnic_rewards(owner,event) ON DELETE CASCADE);`);
 // Keep only the first acquisition of each picture. It is a collectible,
 // independent of the daily piece cap and the spoken review vocabulary.
 db.exec(`CREATE TABLE IF NOT EXISTS picture_stickers(
   owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
   word TEXT NOT NULL,PRIMARY KEY(owner,word));`);
 const collect=db.prepare('INSERT INTO picture_stickers(owner,word) VALUES(?,?) ON CONFLICT(owner,word) DO NOTHING');
 const album=db.prepare('SELECT word FROM picture_stickers WHERE owner=? ORDER BY rowid DESC');
 const allowed=new Set(['food','vehicles','animals','outside','colors','feelings']);
 const learning={
  basket:['apple','banana'],toy:['train','teddy'],animal:['dog'],clothes:['umbrella','hat','shoes'],color:['red'],
  hide:[],story:['cat'],sound:['sun'],shop:['apple','banana'],feelings:['happy'],home:[],
  review:['hat','shoes','teddy','apple','banana','train','dog','cat','umbrella','ball','red','blue','sun','happy']
 };
 const gameIds=new Set(['basket','toy','animal','clothes','color','hide','story','sound','shop','feelings','home','review']);
 const enabled=db.prepare('SELECT personal FROM picnic_preferences WHERE owner=?');
 const interest=db.prepare(`SELECT topic,count(*) n,max(day) latest FROM picnic_interests
  WHERE owner=? AND day>=? AND day<=? GROUP BY topic ORDER BY n DESC,latest DESC,topic LIMIT 1`);
 function familiar(owner,now=Date.now()){
  if(!owner||enabled.get(owner)?.personal!==1)return;
  const row=interest.get(owner,todayKey(now-29*86400000),todayKey(now));
  return row?.n>=2?row.topic:undefined;
 }
 const pruneInterests=db.prepare('DELETE FROM picnic_interests WHERE day<?');
 function prune(now=Date.now()){pruneInterests.run(todayKey(now-29*86400000))}
 const outfit=db.prepare('SELECT wear FROM picnic_outfits WHERE owner=?');
 const count=db.prepare('SELECT count(*) n,coalesce(sum(awarded),0) total FROM picnic_rewards WHERE owner=?');
 const daily=db.prepare('SELECT coalesce(sum(awarded),0) n FROM picnic_rewards WHERE owner=? AND day=?');
 const has=db.prepare('SELECT 1 FROM picnic_rewards WHERE owner=? AND event=?');
 const add=db.prepare('INSERT INTO picnic_rewards(owner,event,day,awarded,game,learning_word) VALUES(?,?,?,?,?,?)');
 const lastWord=db.prepare("SELECT learning_word FROM picnic_rewards WHERE owner=? AND game<>'review' AND learning_word IS NOT NULL ORDER BY rowid DESC LIMIT 1");
 function read(owner,now=Date.now()){
  const row=count.get(owner),total=row.total,attempts=row.n,today=daily.get(owner,todayKey(now)).n;
  const complete=Math.min(scenes.length,Math.floor(total/3));
  const next=scenes[Math.min(complete,scenes.length-1)];
  const personal=enabled.get(owner)?.personal===1;
  const since=todayKey(now-29*86400000),through=todayKey(now);
  const selected=personal?interest.get(owner,since,through)?.topic??null:null;
  const stickers=album.all(owner).map(row=>row.word);
  return {total,attempts,today,limit:3,complete,personal,stickers,interest:selected,lastWord:lastWord.get(owner)?.learning_word??null,wear:outfit.get(owner)?.wear??(complete?'scarf':null),within:complete===scenes.length?0:total%3,scene:next.name,art:next.art,finished:complete===scenes.length};
 }
 function award(owner,event,now=Date.now(),record=()=>{},game=null,learned=null){
  if(game!==null&&!gameIds.has(game))throw Object.assign(Error('GAME'),{status:400});
  if(learned!==null&&(!game||!learning[game]?.includes(learned)))throw Object.assign(Error('WORD'),{status:400});
  if(typeof event!=='string'||!/^[a-f0-9-]{36}:[1-9]\d{0,5}$/.test(event))throw Object.assign(Error('EVENT'),{status:400});
  return atomic(()=>{
   const before=read(owner,now);
   if(has.get(owner,event))return {...before,earned:false,duplicate:true};
   const earned=before.today<3&&!before.finished;
   add.run(owner,event,todayKey(now),Number(earned),game,learned);record();
   const after=read(owner,now);
   return {...after,earned,duplicate:false,completedScene:after.complete>before.complete?scenes[before.complete].name:null};
  });
 }
 function awardPicture(owner,event,word,record,now=Date.now()){
  if(!stickerWords.has(word))throw Object.assign(Error('WORKSHEET'),{status:400});
  // The callback runs once inside the same transaction as the worksheet.
  return award(owner,event,now,()=>{collect.run(owner,word);record()});
 }
 // Reconstruct the steps from public option indices. Never trust a
 // client-supplied score, answer word, date, award amount or owner.
 function participate(owner,event,game,choices,assisted,record,now=Date.now()){
  const invalid=()=>{throw Object.assign(Error('CHOICE'),{status:400})};
  if(!gameIds.has(game)||!Array.isArray(choices)||choices.length<1||choices.length>5||
     !choices.every(i=>Number.isInteger(i)&&i>=0&&i<2)||typeof assisted!=='boolean')invalid();
  const prior=db.prepare(`SELECT r.game,a.choices,a.review,a.assisted,a.finished
   FROM picnic_rewards r LEFT JOIN picnic_attempts a USING(owner,event)
   WHERE r.owner=? AND r.event=?`).get(owner,event);
  const path=choices.join('');
  if(prior){
   if(game!==prior.game||!prior.choices)invalid();
   if(prior.choices.startsWith(path))return {...read(owner,now),earned:false,duplicate:true};
   if(prior.finished||!path.startsWith(prior.choices))invalid();
  }
  const review=prior?prior.review:game==='review'?read(owner,now).lastWord:null;
  let state=beginGame(game,review),done=false,learned=null;
  for(const i of choices){
   if(done)invalid();
   const r=gameChoose(state,i);
   if(!['next','retry','show','done'].includes(r.kind))invalid();
   if(r.kind==='retry'||r.kind==='show')assisted=true;
   state=r.state;done=r.kind==='done';learned=r.learned||null;
  }
  const save=()=>db.prepare(`INSERT INTO picnic_attempts VALUES(?,?,?,?,?,?)
   ON CONFLICT(owner,event) DO UPDATE SET choices=excluded.choices,
   assisted=max(picnic_attempts.assisted,excluded.assisted),finished=excluded.finished`)
   .run(owner,event,path,review,Number(assisted),Number(done));
  if(!prior)return award(owner,event,now,()=>{save();record()},game,learned);
  return atomic(()=>{
   save();
   if(done&&learned)db.prepare('UPDATE picnic_rewards SET learning_word=? WHERE owner=? AND event=?').run(learned,owner,event);
   return {...read(owner,now),earned:false,duplicate:true};
  });
 }
 function choose(owner,wear){
  if(!['hat','scarf'].includes(wear))throw Object.assign(Error('OUTFIT'),{status:400});
  return atomic(()=>{
   if(read(owner).complete<1)throw Object.assign(Error('LOCKED'),{status:403});
   db.prepare('INSERT INTO picnic_outfits(owner,wear) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET wear=excluded.wear').run(owner,wear);
   return read(owner);
  });
 }
 function setPersonal(owner,on){
  if(typeof on!=='boolean')throw Object.assign(Error('PREFERENCE'),{status:400});
  return atomic(()=>{
   db.prepare('INSERT INTO picnic_preferences(owner,personal) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET personal=excluded.personal').run(owner,Number(on));
   if(!on)db.prepare('DELETE FROM picnic_interests WHERE owner=?').run(owner);
   return read(owner);
  });
 }
 function noteInterest(owner,topic,now=Date.now()){
  if(!allowed.has(topic))throw Object.assign(Error('TOPIC'),{status:400});
  return atomic(()=>{
   if(enabled.get(owner)?.personal!==1)throw Object.assign(Error('DISABLED'),{status:403});
   const day=todayKey(now),cutoff=todayKey(now-29*86400000);
   db.prepare('DELETE FROM picnic_interests WHERE owner=? AND day<?').run(owner,cutoff);
   db.prepare('INSERT OR IGNORE INTO picnic_interests(owner,topic,day) VALUES(?,?,?)').run(owner,topic,day);
   return read(owner,now);
  });
 }
 function weekly(owner,now=Date.now()){
  const end=todayKey(now),start=todayKey(now-6*86400000);
  const days=db.prepare(`SELECT count(*) days,coalesce(sum(talk),0) talk,coalesce(sum(book),0) book,
   coalesce(sum(word),0) word,coalesce(sum(play),0) play,coalesce(sum(test),0) test
   FROM growth_days WHERE owner=? AND day BETWEEN ? AND ?`).get(owner,start,end);
  const activities=db.prepare(`SELECT game,count(*) count FROM picnic_rewards
   WHERE owner=? AND day BETWEEN ? AND ? AND game IS NOT NULL GROUP BY game ORDER BY count DESC,game LIMIT 3`).all(owner,start,end);
  const pieces=db.prepare('SELECT coalesce(sum(awarded),0) n FROM picnic_rewards WHERE owner=? AND day BETWEEN ? AND ?').get(owner,start,end).n;
  const games=db.prepare('SELECT count(*) n FROM picnic_rewards WHERE owner=? AND day BETWEEN ? AND ? AND game IS NOT NULL').get(owner,start,end).n;
  const words=db.prepare(`SELECT learning_word word FROM picnic_rewards
   WHERE owner=? AND day BETWEEN ? AND ? AND learning_word IS NOT NULL
   GROUP BY learning_word ORDER BY max(rowid) DESC LIMIT 8`).all(owner,start,end).map(x=>x.word);
  const progress=db.prepare(`SELECT coalesce(sum(a.finished),0) finished,coalesce(sum(a.assisted),0) assisted
   FROM picnic_attempts a JOIN picnic_rewards r USING(owner,event) WHERE r.owner=? AND day BETWEEN ? AND ?`).get(owner,start,end);
  return {start,end,...days,activities,pieces,games,words,...progress,interest:read(owner,now).interest};
 }
 return {read,award,awardPicture,participate,choose,setPersonal,noteInterest,familiar,weekly,prune};
}

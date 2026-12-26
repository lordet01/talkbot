import {todayKey} from './growth.mjs';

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
 const allowed=new Set(['food','vehicles','animals','outside','colors','feelings']);
 const learning={
  basket:['apple','banana'],toy:['train'],animal:['dog'],clothes:['umbrella'],color:['red'],
  hide:[],story:['cat'],sound:['sun'],shop:['apple','banana'],feelings:['happy'],home:[],
  review:['apple','banana','train','dog','cat','umbrella','ball','red','blue','sun','happy']
 };
 const gameIds=new Set(['basket','toy','animal','clothes','color','hide','story','sound','shop','feelings','home','review']);
 const enabled=db.prepare('SELECT personal FROM picnic_preferences WHERE owner=?');
 const interest=db.prepare(`SELECT topic,count(*) n,max(day) latest FROM picnic_interests
  WHERE owner=? AND day>=? AND day<=? GROUP BY topic ORDER BY n DESC,latest DESC,topic LIMIT 1`);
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
  return {total,attempts,today,limit:3,complete,personal,interest:selected,lastWord:lastWord.get(owner)?.learning_word??null,wear:outfit.get(owner)?.wear??null,within:complete===scenes.length?0:total%3,scene:next.name,art:next.art,finished:complete===scenes.length};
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
  return {start,end,...days,activities,pieces,games,interest:read(owner,now).interest};
 }
 return {read,award,choose,setPersonal,noteInterest,weekly,prune};
}

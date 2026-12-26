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
 CREATE TABLE IF NOT EXISTS picnic_outfits(owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,wear TEXT NOT NULL CHECK(wear IN ('hat','scarf')));`);
 const outfit=db.prepare('SELECT wear FROM picnic_outfits WHERE owner=?');
 const count=db.prepare('SELECT count(*) n,coalesce(sum(awarded),0) total FROM picnic_rewards WHERE owner=?');
 const daily=db.prepare('SELECT coalesce(sum(awarded),0) n FROM picnic_rewards WHERE owner=? AND day=?');
 const has=db.prepare('SELECT 1 FROM picnic_rewards WHERE owner=? AND event=?');
 const add=db.prepare('INSERT INTO picnic_rewards(owner,event,day,awarded) VALUES(?,?,?,?)');
 function read(owner,now=Date.now()){
  const row=count.get(owner),total=row.total,attempts=row.n,today=daily.get(owner,todayKey(now)).n;
  const complete=Math.min(scenes.length,Math.floor(total/3));
  const next=scenes[Math.min(complete,scenes.length-1)];
  return {total,attempts,today,limit:3,complete,wear:outfit.get(owner)?.wear??null,within:complete===scenes.length?0:total%3,scene:next.name,art:next.art,finished:complete===scenes.length};
 }
 function award(owner,event,now=Date.now(),record=()=>{}){
  if(typeof event!=='string'||!/^[a-f0-9-]{36}:[1-9]\d{0,5}$/.test(event))throw Object.assign(Error('EVENT'),{status:400});
  return atomic(()=>{
   const before=read(owner,now);
   if(has.get(owner,event))return {...before,earned:false,duplicate:true};
   const earned=before.today<3&&!before.finished;
   add.run(owner,event,todayKey(now),Number(earned));record();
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
 return {read,award,choose};
}

import {randomUUID} from 'node:crypto';
import {todayKey} from './growth.mjs';
import {sceneOf,sceneTitle,contextLine} from './public/play-context.js';
import {groupOf,validEvent,roles} from './public/play-recall.js';

const day=86400000,ttl=14;
const disabled={enabled:false,version:0};
const fail=(status,code)=>{throw Object.assign(Error(code),{status})};
const ageOf=(date,now)=>(Date.parse(todayKey(now))-Date.parse(date))/day;
const allowed=(key,beat)=>sceneTitle(key)&&contextLine(beat,key)&&/^act-(?:[0-4]|stop|listenStop|go|listenGo|narrow|roof|open|red|blue|catch|roll|ride|door|turn)$/.test(beat);

// 0 and 1 retain the original consent and wire format. Only explicit
// opt-in (2) enables multiple scenes. No raw text, audio or prompt fields.
export function playMemory(db,atomic){
 db.exec(`CREATE TABLE IF NOT EXISTS play_memory(
  owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
  version TEXT NOT NULL,enabled INTEGER NOT NULL,scene TEXT,beat TEXT,day TEXT,source TEXT,
  session INTEGER NOT NULL DEFAULT 0,seq INTEGER NOT NULL DEFAULT 0,revision INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS play_scenes(
  owner TEXT NOT NULL REFERENCES play_memory(owner) ON DELETE CASCADE,
  id TEXT NOT NULL, key TEXT NOT NULL, beat TEXT NOT NULL, role TEXT, color TEXT,
  source TEXT NOT NULL, day TEXT NOT NULL, expires TEXT NOT NULL, paused TEXT,
  session INTEGER NOT NULL, seq INTEGER NOT NULL, schemaVersion INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(owner,id))`);
 if(!db.prepare('PRAGMA table_info(play_memory)').all().some(c=>c.name==='revision'))
  db.exec('ALTER TABLE play_memory ADD COLUMN revision INTEGER NOT NULL DEFAULT 0');
 const load=db.prepare('SELECT * FROM play_memory WHERE owner=?');
 const write=db.prepare('UPDATE play_memory SET scene=?,beat=?,day=?,source=?,session=?,seq=?,revision=revision+1 WHERE owner=?');
 const list=db.prepare('SELECT * FROM play_scenes WHERE owner=? AND expires>? ORDER BY day DESC,session DESC,seq DESC,id');
 const put=db.prepare(`INSERT OR REPLACE INTO play_scenes(owner,id,key,beat,role,color,source,day,expires,session,seq)
  VALUES(?,?,?,?,?,?,?,?,?,?,?)`);
 const remove=db.prepare('DELETE FROM play_scenes WHERE owner=? AND id=?');
 const clear=db.prepare('DELETE FROM play_scenes WHERE owner=?');
 function read(owner,now=Date.now()){
  if(!owner)return null;
  const row=load.get(owner);
  if(!row)return {...disabled};
  const state={enabled:!!row.enabled,version:row.version};
  if(row.enabled===2){
   const today=todayKey(now);
   const items=list.all(owner,today).filter(x=>x.schemaVersion===1&&groupOf(x.key)===x.id&&allowed(x.key,x.beat)&&ageOf(x.day,now)>=0)
    .slice(0,3).map(x=>({id:x.id,key:x.key,beat:x.beat,role:x.role===x.key&&roles[x.key]?x.key:null,
      color:x.id==='train'&&['red','blue'].includes(x.color)?x.color:null,source:x.source,
      age:ageOf(x.day,now),remaining:-ageOf(x.expires,now),paused:x.paused===today}));
   return {...state,mode:'multi',revision:row.revision,items};
  }
  if(!row.enabled||!allowed(row.scene,row.beat))return state;
  const age=ageOf(row.day,now);
  if(!(age>=0&&age<ttl))return state;
  return {...state,key:row.scene,beat:row.beat,age,source:row.source,
   transfer:age>=1&&age<=3&&['act-stop','act-listenStop'].includes(row.beat)};
 }
 function configure(owner,{version,action,id,revision},now=Date.now()){
  if(!owner)fail(403,'LOGIN');
  if(!['on','multi','off','clear','remove'].includes(action))fail(400,'CHOICE');
  return atomic(()=>{
   const current=read(owner,now),multi=current.mode==='multi';
   if(version!==current.version||multi&&revision!==current.revision)fail(409,'MEMORY_CHANGED');
   if(action==='on'&&current.enabled&&!multi||action==='multi'&&multi||action==='clear'&&!current.enabled)fail(400,'CHOICE');
   const row=load.get(owner);
   if(action==='remove'){
    if(!multi||!current.items.some(x=>x.id===id))fail(400,'CHOICE');
    remove.run(owner,id);
    db.prepare('UPDATE play_memory SET version=?,revision=revision+1 WHERE owner=?').run(randomUUID(),owner);
    return read(owner,now);
   }
   const mode=action==='clear'?row.enabled:action==='multi'?2:action==='on'?1:0;
   const keep=multi&&action==='on'&&list.all(owner,todayKey(now)).find(x=>ageOf(x.day,now)<ttl&&ageOf(x.day,now)>=0&&
     x.paused!==todayKey(now)&&allowed(x.key,x.beat)&&(!roles[x.key]||x.role===x.key));
   clear.run(owner);
   db.prepare(`INSERT INTO play_memory(owner,version,enabled) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET
    version=excluded.version,enabled=excluded.enabled,scene=NULL,beat=NULL,day=NULL,source=NULL,session=0,seq=0,revision=revision+1`)
    .run(owner,randomUUID(),mode);
   if(keep)write.run(keep.key,keep.beat,keep.day,keep.source,keep.session,keep.seq,owner);
   if(action==='multi'&&current.key){
    // Legacy rows cannot prove who chose the role. Preserve the scene and
    // original deadline, never infer a child's choice from a script label.
    put.run(owner,groupOf(row.scene),row.scene,row.beat,null,null,row.source,row.day,
      todayKey(now+(ttl-current.age)*day),row.session,row.seq);
   }
   return read(owner,now);
  });
 }
 function record(owner,version,landing,session,seq,source,now=Date.now(),proof={}){
  if(!owner||!Number.isSafeInteger(session)||session<1||!Number.isSafeInteger(seq)||seq<1||
     !['touch','voice','text'].includes(source))return;
  return atomic(()=>{
   const row=load.get(owner);
   if(!row?.enabled||version!==row.version||session<row.session||session===row.session&&seq<row.seq)return;
   if(session===row.session&&seq===row.seq)return read(owner,now);
   const {stage,topic}=landing||{};
   if(row.enabled===2){
    if(proof.schema!==1||!Number.isSafeInteger(proof.revision)||proof.revision<0||proof.revision>row.revision||
      proof.revision!==row.revision&&session!==row.session)return;
    const today=todayKey(now),id=groupOf(topic);
    if(proof.dismiss&&stage==='aside'&&['skipTrain','different','decline','noDog'].includes(topic)){
     if(typeof proof.dismiss!=='string'||!list.all(owner,today).some(x=>x.id===proof.dismiss))return;
     db.prepare('UPDATE play_scenes SET paused=? WHERE owner=? AND id=?').run(today,owner,proof.dismiss);
    }else{
     if(!allowed(topic,stage)||!validEvent(topic,stage,proof.event,source))return;
     const before=list.all(owner,today).find(x=>x.id===id&&x.day===today);
     const same=before?.key===topic;
     const role=proof.event==='role'?topic:same?before.role:null;
     const color=proof.event==='color'?stage.slice(4):before?.color??null;
     const beat=proof.event==='color'?same?before.beat:'act-0':stage;
     put.run(owner,id,topic,beat,role,color,source,today,todayKey(now+30*day),session,seq);
     for(const old of list.all(owner,today).slice(3))remove.run(owner,old.id);
    }
    write.run(null,null,null,null,session,seq,owner);
   }else if(['rest','dislike'].includes(stage)||stage==='aside'&&['decline','noDog','skipTrain','different'].includes(topic)){
    write.run(null,null,null,null,session,seq,owner);
   }else if(sceneOf(landing)&&allowed(topic,stage)){
    write.run(topic,stage,todayKey(now),source,session,seq,owner);
   }else return;
   return read(owner,now);
  });
 }
 return {read,configure,record,prune(now=Date.now()){
  db.prepare('UPDATE play_memory SET scene=NULL,beat=NULL,day=NULL,source=NULL WHERE day<?').run(todayKey(now-(ttl-1)*day));
  db.prepare('DELETE FROM play_scenes WHERE expires<=?').run(todayKey(now));
 }};
}

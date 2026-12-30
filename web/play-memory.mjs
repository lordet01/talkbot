import {randomUUID} from 'node:crypto';
import {todayKey} from './growth.mjs';
import {sceneOf,sceneTitle,contextLine} from './public/play-context.js';

const day=86400000,ttl=14;
const disabled={enabled:false,version:0};
const fail=(status,code)=>{throw Object.assign(Error(code),{status})};

// A single expiring bookmark, independent of transcript and photo consent.
// No name, utterance, audio, account identifier or free-form model output.
export function playMemory(db,atomic){
 db.exec('CREATE TABLE IF NOT EXISTS play_memory('+
  'owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,'+
  'version TEXT NOT NULL,enabled INTEGER NOT NULL,scene TEXT,beat TEXT,day TEXT,source TEXT,'+
  'session INTEGER NOT NULL DEFAULT 0,seq INTEGER NOT NULL DEFAULT 0)');
 const load=db.prepare('SELECT * FROM play_memory WHERE owner=?');
 const write=db.prepare('UPDATE play_memory SET scene=?,beat=?,day=?,source=?,session=?,seq=? WHERE owner=?');
 const expire=db.prepare('UPDATE play_memory SET scene=NULL,beat=NULL,day=NULL,source=NULL WHERE day<?');
 function read(owner,now=Date.now()){
  if(!owner)return null;
  const row=load.get(owner);
  if(!row)return {...disabled};
  const state={enabled:!!row.enabled,version:row.version};
  if(!row.enabled||!sceneTitle(row.scene)||!contextLine(row.beat,row.scene))return state;
  const age=(Date.parse(todayKey(now))-Date.parse(row.day))/day;
  if(!(age>=0&&age<ttl))return state;
  return {...state,key:row.scene,beat:row.beat,age,source:row.source,
   transfer:age>=1&&age<=3&&['act-stop','act-listenStop'].includes(row.beat)};
 }
 function configure(owner,{version,action}){
  if(!owner)fail(403,'LOGIN');
  if(!['on','off','clear'].includes(action))fail(400,'CHOICE');
  return atomic(()=>{
   const current=read(owner);
   if(version!==current.version)fail(409,'MEMORY_CHANGED');
   if(action==='on'&&current.enabled||action==='clear'&&!current.enabled)fail(400,'CHOICE');
   db.prepare('INSERT INTO play_memory(owner,version,enabled) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET '+
    'version=excluded.version,enabled=excluded.enabled,scene=NULL,beat=NULL,day=NULL,source=NULL,session=0,seq=0')
    .run(owner,randomUUID(),Number(action!=='off'));
   return read(owner);
  });
 }
 function record(owner,version,landing,session,seq,source,now=Date.now()){
  const row=owner&&load.get(owner);
  if(!row?.enabled||version!==row.version||session<row.session||
    !Number.isSafeInteger(seq)||seq<1||session===row.session&&seq<=row.seq)return;
  const {stage,topic}=landing||{};
  const scene=sceneOf(landing);
  // Never promote a teacher's suggestion, a replay, an uncertain guess,
  // a real-life story or a relative to a memory of shared play.
  if(!['touch','voice','text'].includes(source))return;
  if(['rest','dislike'].includes(stage)||stage==='aside'&&['decline','noDog','skipTrain','different'].includes(topic)){
   write.run(null,null,null,null,session,seq,owner);
  }else if(scene&&sceneTitle(topic)&&contextLine(stage,topic)&&
     !['act-wait','act-listen','act-help','act-wave','act-recall','act-cars','act-echo','act-sound','act-tunnel','act-greet','act-roles','act-how','act-busWord','act-trainWord','act-dogWord','act-ballWord'].includes(stage)){
   write.run(topic,stage,todayKey(now),source,session,seq,owner);
  }else return;
  return read(owner,now);
 }
 return {read,configure,record,prune(now=Date.now()){expire.run(todayKey(now-(ttl-1)*day))}};
}

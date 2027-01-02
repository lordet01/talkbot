import {randomUUID} from 'node:crypto';
import {todayKey} from './growth.mjs';
import {validStory} from './public/story-memory.js';

const day=86400000;
const age=(today,date)=>(Date.parse(today)-Date.parse(date))/day;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};

// Separate opt-in, retention and revocation from transcripts, play and interests.
export function storyMemory(db,atomic){
 db.exec(`CREATE TABLE IF NOT EXISTS story_preferences(
  owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
  version TEXT NOT NULL,enabled INTEGER NOT NULL,revision INTEGER NOT NULL DEFAULT 0,
  session INTEGER NOT NULL DEFAULT 0,seq INTEGER NOT NULL DEFAULT 0,offered TEXT);
 CREATE TABLE IF NOT EXISTS story_facts(
  owner TEXT NOT NULL REFERENCES story_preferences(owner) ON DELETE CASCADE,
  kind TEXT NOT NULL,topic TEXT NOT NULL,told TEXT NOT NULL,happened TEXT NOT NULL,
  revision INTEGER NOT NULL,used TEXT, PRIMARY KEY(owner,kind,topic))`);
 const pref=db.prepare('SELECT * FROM story_preferences WHERE owner=?');
 const facts=db.prepare('SELECT * FROM story_facts WHERE owner=? AND told BETWEEN ? AND ? ORDER BY revision DESC');
 const remove=db.prepare('DELETE FROM story_facts WHERE owner=? AND kind=? AND topic=?');
 const clear=db.prepare('DELETE FROM story_facts WHERE owner=?');
 function read(owner,now=Date.now()){
  if(!owner)return null;
  const p=pref.get(owner),today=todayKey(now);
  const data={enabled:!!p?.enabled,version:p?.version??0,revision:p?.revision??0,items:[]};
  if(data.enabled)data.items=facts.all(owner,todayKey(now-29*day),today)
   .filter(x=>validStory(x.kind,x.topic)).slice(0,8)
   .map(x=>({id:x.kind+'-'+x.topic,kind:x.kind,topic:x.topic,told:age(today,x.told),age:age(today,x.happened),
    used:!!x.used,paused:p.offered===today}));
  return data;
 }
 function configure(owner,{action,version,revision,id},now=Date.now()){
  if(!owner)fail(403,'LOGIN');
  return atomic(()=>{
   const prior=read(owner,now);
   if(version!==prior.version||revision!==prior.revision)fail(409,'STORY_CHANGED');
   if(!['on','off','remove','clear'].includes(action)||prior.enabled===(action==='on'))fail(400,'CHOICE');
   if(action==='remove'){
    const item=prior.items.find(x=>x.id===id);
    if(!item)fail(400,'CHOICE');
    remove.run(owner,item.kind,item.topic);
   }else clear.run(owner);
   db.prepare(`INSERT INTO story_preferences(owner,version,enabled) VALUES(?,?,?)
    ON CONFLICT(owner) DO UPDATE SET version=excluded.version,enabled=excluded.enabled,
    revision=revision+1,offered=CASE WHEN ? THEN offered ELSE NULL END`)
     .run(owner,randomUUID(),Number(action!=='off'),Number(action==='remove'));
   return read(owner,now);
  });
 }
 function record(owner,version,session,seq,note,now=Date.now()){
  if(!owner||!note||!Number.isSafeInteger(session)||session<=0||!Number.isSafeInteger(seq)||seq<=0)return;
  const {kind,topic,offset}=note;
  if(!validStory(kind,topic)||![0,1].includes(offset)||kind==='like'&&offset)return;
  return atomic(()=>{
   const p=pref.get(owner);
   if(!p?.enabled||p.version!==version||session<p.session||session===p.session&&seq<=p.seq)return;
   const today=todayKey(now);
   let happened=todayKey(now-offset*day);
   if(note.replace!==undefined){
    if(note.revision!==p.revision)return;
    const prior=read(owner,now).items.find(x=>x.id===note.replace&&x.kind===kind&&x.topic!==topic);
    if(!prior)return;
    remove.run(owner,prior.kind,prior.topic);
    if(kind!=='like')happened=todayKey(now-prior.age*day);
   }
   db.prepare('UPDATE story_preferences SET revision=revision+1,session=?,seq=? WHERE owner=?').run(session,seq,owner);
   db.prepare(`INSERT OR REPLACE INTO story_facts(owner,kind,topic,told,happened,revision)
    VALUES(?,?,?,?,?,?)`).run(owner,kind,topic,today,happened,p.revision+1);
   db.prepare('DELETE FROM story_facts WHERE owner=? AND revision NOT IN (SELECT revision FROM story_facts WHERE owner=? ORDER BY revision DESC LIMIT 8)').run(owner,owner);
   return read(owner,now);
  });
 }
 // A reminder is claimed once across tabs. Explicit questions still work.
 // Reading a fact can never extend its life.
 function recall(owner,{version,revision,id,auto,told},now=Date.now()){
  if(!owner)return false;
  return atomic(()=>{
   const state=read(owner,now);
   if(!state.enabled||version!==state.version||revision!==state.revision)return false;
   const item=state.items.find(x=>x.id===id);
   if(!item||item.told!==told)return false;
   if(auto){
    if(item.paused||item.used||!item.told)return false;
    db.prepare('UPDATE story_preferences SET offered=? WHERE owner=?').run(todayKey(now),owner);
    db.prepare('UPDATE story_facts SET used=? WHERE owner=? AND kind=? AND topic=?').run(todayKey(now),owner,item.kind,item.topic);
   }
   return true;
  });
 }
 return {read,configure,record,recall,prune(now=Date.now()){
  db.prepare('DELETE FROM story_facts WHERE told<?').run(todayKey(now-29*day));
  db.prepare('UPDATE story_preferences SET offered=NULL WHERE offered<?').run(todayKey(now));
 }};
}

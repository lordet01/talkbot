import {isFriend} from './public/friends.js';
import {randomUUID} from 'node:crypto';
import {safetyRisk} from './public/safety.js';

function fail(status,message){throw Object.assign(Error(message),{status})}
function clean(value,max){
 if(typeof value!=='string'||value.length>max)fail(400,'MESSAGE');
 return safetyRisk(value.normalize('NFKC'))?'[민감한 내용 생략]':value.trim();
}
function validate(row){
 if(!row||!Number.isInteger(row.seq)||row.seq<1||row.seq>5000||
    !['user','assistant'].includes(row.role)||!['text','voice','quiz'].includes(row.kind)||
    !Number.isInteger(row.lang)||row.lang<0||row.lang>3||
    !isFriend(row.buddy)||
    !Number.isSafeInteger(row.time)||row.time<1||row.time>8640000000000000)fail(400,'MESSAGE');
 const text=clean(row.text,600);
 if(!text)fail(400,'MESSAGE');
 return [row.seq,row.role,row.kind,row.lang,row.buddy,row.time,text,clean(row.ko??'',600)];
}

export function archive(db){
 db.exec(`
 CREATE TABLE IF NOT EXISTS history_opt_in(
   owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE
 );
 CREATE TABLE IF NOT EXISTS journals(
   number INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
   owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE, started INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS journal_owner ON journals(owner,number DESC);
 CREATE TABLE IF NOT EXISTS journal_lines(
   journal TEXT NOT NULL REFERENCES journals(id) ON DELETE CASCADE,
   seq INTEGER NOT NULL, role TEXT NOT NULL, kind TEXT NOT NULL, lang INTEGER NOT NULL,
   buddy INTEGER NOT NULL, time INTEGER NOT NULL, text TEXT NOT NULL, ko TEXT NOT NULL,
   PRIMARY KEY(journal,seq)
 );`);
 const enabled=owner=>!!owner&&!!db.prepare('SELECT 1 FROM history_opt_in WHERE owner=?').get(owner);
 const owns=db.prepare('SELECT started FROM journals WHERE owner=? AND id=?');
 const insert=db.prepare('INSERT INTO journal_lines VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(journal,seq) DO NOTHING');
 const list=db.prepare(`SELECT id,started,number,
   (SELECT text FROM journal_lines WHERE journal=j.id ORDER BY role DESC,seq LIMIT 1) preview,
   (SELECT count(*) FROM journal_lines WHERE journal=j.id) count
   FROM journals j WHERE owner=? AND number<? ORDER BY number DESC LIMIT 26`);
 function handle(owner,chat,op,data){
  if(!owner)fail(403,'LOGIN');
  if(op==='preference'){
   if(typeof data.enabled!=='boolean')fail(400,'PREFERENCE');
   if(data.enabled)db.prepare('INSERT OR IGNORE INTO history_opt_in VALUES(?)').run(owner);
   else db.prepare('DELETE FROM history_opt_in WHERE owner=?').run(owner);
   return {enabled:enabled(owner)};
  }
  if(op==='list'){
   const cursor=data.before??Number.MAX_SAFE_INTEGER;
   if(!Number.isSafeInteger(cursor)||cursor<1)fail(400,'CURSOR');
   const items=list.all(owner,cursor);
   return {items:items.slice(0,25),more:items.length>25,enabled:enabled(owner)};
  }
  const id=data.id;
  if(typeof id!=='string'||id.length!==36)fail(400,'ID');
  if(op==='append'){
   if(!enabled(owner))fail(403,'DISABLED');
   if(!chat||chat.owner!==owner||chat.journal!==id||Date.now()-chat.at>900000)fail(409,'RESTART');
   if(!Array.isArray(data.rows)||!data.rows.length||data.rows.length>24)fail(400,'BATCH');
   const rows=data.rows.map(validate);
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!chat.created){
     db.prepare('INSERT INTO journals(id,owner,started) VALUES(?,?,?)').run(id,owner,chat.started);
    }else if(!owns.get(owner,id))fail(404,'MISSING');
    for(const row of rows)insert.run(id,...row);
    db.exec('COMMIT');
    chat.created=true;
   }catch(err){db.exec('ROLLBACK');throw err}
   return {ok:true};
  }
  const entry=owns.get(owner,id);
  if(!entry)fail(404,'MISSING');
  if(op==='remove'){
   db.prepare('DELETE FROM journals WHERE owner=? AND id=?').run(owner,id);
   if(chat?.journal===id)chat.journal=null;
   return {ok:true};
  }
  if(op==='read'){
   const rows=db.prepare('SELECT seq,role,kind,lang,buddy,time,text,ko FROM journal_lines WHERE journal=? ORDER BY seq').all(id);
   return {id,started:entry.started,rows};
  }
  fail(404,'NOT_FOUND');
 }
 return {enabled,handle,begin:()=>({journal:randomUUID(),started:Date.now()})};
}

import {setupFeedback,feedback} from './feedback.mjs';
import {isFriend} from './public/friends.js';
import {randomUUID} from 'node:crypto';
import {safetyRisk} from './public/safety.js';

function fail(status,message){throw Object.assign(Error(message),{status})}
function clean(value,max){
 if(typeof value!=='string'||value.length>max)fail(400,'MESSAGE');
 return safetyRisk(value.normalize('NFKC'))?'[민감한 내용 생략]':value.trim();
}
const origins=new Set(['transcript','realtime','partial','prompt','lesson','book','guided','math','worksheet','screen','typed']);
function facts(row){
 const {source,callNo=null,usedHint=null,responseMs=null}=row;
 if(source!==undefined&&!origins.has(source))fail(400,'SOURCE');
 if(callNo!==null&&(!Number.isSafeInteger(callNo)||callNo<1||callNo>5000))fail(400,'CALL');
 if(usedHint!==null&&typeof usedHint!=='boolean')fail(400,'HELP');
 if(responseMs!==null&&(!Number.isInteger(responseMs)||responseMs<0||responseMs>120000))fail(400,'WAIT');
 if((usedHint!==null||responseMs!==null)&&(row.role!=='user'||row.kind!=='voice'))fail(400,'MESSAGE');
 return [source??'legacy',callNo,usedHint===null?null:Number(usedHint),responseMs];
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
 setupFeedback(db);
 const report=feedback(db);
 const saveFact=db.prepare('INSERT INTO journal_facts(journal,seq,received,source,call_no,help,wait_ms) VALUES(?,?,?,?,?,?,?)');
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
   const rows=data.rows.map(row=>({line:validate(row),meta:facts(row)}));
   const received=Date.now();
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!chat.created){
     db.prepare('INSERT INTO journals(id,owner,started) VALUES(?,?,?)').run(id,owner,chat.started);
    }else if(!owns.get(owner,id))fail(404,'MISSING');
    for(const {line,meta} of rows){
     if(insert.run(id,...line).changes)saveFact.run(id,line[0],received,...meta);
    }
    db.exec('COMMIT');
    chat.created=true;
   }catch(err){db.exec('ROLLBACK');throw err}
   chat.at=received;
   return {ok:true,received};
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
 // Re-read consent and the original journal on every request. The
 // reward ledger contains no transcript. Restrict examples to short
 // English learning phrases, excluding names, numbers and free-form text.
 function examples(owner,now){
  if(!enabled(owner))return [];
  const start=Math.floor((now+9*3600000)/86400000)*86400000-9*3600000-6*86400000;
  const lines=db.prepare(`SELECT l.text FROM journals j JOIN journal_lines l ON l.journal=j.id
   JOIN journal_facts f ON f.journal=l.journal AND f.seq=l.seq
   WHERE j.owner=? AND l.role='user' AND l.kind='voice' AND f.source='transcript'
    AND f.received BETWEEN ? AND ? ORDER BY f.received DESC,l.seq DESC LIMIT 100`).all(owner,start,now);
  const phrases=new Map();
  for(const {text} of lines){
   if(!/^(?:(?:i (?:like|want|love)|it['’]s|i see|can i have|hi,?|hello,?) )?(?:(?:a|an|the|some) )?(?:apple|banana|milk|strawberry|bread|dog|cat|ball|train|rabbit|bunny|sun|car|umbrella|red|blue|teddy|puppy|book|water|dinosaur)s?(?:,? please)?[.?!]?$/i.test(text))continue;
   phrases.set(text.toLowerCase().replace(/[.?!]/g,''),text);
   if(phrases.size===2)break;
  }
  return [...phrases.values()];
 }
 return {enabled,handle,report,examples,begin:()=>({journal:randomUUID(),started:Date.now()})};
}

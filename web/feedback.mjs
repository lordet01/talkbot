import {friends} from './public/friends.js';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {once} from 'node:events';
import {parseArgs} from 'node:util';

const day=86400000,offset=9*3600000;
const iso=t=>new Date(t).toISOString();
const date=t=>iso(t+offset).slice(0,10);
const fail=code=>{throw Object.assign(Error(code),{status:400})};
function midnight(value){
 if(typeof value!=='string'||!/^20\d\d-\d\d-\d\d$/.test(value))fail('DATE');
 const t=Date.parse(value+'T00:00:00+09:00');
 if(!Number.isFinite(t)||date(t)!==value)fail('DATE');
 return t;
}
function range({from,to}){
 const start=from==null?0:midnight(from),end=to==null?Number.MAX_SAFE_INTEGER:midnight(to)+day;
 if(start>=end)fail('DATE');
 return {start,end};
}
const columnNames=['profile_id','conversation_id','seq','call_no','started_at','received_at','client_at','date_kst',
 'role','channel','source','target_language','character','text','translation_ko','used_hint','response_ms','redacted'];
const csv=value=>{
 const s=String(value??'');
 return '"'+(/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
};
function encode(r,profile,format){
 const values=[profile,r.journal,r.seq,r.call_no,iso(r.started),r.received==null?null:iso(r.received),
  iso(r.time),date(r.received??r.started),r.role,r.kind,r.source,['ko','en','ja','zh'][r.lang],
  friends[r.buddy].id,r.text,r.ko,r.help==null?null:!!r.help,r.wait_ms,
  r.text==='[민감한 내용 생략]'||r.ko==='[민감한 내용 생략]'];
 if(format==='csv')return values.map(csv).join(',')+'\r\n';
 return JSON.stringify(Object.fromEntries(columnNames.map((key,i)=>[key,values[i]])))+'\n';
}

// The event index carries timing and provenance, never a second copy of the text.
// The FK removes it on journal, profile or account deletion.
export function setupFeedback(db){
 db.exec(`CREATE TABLE IF NOT EXISTS journal_facts(
  event INTEGER PRIMARY KEY AUTOINCREMENT,
  journal TEXT NOT NULL,seq INTEGER NOT NULL,
  received INTEGER,source TEXT NOT NULL,call_no INTEGER,help INTEGER,wait_ms INTEGER,
  UNIQUE(journal,seq),
  FOREIGN KEY(journal,seq) REFERENCES journal_lines(journal,seq) ON DELETE CASCADE
 );`);
 db.exec(`INSERT INTO journal_facts(journal,seq,source)
  SELECT l.journal,l.seq,'legacy' FROM journal_lines l WHERE NOT EXISTS
  (SELECT 1 FROM journal_facts f WHERE f.journal=l.journal AND f.seq=l.seq)
  ORDER BY l.rowid`);
}

export function feedback(db){
 const scope=` FROM journals j JOIN journal_facts f ON f.journal=j.id
  JOIN journal_lines l ON l.journal=f.journal AND l.seq=f.seq
  WHERE j.owner=? AND coalesce(f.received,j.started)>=? AND coalesce(f.received,j.started)<?
  AND (?=0 OR l.kind='voice')`;
 const last=db.prepare('SELECT coalesce(max(f.event),0) AS n FROM journal_facts f JOIN journals j ON j.id=f.journal WHERE j.owner=?');
 const stats=db.prepare(`SELECT count(*) AS lines,count(DISTINCT j.id) AS conversations,
  count(DISTINCT CASE WHEN l.role='user' THEN date(coalesce(f.received,j.started)/1000,'unixepoch','+9 hours') END) AS days,
  count(*) FILTER(WHERE l.role='user' AND l.kind='voice') AS voiceInputs,
  count(*) FILTER(WHERE l.role='assistant' AND l.kind='voice') AS voiceOutputs,
  count(*) FILTER(WHERE f.help=1) AS withHelp,count(f.help) AS helpSamples,
  count(f.wait_ms) AS timed,round(avg(f.wait_ms)) AS meanResponseMs,
  count(*) FILTER(WHERE l.text='[민감한 내용 생략]' OR l.ko='[민감한 내용 생략]') AS redacted`+scope+' AND f.event<=?');
 const batch=db.prepare(`SELECT f.*,j.started,l.time,l.role,l.kind,l.lang,l.buddy,l.text,l.ko`+scope+
  ' AND f.event>? AND f.event<=? ORDER BY f.event LIMIT 251');
 function report(owner,profile,op,data){
  const {start,end}=range(data);
  if(data.channel!=null&&!['all','voice'].includes(data.channel))fail('CHANNEL');
  const args=[owner,start,end,Number(data.channel==='voice')];
  const max=last.get(owner).n;
  const through=data.through??max,after=data.after??0;
  if(![through,after].every(n=>Number.isSafeInteger(n)&&n>=0)||after>through)fail('CURSOR');
  if(op==='analysis')return {profileId:profile,today:date(Date.now()),through,...stats.get(...args,through)};
  const {format}=data;
  if(!['jsonl','csv'].includes(format))fail('FORMAT');
  const rows=batch.all(...args,after,through);
  const more=rows.length>250;
  if(more)rows.pop();
  const header=format==='csv'&&!after?'\ufeff'+columnNames.join(',')+'\r\n':'';
  return {profileId:profile,through,count:rows.length,next:more?rows.at(-1).event:null,
   content:header+rows.map(row=>encode(row,profile,format)).join('')};
 }
 return report;
}

// Read-only operator export. A single explicit profile is required. Nothing
// enumerates families or writes a transcript to server files or app logs.
async function main(){
 const options=Object.fromEntries(['profile','from','to','format','channel'].map(k=>[k,{type:'string'}]));
 const {values:v}=parseArgs({options});
 if(!v.profile||!process.env.DB_FILE)throw Error('PROFILE');
 const db=new DatabaseSync(process.env.DB_FILE,{readOnly:true});
 try{
  db.exec('BEGIN');
  const match=db.prepare('SELECT learner FROM learner_profiles WHERE id=?').get(v.profile);
  if(!match)throw Error('PROFILE');
  const read=feedback(db),get=(op,data)=>read(match.learner,v.profile,op,data);
  const summary=get('analysis',v);
  if(!v.format||v.format==='summary'){console.log(JSON.stringify(summary));return}
  let after=0;
  do{
   const block=get('export',{...v,after,through:summary.through});
   if(!process.stdout.write(block.content))await once(process.stdout,'drain');
   after=block.next;
  }while(after!=null);
 }finally{db.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url))main().catch(()=>{
 console.error('Check DB_FILE and --profile <uuid> [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--channel voice|all] [--format summary|jsonl|csv]');
 process.exitCode=1;
});

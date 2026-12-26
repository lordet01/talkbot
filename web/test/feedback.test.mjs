import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {accounts} from '../auth.mjs';

function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'talky-report-'));
 const path=join(dir,'qa.sqlite');
 const app=accounts(path,false);
 const user=app.create({setHeader(){}},'test-family');
 const profile=app.profiles.active(user);
 const owner=user.learner;
 const chat={owner,at:Date.now(),...app.history.begin()};
 const history=(op,data)=>app.history.handle(owner,chat,op,data);
 history('preference',{enabled:true});
 const append=rows=>history('append',{id:chat.journal,rows});
 const report=(data={},op='export')=>app.history.report(owner,profile,op,{format:'jsonl',...data});
 const stats=(data={})=>report(data,'analysis');
 const cli=(...args)=>spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../feedback.mjs',import.meta.url)),...args],
   {encoding:'utf8',env:{DB_FILE:path}});
 t.after(()=>{app.close();rmSync(dir,{force:true,recursive:true})});
 return {app,path,profile,owner,append,report,stats,chat,cli};
}
const row=(seq,extra={})=>({seq,role:'user',kind:'voice',source:'transcript',callNo:1,text:'I like pears.',lang:1,buddy:5,time:123,...extra});

test('rolling writes survive replay, preserve KST day and prevent spreadsheet injection',t=>{
 const {path,append,stats,report,cli,profile}=fixture(t);
 const batch=[row(1,{role:'assistant',source:'prompt',text:'What would you like?'}),row(2,{responseMs:1455,usedHint:true}),
  row(3,{text:'  =1+1,"YES"\nline 2',kind:'text',source:'typed',callNo:null}),row(4,{text:'전화번호 123456789',usedHint:false})];
 append(batch);append(batch);
 const s=stats({channel:'voice'});
 assert.deepEqual([s.days,s.lines,s.helpSamples,s.withHelp,s.timed,s.meanResponseMs,s.voiceInputs,s.voiceOutputs],[1,3,2,1,1,1455,2,1]);
 const csv=report({format:'csv'}).content;
 assert.match(csv,/^\ufeffprofile_id/);assert.match(csv,/"'=1\+1,""YES""/);
 assert.doesNotMatch(csv,/123456789|test-family/);
 const rows=report({channel:'voice'}).content.trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.at(-1).redacted,true);
 assert.equal(rows[0].character,'talky');
 assert.equal(rows[1].date_kst,s.today);
 assert.equal(cli('--profile',profile,'--format','csv').stdout,csv);
 assert.deepEqual(JSON.parse(cli('--profile',profile).stdout),stats());
 assert.equal(cli().status,1);assert.equal(cli('--profile','not-found').status,1);
 const db=new DatabaseSync(path);
 db.prepare('UPDATE journal_facts SET received=? WHERE seq<3').run(Date.parse('2026-10-31T14:59:59.999Z'));
 db.prepare('UPDATE journal_facts SET received=? WHERE seq>=3').run(Date.parse('2026-10-31T15:00:00Z'));
 db.close();
 assert.equal(report({from:'2026-10-31',to:'2026-10-31'}).count,2);
 assert.equal(stats({from:'2026-11-01',to:'2026-11-01'}).lines,2);
});

test('large exports use a fixed upper bound across pages, with clear validation',t=>{
 const {append,stats,report}=fixture(t);
 for(let i=0;i<13;i++)append(Array.from({length:20},(_,n)=>row(i*20+n+1)));
 const {through}=stats();
 const a=report({through});
 append([row(261)]);
 const b=report({through,after:a.next});
 assert.equal(a.count,250);
 assert.equal(b.count,10);
 assert.equal(b.next,null);
 assert.equal(stats().lines,261);
 assert.equal(new Set((a.content+b.content).trim().split('\n').map(s=>JSON.parse(s).seq)).size,260);
 for(const args of [{format:'sql'},{from:'2026-02-29'},{from:'2026-04-03',to:'2026-04-02'},{after:-1},{through:0,after:1},{channel:'bad'}])
  assert.throws(()=>report(args),{status:400});
 for(const bad of [{usedHint:4},{responseMs:-1},{source:'unknown'},{callNo:0},{role:'assistant',usedHint:true}]){
  assert.throws(()=>append([row(262),row(263,bad)]),{status:400});
 }
 assert.equal(stats().lines,261);
});

test('legacy rows are indexed once and profile erasure cascades to event metadata',t=>{
 const {path,append,app,profile,owner,chat}=fixture(t);
 append([row(1)]);
 const db=new DatabaseSync(path);
 db.exec('DROP TABLE journal_facts');
 for(let i=0;i<2;i++){
  const restored=accounts(path,false);
  const result=restored.history.report(owner,profile,'export',{format:'jsonl'});
  const item=JSON.parse(result.content);
  assert.equal(item.source,'legacy');assert.equal(item.received_at,null);
  assert.equal(item.conversation_id,chat.journal);
  restored.close();
 }
 const res={setHeader(){}},session=app.create(res,owner);
 app.revoke(res,session,true);
 assert.equal(db.prepare('SELECT count(*) n FROM journal_facts').get().n,0);
 db.close();
});

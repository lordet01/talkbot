// One row per active day, independent of optional transcript storage.
const goal=5,week=7,windowDays=35,minPeers=10;
const dayMs=86400000;
const dayNumber=now=>Math.floor((Number(now)+9*3600000)/dayMs);
const iso=day=>new Date(day*dayMs).toISOString().slice(0,10);
export const todayKey=(now=Date.now())=>iso(dayNumber(now));
const kinds=['talk','book','word','play','test'];
const bands=new Set(['4-5','6-7','8-9','10-12']);
const rounded=(count,total)=>5*Math.round(20*count/total);
function invalid(code){throw Object.assign(Error(code),{status:400})}

export function growthStore(db){
 db.exec(`
  CREATE TABLE IF NOT EXISTS growth_days(
   owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
   day TEXT NOT NULL, talk INTEGER NOT NULL DEFAULT 0, book INTEGER NOT NULL DEFAULT 0,
   word INTEGER NOT NULL DEFAULT 0, play INTEGER NOT NULL DEFAULT 0, test INTEGER NOT NULL DEFAULT 0,
   PRIMARY KEY(owner,day)
  );
  CREATE TABLE IF NOT EXISTS growth_opt_in(
   owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
   band TEXT NOT NULL, since TEXT NOT NULL, baseline INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS growth_band ON growth_opt_in(band,owner);
 `);
 // Only these fixed identifiers are ever interpolated into SQL.
 const tally=kinds.join('+');
 const add=new Map(kinds.map(kind=>[kind,db.prepare(`
  INSERT INTO growth_days(owner,day,${kind}) VALUES(?,?,1)
  ON CONFLICT(owner,day) DO UPDATE SET ${kind}=${kind}+1`)]));
 function record(owner,kind,now=Date.now()){
  const statement=add.get(kind);
  if(!statement)invalid('KIND');
  statement.run(owner,todayKey(now));
 }

 // Switching bands or opting back in starts a new contribution window.
 // Subtract even today's pre-enrollment activity, without saving timestamps.
 const join=db.prepare(`
  INSERT INTO growth_opt_in(owner,band,since,baseline)
  VALUES(?,?,?,coalesce((SELECT ${tally} FROM growth_days WHERE owner=? AND day=?),0))
  ON CONFLICT(owner) DO UPDATE SET band=excluded.band,since=excluded.since,baseline=excluded.baseline
  WHERE growth_opt_in.band<>excluded.band`);
 const leave=db.prepare('DELETE FROM growth_opt_in WHERE owner=?');
 function enroll(owner,band,now=Date.now()){
  if(band===null){leave.run(owner);return}
  if(!bands.has(band))invalid('BAND');
  const date=todayKey(now);
  join.run(owner,band,date,owner,date);
 }
 // A family contributes at most one vote, even with multiple participating
 // siblings. Standalone growth stores may still only have legacy learner IDs.
 const hasProfiles=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='learner_profiles'").get();
 const profileJoin=hasProfiles?'LEFT JOIN learner_profiles f ON f.learner=p.owner':'';
 const household=hasProfiles?'coalesce(f.account,p.owner)':'p.owner';
 const membership=db.prepare(`SELECT p.band,${household} AS family FROM growth_opt_in p ${profileJoin}
  WHERE p.owner=? AND p.since<=?`);
 const cohort=`
  WITH daily AS (
   SELECT d.owner,${household} AS family,(${tally}) - CASE WHEN d.day=p.since THEN p.baseline ELSE 0 END AS n
   FROM growth_opt_in p JOIN growth_days d ON d.owner=p.owner AND d.day>=p.since
   ${profileJoin}
   WHERE p.band=? AND ${household}<>? AND d.day BETWEEN ? AND ?
  ), weekly AS (
   SELECT owner,family,sum(min(?,n)) AS points FROM daily WHERE n>0 GROUP BY owner,family
  )`;
 const comparison=db.prepare(`${cohort}
  SELECT sum(points) AS points,count(*) AS participants
  FROM (SELECT avg(points) AS points FROM weekly GROUP BY family) HAVING count(*)>=?`);
 function peers(owner,today,start){
  const {band,family}=membership.get(owner,today)??{};
  if(!band)return {band:null,state:'off',average:null};
  const group=comparison.get(band,family,start,today,goal,minPeers);
  if(!group)return {band,state:'waiting',average:null};
  const average=rounded(group.points,group.participants*week*goal);
  return {band,state:'ready',average};
 }

 // The course table is created by courses() after the growth store opens.
 // Resolve it lazily, only on the detailed comparison screen. Missing profiles
 // still participate with zero progress. Each book or practice key counts once.
 let totals;
 function courseComparison(owner,booksTotal,wordsTotal,now=Date.now()){
  const today=todayKey(now),start=iso(dayNumber(now)-week+1);
  const {band,family}=membership.get(owner,today)??{};
  if(!band||![booksTotal,wordsTotal].every(n=>Number.isSafeInteger(n)&&n>0))return null;
  if(!totals){
   if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='english'").get())
    return comparison.get(band,family,start,today,goal,minPeers)?{books:0,words:0}:null;
   totals=db.prepare(`${cohort}
    SELECT count(*) AS participants,sum(books) AS books,sum(words) AS words FROM (
     SELECT avg(min(?,(SELECT count(DISTINCT key) FROM json_each(e.data,'$.read')))) AS books,
      avg(min(?,(SELECT count(DISTINCT key) FROM json_each(e.data,'$.review')))) AS words
     FROM weekly w LEFT JOIN english e ON e.owner=w.owner GROUP BY w.family
    ) HAVING count(*)>=?`);
  }
  const group=totals.get(band,family,start,today,goal,booksTotal,wordsTotal,minPeers);
  if(!group)return null;
  return {books:rounded(group.books,group.participants*booksTotal),
   words:rounded(group.words,group.participants*wordsTotal)};
 }

 const history=db.prepare(`SELECT day,${kinds.join(',')},${tally} AS n
  FROM growth_days WHERE owner=? AND day<=? ORDER BY day DESC`);
 function summary(owner,now,detail){
  const end=dayNumber(now),today=iso(end);
  const counts={talk:0,book:0,word:0,play:0,test:0};
  const days=detail?Array.from({length:windowDays},(_,i)=>({date:iso(end-windowDays+1+i),count:0})):null;
  let streak=0,best=0,total=0,totalDays=0,weekPoints=0,count=0;
  let previous,run=0,active=true;
  for(const row of history.iterate(owner,today)){
   const day=Date.parse(row.day)/dayMs;
   if(previous===undefined?day<end-1:day!==previous-1){
    // The badge only needs the current run. Don't scan old history during a conversation.
    if(!detail)break;
    active=false;run=0;
   }
   previous=day;
   if(active)streak++;
   if(day===end)count=row.n;
   if(!detail)continue;
   best=Math.max(best,++run);
   totalDays++;
   total+=row.n;
   for(const kind of kinds)counts[kind]+=row[kind];
   const age=end-day;
   if(age<windowDays)days[windowDays-1-age].count=row.n;
   if(age<week)weekPoints+=Math.min(goal,row.n);
  }
  if(!detail)return {today,count,goal,streak};
  return {today,goal,days,streak,best,totalDays,total,counts,weekPoints,peer:peers(owner,today,iso(end-week+1))};
 }
 return {record,enroll,courseComparison,read:(owner,now=Date.now())=>summary(owner,now,true),
  badge:(owner,now=Date.now())=>summary(owner,now,false)};
}

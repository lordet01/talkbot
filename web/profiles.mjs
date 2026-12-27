import {randomUUID} from 'node:crypto';
import {TALKY} from './public/friends.js';

function fail(status,code){throw Object.assign(Error(code),{status})}

export function profileStore(db,atomic){
 db.exec(`
  CREATE TABLE IF NOT EXISTS learner_profiles(
   seq INTEGER PRIMARY KEY,
   learner TEXT NOT NULL UNIQUE REFERENCES learners(id) ON DELETE CASCADE,
   account TEXT NOT NULL,
   id TEXT NOT NULL UNIQUE,
   name TEXT NOT NULL COLLATE NOCASE,
   avatar INTEGER NOT NULL CHECK(avatar BETWEEN 0 AND 7),
   preferred INTEGER NOT NULL DEFAULT 0,
   UNIQUE(account,name)
  );
  CREATE INDEX IF NOT EXISTS profiles_by_account ON learner_profiles(account,seq);
 `);
 const insert=db.prepare('INSERT INTO learner_profiles(learner,account,id,name,avatar) VALUES(?,?,?,?,?)');
 const newLearner=db.prepare('INSERT INTO learners(id,lang,buddy,turns) VALUES(?,1,?,0)');
 // Old logins used the same key for the Google account and the learner.
 // Preserve it, including all foreign keys and any open device sessions.
 atomic(()=>{
  const legacy=db.prepare(`SELECT id FROM learners l WHERE NOT EXISTS
    (SELECT 1 FROM learner_profiles p WHERE p.learner=l.id)`).all();
  for(const {id} of legacy)insert.run(id,id,randomUUID(),'첫째',0);
 });
 const preferred=db.prepare('SELECT learner FROM learner_profiles WHERE account=? ORDER BY preferred DESC,seq LIMIT 1');
 function login(account){
  const current=preferred.get(account);
  if(current)return {learner:current.learner,firstLogin:false};
  newLearner.run(account,TALKY);
  insert.run(account,account,randomUUID(),'첫째',0);
  return {learner:account,firstLogin:true};
 }

 const session=db.prepare(`SELECT p.id FROM sessions s JOIN learner_profiles p ON s.learner=p.learner
   WHERE s.id=? AND s.learner=? AND p.account=? AND s.expires>?`);
 function active(u){
  if(!u?.account)fail(403,'LOGIN');
  const profile=session.get(u.id,u.learner,u.account,Date.now());
  if(!profile)fail(401,'SESSION');
  return profile.id;
 }
 const rows=db.prepare('SELECT id,name,avatar FROM learner_profiles WHERE account=? ORDER BY seq');
 function list(u){
  active(u);
  return rows.all(u.account).map(row=>({...row}));
 }
 const another=db.prepare('SELECT 1 FROM learner_profiles WHERE account=? AND learner<>? LIMIT 1');
 function multiple(u){
  return !!u?.account&&!!another.get(u.account,u.learner);
 }
 const family=db.prepare('SELECT learner FROM learner_profiles WHERE account=? ORDER BY seq');
 function owners(u){
  active(u);
  return family.all(u.account).map(row=>row.learner);
 }
 const lookup=db.prepare('SELECT learner FROM learner_profiles WHERE account=? AND id=?');
 function target(u,id){
  active(u);
  const row=typeof id==='string'&&lookup.get(u.account,id);
  if(!row)fail(404,'PROFILE_MISSING');
  return row.learner;
 }
 const duplicate=db.prepare('SELECT 1 FROM learner_profiles WHERE account=? AND name=? AND id<>?');
 function validate(u,data,id){
  const name=typeof data?.name==='string'?data.name.normalize('NFKC').trim():'';
  if(!/^[가-힣A-Za-z]{1,10}$/.test(name))fail(400,'PROFILE_NAME');
  const {avatar}=data;
  if(!Number.isInteger(avatar)||avatar<0||avatar>7)fail(400,'PROFILE_AVATAR');
  if(duplicate.get(u.account,name,id))fail(400,'PROFILE_DUPLICATE');
  return {name,avatar};
 }
 function add(u,data){
  return atomic(()=>{
   active(u);
   const {name,avatar}=validate(u,data,'');
   const learner='child:'+randomUUID(),id=randomUUID();
   newLearner.run(learner,TALKY);
   insert.run(learner,u.account,id,name,avatar);
   return id;
  });
 }
 function rename(u,data){
  atomic(()=>{
   const learner=target(u,data?.id);
   const {name,avatar}=validate(u,data,data.id);
   db.prepare('UPDATE learner_profiles SET name=?,avatar=? WHERE learner=?').run(name,avatar,learner);
  });
 }
 function remove(u,id){
  return atomic(()=>{
   const learner=target(u,id);
   if(learner===u.learner)fail(400,'PROFILE_ACTIVE');
   db.prepare('DELETE FROM learners WHERE id=?').run(learner);
   return learner;
  });
 }
 // Rotate just this browser's session. The preference is used only on fresh logins.
 function select(u,id,nextSession){
  const learner=target(u,id);
  db.prepare('UPDATE sessions SET id=?,learner=? WHERE id=?').run(nextSession,learner,u.id);
  db.prepare('UPDATE learner_profiles SET preferred=(learner=?) WHERE account=?').run(learner,u.account);
 }
 function erase(u){
  active(u);
  db.prepare('DELETE FROM learners WHERE id IN (SELECT learner FROM learner_profiles WHERE account=?)').run(u.account);
 }
 return {login,select,erase,profiles:{list,active,owners,multiple,add,rename,remove}};
}

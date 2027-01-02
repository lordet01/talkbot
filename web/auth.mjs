import {storyMemory} from './story-memory.mjs';
import {playMemory} from './play-memory.mjs';
import {interestStore} from './interests.mjs';
import {TALKY} from './public/friends.js';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { archive } from './history.mjs';
import { courses } from './english.mjs';
import {letterStore} from './letters.mjs';
import { rewardsStore } from './rewards.mjs';
import { growthStore } from './growth.mjs';
import { profileStore } from './profiles.mjs';

const firebaseKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const googleKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
export const digest=s=>createHash('sha256').update(s).digest('hex');
const random=()=>randomBytes(32).toString('base64url');
// Keep the opaque device cookie and the server's expiry in step. The same
// session ID binds ongoing conversations, history and other open tabs.
const daySeconds=24*60*60;
export const deviceSeconds=400*daySeconds;

export function loginConfig(env) {
 if(env.FIREBASE_PROJECT && env.FIREBASE_API_KEY && env.FIREBASE_APP_ID) {
   if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(env.FIREBASE_PROJECT))throw Error('Invalid project ID');
   return {type:'firebase',firebase:{projectId:env.FIREBASE_PROJECT,authDomain:env.FIREBASE_PROJECT+'.firebaseapp.com',
     appId:env.FIREBASE_APP_ID,apiKey:env.FIREBASE_API_KEY}};
 }
 if(env.GOOGLE_CLIENT_ID && /^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(env.GOOGLE_CLIENT_ID))
   return {type:'google',clientId:env.GOOGLE_CLIENT_ID};
 return null;
}

export async function verifyGoogle(config,token,nonce,keys) {
 if(typeof token!=='string'||!config||!nonce)throw Error('bad credential');
 const fb=config.type==='firebase';
 const audience=fb?config.firebase.projectId:config.clientId;
 const issuer=fb?'https://securetoken.google.com/'+audience:['https://accounts.google.com','accounts.google.com'];
 const {payload:p}=await jwtVerify(token,keys??(fb?firebaseKeys:googleKeys),{issuer,audience,algorithms:['RS256'],
  requiredClaims:['iat','exp','sub'],maxTokenAge:'5m',clockTolerance:10});
 if(!p.sub || typeof p.sub!=='string'||p.sub.length>128 ||p.email_verified!==true)throw Error('invalid identity');
 if(fb){
   if(p.firebase?.sign_in_provider!=='google.com'||!Number.isInteger(p.auth_time)||
      Math.abs(Date.now()/1000-p.auth_time)>310)throw Error('unexpected provider');
 }else if(p.nonce!==nonce)throw Error('invalid nonce');
 return digest(p.iss+'|'+p.sub);
}

// Scaffolding changes on conversational turns, independently of lesson revisions.
// Only these four counters survive. Guest data expires with the in-memory session.
function supportStore(db,guests){
 db.exec(`CREATE TABLE IF NOT EXISTS speaking_support(
   owner TEXT PRIMARY KEY REFERENCES learners(id) ON DELETE CASCADE,
   seen INTEGER NOT NULL, level INTEGER NOT NULL, streak INTEGER NOT NULL, strain INTEGER NOT NULL
 )`);
 const load=db.prepare('SELECT seen,level,streak,strain FROM speaking_support WHERE owner=?');
 const upsert=db.prepare(`INSERT INTO speaking_support(owner,seen,level,streak,strain) VALUES(?,?,?,?,?)
   ON CONFLICT(owner) DO UPDATE SET seen=excluded.seen,level=excluded.level,streak=excluded.streak,strain=excluded.strain`);
 function read(user){
  const row=user.learner?load.get(user.learner):guests.get(user.id)?.support;
  return row?{...row}:null;
 }
 function save(user,value){
  const {seen,level,streak,strain}=value??{};
  if(![seen,level,streak,strain].every(Number.isSafeInteger))throw Object.assign(Error('SUPPORT'),{status:400});
  if(user.learner)upsert.run(user.learner,seen,level,streak,strain);
  else{
   const guest=guests.get(user.id);
   if(!guest)throw Object.assign(Error('SESSION'),{status:401});
   guest.support={seen,level,streak,strain};
  }
  return {seen,level,streak,strain};
 }
 return {read,save};
}

export function accounts(path,secure) {
 const db=new DatabaseSync(path);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=on; PRAGMA busy_timeout=2500; PRAGMA secure_delete=on;'+
  'CREATE TABLE IF NOT EXISTS learners(id TEXT PRIMARY KEY,lang INTEGER NOT NULL DEFAULT 1,buddy INTEGER NOT NULL DEFAULT 0,turns INTEGER NOT NULL DEFAULT 0);'+
  'CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,learner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,expires INTEGER NOT NULL);'+
  'CREATE INDEX IF NOT EXISTS expires ON sessions(expires);');
 const name=secure?'__Host-dorani':'local_dorani';
 const guests=new Map(),challenges=new Map();
 function atomic(write){
   db.exec('BEGIN IMMEDIATE');
   try{
     const result=write();
     db.exec('COMMIT');
     return result;
   }catch(error){
     db.exec('ROLLBACK');
     throw error;
   }
 }
 const {login,select,erase:eraseFamily,profiles}=profileStore(db,atomic);
 const session=db.prepare(`SELECT s.id,s.learner,s.expires,p.account,l.lang,l.buddy,l.turns
   FROM sessions s JOIN learners l ON l.id=s.learner JOIN learner_profiles p ON p.learner=s.learner
   WHERE s.id=? AND s.expires>?`);
 const prune=()=>{
   const now=Date.now();
   db.prepare('DELETE FROM sessions WHERE expires<=?').run(now);
   for(const map of [guests,challenges])for(const [k,v] of map)if(v.expires<=now)map.delete(k);
 };
 prune();
 const timer=setInterval(prune,60000).unref();
 function cookie(res,value,age){
   res.setHeader('Set-Cookie',name+'='+value+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+age+(secure?'; Secure':''));
 }
 const tokenFrom=req=>(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
 function read(req){
   const id=digest(tokenFrom(req));
   const guest=guests.get(id);
   if(guest?.expires>Date.now())return {id,...guest};
   return session.get(id,Date.now());
 }
 const extend=db.prepare('UPDATE sessions SET expires=? WHERE id=? AND expires>?');
 function renew(req,res,user){
   const now=Date.now();
   if(!user?.learner||user.expires>now+(deviceSeconds-daySeconds)*1000)return;
   const token=tokenFrom(req);
   if(!token||digest(token)!==user.id)return;
   if(extend.run(now+deviceSeconds*1000,user.id,now).changes)cookie(res,token,deviceSeconds);
 }
 function create(res,account){
   const token=random(),id=digest(token);
   const ttl=account?deviceSeconds:7200,expires=Date.now()+ttl*1000;
   let firstLogin=false;
   if(account){
     atomic(()=>{
       const child=login(account);
       firstLogin=child.firstLogin;
       db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(id,child.learner,expires);
     });
   }else{
     if(guests.size>=4000)guests.delete(guests.keys().next().value);
     guests.set(id,{lang:1,buddy:TALKY,turns:0,expires});
   }
   cookie(res,token,ttl);
   return account?{...session.get(id,Date.now()),firstLogin}:{id,...guests.get(id)};
 }
 profiles.switch=function(res,user,profileId){
   const token=random(),id=digest(token);
   const next=atomic(()=>{
     select(user,profileId,id);
     const row=session.get(id,Date.now());
     if(!row)throw Object.assign(Error('SESSION'),{status:401});
     return row;
   });
   challenges.delete(user.id);
   cookie(res,token,Math.ceil((next.expires-Date.now())/1000));
   return next;
 }
 function revoke(res,user,erase=false){
   cookie(res,'',0);
   if(!user)return;
   guests.delete(user.id);challenges.delete(user.id);
   if(erase&&user.learner)atomic(()=>eraseFamily(user));
   else db.prepare('DELETE FROM sessions WHERE id=?').run(user.id);
 }
 function save(user,state,count){
   if(user.learner){
     db.prepare('UPDATE learners SET buddy=?,lang=?,turns=turns+? WHERE id=?').run(state.buddy,state.lang,count,user.learner);
   }else if(guests.has(user.id)){
     const guest=guests.get(user.id);
     Object.assign(guest,{buddy:state.buddy,lang:state.lang,turns:guest.turns+count});
   }
 }
 function challenge(id){
   const nonce=random();
   challenges.set(id,{nonce,expires:Date.now()+600000});
   return nonce;
 }
 function consume(id){
   const c=challenges.get(id);challenges.delete(id);
   return c?.expires>Date.now()?c.nonce:null;
 }
 const growth=growthStore(db);
 const rewards=rewardsStore(db,atomic);
 // The existing course revision (or turn count) and its day of practice
 // must commit together, including when another device advances the course.
 function credit(user,kind,write){
   if(!user.learner)return write();
   return atomic(()=>{
     const result=write();
     if(kind)growth.record(user.learner,kind);
     return result;
   });
 }
 const history=archive(db),letters=letterStore(db,growth);
 return {history,letters,memory:playMemory(db,atomic),stories:storyMemory(db,atomic),interests:interestStore(db,atomic),course:courses(db,guests),support:supportStore(db,guests),profiles,growth,rewards,credit,read,renew,create,revoke,save,challenge,consume,close(){clearInterval(timer);db.close()}};
}

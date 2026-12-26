import {todayKey} from './growth.mjs';
import {games} from './public/picnic-games.js';

const titles=new Map(games.map(g=>[g.id,g.title]));
const terms={apple:['사과','apple'],banana:['바나나','banana'],train:['기차','train'],dog:['강아지','dog'],cat:['고양이','cat'],umbrella:['우산','umbrella'],ball:['공','ball'],red:['빨간색','red'],blue:['파란색','blue'],sun:['해','sun'],happy:['웃는 표정','happy']};
const fail=()=>{throw Object.assign(Error('DATE'),{status:400})};
function timestamp(date,now){
 if(typeof date!=='string'||!/^20\d\d-\d\d-\d\d$/.test(date))fail();
 const n=Date.parse(date+'T00:00:00+09:00');
 if(!Number.isFinite(n)||todayKey(n)!==date||date>todayKey(now))fail();
 return n;
}
function rate(n,total){return total?Math.min(100,Math.round(n*100/total)):0}
const skillNames={listening:'듣기',vocab:'낱말',phonics:'파닉스',speaking:'말하기',reading:'읽기'};
export function letterStore(db,growth){
 db.exec(`CREATE TABLE IF NOT EXISTS daily_placement(owner TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
 day TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(owner,day))`);
 const placement=db.prepare('SELECT data FROM daily_placement WHERE owner=? AND day=?');
 const savePlacement=db.prepare('INSERT INTO daily_placement(owner,day,data) VALUES(?,?,?) ON CONFLICT(owner,day) DO UPDATE SET data=excluded.data');
 const dayCounts=db.prepare(`SELECT talk,book,word,play,test FROM growth_days WHERE owner=? AND day=?`);
 const played=db.prepare(`SELECT game,count(*) n FROM picnic_rewards WHERE owner=? AND day=? AND game IS NOT NULL
  GROUP BY game ORDER BY n DESC,game LIMIT 3`);
 const latestWord=db.prepare(`SELECT learning_word FROM picnic_rewards WHERE owner=? AND day=?
  AND learning_word IS NOT NULL ORDER BY rowid DESC LIMIT 1`);
 const observations=db.prepare(`SELECT count(*) n, count(f.help) measured,
  sum(CASE WHEN f.help=1 THEN 1 ELSE 0 END) helped
  FROM journal_facts f JOIN journals j ON j.id=f.journal
  JOIN journal_lines l ON l.journal=f.journal AND l.seq=f.seq
  WHERE j.owner=? AND l.role='user' AND l.kind='voice'
   AND coalesce(f.received,j.started)>=? AND coalesce(f.received,j.started)<?`);
 return {
  recordPlacement(owner,result,now=Date.now()){
   if(!result||!skillNames[result.focus]||!result.evidence)return;
   const evidence={};
   for(const key of Object.keys(skillNames)){
    const row=result.evidence[key];
    if(!row||!Number.isSafeInteger(row.independent)||!Number.isSafeInteger(row.attempted)||!Number.isSafeInteger(row.helped))return;
    evidence[key]={independent:row.independent,attempted:row.attempted,helped:row.helped};
   }
   const data={focus:result.focus,unassessed:(result.unassessed||[]).filter(x=>skillNames[x]),evidence};
   savePlacement.run(owner,todayKey(now),JSON.stringify(data));
  },
  read(owner,date=todayKey(),now=Date.now()){
   const start=timestamp(date,now),end=start+86400000;
   const counts=dayCounts.get(owner,date)||{talk:0,book:0,word:0,play:0,test:0};
   const activities=played.all(owner,date).filter(x=>titles.has(x.game));
   const gameCount=db.prepare('SELECT count(*) n FROM picnic_rewards WHERE owner=? AND day=? AND game IS NOT NULL').get(owner,date).n;
   const word=latestWord.get(owner,date)?.learning_word;
   const sample=observations.get(owner,start,end);
   const saved=placement.get(owner,date);
   const assessment=saved?JSON.parse(saved.data):null;
   const snapshot=growth.read(owner,start+12*3600000),peer=snapshot.peer;
   const participation=Object.values(counts).reduce((a,b)=>a+Number(b||0),0);
   const parts=[];
   if(!participation&&!gameCount&&!sample.n&&!assessment){
    parts.push('오늘은 토키데이에 남은 활동 기록이 없어요. 아이의 능력이나 컨디션을 판단하기에는 아직 정보가 부족해요.');
   }else{
    const facts=[];
    if(counts.talk)facts.push('영어 대화 '+counts.talk+'회');
    if(gameCount)facts.push('소풍 놀이 '+gameCount+'회');
    if(counts.word)facts.push('낱말·파닉스 활동 '+counts.word+'회');
    if(counts.book)facts.push('책 내용 확인 '+counts.book+'회');
    if(counts.test)facts.push('진단 문항 참여 '+counts.test+'회');
    parts.push(facts.length?'오늘은 '+facts.join(', ')+'가 기록됐어요. 토키와 함께해 준 시간이 참 반가웠어요.':
      sample.n?'오늘 남겨 주신 음성 대화 기록을 확인했어요. 함께 이야기하는 시간을 가졌네요.':
      '오늘 놀이 진단 기록이 남았어요. 아이가 편안하게 참여했기를 바라요.');
   }
   const strength=[];
   if(assessment){
    const observed=Object.keys(skillNames).filter(k=>assessment.evidence[k].independent>0).sort((a,b)=>assessment.evidence[b].independent-assessment.evidence[a].independent);
    if(observed.length){const key=observed[0],e=assessment.evidence[key];strength.push('오늘 놀이 진단에서 '+skillNames[key]+' 문항 '+e.independent+'개를 도움 없이 완료했어요')}
   }
   if(activities.length)strength.push(activities.map(x=>titles.get(x.game)).join(', ')+' 놀이에 참여했어요');
   if(word&&terms[word])strength.push('놀이에서 '+terms[word][0]+' ('+terms[word][1]+') 낱말을 만났어요');
   if(counts.talk)strength.push('토키와 영어 대화를 '+counts.talk+'차례 이어 갔어요');
   if(strength.length)parts.push('오늘의 반가운 모습. '+strength.join('. ')+'. 이 기록은 참여를 보여 주며 단어 숙달이나 발음 정확도를 뜻하지는 않아요.');
   else parts.push('오늘의 반가운 모습. 아직 구체적인 활동 기록이 부족해요. 다음에 아이가 즐겁게 참여하는 모습을 천천히 살펴볼게요.');
   if(assessment){
    const key=assessment.focus,e=assessment.evidence[key];
    parts.push(assessment.unassessed.includes(key)?
     '오늘의 진단 참고. '+skillNames[key]+' 영역은 관찰 자료가 없어 수준을 판단하지 않았어요. 아이가 원할 때 편하게 다시 살펴보면 좋아요.':
     '오늘의 진단 참고. 다음 활동은 '+skillNames[key]+'부터 제안해 볼게요. 이 영역에서는 도움 없이 완료한 문항 '+e.independent+'개와 도움을 받은 문항 '+e.helped+'개가 기록됐어요. 적은 문항을 통한 놀이 추천이며 발달 검사 결과가 아니에요.');
   }
   if(sample.measured>0&&sample.helped>0){
    parts.push('다음에 도와줄 점. 도움 여부를 확인할 수 있는 음성 응답 '+sample.measured+'회 중 '+sample.helped+'회에 예시 도움을 사용했어요. 다음에는 조금 기다린 뒤 아이가 원할 때 힌트를 들려주세요.');
   }else if(sample.measured>0){
    parts.push('다음에 도와줄 점. 도움 여부를 확인할 수 있는 음성 응답은 '+sample.measured+'회였어요. 아이가 스스로 말할 시간을 주고, 막히면 편하게 한국어로 표현하도록 도와주세요.');
   }else{
    parts.push('다음에 도와줄 점. 오늘은 도움 사용 여부를 판단할 만한 음성 기록이 없어요. 아이가 답하기 전에 잠시 기다리고, 원하면 짧은 예시를 함께 들어 보세요.');
   }
   if(peer.state==='ready'){
    const mine=rate(snapshot.weekPoints,snapshot.goal*7);
    parts.push('또래 활동 참고. 이 날짜까지 최근 7일의 우리 아이 앱 목표 달성률은 '+mine+'%, 같은 '+peer.band.replace('-','~')+'세 연령대로 참여한 다른 가정의 평균은 약 '+peer.average+'%예요. 이용한 활동량을 비교한 수치이며 언어 능력이나 발달 표준과 비교한 점수는 아니에요.');
   }else{
    parts.push(peer.state==='waiting'?
      '또래 활동 참고. 같은 연령대에 참여한 다른 가정이 아직 충분하지 않아 평균을 표시하지 않아요.':
      '또래 활동 참고. 보호자가 연령대 비교를 선택하지 않아 다른 가정의 평균은 표시하지 않아요.');
   }
   parts.push('표준 발달 곡선 안내. 토키데이에는 한국어 사용 어린이의 영어 회화에 대한 검증된 연령별 표준 자료가 없어 또래 대비 능력 수준이나 발달 백분위를 산출하지 않아요.');
   const family=word&&terms[word]?'함께 '+terms[word][0]+' 그림이나 물건을 보고 “'+terms[word][1]+'”이라고 편하게 말해 보세요.':
    '좋아하는 그림책이나 장난감을 함께 보며 아이가 먼저 고른 것을 짧은 영어 한마디로 들려주세요.';
   parts.push('가정에서 함께. '+family+' 아이가 듣기만 하거나 한국어로 답해도 괜찮아요.');
   parts.push('이 편지는 토키데이의 제한된 활동 기록을 바탕으로 열 때마다 자동 작성돼요. 음성 인식에는 오류가 있고 보호자와 아이의 목소리를 구분하지 못해요. 아이의 전반적인 성장·발달을 진단하는 자료로 사용하지 말아 주세요.\n\n다음에 또 만나요.\n토키데이 드림');
   return {date,hasActivity:!!(participation||gameCount||sample.n||assessment),counts,gameCount,assessment,
    activities:activities.map(x=>({name:titles.get(x.game),count:x.n})),observations:{voice:sample.n,measured:sample.measured,helped:sample.helped||0},
    peer:{state:peer.state,band:peer.band,average:peer.average,myRate:peer.state==='ready'?rate(snapshot.weekPoints,snapshot.goal*7):null},
    text:'사랑하는 보호자님께,\n\n'+parts.join('\n\n')};
  }
 };
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {growthBadge,growthView,growthIntent,spokenGrowth,makeGrowth} from '../public/growth.js';

const btn=(action,text,style,props)=>'<button data-do="'+action+'" '+(props||'')+'>'+text+'</button>';
const stats={count:4,streak:2,goal:5};
const data={today:'2026-12-26',goal:5,days:Array.from({length:35},(_,i)=>({
 date:new Date(Date.UTC(2026,11,26-(34-i))).toISOString().slice(0,10),count:i===34?4:0
})),course:{books:7,booksTotal:18,words:0,wordsTotal:136,scenes:1,level:null},counts:{talk:4},
 streak:1,totalDays:1,best:1,weekPoints:4,peer:{state:'off',band:null,average:null}};

test('only direct requests reveal progress and speech is about the current learner',()=>{
 for(const s of ['오늘 별 몇 개 모았어?', '토키야, 나 오늘 별 몇 개야?', 'How many stars do I have?'])assert.equal(growthIntent(s),'ask');
 for(const s of ['내 성장 기록 보여줘', '출석부 열어 줘','나의 학습 진도 보여 줘'])assert.equal(growthIntent(s),'open');
 for(const s of ['오늘 출석했어?', '나 며칠 연속이야?'])assert.equal(growthIntent(s),'attendance');
 for(const s of ['How many stars?', '별이 보고 싶어', '강아지는 몇 개야?', '내 친구의 학습 진도 보여줘'])assert.equal(growthIntent(s),undefined);
 assert.match(spokenGrowth({...stats,count:0},'attendance'),/어제까지 2일/);
 assert.match(spokenGrowth(stats,'attendance'),/2일 연속/);
 assert.match(spokenGrowth(stats),/별 네 개/);
 assert.match(spokenGrowth({...stats,count:142}),/별 다섯 개/);
 assert.match(growthBadge({...stats,count:12},btn),/오늘 별 5개/);
});

test('a small cohort never gets comparison bars, guests never get the account view',()=>{
 const render=view=>growthView(view,btn,s=>s);
 const waiting={...data,peer:{state:'waiting',band:'4-5',average:null}};
 for(const d of [data,waiting]){
  const html=render({data:d});
  assert.doesNotMatch(html,/peer-metric|약 [0-9]+%/);
  assert.match(html,/39%/);
  assert.match(html,/출석/);
 }
 assert.doesNotMatch(render({guest:true}),/peer-card|growth-streak/);
 assert.match(render({failed:true}),/growth-retry/);
 const view=render({data:{...data,peer:{state:'ready',band:'4-5',average:35},comparison:{books:20,words:15}},metric:'books'});
 assert.match(view,/약 20%/);
 assert.doesNotMatch(view,/약 35%/);
});

test('a closing sheet or a new session discards pending growth responses',async()=>{
 const dialog={addEventListener(){}};
 let owner={loggedIn:true,historyTag:'first'},resolve;
 const growth=makeGrowth({api:()=>new Promise(r=>{resolve=r}),profile:()=>owner,dialog,btn,esc:s=>s,
  expired:()=>assert.fail('expired'),updateBadge:()=>assert.fail('old account badge')});
 growth.init();
 const first=growth.load();
 growth.close();growth.init();resolve(data);await first;
 assert.match(growth.render(),/불러오고/);
 const second=growth.load();
 owner={loggedIn:true,historyTag:'next'};
 resolve(data);await second;
 assert.doesNotMatch(growth.render(),/growth-streak/);
});

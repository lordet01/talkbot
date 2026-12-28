import test from 'node:test';
import assert from 'node:assert/strict';
import {parentSettings} from '../public/settings.js';
import {recordsCard} from '../public/records.js';

const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const btn=(action,body,cls='',attrs='')=>`<button data-do="${action}" class="${cls}" ${attrs}>${body}</button>`;
const base={friend:'토키',buddy:5,btn,esc};
const tools=/CSV|JSONL|분석|개발자|records-file|records-days|iPad|미리보기/;

test('Settings end with the loaded release and fixed KST build time for every profile',()=>{
 for(const loggedIn of [true,false]){
  const view=parentSettings({...base,profile:{loggedIn},install:true,release:'vExample1',builtAt:'2026-12-31T15:03:21.000Z'});
  assert.match(view,/홈 화면에 추가[\s\S]*myme\.corp\.ou[\s\S]*현재 버전<\/dt><dd>vExample1<\/dd>/);
  assert.ok(view.endsWith('<dt>마지막 빌드</dt><dd><time datetime="2026-12-31T15:03:21.000Z">2027.01.01 00:03</time></dd></dl></footer></div>'));
 }
 const local=parentSettings(base);
 assert.match(local,/개발용/);
 assert.doesNotMatch(local,/undefined|Invalid Date|<time /);
});

test('Parent settings show one history entry with this child’s saving status and no analysis tools',()=>{
 for(const enabled of [true,false]){
  const profile={loggedIn:true,auth:{},turns:53,historyEnabled:enabled,picnic:{personal:enabled}};
  const view=parentSettings({...base,profile,child:{name:'<첫째>',avatar:0},chatting:true});
  assert.doesNotMatch(view,tools);
  assert.match(view,/&lt;첫째&gt;/);
  assert.match(view,/토키의 하루 편지[\s\S]*학습 진도와 출석[\s\S]*대화 기록/);
  assert.equal(view.match(/data-do="records"/g)?.length,1);
  assert.match(view,enabled?/저장 중/:/저장 꺼짐/);
  assert.ok(view.includes(`aria-pressed="${enabled}"`));
 }
});

test('Guests see only the active conversation and the developer window keeps exports separate from consent',()=>{
 const profile={loggedIn:false,auth:{}};
 const home=parentSettings({...base,profile});
 const chat=parentSettings({...base,profile,chatting:true});
 for(const view of [home,chat]){
  assert.doesNotMatch(view,tools);
  assert.doesNotMatch(view,/data-do="(?:profiles|records|letters|personal)"/);
  assert.match(view,/보호자 로그인/);
 }
 assert.doesNotMatch(home,/이번 대화 보기/);
 assert.match(chat,/이번 대화 보기/);
 const dev=recordsCard('<첫째>',btn,esc);
 assert.match(dev,/&lt;첫째&gt;/);
 assert.match(dev,/records-file:csv/);
 assert.match(dev,/records-file:jsonl/);
 assert.doesNotMatch(dev,/저장 켜기|저장 끄기/);
});

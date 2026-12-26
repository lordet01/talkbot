import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profileIntent} from '../public/profile-command.js';

const children=['바다','하늘','Sunny','Alex','하늘이'].map((name,i)=>({id:'id'+i,name}));
const command=(text,active='id0')=>profileIntent(text,children,active);
const to=i=>({action:'switch',id:'id'+i});

test('complete Korean profile requests match exact nicknames with or without spaces',()=>{
 for(const text of ['토키야, 하늘 프로필로 바꿔 줘!', '프로필을 하늘로 바꿔줘', '하늘의 프로필로 전환해 주세요',
  '토키야 하늘 프로필로 변경해 줄래?', '하늘로 바꿔줘', '하늘 프로필로 바꿔 줘.']){
  assert.deepEqual(command(text),to(1),text);
 }
 assert.deepEqual(command('하늘이로 바꿔줘'),to(4));
 assert.deepEqual(command('프로필을 하늘이로 바꿔 줘'),to(4));
 assert.deepEqual(command('바다 프로필로 바꿔줘'),{action:'current'});
 assert.deepEqual(command('민수 프로필로 바꿔줘'),{action:'missing'});
 assert.deepEqual(command('하 프로필로 바꿔줘'),{action:'missing'});
 assert.equal(command('민수로 바꿔줘'),null);
 assert.deepEqual(profileIntent('별 프로필로 바꿔줘'),{action:'missing'});
});

test('English profile requests are case insensitive and accept spoken possessives',()=>{
 for(const text of ['switch to Sunny’s profile', "Hey Talky, switch to SUNNY's profile please.",
  'Please change to Sunny profile', 'Switch to Sunny'])assert.deepEqual(command(text),to(2),text);
 assert.deepEqual(command('Switch profile to Alex'),to(3));
 assert.deepEqual(command('Can you switch my profile to Alex?'),to(3));
 assert.deepEqual(command("Switch to Ann's profile"),{action:'missing'});
 assert.equal(command('Switch to Ann'),null);
});

test('ordinal aliases follow the displayed order and never guess amid collisions',()=>{
 assert.deepEqual(command('첫째 프로필로 바꿔 줘','id1'),to(0));
 for(const text of ['두 번째 프로필로 바꿔 줘','둘째 프로필로 바꿔줘','２번 프로필로 전환해줘',
  'switch to the second profile','change to profile 2','switch to the 2nd profile']){
  assert.deepEqual(command(text),to(1),text);
 }
 assert.deepEqual(command('여섯째 프로필로 바꿔줘'),{action:'missing'});
 assert.equal(command('두 번째로 바꿔줘'),null);
 assert.deepEqual(command('이번 프로필 바꿔 줘'),{action:'missing'});
 const same=[{name:'첫째',id:'first'},{name:'다음',id:'next'}];
 assert.deepEqual(profileIntent('첫째 프로필로 바꿔줘',same,'next'),{action:'switch',id:'first'});
 assert.deepEqual(profileIntent('첫째 프로필로 바꿔줘',same.reverse(),'next'),{action:'ambiguous'});
});

test('profile management requests route to the chooser without changing any records',()=>{
 for(const text of ['프로필 보여줘','토키야, 프로필 목록을 열어 줘','프로필 바꿔 줘','Show me my profiles','List profiles']){
  assert.deepEqual(command(text),{action:'list'},text);
 }
 for(const text of ['프로필 추가해 줘','새 프로필 만들어 주세요','토키야, 하늘 프로필 지워줘',
  '하늘이 프로필을 삭제해줘','Create a new profile',"Delete Sunny's profile",'Manage profiles']){
  assert.deepEqual(command(text),{action:'manage'},text);
 }
});

test('non-commands, negation, multiple instructions and other voice controls do not switch profiles',()=>{
 for(const text of [null,'',{},'하늘','토키야! 하늘 프로필','나는 하늘이 좋아','하늘 프로필로 바꾸지 마',
  '하늘 말고 바다 프로필로 바꿔줘','하늘 프로필로 바꿔줘라고 말했어','하늘 프로필로 바꿔 줘. 아니, 하지 마.',
  '하늘이랑 영어로 얘기하자','하늘 프로필 지우지 마','I switched to Sunny’s profile',
  "Don't switch to Sunny’s profile",'Do not switch profile to Alex','Never switch to Sunny',
  'Switch to Sunny’s profile and then to Alex','Please tell me how to switch profile to Alex.']){
  assert.equal(command(text),null,String(text));
 }
 for(const name of ['디노','토키','모모','영어','한국말','중국어','일본어','English','Dino']){
  const profiles=[{id:'sibling',name}];
  assert.equal(profileIntent(name+'로 바꿔줘',profiles),null,name);
  assert.equal(profileIntent('switch to '+name,profiles),null,name);
  assert.deepEqual(profileIntent(name+' 프로필로 바꿔줘',profiles),{action:'switch',id:'sibling'});
 }
});

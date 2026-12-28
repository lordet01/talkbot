import {test} from 'node:test';
import assert from 'node:assert/strict';
import {familyDraft,advanceFamily,childGreeting,profileChip,profileView} from '../public/profiles.js';

const profiles=[{id:'first',name:'첫째',avatar:0},{id:'second',name:'하늘이',avatar:1}];
const btn=(action,body,cl,props='')=>'<button type="button" class="'+cl+'" data-do="'+action+'" '+props+'>'+body+'</button>';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const render=options=>profileView({profiles,activeProfile:'first',...options},btn,esc);

test('profile list marks the current learner, names a different learner in the example, and only the chip shows on demand',()=>{
 const list=render();
 assert.match(list,/data-do="profile-switch:first" disabled aria-current="true"/);
 assert.match(list,/data-do="profile-switch:second" aria-label="하늘이 프로필로 전환"/);
 assert.match(list,/토키야, 하늘이 프로필로 바꿔 줘/);
 assert.doesNotMatch(render({profiles:profiles.slice(0,1)}),/프로필로 바꿔/);
 assert.equal(profileChip(null,btn,esc),'');
 const chip=profileChip(profiles[1],btn,esc);
 assert.match(chip,/data-do="profiles"/);
 assert.match(chip,/하늘이/);
 assert.doesNotMatch(chip,/첫째/);
});

test('nickname and artwork choices are preserved on edit and an unused face is suggested when adding a child',()=>{
 const draft=familyDraft(profiles,true);
 draft.step=4;
 const create=render({mode:'add',draft});
 assert.match(create,/id="family-form"/);
 assert.equal(create.match(/name="avatar"/g).length,8);
 assert.equal(create.match(/ checked/g).length,1);
 assert.match(create,/name="avatar" value="2" checked/);
 const edit=render({mode:'edit',id:'second'});
 assert.match(edit,/name="avatar" value="1" checked/);
 assert.match(edit,/name="name" type="text" value="하늘이"/);
 assert.match(edit,/data-do="profile-remove:second"/);
 assert.doesNotMatch(edit,/profile-confirm:/);
});

test('deletion needs confirmation, excludes current and missing profiles, and text stays escaped',()=>{
 assert.doesNotMatch(render({mode:'edit',id:'first'}),/profile-remove:/);
 for(const id of ['first','unknown'])assert.doesNotMatch(render({mode:'remove',id}),/profile-confirm:/);
 assert.match(render({mode:'remove',id:'second'}),/data-do="profile-confirm:second"/);
 const untrusted={id:'second',name:'<img src="" onerror="oops">',avatar:1};
 for(const mode of ['list','edit','remove']){
  const page=render({mode,profiles:[profiles[0],untrusted],id:'second',error:'<script>oops</script>'});
  assert.doesNotMatch(page,/<script>|<img src=""/);
  assert.match(page,/&lt;img src=&quot;&quot;/);
  assert.match(page,/data-profile-error>&lt;script&gt;/);
 }
});

test('A greeting uses only the given name, a natural Korean ending and the preferred spelling',()=>{
 assert.deepEqual(childGreeting({surname:'전',name:'이준'}),{ko:'안녕, 이준아!',en:'Hi, Yijun!'});
 assert.deepEqual(childGreeting({surname:'남궁',name:'서아',englishName:'Sophie'}),{ko:'안녕, 서아야!',en:'Hi, Sophie!'});
 assert.equal(childGreeting({name:'첫째'}),null);
 assert.equal(childGreeting({name:'Joy'}).ko,'안녕, Joy!');
 assert.match(render({mode:'setup'}),/두 명/);
});

test('One prompt per child, with reversible navigation and no hidden siblings submitted',()=>{
 const draft=familyDraft([],false);
 const go=(v,action='next')=>advanceFamily(draft,action,v,[]);
 go(3,'count');
 go('이준');go('전');go('');go('5');
 assert.equal(go('이준').error,'PROFILE_DUPLICATE');
 go('서아','back');
 assert.equal(draft.children[0].age,5);
 go('5');go('서아');go('김');go('Sophie');go('');
 for(let i=0;i<9;i++)go('','back');
 assert.equal(draft.step,-1);
 go(1,'count');go('이준');go('');go('');const {children}=go('5');
 assert.deepEqual(children,[{name:'이준',surname:'',englishName:'',age:5,avatar:0}]);
});

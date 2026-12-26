import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evidence} from '../public/coaching.js';

const picnic={question:'A picnic! What would you like?',examples:[{en:'I want strawberries.'},{en:'I want an apple.'}]};
const signal=(value,options={})=>evidence({...picnic,value,elapsed:1500,spoken:true,...options});

test('a short spontaneous reply must fit the last question, including the subject and verb',()=>{
 const cases=[
  [picnic.question,'I would like an apple, please.', 'I want a banana!', 'A peach.', 'I’d like some grapes.'],
  ['Where should we sit?', 'Let’s sit under the tree!', 'On the bench.', 'By the flowers.'],
  ['A red apple! Where shall we go?', 'To the park!', 'I want to go to the beach.'],
  ['What colour is your cat?', 'My cat is white.', 'It is orange.', 'Black.'],
  ['What is your favorite color?', 'I like green.', 'Purple.'],
  ['What would you like to drink?', 'Some milk.', 'I’d like water.', 'Orange juice, please.'],
  ['What’s your favourite animal?', 'I love dogs.'],
  ['What fruit do you like?', 'I like bananas.','I love strawberries!'],
  ['Which pet would you like?', 'A rabbit.', 'I’d like a dog.'],
  ['Blue sky! How are you feeling today?', 'I feel happy!', 'I’m a little sleepy.'],
  ['Who could join our picnic?', 'My friend.', 'My family.'],
  ['Can I have a bite?', 'Yes, of course!', 'No, thank you.', 'Yes, you can.'],
  ['Can you roll a ball?', 'Yes, I can!'],
  ['Do you like cats?', 'Yes, I do!'],
  ['Red or blue?', 'Red!', 'I like blue.']
 ];
 for(const [question,...replies] of cases){
  for(const value of replies)assert.equal(signal(value,{question,examples:[]}),'quick',question+' '+value);
 }
});

test('a fast noun, a word buried in nonsense or an unrelated phrase cannot promote',()=>{
 const cases=[
  [picnic.question,'purple apple train','qwerty apple','apple xzy','I want a banana or a train','I like banana nope','I like pizza little book','No apple','I never eat apples','I do not want a banana','I don’t want an apple','Apple?','Yes, of course!','I want an apple. 123','I want an apple. ありがとう'],
  ['What colour is your cat?', 'My train is white.', 'My cat are white.', 'I want green.', 'I hate white.', 'Star blue rocket.', 'It isn’t blue.', 'My cat is not white.', 'It’s not red, but blue.', 'Apple.'],
  ['What would you like to drink?', 'An apple, please.', 'I want a banana.', 'I would like apple juice now train.'],
  ['What fruit do you like?', 'Milk.', 'A cookie.', 'It’s a train!'],
  ['Where should we sit?', 'A banana.', 'Train under the tree.', 'Never on the bench.', 'I like the park.'],
  ['Red or blue?', 'Yellow.', 'Yes.', 'Not red.', 'No, thank you.'],
  ['How do you feel?', 'I have a happy cat.', 'I am not fine.'],
  ['Can I have a bite?', 'Yes, I can.', 'No yes.', 'No, I like you.'],
  ['Do you like cats?', 'Yes, it is.', 'Yes, I can!', 'I don’t like dogs.'],
  ['A banana! Can you swim?', 'A banana.', 'I love bananas.'],
  ['What does your pet like to eat?', 'I love dogs.'],
  ['What would you like to draw?', 'Some milk.'],
  ['What does your cat drink?', 'I love dogs.'],
  ['What is the story about?', 'A train.', 'Apple.', 'I want stories.', 'This apple is for Tim.']
 ];
 for(const [question,...replies] of cases){
  for(const value of replies)assert.equal(signal(value,{question,examples:[]}),'unknown',question+' '+value);
 }
 for(const value of ['An apple for train.', 'Train apple!', '',null,undefined,{},'はーい','1234','!'])
  assert.equal(signal(value),'unknown',String(value));
});

test('support, visibility and time never turn a modelled answer into a confident guess',()=>{
 const text='I want an apple!';
 assert.equal(signal(text),'read');
 assert.equal(signal(text,{hidden:true}),'quick');
 assert.equal(signal(text,{assisted:true}),'supported');
 assert.equal(signal('I would like a banana.',{assisted:true}),'supported');
 assert.equal(signal('사과 주세요.'),'supported');
 assert.equal(signal('apple 먹고 싶어'),'supported');
 for(const value of ['I don’t know.', 'I do not know.', '모르겠어.', '도와 줘!','Help me.'])
  assert.equal(signal(value),'stuck',value);
 assert.equal(signal(text,{spoken:false}),'steady');
 assert.equal(signal('I like apples.',{elapsed:5000}),'quick');
 for(const elapsed of [5001,NaN,undefined,null,-1])assert.equal(signal(text,{elapsed}),'steady');
 assert.equal(signal('Where is the train?',{assisted:true}),'unknown');
 // A deliberate negative response in a specific model is still valid.
 const negative={question:'Can you jump?',examples:[{en:'No, I can’t.'}]};
 assert.equal(signal("No, I can't!",negative),'read');
 assert.equal(signal("No, I can't swim.",negative),'unknown');
});

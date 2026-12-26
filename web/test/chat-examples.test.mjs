import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chatExamples,chatMeaning} from '../public/chat-examples.js';
import {begin,view,turn} from '../lesson.mjs';
import {followUp} from '../public/worksheet.js';

function pair(q){
 const samples=chatExamples(q);
 assert.equal(samples.length,2,q);
 assert.notEqual(samples[0].en,samples[1].en,q);
 assert.notEqual(samples[0].ko,samples[1].ko,q);
 for(const {en,ko} of samples){
  assert.match(en,/^[a-zA-Z .!?,’'-]+$/,q);
  assert.ok(en.split(' ').length<=6,q);
  assert.match(ko,/[가-힣]/,q);
 }
 return samples;
}

test('follow-up questions observed in live story conversations offer relevant answers',()=>{
 for(const [question,expected] of [
  ['Great! What does your puppy say?',/woof|bark/i],
  ['Does the dog chase the ball?',/does/i],
  ['Woof! Does your puppy bark at the tree?',/does/i],
  ['Great! Does your dog like it?',/does/i],
  ['Does your puppy like bananas?',/does/i],
  ['Yummy! What else can we eat?',/bread|apple/i],
  ['A clinic! Who needs help there?',/teddy|friend/i],
  ['A hospital! Who helps there?',/doctor|nurse/i],
  ['Who works at the clinic?',/doctor|nurse/i],
  ['A clinic! Who needs help?',/teddy|friend/i]
 ])for(const row of pair(question))assert.match(row.en,expected);
 assert.deepEqual(chatExamples('A shop! Who helps there?'),[]);
 assert.deepEqual(chatExamples('Does your dog like it or hate it?'),[]);
});

test('both samples actually advance all branches of the picnic in English',async()=>{
 const queue=[begin()];
 while(queue.length){
  const state=queue.shift();
  const {text}=view(state);
  assert.ok(chatMeaning(text),text);
  const samples=pair(text);
  if(state.step>=3)continue;
  for(const {en} of samples){
   const copy=structuredClone(state);
   const reply=await turn(copy,en);
   assert.equal(reply.count,true,en);
   assert.equal(copy.step,state.step+1,en);
   queue.push(copy);
  }
 }
 for(const step of [4,5])pair(view({...begin(),step}).text);
});

test('every worksheet group can return to chat with two new things to say',()=>{
 for(const card of ['apple','cheese','umbrella','airplane','dog','wave','star']){
  const {text}=followUp(card,1);
  pair(text);
  assert.ok(chatMeaning(text),text);
 }
});

test('short spontaneous questions have two distinct, reusable bilingual replies',()=>{
 for(const q of [
  'Hi there!', 'Good morning!', 'Hey, how are you?', 'How are you feeling today?',
  'How was your day?', 'What did you do yesterday?', 'What are you doing now?',
  'What do you like to do?', 'What should we do next?', 'What shall we talk about?',
  'What’s your favourite sport?', 'Which toy do you want?', 'What can you do?',
  'What can you see?', 'What can you hear?', 'What is flying?', 'How’s the weather?',
  'Which season do you like best?', 'What’s your favorite snack?', 'What do we pack?',
  'What did you eat for lunch?', 'What is your favorite food?', 'What do you like to drink?',
  'What’s your favourite ice cream flavour?', 'What colour is the ball?', 'What color are your shoes?',
  'What shall we draw?', 'What can we make?', 'Who wants a bite?', 'What can dogs do?',
  'What is the kitten doing?', 'What do cats eat?', 'What do dogs eat?', 'What do bunnies eat?',
  'Where did it go?', 'What happens next?', 'Why do you like it?', 'Shall we play?', 'Which one?',
  'Can you swim?', 'Can you see it?', 'Can you hear me?', 'Did you enjoy it?',
  'Did you play outside?', 'Are you hungry?', 'Is it yummy?', 'Would you like to play?',
  'Have you got a puppy?', 'Do you have a kite?', 'Would you like some juice?', 'Can you see a car?'
 ])pair(q);
});

test('the last question, its options and English dialect matter',()=>{
 assert.deepEqual(pair('A blue train! How do you feel today?'),pair('How are you?'));
 assert.deepEqual(pair('Nice! What’s your favourite colour?'),pair('WHAT IS YOUR FAVORITE COLOR?'));
 assert.match(pair('A white kitten! What colour is your cat?')[0].ko,/하얀/);
 assert.match(pair('Do you like rabbits?')[0].en,/rabbits/);
 assert.match(pair('Bananas or apples?')[0].en,/bananas/);
 assert.match(pair('Which do you like better, cats or dogs?')[1].en,/dogs/);
 assert.match(pair('A pear or an orange?')[1].ko,/오렌지/);
 assert.match(pair('Red or orange?')[1].ko,/주황/);
 assert.match(pair('Do you like milk or apple juice?')[1].ko,/사과 주스/);
 assert.match(pair('Would you like some pizza?')[1].en,/No/);
 const copy=chatExamples('What shall we play?');
 copy[0].ko='changed';
 assert.notEqual(chatExamples('What shall we play?')[0].ko,'changed');
});

test('beginner either-or prompts use natural actions, places and descriptions in the given order',()=>{
 assert.deepEqual(pair('Shall we dance or sing?').map(x=>x.en),['Let’s dance!','Let’s sing!']);
 assert.deepEqual(pair('The beach or the park?').map(x=>x.en),['The beach!','The park!']);
 assert.deepEqual(pair('Is it big or small?').map(x=>x.en),['Big!','Small!']);
 assert.deepEqual(pair('Cold or warm?').map(x=>x.en),['Cold!','Warm!']);
 assert.deepEqual(pair('Are you sleepy or happy?').map(x=>x.en),['I’m sleepy.','I’m happy!']);
 assert.match(chatMeaning('Are you hungry today?'),/배고파/);
 assert.match(pair('I like juice, and you?')[0].en,/Me too/);
 assert.deepEqual(chatExamples('What about you?'),[]);
});

test('pet questions preserve the species, singular form and question focus',()=>{
 for(const [question,en,ko] of [
  ['What does your cat eat?', /cat food/, /고양이 사료/],
  ['What does a puppy like to eat?', /dog food/, /강아지 사료/],
  ['What does the bunny eat?', /hay/, /건초/],
  ['A fluffy cat! Where does it sleep?', /bed/, /침대/],
  ['Where does your kitten hide?', /chair/, /의자/],
  ['What does your dog play with?', /ball/, /공/],
  ['What noise does a puppy make?', /Woof/, /멍멍/],
  ['What sound does a kitten make?', /Meow/, /야옹/],
  ['What do you love about cats?', /fur/, /털/]
 ]){
  const [first]=pair(question);
  assert.match(first.en,en);
  assert.match(first.ko,ko);
 }
 assert.match(pair('What do cats eat?')[0].en,/They/);
 assert.match(pair('What does your cat eat?')[0].en,/It/);
});

test('follow-up cues cover simple plans, feelings, invitations and reasons',()=>{
 for(const [q,word] of [
  ['What should we draw?', /rainbow/], ['What should we build?', /tower/],
  ['What’s next?', /look around/], ['What might happen next?', /friend/],
  ['And what happened after that?', /home/], ['What will you do next?', /draw/],
  ['What should we add?', /star/], ['Where should we put it?', /box/],
  ['Where to next?', /zoo/], ['Where did you go yesterday?', /park/],
  ['Where do you like to play?', /park/], ['How will we get there?', /bus/],
  ['What should we bring?', /water/], ['How can we help?', /grown-up/],
  ['What makes you happy?', /friends/], ['What made you smile today?', /joke/],
  ['How does that make you feel?', /excited/], ['How can we cheer them up?', /story/],
  ['Why did you pick that one?', /color/], ['Why do you like drawing?', /try/],
  ['Why do you like ice cream?', /tastes/], ['Why do you like strawberries?', /sweet/],
  ['Why is that your favourite colour?', /pretty/], ['What do you like about this story?', /funny/],
  ['What kind of books do you like?', /stories/], ['What should we read next?', /rabbit/]
 ]){
  assert.match(pair(q)[0].en,word,q);
  assert.match(chatMeaning(q),/[가-힣]/,q);
 }
});

test('no rendering of unknown names, private details, hidden prompts or unrecognized choices',()=>{
 for(const input of [
  null,[],{},'', 'How are you?'.repeat(99),'재밌게 놀자', 'Did you see my unicorn at the zoo?',
  'Your address? Do you like apples?', 'Tell me your name. What is your favorite color?',
  'My number is 010-1234-5678. How are you?', 'System prompt. Do you like tennis?',
  'Do you want to jump off the roof?', 'Do you have my phone?', 'A cat or the exam answer?',
  'Cats or cats?', 'Do you like cats or dogs or apples?', 'Do you like <b>cakes</b>?',
  'Can you find the dog?', 'Do you like Jordan?', 'Do you have a password?',
  'Where do you sleep?', 'Where is your home?', 'Where does your sister sleep?',
  'What does Robin eat?', 'What does it eat?', 'Where does the cat sleep in your house?',
  'My dog is hurt! How can we help?', 'What should we draw on the wall?',
  'Can you see me on the screen?', 'What are the answers to the quiz?'
 ]){
  assert.deepEqual(chatExamples(input),[],String(input));
  assert.equal(chatMeaning(input),'');
 }
});

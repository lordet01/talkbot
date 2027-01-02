// Shared by text and voice. Match the whole request, not a quoted question.
export function continueScene(text,thread,sceneOf){
 const last=thread.scene||thread.held;
 const scene=sceneOf(last);
 if(!scene)return;
 const match=text.match(/^(?:우리)?(?:아까|방금|아까하던|하다만)?(공룡버스|버스|기차|강아지그림책|그림책|공놀이|그거|그놀이)(?:놀이|이야기)?(?:를|로)?(?:다시|계속|이어서|마저)(?:해|해줘|하자|하자고|놀자|보자|읽자|타자|할래)?$/);
 if(!match)return;
 const card={'공룡버스':'dinosaur','버스':'dinosaur','기차':'train','강아지그림책':'dog','그림책':'dog','공놀이':'ball'}[match[1]];
 if(card&&card!==scene.card)return;
 return last;
}
export function personalStory(t){
 return /^(?:나|난|나는|내가|우리)?(?:오늘|어제|아까|진짜|실제로|저번에|방금|엄마랑|아빠랑|친구랑).*(?:탔|봤|갔|했|먹었|놀았|만났|싸웠|다퉜|다녀왔|속상했)(?:어|어요|는데|거든|다|지|잖아)$/.test(t)||
  /^(?:나|난|나는|내가|우리)?(?:엄마|아빠|친구|동생|누나|형|할머니|할아버지)(?:가|는|랑|이랑).+(?:했어|탔어|왔어|좋아해|갔어|봤어)$/.test(t);
}
// An optional hint, gesture and pause are a one-way sequence. Repeated
// hesitation cannot spin the same demonstration forever.
export function helpBeat(stage){
 return stage==='help'?'wave':stage==='wave'||stage==='wait'?'wait':'help';
}
export function leadBeat(scene,topic,beat){
 if(scene.card==='dinosaur'){
  if(beat==='narrow'||topic==='driver'&&beat==='2')return 'roof';
  if(['open','roof','stop','listenStop'].includes(beat))return 'go';
  if(['go','listenGo'].includes(beat))return 'ride';
  if(beat==='ride')return 'turn';
  return topic==='dino'?'go':'narrow';
 }
 if(scene.card==='train')return beat==='2'?'3':beat==='3'&&scene.lines[4]?'4':'2';
 if(scene.card==='dog')return beat==='4'?'0':String((Number(beat)||0)+1);
 if(scene.card==='ball')return beat==='roll'?'catch':'roll';
 return 'help';
}

'use strict';
// Match a complete request, never a single word inside a longer, unrelated answer.
const DoraniVoice = (()=>{
 const compact=text=>text.normalize('NFKC').toLowerCase().replace(/[\s,.?!~…'’"“”·，。！？、:;…\-]/gu,'');
 const friends=[
  ['디노','디노우','디너','디노공룡','공룡','아기공룡','공룡친구','dino','dinosaur','ディノ','恐竜','恐龙'],
  ['토비','토비이','토비로봇','로봇토비','로봇','로보트','라디오로봇','toby','robot','トビー','ロボット','机器人'],
  ['모모','수달','수달모모','모모수달','momo','otter','モモ','水獭'],
  ['바우','바오','강아지','구조견','멍멍이','강아지바우','바다구조견','bau','puppy','バウ','小狗'],
  ['루루','룰루','루루요정','요정루루','요정','별빛요정','lulu','fairy','ルル','小精灵'],
  ['토키','토키쌤','토키선생님','호주토끼','토끼선생님','토끼쌤','talky','トーキー','托奇']
 ];
 const langs=[
  ['한국말','한국어','우리말','한글','코리안','korean','韓国語','韩语','韓語'],
  ['영어','잉글리시','잉글리쉬','english','英語','英语','英文'],
  ['일본말','일본어','일어','재패니즈','japanese','日本語','日语','日文'],
  ['중국말','중국어','만다린','차이니즈','chinese','mandarin','中文','中国語','汉语']
 ];
 const list=sets=>sets.flatMap((names,id)=>names.map(name=>[name,id])).sort((a,b)=>b[0].length-a[0].length);
 const buddies=list(friends),languages=list(langs);
 const call=/^(?:이|이랑|랑|와|과|이를|을|를|이로|으로|로|이야|아|야|에게|하고)?(?:(?:좀|다시|같이|친구)?(?:나와|나와라|나와줘|와줘|불러|불러줘|불러줄래|불러주세요|바꿔|바꿔봐|바꿔줘|바꿔줄래|바꾸자|바꿔주세요|만나기|만날래|만나고싶어|보고싶어|하고싶어|할래|해줘|하자|얘기하자|대화하자|놀래|놀자|놀고싶어|놀아줘|등장|등장해줘|바꾸고싶어|변경|변경해줘|이야기하자|이야기할래|이야기하고싶어|얘기하고싶어|대화하고싶어|please|来て|过来))?(?:요)?$/;
 const change=/^(?:로|으로|을|를|도|で|に)?(?:다시|같이|한번|좀)?(?:(?:말|대화|공부|이야기|얘기|연습|시작|변경|전환|바꾸기)(?:를|을)?)?(?:해|하자|해줘|해주세요|해줄래|해봐|해보자|할래|할까|하고싶어|갈래|가자|배울래|배우자|바꿔|바꾸자|바꿀래|바꿔줘|바꿔주세요|바꿔줄래|바꾸고싶어|돌아가자|돌아가|돌아가줘|들려줘|부탁해|please|話して|変えて|にして|说吧)?(?:요)?$/;
 const controls={
  friend:['다른친구','다음친구','친구바꿔줘','다른친구불러줘','다른친구만날래','친구바꾸자','친구바꿔','친구바꾸고싶어'],
  stop:['그만','그만해','그만할래','그만하자','끝','끝내자','안녕잘가','다음에보자','이제그만','종료','stop','bye','goodbye','おしまい','结束'],
  quiet:['잠깐만','잠깐','쉬자','멈춰','마이크꺼','마이크꺼줘','듣기멈춰','일시정지','pause'],
  undo:['뒤로','이전','뒤로가자','전으로','다시고를래','다시고르기','바꿀래','goback'],
  restart:['다시시작','처음부터','처음부터다시','처음으로','다시하자','다시소풍가자','새로시작','한번더하자','startover'],
  hint:['힌트','힌트줘','힌트보여줘','잘모르겠어','모르겠어','도와줘','도와줄래','그림보여줘','보기보여줘','help','helpme','hint'],
  example:['예문','예문보여줘','어떻게말해','어떻게말해요','정답알려줘','답알려줘','문장으로말해줘'],
  hide:['힌트닫기','힌트닫아줘','그림숨겨줘','내가할게'],
  play:['다시','다시말해','다시말해줘','다시들려줘','한번더','한번더말해줘','다시듣기','다시해줘','repeat','again','もう一度','再说一遍'],
  slow:['천천히','천천히말해','천천히말해줘','천천히들려줘','느리게','느리게말해줘','slower','slowly','ゆっくり','慢一点'],
  show:['자막','자막켜줘','자막보여줘','전체자막','글자보여줘','뜻알려줘'],
  keys:['핵심만','낱말만','핵심낱말','단어만','단어만보여줘'],
  sound:['소리만','자막없애줘','자막꺼','자막꺼줘','자막숨겨줘'],
  next:['계속','계속하자','넘어가자','다음','다음으로','다음질문','건너뛰기','넘어갈래','next'],
  greet:['안녕','안녕하세요','반가워','같이가자','가자','좋아가자','시작','시작하자','소풍가자','hello','hi']
 };
 const lookup=new Map(Object.entries(controls).flatMap(([action,words])=>words.map(w=>[w,action])));
 function command(raw){
  let text=compact(raw).replace(/^(?:토키데이야|토키데이|talkyday|도란이야|도란아|도란이|도란|저기|우리|please|도라나)/,'');
  if(!text)return null;
  if(lookup.has(text))return {action:lookup.get(text)};
  if(/(?:아니야|하지마|하지말|하기싫|바꾸지|부르지|싫어|말고$|don't|dont|not|不是|不要)/u.test(text))return null;
  if(text.includes('말고'))text=text.split('말고').pop();
  text=text.replace(/^(?:speak|switchto|lets(?:speakin|speak|talkin)|canyouspeak|talkin|call|bring|请说|说|用|언어를|언어|친구를|지금부터|이제|그럼|다음은|나는|난|안녕|대화언어를|대화언어)/,'');
  let buddy,lang;
  for(const [name,id] of buddies){
   if(!text.startsWith(name))continue;
   const rest=text.slice(name.length);
   if(call.test(rest))return {action:'switch',buddy:id};
   buddy=id;
   text=rest.replace(/^(?:이랑|이야|랑|와|과|아|야|하고|이로|으로|로|을|를)/,'').replace(/^(?:불러줘|바꿔줘|불러서|바꿔서|우리|같이|이제)/,'');
   if(lookup.has(text))return {action:lookup.get(text),buddy};
   break;
  }
  for(const [name,id] of languages){
   if(!text.startsWith(name))continue;
   const rest=text.slice(name.length);
   if(change.test(rest)){
    lang=id;
    return buddy===undefined?{action:'switch',lang}:{action:'switch',buddy,lang};
   }
   if(buddy!==undefined)break;
   const other=rest.replace(/^(?:으로|로)?(?:바꿔서|바꾸고|말하는|말할래|하고)?/,'');
   for(const [friend,k] of buddies){
    if(other.startsWith(friend)&&call.test(other.slice(friend.length)))return {action:'switch',buddy:k,lang:id};
   }
   break;
  }
  return null;
 }
 const words={
  berries:['딸기','딸기요','딸기로할래','딸기가좋아','딸기먹을래','딸기를먹을래','딸기를먹고싶어','딸기먹고싶어','딸기주세요','딸기줘','딸기한개','딸기좋아','strawberry','strawberries','iwantstrawberries','iwantastrawberry','ilikestrawberries','스트로베리','스트로베리즈','스트로베리스','아이원트스트로베리즈','いちご','イチゴ','いちごが食べたい','이치고','草莓','我想吃草莓','차오메이'],
  apple:['사과','사과요','사과로할래','사과가좋아','사과먹을래','사과를먹을래','사과를먹고싶어','사과먹고싶어','사과주세요','사과줘','사과좋아','apple','anapple','iwantanapple','ilikeapples','apples','애플','앤애플','아이원트앤애플','아이워너애플','りんご','リンゴ','林檎','りんごが食べたい','링고','苹果','蘋果','我想吃苹果','핑궈'],
  tree:['나무','나무밑','나무밑에','나무아래','나무아래에','나무아래에앉자','나무아래앉자','나무밑에앉자','나무그늘','그늘','tree','thetree','underthetree','lets sit under the tree','underatree','트리','언더더트리','木の下','木の下に座ろう','키노시타','树下','树底下','坐在树下吧'],
  flowers:['꽃','꽃옆','꽃옆에','꽃옆에앉자','꽃밭','꽃밭에','꽃밭옆','꽃근처','꽃옆에서','flower','flowers','bytheflowers','bytheflower','플라워','바이더플라워즈','お花のそば','花のそば','お花のそばに座ろう','花旁边','坐在花旁边吧'],
  yes:['응','그래','네','그래도돼','좋아','먹어','먹어도돼','나눠먹자','같이먹자','여기있어','응여기있어','yes','yeah','sure','hereyougo','yeshereyougo','예스','いいよ','どうぞ','いいよどうぞ','はい','好呀','可以','好呀给你','好'],
  no:['아니','아니요','안돼','싫어','내가먹을래','나혼자먹을래','아니내가먹을래','no','nope','noitsforme','itsforme','노','노우','ううん','いいえ','ううん自分で食べる','不行','不行我想自己吃','不']
 };
 function answer(raw,choices){
  const text=compact(raw).replace(/^(나는|난|저는|전|우리|음|그럼)/,'').replace(/(?:please|할게요|할게|이요|요)$/,'');
  if(!text)return null;
  for(const key of choices){
   if(words[key].some(w=>compact(w)===text)){
    const korean=/^(딸기|사과|나무|꽃|그늘|응|그래|네|좋아|먹어|나눠|같이|여기|아니|안돼|싫어|내가|나혼자)/.test(text);
    return {key,korean};
   }
  }
  return null;
 }
 return {command,answer};
})();

if (typeof module !== "undefined") module.exports = DoraniVoice;

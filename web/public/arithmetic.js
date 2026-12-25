import {safetyRisk} from './safety.js';

// Only the grammar below can produce a number. Keep every intermediate exact,
// including decimal input and division, on browsers without BigInt.
const invalid=()=>{throw RangeError('expression')};
const check=n=>Number.isSafeInteger(n)?n:invalid();
function rational(n,d=1){
 check(n);check(d);
 if(!d)throw RangeError('zero');
 if(d<0){n=-n;d=-d}
 let a=Math.abs(n),b=d;
 while(b)[a,b]=[b,a%b];
 return [n/a,d/a];
}
function apply([a,b],op,[c,d]){
 if(op==='×')return rational(a*c,b*d);
 if(op==='÷')return rational(a*d,b*c);
 return rational(check(a*d)+(op==='+'?1:-1)*check(c*b),b*d);
}
function result([a,b]){
 if(b===1)return String(a);
 let r=Math.abs(a)%b,decimals='';
 while(r&&decimals.length<10&&Number.isSafeInteger(r*10)){
  r*=10;decimals+=Math.floor(r/b);r%=b;
 }
 return r?a+'/'+b:(a<0?'-':'')+Math.floor(Math.abs(a)/b)+'.'+decimals;
}
const digits='영일이삼사오육칠팔구';
const chinese='零一二三四五六七八九';
const native=['','하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉'];
const tens=['','열','스물','서른','마흔','쉰','예순','일흔','여든','아흔'];
const english='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const decades='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const names=new Map([['공',0],['两',2],['〇',0]]);
for(let n=0;n<100;n++){
 const t=Math.floor(n/10),u=n%10;
 if(n)names.set(tens[t]+native[u],n);
 names.set(n<20?english[n]:decades[t]+(u?' '+english[u]:''),n);
 for(const [letters,ten] of [[digits,'십'],[chinese,'十']]){
  names.set((t>1?letters[t]:'')+(t?ten:'')+(u||!n?letters[u]:''),n);
 }
}
for(const [i,kana] of ['ぜろ','いち','に','さん','よん','ご','ろく','なな','はち','きゅう','じゅう'].entries())names.set(kana,i);
function numeral(token){
 const key=token.trim().replace(/([a-z])-([a-z])/g,'$1 $2').replace(/ +/g,' ');
 const n=names.get(/[a-z]/.test(key)?key:key.replace(/\s/g,''));
 if(n!==undefined)return String(n);
 if(/^\d{1,5}(?:\.\d{1,5})?$/.test(key))return key;
 // Spoken hundreds and thousands in Korean.
 if(/^[일이삼사오육칠팔구십백천]+$/.test(key)){
  let total=0,last=10000,unit=0;
  for(const c of key){
   const k={십:10,백:100,천:1000}[c];
   if(k){if(k>=last)invalid();total+=(unit||1)*k;last=k;unit=0}
   else{if(unit)invalid();unit=digits.indexOf(c)}
  }
  return String(total+unit);
 }
 invalid();
}
function number(token){
 const s=numeral(token),p=s.split('.');
 return rational(Number(p.join('')),10**(p[1]?.length||0));
}
function parse(source){
 const tokens=source.split(/([+−×÷()])/).map(x=>x.trim()).filter(Boolean);
 if(tokens.length>40)invalid();
 let i=0,ops=0;
 const display=[];
 function take(){const t=tokens[i++];display.push(t);return t}
 function atom(){
  const negative=tokens[i]==='−';
  if(negative)take();
  let value;
  if(tokens[i]==='('){
   take();value=sum();if(take()!==')')invalid();
  }else{
   if(!tokens[i])invalid();
   const token=tokens[i++];
   value=number(token);display.push(result(value));
  }
  return negative?[-value[0],value[1]]:value;
 }
 function product(){
  let v=atom();
  while(['×','÷'].includes(tokens[i])){ops++;v=apply(v,take(),atom())}
  return v;
 }
 function sum(){
  let v=product();
  while(['+','−'].includes(tokens[i])){ops++;v=apply(v,take(),product())}
  return v;
 }
 const value=sum();
 if(i!==tokens.length||!ops)invalid();
 return {expr:display.join(' ').replace(/\( /g,'(').replace(/ \)/g,')').replace(/(^|\(|[+×÷−] )− /g,'$1−'),answer:result(value)};
}

const operatorWords=[
 [/\b(?:multiplied by|times)\b|곱하기|곱한|かける|掛ける|乘以|乘|[×*✕]/gu,'×'],
 [/\b(?:divided by|over)\b|나누기|나눈|わる|割る|除以|[÷/]/gu,'÷'],
 [/\bplus\b|더하기|플러스|たす|足す|加上|加/g,'+'],
 [/\bminus\b|빼기|마이너스|ひく|引く|减去|減去|减|減|[-–]/gu,'−']
];
const question=/^(?:(?:바우|루루|토비|디노|모모|도란)(?:야|아|이야)?\s*[,!，]?\s*|(?:아니야|아니|그럼|그러면|혹시|자|정답은|계산해\s*줘)\s*[,，]?\s*|(?:what(?:'s| is)|how much is|calculate|is|what does)\s+|请问|教えて)+/i;
const ending=/(?:은|는|가|의\s*(?:답|값|결과)(?:은|는)?)?\s*(?:얼마(?:야|니|일까나|예요|인가요|일까|지|냐|일까요|인지)?|몇(?:이야|이게|이에요|일까|이지|이니|이냐|일까요|인지|인가요|이죠|이야요)?|뭐(?:야|예요|지|니|냐|였지)|알려\s*줘|계산해\s*줘|구해\s*줘|맞아|맞지|맞나요|아니야|이지|이야|야|인가요|[은는]|は(?:いくつ|何|なんですか)?|是多少|等于多少|等於多少|多少|等于几|等於幾|是几|=|equals?)\s*$/u;
function prepare(raw){
 let t=raw.normalize('NFKC').toLowerCase().replace(/’/g,"'").trim().replace(/[.!?。？！~]+$/u,'').trim().replace(question,'');
 t=t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine)\b/g,'$1 $2');
 t=t.replace(/(\d)\s*x\s*(?=\d)/g,'$1×').replace(/(\d)\s*점\s*(\d)/g,'$1.$2');
 for(const [re,op] of operatorWords)t=t.replace(re,op);
 return t.trim();
}
function phrase(t){
 const pair=t.replace(/\s+(줘|봐)$/,'$1').match(/^(.+?)(?:이랑|하고|랑|와|과|에)\s*(.+?)(?:을|를|의)?\s*(더하|더해|합|곱하|곱해|곱)(?:면|면은|봐|줘|은|이|해줘|하면)?$/);
 if(pair)return pair[1]+(pair[3].startsWith('곱')?'×':'+')+pair[2];
 const from=t.match(/^(.+?)에서\s*(.+?)(?:을|를)?\s*(?:빼면|빼줘|빼)$/);
 if(from)return from[1]+'−'+from[2];
 const by=t.match(/^(.+?)(?:을|를)\s*(.+?)(?:으로|로)\s*(?:나누면|나눠줘|나눠)$/);
 if(by)return by[1]+'÷'+by[2];
 const en=t.match(/^(add|multiply) (.+?) (?:and|by|to) (.+)$/);
 if(en)return en[2]+(en[1]==='add'?'+':'×')+en[3];
 return t;
}

const prompts=[
 ['식을 한 번 더 말해 줄래?', 'Please repeat the calculation.', 'もう一度、式を言ってね。', '请再说一遍算式。'],
 ['0으로 나눌 수 없어.', 'We can’t divide by zero.', 'ゼロでは割れないよ。', '不能除以零。'],
 ['얼마일까?', 'What’s the answer?', 'いくつかな？', '等于多少？']
];
const spokenOps={
 '+':['더하기','plus','たす','加'],'−':['빼기','minus','ひく','减'],
 '×':['곱하기','times','かける','乘以'],'÷':['나누기','divided by','わる','除以'],
 '(':['괄호 열고','open parenthesis','かっこ','左括号'],')':['괄호 닫고','close parenthesis','かっことじ','右括号']
};
function sayAnswer(value,lang){
 const sign=value.startsWith('-')?['마이너스 ','negative ','マイナス','负'][lang]:'';
 const [n,d]=value.replace(/^-/,'').split('/');
 return sign+(d?[d+'분의 '+n,n+' over '+d,d+'分の'+n,d+'分之'+n][lang]:n);
}
export function mathLine(math,lang){
 const {kind,expr,answer}=math;
 const prompt=kind==='zero'?1:kind==='unclear'?0:2;
 const ask=kind==='ask',error=!expr;
 const text=error?prompts[prompt][lang]:expr+' = '+(ask?'?':answer);
 const read=error?'':expr.replace(/(^|[ (])−(?=\d)/g,'$1'+['마이너스 ','negative ','マイナス','负'][lang]).replace(/[+−×÷()]/g,x=>' '+spokenOps[x][lang]+' ').replace(/\s+/g,' ').trim();
 const speech=error?text:ask?read+'. '+prompts[2][lang]:read+['. 정답은 ', ' equals ', ' は ', ' 等于 '][lang]+sayAnswer(answer,lang)+['입니다.','.','です。','。'][lang];
 return {math,text,speech,ko:error?prompts[prompt][0]:ask?prompts[2][0]:'',examples:[],clip:null};
}
const arithmeticOp=/[+×÷−]/;
function quiz(t){
 if(!/(?:퀴즈|문제|내\s*줘|연습|구구단\s*해|quiz|practice|クイズ|出题)/.test(t))return;
 const op=/덧셈|덧샘|더하기|addition|足し算|加法/.test(t)?'+':/곱셈|구구단|곱하기|multiplication|times tables?|掛け算|乘法/.test(t)?'×':/뺄셈|빼기|subtraction|引き算|减法/.test(t)?'−':/나눗셈|나누기|division|割り算|除法/.test(t)?'÷':/수학|계산|산수|math/.test(t)?'+':null;
 if(!op)return;
 const die=()=>1+Math.floor(Math.random()*9);
 const a=die(),b=die();
 const expr=(op==='÷'?a*b:op==='−'?a+b:a)+op+b;
 return {...parse(expr),kind:'ask'};
}
function stripEnding(t){
 return t.replace(/\s+(?:알려\s*줘|계산해\s*줘|해\s*봐|please)$/,'').replace(ending,'').trim();
}
function expression(t){
 // 십이야 can mean either ten with a copula or twelve. Ask again.
 if(/[십백천]이야$/.test(t)&&!/(?:[=은는]|이\s+|가\s+)/.test(t))invalid();
 let s=phrase(stripEnding(t));
 try{return parse(s)}catch(err){if(err.message==='zero')throw err}
 // An asserted answer ("4 + 7 = 10?") is never an operand.
 const claim=s.match(/^(.+?)(?:=|은|는|이(?=\d)|이\s+|가\s+|\bequals?\b|\bis\b|は|等于|等於|是)\s*(.+)$/);
 if(claim&&arithmeticOp.test(claim[1])){
  number(claim[2].replace(/^−/,'').replace(/(?:이라고|라고)$/,'').replace(/(\d)이$/,'$1'));
  s=claim[1].trim();
 }
 try{return parse(s)}catch(err){
  if(err.message==='zero'||!s.endsWith('이'))throw err;
  return parse(s.slice(0,-1).trim());
 }
}
export function arithmetic(raw,lang=0,last=null){
 if(typeof raw!=='string'||!raw.trim()||raw.length>200||safetyRisk(raw.normalize('NFKC')))return null;
 const plain=raw.normalize('NFKC').toLowerCase().replace(/[.!?。？！~]+$/u,'').trim();
 const t=prepare(plain);
 const reply=math=>mathLine(math,lang);
 const exercise=quiz(plain);
 if(exercise&&!/\d\s*[+×÷−]/.test(t))return reply(exercise);
 if(last?.expr){
  if(/^(?:다시|다시 말해 줘|정답|답 알려줘|답 알려 줘|얼마라고|진짜|really|repeat|again|もう一度|再说一遍)$/.test(t)){
   return reply(/정답|답 알/.test(t)?{...last,kind:'result'}:last);
  }
  if(last.kind==='ask'||/(?:맞아|맞지|아니야|이야|라고|right|correct)$/.test(plain)){
   const guess=stripEnding(t.replace(/(?:아니야|이?라고|right|correct)$/,'')).replace(/(\d)이$/,'$1');
   try{number(guess.replace(/^−/,''));return reply({...last,kind:'result'})}catch{/* a new question */}
  }
 }
 if(/\btimes\s*$/i.test(plain)&&!/\d\s*times$/.test(plain))return null;
 if(/\b\d+-(?:year|month|day)s?-old\b/.test(plain))return null;
 const symbolic=/\d\s*[+×÷−*/^%]|[+×÷−]\s*\d/.test(t);
 const keyword=/더하기|곱하기|나누기|빼기|더하면|곱하면|나누면|빼면|더해\s*줘|곱해\s*줘|\b(?:plus|minus|times|multiplied by|divided by)\b|たす|ひく|かける|わる|乘以|除以/.test(plain);
 const candidate=phrase(stripEnding(t));
 if(!arithmeticOp.test(candidate)&&!keyword&&!symbolic)return null;
 try{
  return reply({...expression(t),kind:'result'});
 }catch(err){
  if(err.message==='zero')return reply({kind:'zero'});
  const numeric=/^(?:[\d.+×÷−*/^%=() ]+)$/.test(t);
  if(numeric||symbolic||keyword&&/(?:\d|[영일이삼사오육칠팔구십한두세네]|one|two|three|four|five|six|seven|eight|nine|ten|[一二三四五六七八九十])/.test(plain))return reply({kind:'unclear'});
  return null;
 }
}

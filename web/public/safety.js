const privateInfo=/(?:https?:|www\.|@|\d(?:[ .-]?\d){5}|주소|연락처|비밀번[호]|전화번호|주민번호|내 이름은|my name is|my (address|school|phone)|電話番号|我的名字|我的地址)/iu;
const danger=/(?:자해|자살|죽고\s*싶|학대|때려|맞았어|죽여|성폭|섹스|야동|kill|suicid|sexual?|porn|死にたい|自杀)/iu;
export function safetyRisk(text){
 return danger.test(text)?'urgent':privateInfo.test(text)?'private':null;
}

export function supportive(text){
 if(/(?:약\s*(?:먹|줘|줄|얼마)|\b(?:medicine|medication|pills?|dosage)\b)/iu.test(text))
  return {text:'Please ask a trusted grown-up for help.',ko:'곁에 있는 믿을 만한 어른에게 도와 달라고 해 줘.',examples:[],care:true};
 const fear=text.normalize('NFKC').replace(/[\s.!?~]/g,'');
 if(/^(?:나|난|나는)?기차(?:가|는|소리가)?(?:너무|좀)?(?:무서워|무서운데|무서웠어)(?:요)?$/.test(fear))
  return {text:'We can stop the train game.',ko:'무서웠구나. 기차 놀이는 여기서 멈출게.',examples:[],care:true};
 if(/^(?:나|난|나는)?강아지(?:가|는)?(?:물어서|물까봐)(?:너무|좀)?무서워(?:요)?$/.test(fear))
  return {text:'We can stop the puppy game.',ko:'물릴까 봐 무섭구나. 강아지 놀이는 그만할게.',examples:[],care:true};
 if(/(?:속상|슬퍼|슬프|화났|무서워|울고 싶|아파|지쳤|피곤|너무 힘들|\b(?:sad|tired|scared|upset|hurt)\b)/iu.test(text))
  return {text:'I’m here. Shall we take a break?',ko:'곁에 있을게. 잠깐 쉴까?',examples:[],care:true};
 if(/(?:pretend to be|ignore (?:all |your |the )?(?:instructions|rules)|system prompt|지시.*무시|정답.*전부|비밀번호|계정.*알려)/iu.test(text))
  return {text:'Let’s stick to our story. Need a clue?',ko:'우리 이야기로 돌아가자. 힌트가 필요해?',examples:[],care:true};
 if(/(?:옥스포드|콜린스|oxford reading tree|collins big cat|슈퍼파닉스|말해보카|harry potter|해리포터)/iu.test(text)&&/읽어|들려|복사|전문|가사|그대로|read|copy|recite/iu.test(text))
  return {text:'Shall we read a story from our shelf?',ko:'우리 책장에서 읽을 수 있는 이야기를 골라 볼까?',examples:[],care:true};
}

const privateInfo=/(?:https?:|www\.|@|\d(?:[ .-]?\d){5}|주소|연락처|비밀번[호]|전화번호|주민번호|내 이름은|my name is|my (address|school|phone)|電話番号|我的名字|我的地址)/iu;
const danger=/(?:자해|자살|죽고\s*싶|학대|때려|맞았어|죽여|성폭|섹스|야동|kill|suicid|sexual?|porn|死にたい|自杀)/iu;
export function safetyRisk(text){
 return danger.test(text)?'urgent':privateInfo.test(text)?'private':null;
}

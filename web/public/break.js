export function breakDue(elapsed,minutes,done){
 return !done&&[5,10,15].includes(minutes)&&Number.isFinite(elapsed)&&elapsed>=minutes*60000;
}

// Chromium QA only. CSS font-family alone cannot detect a single missing glyph.
// Probe just the Korean text per style so Latin, emoji and icons don't hide fallbacks.
import assert from 'node:assert/strict';
export async function checkHangul(page,screen,{alphabet=false}={}){
 const client=await page.context().newCDPSession(page);
 try{
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const groups=await page.evaluate(async alphabet=>{
   const samples=new Map();
   function add(el,text,display){
    const letters=text.replace(/[^가-힣ㄱ-ㅣ]/gu,'');
    if(!letters||!el.getClientRects().length)return;
    const {fontFamily,fontWeight,fontStyle}=getComputedStyle(el);
    const style={fontFamily,fontWeight,fontStyle};
    const expected=display?'Jua':'Pretendard Variable';
    const key=JSON.stringify([style,expected]);
    if(!samples.has(key))samples.set(key,{style,expected,chars:new Set()});
    for(const c of letters)samples.get(key).chars.add(c);
   }
   const texts=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
   while(texts.nextNode()){
    const t=texts.currentNode,el=t.parentElement;
    add(el,t.data,el.closest('.brand:not(.child-brand),.home-view:not(.named) .title,.home-view:not(.named) .subheading,.start-button,.voice-button'));
   }
   for(const el of document.querySelectorAll('input,textarea'))add(el,el.value||el.placeholder,false);
   if(alphabet)add(document.body,Array.from({length:11172},(_,i)=>String.fromCharCode(0xac00+i)).join('')+'ㅋㅋㅎㅠㅏ',false);
   const probes=document.createElement('div');
   probes.id='font-probes';
   probes.style.cssText='position:fixed;left:-400px;top:0;width:300px;pointer-events:none;word-break:break-all';
   const results=[];
   for(const {style,expected,chars} of samples.values()){
    const probe=document.createElement('div');
    Object.assign(probe.style,style);
    probe.textContent=[...chars].join('');
    probes.append(probe);
    results.push({expected,style,count:chars.size});
   }
   document.body.append(probes);
   probes.getBoundingClientRect();
   await document.fonts.ready;
   return results;
  },alphabet);
  assert.ok(groups.length,screen+' missing Hangul');
  const {root}=await client.send('DOM.getDocument');
  const {nodeIds}=await client.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:'#font-probes > div'});
  assert.equal(nodeIds.length,groups.length);
  for(const [index,nodeId] of nodeIds.entries()){
   const {fonts}=await client.send('CSS.getPlatformFontsForNode',{nodeId});
   const {expected,count,style}=groups[index];
   assert.deepEqual(fonts.map(f=>[f.familyName,f.isCustomFont,f.glyphCount]),[[expected,true,count]],screen+' '+JSON.stringify(style));
  }
 }finally{
  await page.evaluate(()=>document.getElementById('font-probes')?.remove());
  await client.detach();
 }
}

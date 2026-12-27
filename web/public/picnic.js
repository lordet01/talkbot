// Scene artwork and outfits are original assets. Data is bounded by the server.
const names=['소풍 준비','공원 도착','친구 만나기','간식 시간','함께 놀기','집으로'];
export function picnicScene(p,large=false){
 if(!p)return '';
 const index=Math.max(0,Math.min(5,p.completedScene?Math.max(0,p.complete-1):p.complete));
 const label=names[index];
 return '<div class="picnic-art '+(large?'large':'')+'" role="img" aria-label="'+label+' 그림" style="--scene-x:'+((index%3)*50)+'%;--scene-y:'+(index<3?22:78)+'%"></div>';
}
export function picnicStrip(p){
 if(!p)return '';
 const scenes=names.map((name,index)=>'<span class="picnic-piece '+(index<p.complete?'done':index===p.complete?'current':'locked')+
  '" title="'+name+'" aria-hidden="true" style="--scene-x:'+((index%3)*50)+'%;--scene-y:'+(Math.floor(index/3)*100)+'%"></span>').join('');
 const wear=p.wear==='hat'?' · 모자':p.wear==='scarf'?' · 목도리':'';
 const label=p.finished?'소풍 그림 6개 완성':p.scene+' 그림 조각 '+p.within+'/3';
 const progress=p.finished?'<span>소풍 그림 6개 </span>완성':'<span>'+p.scene+' 그림 조각 </span>'+p.within+'/3';
 return '<div class="picnic-strip" role="status" aria-label="'+label+wear+'"><div class="picnic-icons">'+scenes+'</div><b>'+progress+(wear?'<span>'+wear+'</span>':'')+'</b></div>';
}
export function outfitMarkup(wear){
 if(wear==='hat')return '<svg class="picnic-wear hat" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(11 11) scale(.78 .65) rotate(-10 50 24)"><path d="M33 24q2-2 4-2l4-11q1-3 5-3h12q4 0 5 3l3 11q4 1 5 4-17 6-38-2Z" fill="#18836b" stroke="#17644f" stroke-width="1.2"/><path d="M39 19q12 3 25 1l1 3q-13 3-27-1Z" fill="#f4bd59"/><path d="M45 10q3-1 8-1" fill="none" stroke="#fff2bf" stroke-width="1.3" stroke-linecap="round"/></g></svg>';
 if(wear==='scarf')return '<svg class="picnic-wear scarf" viewBox="0 0 100 100" aria-hidden="true"><path d="M30 65q20 9 40 0l3 6q-21 11-46 0Z" fill="#f6a13e" stroke="#ad5c27" stroke-width="1.1"/><path d="M56 71q5-1 8-3l4 12q-3 3-7 2Z" fill="#f6a13e" stroke="#ad5c27" stroke-width="1.1"/><path d="m36 68 2 5m8-3 1 5m8-5 2 5m4 0 5-2m-3 6 5-2" stroke="#ffe1a2" stroke-width="1.4"/></svg>';
 return '';
}

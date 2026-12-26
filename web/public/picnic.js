// Only preset illustrations and bounded server counters are rendered.
const art=['🍎','🌼','🐶','🍞','⚽','🚂'];
export function picnicStrip(p){
 if(!p)return '';
 const scenes=art.map((symbol,index)=>'<span class="picnic-piece '+(index<p.complete?'done':index===p.complete?'current':'locked')+'" aria-hidden="true">'+symbol+'</span>').join('');
 const wear=p.wear==='hat'?'🎩':p.wear==='scarf'?'🧣':'';
 const label=p.finished?'소풍 그림 6개 완성':p.scene+' 그림 조각 '+p.within+'/3';
 return '<div class="picnic-strip" role="status" aria-label="'+label+'"><div class="picnic-icons">'+scenes+'</div><b>'+label+' '+wear+'</b></div>';
}

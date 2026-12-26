import {blinkAt,measure,sample} from './articulation.js';
import {clips} from './poses.js';
import {choreography,neutral} from './reactions.js';
import {createHead} from './head.js';

// Landmarks in the original 512px tiles. Eye coordinates describe the axis of
// each lid, not the centre of the pupil. Mouth origins sit on the upper lip.
const faces=[
 {eyes:[[191.5,193,35,35,-.21],[377,151,29,33,-.32]],lid:['#90bf74','#a8cd78'],ink:'#553122',
  lip:[306,261,-.132,69,42],skin:'#a6cb76',teeth:true},
 {eyes:[[194,209,25,32,.04],[329,207,23,31,-.05]],lid:['#2b4357','#304557'],ink:'#ffdfa7',
  lip:[264,239,-.02,19,22],screen:true},
 {eyes:[[171,193,26,23,-.17],[366,148,24,22,-.26]],lid:['#d58047','#df9057'],ink:'#62321e',
  lip:[287,225,-.2,53,44],muzzle:true},
 {eyes:[[201.5,175,17,22,-.14],[318,149,16,20,-.37]],lid:['#f3d3af','#f9ddbc'],ink:'#583425',
  lip:[283,235,-.168,43,38],muzzle:true},
 {eyes:[[205,210,29,28,-.15],[335,191,25,27,-.19]],lid:['#f6cfb3','#f9d7ba'],ink:'#673934',
  lip:[279,235,-.10,15,18],lashes:true},
 {eyes:[[184,219,28,28,-.09],[322,210,28,28,-.07]],lid:['#ffe5bc','#ffe7c3'],ink:'#573225',
  lip:[260,264,-.068,37,35],muzzle:true,lashes:true}
];

function layer(parent,x,y,w,h){
 const node=document.createElement('canvas');
 node.width=w*2;node.height=h*2;node.setAttribute('aria-hidden','true');
 // .sheet trims about two pixels on every edge to avoid sprite bleed.
 const pct=n=>n*100/508+'%';
 Object.assign(node.style,{position:'absolute',pointerEvents:'none',left:pct(x-2),top:pct(y-2),width:pct(w),height:pct(h)});
 parent.append(node);
 const c=node.getContext('2d');
 c.scale(2,2);c.lineWidth=3;c.lineCap='round';c.lineJoin='round';
 return c;
}

// Seeded pastel strokes on the new surfaces keep the grain still from frame to frame.
function pastel(c,a,b=a){
 const tile=document.createElement('canvas');
 tile.width=tile.height=96;
 const g=tile.getContext('2d');
 let seed=391;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 g.fillStyle=a;g.fillRect(0,0,96,96);
 for(let i=0;i<1450;i++){
  const x=rand()*96,y=rand()*96;
  g.strokeStyle=i%3?i%2?'#ffffff':'#4a290b':b;
  g.globalAlpha=i%3?rand()*.135:rand()*.4;
  g.lineWidth=.4+rand()*1.4;
  g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*4,y-rand()*4);g.stroke();
 }
 return c.createPattern(tile,'repeat');
}

function eyelid(parent,face,index){
 const [x,y,w,h,angle]=face.eyes[index];
 const size=104,r=size/2;
 const c=layer(parent,x-r,y-r,size,size);
 const material=pastel(c,face.lid[index],face.lid[1-index]);
 const rx=w+(face.lashes?12:9),ry=h+10;
 const cheek=c.createLinearGradient(0,h*.22,0,h*1.18);
 cheek.addColorStop(0,'rgba(255,210,172,0)');
 cheek.addColorStop(1,face.lashes?'#faa999':face.muzzle?'#ffdbb7':'rgba(255,220,145,.12)');
 const feather=c.createRadialGradient(0,0,.76,0,0,1);
 feather.addColorStop(0,'#000');feather.addColorStop(1,'rgba(0,0,0,0)');
 return (blink,p)=>{
  c.clearRect(0,0,size,size);
  const closed=Math.max(blink,p.squint);
  if(p.wow>.01&&closed<.1){
   c.save();c.translate(r+w*.25,r+h*.24);
   c.globalAlpha=.86*p.wow*(1-10*closed);
   c.fillStyle='#fff9ca';
   c.beginPath();c.arc(0,0,w*.135,0,Math.PI*2);c.fill();c.restore();
  }
  if(closed<.004)return;
  c.save();c.translate(r,r);c.rotate(angle);

  const seam=h*(.14+.24*p.smile),arch=(face.screen?-.55:.57)*(1-p.smile)-1.16*p.smile;
  const edge=seam*closed;
  const gap=1-closed;
  // The upper eyelid travels farther than the cheek. Both meet at a curved seam.
  const top=h*(arch*closed-2.42*gap),bottom=h*(arch*closed+2.42*gap);
  c.beginPath();c.ellipse(0,0,rx,ry,0,0,2*Math.PI);c.clip();
  c.fillStyle=material;
  c.beginPath();c.moveTo(-rx,edge);c.quadraticCurveTo(0,top,rx,edge);
  c.lineTo(rx,-ry);c.lineTo(-rx,-ry);c.closePath();
  c.moveTo(-rx,edge);c.quadraticCurveTo(0,bottom,rx,edge);
  c.lineTo(rx,ry);c.lineTo(-rx,ry);c.closePath();c.fill();
  if(!face.screen){c.fillStyle=cheek;c.fill()}
  c.strokeStyle=face.ink;
  c.lineWidth=(face.screen?5.4:Math.max(3.2,w*.15))*Math.min(1,closed*4);
  c.beginPath();
  const l=face.lashes ? .7 : .77;
  const py=t=>edge+(top-edge)*(1-t*t)/2;
  c.moveTo(-rx*l,py(l));c.quadraticCurveTo(0,2*py(0)-py(l),rx*l,py(l));c.stroke();
  if(face.lashes){
   const dir=index?1:-1;
   c.beginPath();c.moveTo(dir*rx*.62,py(.62));c.quadraticCurveTo(dir*rx*.8,py(.7)+2,dir*rx*.91,py(.7)-5);c.stroke();
  }
  c.scale(rx,ry);c.globalCompositeOperation='destination-in';
  c.fillStyle=feather;c.fillRect(-1,-1,2,2);
  c.restore();
 };
}

function jaw(parent,face){
 const [x,y,angle,width,depth]=face.lip;
 const c=layer(parent,x-100,y-55,200,130);
 const berry=pastel(c,'#e77b67','#faab83');
 const outline=face.teeth?'#72391e':face.ink;
 const green=face.teeth?pastel(c,face.skin,'#c3d980'):null;
 return (amount,spread)=>{
  c.clearRect(0,0,200,130);
  if(amount<.018&&!face.teeth)return;
  c.save();c.translate(100,55);c.rotate(angle);
  // Keep the original smile corners. Vowels alter jaw height and lip rounding
  // independently, while each muzzle keeps its characteristic double curve.
  const round=Math.max(0,-spread),wide=Math.max(0,spread);
  const w=width*(.77+.22*wide-.39*round)*(.48+.52*Math.sqrt(amount))*Math.min(1,amount*9);
  const h=depth*amount*(1-.19*wide);
  const arch=face.muzzle?8:face.teeth?16:7;
  const corner=face.muzzle?arch*(2*w/width-(w/width)**2):-arch*(w/width)**2;
  function smile(){
   c.beginPath();c.moveTo(-71,-20);c.bezierCurveTo(-46,7,42,7,73,-17);
  }
  if(face.teeth){
   // Dino's painted smile is open even at rest. Lay down chin colour below
   // the smile before drawing the new lower lip and the two little teeth.
   c.fillStyle=green;
   smile();c.bezierCurveTo(53,45,-46,43,-71,-20);c.fill();
  }
  const lips=new Path2D();lips.moveTo(-w,corner);
  if(face.muzzle){
   lips.quadraticCurveTo(-w*.52,corner+3,0,0);
   lips.quadraticCurveTo(w*.52,corner+3,w,corner);
  }else lips.quadraticCurveTo(0,-corner,w,corner);
  const floor=h+(face.muzzle?corner+1:0);
  lips.bezierCurveTo(.74*w,floor*1.35-corner*.35,-.74*w,floor*1.35-corner*.35,-w,corner);
  lips.closePath();
  if(face.screen){
   c.shadowColor='#ffbf61';c.shadowBlur=5;c.fillStyle=face.ink;c.fill(lips);
   c.shadowBlur=0;
  }else if(amount>.005){
   const shade=c.createLinearGradient(0,0,0,floor);
   shade.addColorStop(0,face.teeth?'#852f1d':'#542124');shade.addColorStop(1,'#a4473e');
   c.fillStyle=shade;c.fill(lips);c.save();c.clip(lips);
   c.fillStyle=berry;
   c.beginPath();c.ellipse(.04*w,floor+h*.08,.78*w,h*.51,0,0,2*Math.PI);c.fill();
   c.fillStyle='#ffb99899';
   c.beginPath();c.ellipse(-.19*w,floor-.31*h,.18*w,.05*h,-.14,0,2*Math.PI);c.fill();
   c.restore();
  }
  c.lineWidth=face.screen?4.4:face.lashes?2.5:3.6;
  c.strokeStyle=outline;c.stroke(lips);
  if(face.teeth){
   // The two canines belong to the upper jaw and stay put during closures.
   for(const [t,v] of [[-27,-2],[44,-5]]){
    c.fillStyle='#fff1ca';c.strokeStyle='#a05c32';c.lineWidth=1.3;
    c.beginPath();c.moveTo(t-8,v);c.quadraticCurveTo(t+1,v+20,t+8,v-1);c.closePath();c.fill();c.stroke();
   }
   smile();c.strokeStyle=outline;c.lineWidth=4.4;c.stroke();
  }
  c.restore();
 };
}


// Read the *received* WebRTC track on a side branch. Playback stays on the
// original audio element. No sample is stored or sent back into the call.
export function remoteMeter(){
 let context,source,analyser,wave,receiver;
 function warm(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
   if(!context)context=new Audio({latencyHint:'interactive'});
   if(context.state!=='running')context.resume().catch(()=>{});
  }catch{/* some devices limit simultaneous audio contexts */}
 }
 function attach(stream,rx){
  receiver=rx;
  warm();
  if(!context)return;
  try{
   source?.disconnect();
   source=context.createMediaStreamSource(stream);
   analyser=context.createAnalyser();
   analyser.fftSize=context.sampleRate>32000?1024:512;
   wave=new Float32Array(analyser.fftSize);
   source.connect(analyser);
  }catch{analyser=null}
 }
 function level(){
  if(analyser&&context.state==='running'){
   analyser.getFloatTimeDomainData(wave);
   return measure(wave,context.sampleRate);
  }
  const s=receiver?.getSynchronizationSources?.()[0];
  return [s?.audioLevel&&performance.now()-s.timestamp<130?Math.min(1,Math.sqrt(s.audioLevel*4)):0,0];
 }
 function close(){
  source?.disconnect();
  context?.close().catch(()=>{});
  source=analyser=context=wave=receiver=null;
 }
 return {warm,attach,level,close};
}

export function makeFace(parent,player){
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const remote=remoteMeter();
 let buddy=-1,eyes,mouth,blinkTimer,blinkFrame,frame,previous=0;
 let poses,call=false,word=null,open=0,spread=0;
 const social=choreography(),head=createHead(parent);
 let blink=0,pose=neutral(),acting=false,side=-1;
 function showLids(t){
  blink=t;
  if(eyes)for(const draw of eyes)draw(t,pose);
 }
 function showMouth(){
  const {smile,wow}=pose;
  const vocal=word||call||poses;
  const expression=Math.max(smile*.55,wow*.79)*(vocal ? .12 : 1);
  const aperture=open*(reduced.matches ? .56 : 1);
  mouth?.(aperture+(1-aperture)*expression,spread*(1-.8*smile-.92*wow)+.91*smile-.99*wow);
 }
 function reset(){
  social.reset();acting=false;pose=neutral();head.hide();
  delete parent.dataset.cue;
  showLids(0);showMouth();
 }
 function react(cue){
  if(reduced.matches||document.hidden||!eyes)return;
  if(cue&&cue!==social.cue)side=-side;
  social.set(cue,performance.now(),side);
  parent.dataset.cue=cue;
  wake();
 }
 function attention(on){
  if(on)react('listen');
  else if(social.cue==='listen')react('');
 }
 function scheduleBlink(twice=false){
  clearTimeout(blinkTimer);
  if(document.hidden||reduced.matches)return;
  blinkTimer=setTimeout(()=>{
   const start=performance.now(),span=twice?157:182+Math.random()*65;
   function tick(now){
    const t=(now-start)/span;
    showLids(blinkAt(t));
    if(t<1)blinkFrame=requestAnimationFrame(tick);
    else scheduleBlink(!twice&&Math.random()<.13);
   }
   blinkFrame=requestAnimationFrame(tick);
  },twice?95+Math.random()*80:2100+Math.random()*3700);
 }
 function resetBlink(){
  clearTimeout(blinkTimer);cancelAnimationFrame(blinkFrame);
  showLids(0);scheduleBlink();
 }
 function select(i){
  if(buddy===i)return;
  buddy=i;
  parent.textContent='';
  eyes=[0,1].map(n=>eyelid(parent,faces[i],n));
  mouth=jaw(parent,faces[i]);
  head.select(i,faces[i]);reset();
  resetBlink();
 }
 // SpeechSynthesis exposes word timing but no PCM. Estimate syllables between
 // boundaries, then resynchronise on each real word, pause or end event.
 function devicePose(t){
  const elapsed=t-word.start;
  if(elapsed<0||elapsed>word.duration)return [0,0];
  const k=elapsed/165;
  return [.63*Math.sin(Math.PI*(k%1))**2,.56*Math.sin(k*2.1)];
 }
 function tick(t){
  frame=0;
  if(document.hidden)return;
  if(t-previous>=24){
   const dt=Math.min(66,t-previous);previous=t;
   const [target,tone]=word?devicePose(t):poses&&!player.paused?sample(poses,player.currentTime):call?remote.level():[0,0];
   const next=open+(target-open)*(1-Math.exp(-dt/(target>open?24:43)));
   const shape=spread+(tone-spread)*(1-Math.exp(-dt/50));
   const active=social.active(t);
   if(active||acting||Math.abs(next-open)>.004||open>.01&&Math.abs(shape-spread)>.015){
    open=next<.012?0:next;spread=shape;
    if(active||acting){
     const prior=pose;
     pose=social.at(t);acting=active;
     showLids(blink);showMouth();
     if(active)head.render(pose,Math.max(-4,Math.min(4,(prior.pitch-pose.pitch)*65)));
     else {head.hide();delete parent.dataset.cue}
    }else showMouth();
   }
  }
  if(word||poses||call||open>.015||acting||social.active(t))wake();
 }
 function wake(){if(!frame&&!document.hidden)frame=requestAnimationFrame(tick)}
 function rest(){
  cancelAnimationFrame(frame);frame=0;previous=open=spread=0;
  showMouth();
  if(acting||social.active(performance.now()))wake();
 }
 function clip(name,recorded){
  word=null;
  const packed=recorded||clips[name];
  poses=packed?Uint8Array.from(atob(packed),v=>v.charCodeAt(0)):null;
  if(poses)wake();
  else if(!call)rest();
 }
 function boundary(text,index=0){
  const part=text.slice(index).trimStart();
  word={start:performance.now(),duration:Math.max(200,part.length*165)};
  wake();
 }
 function stopDevice(){
  word=null;
  if(!poses&&!call)rest();
 }
 function speaking(active){
  if(call===active)return;
  call=active;
  if(call)wake();
  else if(!poses&&!word)rest();
 }
 function disconnect(){
  speaking(false);remote.close();reset();
 }
 function visibility(){
  resetBlink();
  if(document.hidden){reset();rest()}
  else if(call||poses||word)wake();
 }
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',()=>{clearTimeout(blinkTimer);cancelAnimationFrame(blinkFrame);rest();disconnect()});
 window.addEventListener('pageshow',e=>{if(e.persisted)visibility()});
 function motionChanged(){reset();resetBlink()}
 if(reduced.addEventListener)reduced.addEventListener('change',motionChanged);
 else reduced.addListener(motionChanged);
 return {select,react,attention,reset,clip,boundary,stopDevice,speaking,disconnect,warm:remote.warm,attach:remote.attach};
}

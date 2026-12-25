// Same envelope and spectral tilt for the remote audio analyser and clip builder.
// Adjacent-sample energy at ~12 kHz distinguishes dark, rounded vowels from
// brighter vowels. Unvoiced consonants shouldn't open the jaw like a loud vowel.
const unit=n=>Math.min(1,Math.max(0,n));
export function measure(wave,rate){
 let energy=0,edge=0,prev=wave[0];
 const step=Math.max(1,Math.round(rate/12000));
 for(let i=0;i<wave.length;i+=step){
  const v=wave[i];
  energy+=v*v;edge+=(v-prev)**2;prev=v;
 }
 const rms=Math.sqrt(energy*step/wave.length);
 if(rms<.003)return [0,0];
 const tilt=Math.sqrt(edge/energy)*rate/(12000*step);
 const vowel=1-.86*unit((tilt-.67)/.64);
 return [unit((20*Math.log10(rms)+44)/36)**1.36*vowel,unit((tilt-.16)/.57)*2-1];
}

// One byte per 1/30 second. The playback clock also follows slow replay.
export function pack([open,spread]){
 return (Math.round(31*open)<<3)|Math.round((1+spread)*3.5);
}
export function sample(poses,time){
 const cursor=Math.max(0,time*30),i=Math.floor(cursor),mix=cursor-i;
 const a=poses[i]||0,b=poses[i+1]||0;
 return [((a>>3)*(1-mix)+(b>>3)*mix)/31,((a&7)*(1-mix)+(b&7)*mix)/3.5-1];
}

// A quick upper lid sweep, a short closure, then a slower release.
export function blinkAt(t){
 const q=unit(t<.38?t/.38:(1-t)/.49);
 return q*q*(3-2*q);
}

import {pictureArt} from './picture-art.js';
const ball='<circle r="28" fill="#f9644c"/><path d="M-21-18Q6-14 16 23M-23 15Q-2-13 26-9" fill="none" stroke="#ffcf6a" stroke-width="6"/><ellipse cx="-10" cy="-14" rx="7" ry="4" fill="#ffb4a4" transform="rotate(-29 -10 -14)"/>';
export const ballArt='<svg viewBox="-34 -34 68 68" aria-hidden="true">'+ball+'</svg>';
const hat=`<g>
       <path fill="var(--fabric)" d="M-52 0q-2-46 25-48h54Q54-45 52 0Z"/>
       <path d="M-51-17Q0-9 51-17L53-2Q0 6-53-2Z" fill="var(--band)"/>
       <path fill="var(--fabric)" stroke="var(--band)" stroke-width="2" d="M-54-6Q0 1 54-6L76 5Q80 18 0 18T-76 5Z"/>
       <g transform="translate(29 -15)" fill="#fffbe9"><circle cy="-6" r="5"/><circle cy="6" r="5"/><circle cx="6" r="5"/><circle cx="-6" r="5"/><circle r="4" fill="#f28c34"/></g>
      </g>`;
export function hatArt(shade){
 return '<svg class="park-hat '+shade+'" viewBox="-82 -56 164 84" aria-hidden="true">'+hat+'</svg>';
}
const hide=condition=>condition?'hidden':'';
const figure=(name,x,y,size,cl='')=>'<g class="'+cl+'" transform="translate('+x+' '+y+') scale('+(size/100)+')">'+pictureArt(name).replace('<svg ','<svg x="0" y="0" ').replaceAll('="100%"','="100"')+'</g>';
export function playPainting({topic,step,shade,page}){
 const won=step==='won',story=step==='story',dress=step==='dress',dressed=step==='worn'||story;
 const wet=topic==='rain'&&!dressed&&!dress,secret=topic==='rain'&&story&&page<2;
 const small=topic!=='rain'&&!dress&&step!=='worn';
 let extras='';
 if(wet&&step==='retry')extras='<use class="park-bob" href="#tr-ball" transform="translate(252 172)"/>';
 if(small&&topic==='ball'){
  extras=figure('tree',203,36,109);
  if(story&&page>0)extras+=figure('cat',213,149,96,'park-pop');
  const x=story?[161,194,224][page]:214;
  extras+='<g transform="translate('+x+' 219)"><use href="#tr-ball" class="'+(step==='retry'?'park-blue':story&&page===0?'park-roll':'park-pop')+'"/></g>';
 }
 if(small&&topic==='train'){
  extras='<path d="M132 242h186" stroke="#916240" stroke-width="7" stroke-linecap="round"/>'+figure('train',145,95,161,'park-train');
  if(story&&page===1)extras+='<path d="M224 134Q183 120 169 82Q149 86 155 116Q164 158 224 162Z" fill="#b86532" stroke="#7c4627" stroke-width="3"/><path d="M213 71h73v110q-11-13-24 0t-24 0-25 0Z" fill="#ed7664"/><path d="M229 73v88m28-88v94" fill="none" stroke="#bc474b" stroke-width="5"/>';
  else if(won||story)extras+=story&&page===2?figure('dog',108,141,110,'park-pop'):figure('dog',207,50,82,'park-pop');
  else if(step==='retry')extras+=figure('cat',207,50,82);
  else extras+='<circle cx="241" cy="80" r="31" fill="#fff"/><text x="241" y="94" font-size="42" font-weight="900" text-anchor="middle" fill="#177c6c">?</text>';
 }
 return `<div class="park-picture ${shade} ${wet?'wet':''}"><svg viewBox="0 0 320 268" aria-hidden="true" class="park-art" preserveAspectRatio="xMidYMid meet">
     <defs>
      <pattern width="41" height="49" id="tr-drips" patternUnits="userSpaceOnUse"><path d="M8 6l-4 10m29 12-3 8" fill="none" stroke="#6cafd6" stroke-linecap="round" stroke-width="3"/></pattern>
      <g id="tr-hat">${hat}</g>
      <g id="tr-ball">
       ${ball}
      </g>
      <g id="tr-ears">
       <g transform="rotate(-13 -29 124)"><rect x="-45" y="46" width="33" height="94" rx="17" fill="#fffdf4" stroke="#e5d9c7" stroke-width="2"/><rect x="-36" y="58" width="15" height="60" rx="8" fill="#ffbbaf"/></g>
       <g transform="rotate(12 29 124)"><rect x="12" y="46" width="33" height="94" rx="17" fill="#fffdf4" stroke="#e5d9c7" stroke-width="2"/><rect x="21" y="58" width="15" height="60" rx="8" fill="#ffbbaf"/></g>
      </g>
     </defs>
     <g class="park-sun" ${hide(wet)}><circle cx="245" cy="49" r="29" fill="#ffce53"/><path d="M208 48h-12m46-38V0m38 46h12m-23-26 8-8m-8 64 8 8m-64-64-9-8" fill="none" stroke="#ffce53" stroke-width="5" stroke-linecap="round"/></g>
     <g ${hide(!wet)}>
      <rect x="0" y="13" width="316" height="217" fill="url(#tr-drips)" opacity=".76"/>
      <path d="M29 55a14 14 0 0 1 3-28 23 23 0 0 1 43 0 17 17 0 1 1 9 28Z" fill="#bddde9"/>
      <path d="M237 34a12 12 0 0 1 5-23 19 19 0 0 1 36 0 13 13 0 1 1 6 23Z" fill="#bddde9"/>
     </g>
     <path d="M-300 243 Q0 134 153 220 Q340 139 660 239V280H-300Z" fill="#8bcca9"/>
     <path d="M-300 260 Q170 166 660 254V280H-300Z" fill="#b9df94"/>
     <path d="M37 232q0-22-11-25m11 25q3-13 12-14m221 22q0-19 13-21m-13 21-9-13" fill="none" stroke="#57996f" stroke-linecap="round" stroke-width="4"/>
     <ellipse cx="150" cy="249" rx="99" ry="11" fill="#5c9d77" opacity=".38"/>
     <g ${hide(secret)} transform="${small?'translate(76 64) scale(.72)':'translate(144 0)'}">
      <use href="#tr-ears"/>
      <ellipse cy="215" rx="54" ry="37" fill="#189b84"/>
      <ellipse cx="-36" cy="242" rx="23" ry="11" fill="#fffef7"/><ellipse cx="36" cy="242" rx="23" ry="11" fill="#fffef7"/>
      <circle cy="219" r="4" fill="#ffe590"/><circle cy="233" r="4" fill="#ffe590"/>
      <rect x="-71" y="92" width="142" height="113" rx="55" stroke="#eadcc8" stroke-width="2" fill="#fffdf5"/>
      <ellipse cx="-48" cy="171" rx="13" ry="7" fill="#ffc0ae"/><ellipse cx="48" cy="171" rx="13" ry="7" fill="#ffc0ae"/>
      <g stroke="#00877a" stroke-width="6" fill="none"><circle cx="-33" cy="145" r="26"/><circle cx="33" cy="145" r="26"/><path d="M-7 143q7-5 14 0"/></g>
      <g fill="#49352e"><ellipse cx="-31" cy="146" rx="6" ry="9"/><ellipse cx="31" cy="146" rx="6" ry="9"/><path d="M-6 163q6-4 12 0Q0 174-6 163"/></g>
      <path d="${wet&&!won?'M-8 180q8-6 16 0':'M-10 176q10 14 20 0'}" fill="none" stroke="#49352e" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="-53" cy="207" rx="14" ry="19" fill="#fffdf5" transform="rotate(28 -53 207)"/>
      <ellipse cx="57" cy="207" rx="14" ry="18" fill="#fffdf5" transform="rotate(-27 57 207)"/>
      <use ${hide(!dressed)} href="#tr-hat" transform="translate(0 102)"/>
     </g>
     <g ${hide(!wet||!won)}>
      <path d="M204 48v161" stroke="#9d634b" stroke-width="6" stroke-linecap="round"/>
      <path d="M14 65Q35 8 146 8T278 65Q243 50 215 65Q146 48 77 65Q47 50 14 65" fill="#e8494e"/>
      <path d="M146 8Q96 16 77 65Q146 48 215 65Q196 16 146 8" fill="#ff936e"/>
     </g>

     ${extras}
     <g ${hide(!secret)} transform="translate(148 223) scale(1.23)">
      <use ${hide(page===0)} href="#tr-ears" transform="translate(0 -137)"/>
      <use href="#tr-hat"/>
     </g>
    </svg></div>`;
}

import {TALKY,friendMedia} from './friends.js';
// Atlas-space skull, neck pivot and ear lobes. The nose sits in front of the
// cheeks. Roll, pitch and a small forward lean share the same neck joint.
const rigs=[
 [265,185,189,158,329],
 [238,193,179,124,290],
 [256,190,197,158,336],
 [257,167,183,151,319,[[92,189,62,99],[416,147,57,94]]],
 [260,203,137,112,296],
 [250,218,166,129,337,[[122,83,65,102],[385,123,88,59]]]
];
const unit=x=>Math.max(0,Math.min(1,x));
function fade(x){const t=unit(x);return t*t*(3-2*t)}
const steps=64;
export function mesh(index,face){
 const [cx,cy,rx,ry,,ears=[]]=rigs[index];
 const [mx,my,,,depth]=face.lip;
 const data=[];
 for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
  const x=2+508*i/steps,y=2+508*j/steps;
  const radius=(a,b,w,h)=>Math.hypot((x-a)/w,(y-b)/h);
  const d=radius(cx,cy,rx,ry);
  const ear=Math.max(0,...ears.map(args=>fade((1.3-radius(...args))/.62)));
  const edge=fade((Math.min(x,y,512-x,512-y)-2)/58);
  const weight=edge*Math.max(ear*.83,fade((1.35-d)/.55));
  const z=46+99*Math.sqrt(unit(1-d*d*.85))+depth*fade(1-radius(mx,my-24,95,78));
  let lift=0,dx=0,dy=0;
  for(const [a,b,w,h] of face.eyes){
   const f=fade((2.3-radius(a,b,w,h))/1.53);
   dx+=(x-a)*f;dy+=(y-b)*f;
   lift+=fade(1-radius(a,b-h*1.55,w*2,h*1.12));
  }
  data.push(x,y,z,weight,dx,dy,lift,ear);
 }
 return new Float32Array(data);
}

const vertex=`
 attribute vec4 joint, feature;
 uniform vec2 neck;
 uniform vec4 pose, expression;
 varying vec2 uv;
 void main(){
  uv=joint.xy;
  vec2 d=uv-neck;
  vec2 v=d+feature.xy*expression.x*.165;
  v.y-=feature.z*expression.y*8.;
  v.y+=feature.w*pose.w;
  float z=joint.z, p=pose.x, r=pose.y;
  float depth=z*cos(p)-v.y*sin(p);
  v.y=v.y*cos(p)+z*sin(p);
  v=mat2(cos(r),sin(r),-sin(r),cos(r))*v;
  v*=(1.+pose.z)/(1.-(depth-z)*.00078);
  vec2 xy=uv+joint.w*(v-d);
  gl_Position=vec4((xy-256.)/vec2(254.,-254.),0.,1.);
 }`;
const fragment=`
 precision mediump float;
 varying vec2 uv;
 uniform sampler2D sheet, leftEye, rightEye, lip;
 uniform vec2 tile, sheetSize, eyeA, eyeB, mouth;
 vec3 paint(vec3 base,sampler2D layer,vec2 t){
  if(t.x<0.||t.x>1.||t.y<0.||t.y>1.)return base;
  vec4 c=texture2D(layer,t);
  return c.rgb+base*(1.-c.a);
 }
 void main(){
  vec3 c=texture2D(sheet,(uv+tile)/sheetSize).rgb;
  c=paint(c,leftEye,(uv-eyeA)/104.+.5);
  c=paint(c,rightEye,(uv-eyeB)/104.+.5);
  c=paint(c,lip,(uv-mouth+vec2(100.,55.))/vec2(200.,130.));
  gl_FragColor=vec4(c,1.);
 }`;

function renderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
 if(!gl)return null;
 const program=gl.createProgram();
 for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const shader=gl.createShader(kind);
  gl.shaderSource(shader,code);gl.compileShader(shader);
  gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);
 const uniforms={};
 const loc=name=>uniforms[name]||(uniforms[name]=gl.getUniformLocation(program,name));
 const point=(name,x,y)=>gl.uniform2f(loc(name),x,y);
 const indices=[];
 for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
  const a=j*(steps+1)+i,b=a+steps+1;
  indices.push(a,b,a+1,b,b+1,a+1);
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 for(const [i,key] of ['joint','feature'].entries()){
  const a=gl.getAttribLocation(program,key);
  gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,i*16);
 }
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 function upload(i,src){
  gl.activeTexture(gl.TEXTURE0+i);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
 }
 for(const [i,key] of ['sheet','leftEye','rightEye','lip'].entries()){
  gl.activeTexture(gl.TEXTURE0+i);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.uniform1i(loc(key),i);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
 }
 let last=-1,texture;
 return (index,face,layers,p,lag,image)=>{
  if(index!==last){
   if(texture!==image){
    upload(0,image);
    texture=image;
   }
   last=index;
   gl.bufferData(gl.ARRAY_BUFFER,mesh(index,face),gl.STATIC_DRAW);
   point('neck',rigs[index][0],rigs[index][4]);
   if(index===TALKY){
    point('tile',0,0);point('sheetSize',512,512);
   }else{
    point('tile',512*(index%3),512*Math.floor(index/3));
    point('sheetSize',1536,1024);
   }
   point('eyeA',...face.eyes[0]);point('eyeB',...face.eyes[1]);point('mouth',...face.lip);
  }
  layers.forEach((layer,i)=>upload(i+1,layer));
  gl.uniform4f(loc('pose'),p.pitch,p.roll,p.lean,lag);
  gl.uniform4f(loc('expression'),p.wow,p.brow,0,0);
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
 };
}

export function createHead(parent){
 const atlas=new Image(),talky=new Image();
 let image;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=768;canvas.className='stage3d';
 canvas.setAttribute('aria-hidden','true');
 let draw,index,face,layers,lost=false;
 function hide(){canvas.hidden=true}
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;hide()});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;draw=undefined});
 function select(i,definition){
  image=i===TALKY?talky:atlas;
  if(!image.src)image.src=i===TALKY?'/talky.webp':friendMedia('Picnic.png');
  index=i;face=definition;layers=Array.from(parent.children);
  hide();parent.prepend(canvas);
 }
 function render(p,lag){
  // A streamed file can expose its dimensions well before its pixels.
  // WebGL silently rejects a partial image and the renderer then caches
  // an empty texture. Keep the CSS portrait until the upload is safe.
  if(lost||!image?.complete||!image.naturalWidth)return;
  try{
   if(draw===undefined)draw=renderer(canvas);
   if(!draw)return;
   draw(index,face,layers,p,lag,image);canvas.hidden=false;
  }catch{draw=null;hide()} // Keep the independent lids and lips on older devices.
 }
 return {select,render,hide};
}

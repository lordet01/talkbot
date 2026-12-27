// Log energy in 18 speech bands. One frame is 20 ms regardless of device.
// No PCM leaves the worklet. Reuse FFT scratch space across ticks.
const size=256, bands=[2,5,8,11,14,17,20,24,28,32,37,42,48,55,62,70,79,89,100,113];
export const bandCentres=bands.slice(1,-1);
export function spectrum(rate){
 const n=Math.round(rate*.02),real=new Float32Array(size),imag=real.slice();
 const cos=real.slice(),sin=real.slice(),window=real.slice(),order=new Uint8Array(size);
 for(let i=0;i<size;i++){
  const a=i*Math.PI*2/size;
  cos[i]=Math.cos(a);sin[i]=Math.sin(a);
  window[i]=.54-.46*Math.cos(i*Math.PI*2/240);
  for(let b=0;b<8;b++)order[i]|=((i>>b)&1)<<(7-b);
 }
 const frame=new Float32Array(n);
 let index=0;
 return sample=>{
  frame[index++]=sample;
  if(index<n)return;
  index=0;imag.fill(0);real.fill(0);
  for(let i=0;i<240;i++){
   const start=Math.floor(i*n/240),end=Math.floor((i+1)*n/240);
   let total=0;
   for(let k=start;k<end;k++)total+=frame[k];
   real[order[i]]=window[i]*total/(end-start);
  }
  for(let h=1;h<size;h*=2){
   for(let start=0;start<size;start+=2*h)for(let j=0;j<h;j++){
    const k=j*128/h,a=start+j,b=a+h;
    const x=real[b]*cos[k]+imag[b]*sin[k],y=imag[b]*cos[k]-real[b]*sin[k];
    real[b]=real[a]-x;imag[b]=imag[a]-y;real[a]+=x;imag[a]+=y;
   }
  }
  const energy=new Float32Array(18);
  for(let b=0;b<18;b++){
   const l=bands[b],m=bands[b+1],r=bands[b+2];
   let sum=0;
   for(let i=l+1;i<r;i++)sum+=(real[i]**2+imag[i]**2)*(i<m?(i-l)/(m-l):(r-i)/(r-m));
   energy[b]=sum/(r-l);
  }
  return energy;
 };
}

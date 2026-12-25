import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {device,homeInstall} from '../public/install.js';

function browser(ua='Android'){
 const store=new Map();
 const win=new EventTarget();
 Object.assign(win,{navigator:{userAgent:ua},matchMedia:()=>({matches:false}),
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
 return win;
}
const noop=()=>{};
test('offer on phones and desktop-UA iPads, skip installed windows, frames and desktops',()=>{
 assert.equal(device({userAgent:'Safari',platform:'MacIntel',maxTouchPoints:5}).apple,true);
 assert.equal(device({userAgent:'Android KAKAOTALK'}).embedded,true);
 const win=browser('iPhone');
 const state=homeInstall(win,noop,noop);
 assert.equal(state.recommend(),true);
 win.navigator.standalone=true;
 assert.equal(state.recommend(),false);
 win.navigator.standalone=false;win.top={};
 assert.equal(state.recommend(),false);
 assert.equal(homeInstall(browser('Mac'),noop,noop).recommend(),false);
});
test('manual guide, snooze, storage denial and installed app',async()=>{
 const win=browser('iPad');
 const state=homeInstall(win,noop,noop);
 await state.install();
 assert.equal(state.guide,true);
 state.later();
 assert.equal(state.recommend(),false);
 assert.equal(state.guide,false);
 win.localStorage=null;
 assert.equal(state.recommend(),true);
 win.dispatchEvent(new Event('appinstalled'));
 assert.equal(state.recommend(),false);
});
test('native prompt waits for the button, runs once and falls back on dismissal',async()=>{
 const win=browser();
 let calls=0;
 const state=homeInstall(win,noop,noop);
 const event=new Event('beforeinstallprompt',{cancelable:true});
 event.prompt=async()=>{calls++;return {outcome:'dismissed'}};
 win.dispatchEvent(event);
 assert.ok(event.defaultPrevented&&state.native);
 assert.equal(calls,0);
 await Promise.all([state.install(),state.install()]);
 assert.equal(calls,1);
 assert.ok(state.guide&&!state.native);
});
test('home screen icons are square PNGs with the advertised pixel sizes',()=>{
 const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
 const manifest=JSON.parse(read('app.webmanifest'));
 assert.equal(manifest.display,'standalone');
 for(const {src,sizes} of [...manifest.icons,{src:'/icon-180.png',sizes:'180x180'}]){
  const png=read(src.slice(1));
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),sizes);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/axi-avatar.js',import.meta.url),'utf8');
function boot({fine=false,reduced=false,canvasError=false}={}){
 const listeners={},classes=new Set(),dataset={};
 const gradient={addColorStop(){}};
 const noop=()=>{};
 const ctx={clearRect:noop,drawImage:noop,getImageData(x,y,w,h){if(canvasError)throw new Error('test canvas failure');return {data:new Uint8ClampedArray(w*h*4)}},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData:noop,save:noop,restore:noop,beginPath:noop,arc:noop,clip:noop,fillRect:noop,ellipse:noop,fill:noop,createRadialGradient:()=>gradient};
 const canvas=()=>({getContext:()=>ctx});
 const image={complete:true,naturalWidth:720,addEventListener:noop,getBoundingClientRect:()=>({left:0,top:0,width:720,height:820})};
 const figure={dataset,classList:{add(x){classes.add(x)},toggle(x,on){if(on)classes.add(x);else classes.delete(x)}},querySelector(s){return s==='.axi-avatar-image'?image:canvas()},addEventListener:noop};
 const window={addEventListener(k,fn){listeners[k]=fn}};
 const document={querySelector:()=>figure,createElement:canvas,documentElement:{clientWidth:1200,clientHeight:900},hidden:false,addEventListener:noop};
 runInNewContext(source,{window,document,matchMedia:q=>({matches:q.includes('reduced-motion')?reduced:fine,addEventListener:noop}),Path2D:class{},requestAnimationFrame:()=>1,cancelAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,console:{warn:noop}});
 return {listeners,classes,dataset};
}
test('real mouse pointer activates avatar even with conservative media query',()=>{
 const a=boot();assert.equal(a.dataset.avatarState,'no-fine-pointer');
 a.listeners.pointermove({pointerType:'touch',clientX:10,clientY:20});assert.equal(a.dataset.avatarState,'no-fine-pointer');
 a.listeners.pointermove({pointerType:'mouse',clientX:10,clientY:20});assert.equal(a.dataset.avatarState,'active');assert.ok(a.classes.has('has-mouse'));assert.ok(!a.classes.has('is-paused'));
});
test('reduced-motion is honored even with mouse and canvas failures remain visible in diagnostics',()=>{
 const a=boot({fine:true,reduced:true});a.listeners.pointermove({pointerType:'mouse',clientX:10,clientY:20});assert.equal(a.dataset.avatarState,'reduced-motion');assert.ok(a.classes.has('is-paused'));
 assert.equal(boot({fine:true,canvasError:true}).dataset.avatarState,'image-or-canvas-error');
});

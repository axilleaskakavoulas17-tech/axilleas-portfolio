import test from 'node:test';
import assert from 'node:assert/strict';
import {winterActive} from '../assets/seasonal/winter.js';
import {readFileSync} from 'node:fs';
test('Athens civil date activation and strict January 10 deadline',()=>{
 const active=s=>winterActive(new Date(s));
 assert.equal(active('2026-12-26T21:59:59Z'),false);
 assert.equal(active('2026-12-26T22:00:00Z'),true);
 assert.equal(active('2027-01-06T22:00:00Z'),true);
 assert.equal(active('2027-01-09T21:59:59.999Z'),true);
 assert.equal(active('2027-01-09T22:00:00Z'),false);
 assert.equal(active('2027-01-10T00:01:00+02:00'),false);
 assert.equal(active('2027-12-27T12:00:00Z'),false);
});
test('decoration is pointer transparent and reduced-motion safe',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 assert.match(css,/\.axi-winter-hat\{[^}]*pointer-events:none/);
 assert.match(css,/\.axi-winter-snow\{[^}]*pointer-events:none/);
 assert.match(css,/prefers-reduced-motion:reduce[^}]*display:none/);
});
test('cloth moves without moving the portrait or creating a cursor listener',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/seasonal/winter.js',import.meta.url),'utf8');
 assert.match(css,/\.axi-winter-hat \.axi-winter-tail\{[^}]*animation:axi-winter-breeze/);
 assert.match(css,/\.axi-winter-hat:hover \.axi-winter-tail\{rotate:/);
 assert.doesNotMatch(css,/\.axi-winter-hat\{[^}]*animation:/);
 assert.match(css,/prefers-reduced-motion:reduce[\s\S]+\.axi-winter-crown\{animation:none!important;transform:none!important/);
 assert.doesNotMatch(js,/pointermove|mousemove|touchmove|localStorage|sessionStorage|setInterval|requestAnimationFrame|fetch\(|sendBeacon/);
 for(const file of ["winter-tail.webp","winter-hat.webp"]) assert.equal(readFileSync(new URL("../assets/seasonal/"+file,import.meta.url)).toString("ascii",8,12),"WEBP");
});
test('bounded densities and a real mouse click, with no scroll or synthetic action',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/seasonal/winter.js',import.meta.url),'utf8');
 assert.match(js,/small\.matches \? 10 : 18/);
 assert.match(js,/pending\.size >= 3/);
 assert.match(js,/!event\.isTrusted/);
 assert.match(js,/event\.pointerType !== 'mouse'/);
 assert.match(js,/reduce\.addEventListener\('change'/);
 assert.match(js,/document\.body\.append\(snow\)/);
 assert.match(css,/\.axi-winter-snow\{position:fixed;inset:0;overflow:hidden;pointer-events:none/);
 assert.match(css,/\.axi-bank,[\s\S]*?pointer-events:none/);
});
test('About uses the existing photo only, decorates the figure and removes the decoration',()=>{
 const html=readFileSync(new URL('../about.html',import.meta.url),'utf8');
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/seasonal/winter.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/Edited portrait|Επεξεργασμένο πορτρέτο/);
 assert.match(html,/<figure class="portrait"><img alt="Studio-style portrait of Axilleas"[^>]+src="assets\/portrait.webp"/);
 assert.match(js,/portrait\?\.classList\.remove\('axi-winter-portrait'\)/);
 assert.match(js,/target === portrait\) target\.classList\.add\('axi-winter-portrait'\)/);
 assert.match(css,/\.axi-winter-portrait \.axi-winter-hat\{top:0;left:24%;width:67%;aspect-ratio:2\/1\}/);
 assert.match(css,/max-width:700px\)\{\.axi-winter-portrait>img\{object-position:center 20%\}/);
});

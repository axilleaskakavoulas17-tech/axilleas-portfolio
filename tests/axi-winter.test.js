import test from 'node:test';
import assert from 'node:assert/strict';
import {winterActive} from '../assets/seasonal/winter.js';
import {readFileSync} from 'node:fs';
test('Athens civil date activation and strict Epiphany deadline',()=>{
 const active=s=>winterActive(new Date(s));
 assert.equal(active('2026-12-26T21:59:59Z'),false);
 assert.equal(active('2026-12-26T22:00:00Z'),true);
 assert.equal(active('2027-01-06T21:59:59Z'),true);
 assert.equal(active('2027-01-06T22:00:00Z'),false);
 assert.equal(active('2027-12-27T12:00:00Z'),false);
});
test('decoration is pointer transparent and reduced-motion safe',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 assert.match(css,/\.axi-winter-hat\{[^}]*pointer-events:none/);
 assert.match(css,/\.axi-winter-snow\{[^}]*pointer-events:none/);
 assert.match(css,/prefers-reduced-motion:reduce[^}]*display:none/);
});
test('only the free tail sways and reduced motion keeps it static',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/seasonal/winter.js',import.meta.url),'utf8');
 assert.match(css,/\.axi-winter-hat \.axi-winter-tail\{[^}]*animation:axi-winter-breeze/);
 assert.doesNotMatch(css,/\.axi-winter-hat\{[^}]*animation:/);
 assert.match(css,/prefers-reduced-motion:reduce.*\.axi-winter-tail\{animation:none!important;transform:none!important/);
 assert.match(js,/\['tail','winter-tail\.webp'\],\['crown','winter-hat\.webp'\]/);
 for(const file of ["winter-tail.webp","winter-hat.webp"]) assert.equal(readFileSync(new URL("../assets/seasonal/"+file,import.meta.url)).toString("ascii",8,12),"WEBP");
});
test('snow is denser across the viewport, capped on small screens',()=>{
 const css=readFileSync(new URL('../assets/seasonal/winter.css',import.meta.url),'utf8');
 const js=readFileSync(new URL('../assets/seasonal/winter.js',import.meta.url),'utf8');
 assert.match(js,/for\(let i=0;i<40;i\+\+\)/);
 assert.match(js,/document\.body\.append\(snow\)/);
 assert.match(css,/\.axi-winter-snow\{position:fixed;inset:0;overflow:hidden;pointer-events:none/);
 assert.match(css,/100dvh \+ 16px/);
 assert.match(css,/max-width:700px\)\{\.axi-winter-snow>i:nth-child\(n\+25\)\{display:none/);
});

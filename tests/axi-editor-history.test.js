import test from 'node:test';
import assert from 'node:assert/strict';
import {createHistory,getTemplate,templateNames} from '../assets/axi-editor-history.js';
import {builderSettings,builderHTML} from '../lib/axi-builder.js';
test('history clones input and output and tracks saved baseline',()=>{
 const h=createHistory();const initial={slug:'hello',settings:{blocks:[{text:'original'}]}};
 h.reset(initial);initial.settings.blocks[0].text='changed';
 assert.equal(h.current().settings.blocks[0].text,'original');assert.equal(h.dirty,false);
 assert.equal(h.record(h.current()),false);
 const next=h.current();next.settings.blocks[0].text='edited';
 assert.equal(h.record(next,'Edit'),true);next.settings.blocks[0].text='mutated';
 assert.equal(h.current().settings.blocks[0].text,'edited');assert.equal(h.dirty,true);
 assert.equal(h.undo().settings.blocks[0].text,'original');assert.equal(h.dirty,false);
 assert.equal(h.redo().settings.blocks[0].text,'edited');assert.equal(h.dirty,true);
 const returned=h.current();returned.slug='wrong';assert.equal(h.current().slug,'hello');
});
test('undo, redo, timeline jump, branching and bounded history',()=>{
 const h=createHistory(3);h.reset({n:0});for(let n=1;n<=4;n++)h.record({n},String(n));
 assert.equal(h.list().length,3);assert.equal(h.undo().n,3);assert.equal(h.undo().n,2);assert.equal(h.canUndo,false);
 assert.equal(h.jump(2).n,4);assert.equal(h.jump(-1).n,4);
 h.undo();h.record({n:5});assert.equal(h.canRedo,false);assert.equal(h.current().n,5);
 h.clear();assert.equal(h.current(),null);assert.equal(h.dirty,false);assert.equal(h.canUndo,false);
});
test('all bilingual templates validate, render and are independent copies',()=>{
 assert.equal(templateNames.length,5);
 for(const name of templateNames){
  const t=getTemplate(name);assert.ok(builderSettings(t,[]),name);
  assert.match(builderHTML('example',t),/data-columns=/);
  t.title.en='mutated';assert.notEqual(getTemplate(name).title.en,'mutated');
 }
 assert.equal(getTemplate('__proto__'),null);assert.equal(getTemplate('missing'),null);
});
test('template application can be undone without modifying original saved snapshot',()=>{
 const h=createHistory();const original={slug:'my-page',settings:getTemplate('article')};h.reset(original);
 h.record({slug:original.slug,settings:getTemplate('services')},'Template');
 assert.equal(h.current().slug,'my-page');assert.deepEqual(h.undo(),original);assert.equal(h.dirty,false);
 assert.equal(h.redo().settings.title.en,'Services');
 h.reset(h.current());assert.equal(h.canUndo,false);assert.equal(h.dirty,false);
});

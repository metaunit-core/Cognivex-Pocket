'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const events = {}, windows = {}, writes = [];
const original = JSON.stringify({page:'video-learning-modes',stage:3,view:'steps',openDetails:['pocket-settings','backup-advanced']});
const store = new Map([['pocket-last-view-v1',original]]);
const nodes = new Map(['pocket-settings','backup-advanced','pocket-home-button','pocket-back-button','pocket-main'].map(id => [id,{id,open:true,hidden:false,addEventListener(name,handler){this[name]=handler;}}]));
let blurred = 0, closed = 0, pending = false, foreground = 0;
const document = {
  activeElement:{blur(){blurred++;}}, getElementById:id=>nodes.get(id),
  querySelectorAll:selector=>selector.startsWith('#pocket-settings') ? [nodes.get('pocket-settings'),nodes.get('backup-advanced')] : selector==='dialog[open]' ? [{close(){closed++;}}] : [],
  addEventListener(name,handler){events[name]=handler;}
};
const context = {document,console,JSON,Set,window:null,globalThis:null,
  PocketEnvironment:{mode:'cloud-sync',requireStorage:()=>({getItem:key=>store.get(key)??null,setItem(key,value){writes.push(key);store.set(key,value);}})},
  PocketDeviceSyncUI:{hasUnsubmitted:()=>pending},PocketLearningContinuation:{foreground(){foreground++;}},
  addEventListener(name,handler){windows[name]=handler;},scrollTo(){},setTimeout,alert(){}};
context.window=context;context.globalThis=context;vm.createContext(context);
vm.runInContext(fs.readFileSync('js/navigation.js','utf8'),context);
const navigation=context.PocketNavigation;
let page;
navigation.register('home',()=>{page='home';navigation.remember({page:'home'});});
navigation.register('video-learning-modes',view=>{page='video';navigation.remember(view);});
assert.equal(navigation.read().page,'home');
events.DOMContentLoaded();events.toggle({target:nodes.get('pocket-settings')});windows.pagehide();
assert.equal(page,'home');assert.equal(nodes.get('pocket-settings').open,false);assert.equal(nodes.get('backup-advanced').open,false);
assert.equal(store.get('pocket-last-view-v1'),original);assert.deepEqual(writes,[]);
navigation.resumeLearning({page:'video-learning-modes',stage:3});assert.equal(page,'video');
document.hidden=false;events.visibilitychange();assert.equal(page,'video');
(async()=>{
  nodes.get('pocket-settings').open=true;pending=true;
  await nodes.get('pocket-home-button').click();assert.equal(page,'video');assert.equal(nodes.get('pocket-settings').open,true);
  pending=false;await nodes.get('pocket-home-button').click();assert.equal(page,'home');assert.equal(nodes.get('pocket-settings').open,false);assert.equal(foreground,1);
  assert.ok(blurred>0 && closed>0);
  console.log('PASS startup home without navigation writes; closed temporary panels; explicit continuation; foreground preservation; pending-input home protection.');
})().catch(error=>{console.error(error);process.exitCode=1;});

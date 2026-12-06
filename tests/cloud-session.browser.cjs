'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const file=process.argv[2];if(!file)throw Error('Supply the isolated transaction evidence copy.');
const original=fs.readFileSync(file),fixture=JSON.parse(original),root=path.resolve(__dirname,'..'),url='https://metaunit-core.github.io/Cognivex-Pocket/';
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
const initialText=JSON.stringify(fixture.cloud.snapshot.backup),chunks=new Map(),manifests=new Map([[fixture.cloud.head.snapshotId,fixture.cloud.snapshot.manifest]]);
let head=structuredClone(fixture.cloud.head),generation=structuredClone(fixture.cloud.generation),offline=false,external=0,uploads=0,moveOnCommit=false;
const devices=[];
const mock=`
export async function connectFirebase(){
  const uid=transactionFixture.cloud.uid;
  const adapter={};for(const method of ['head','generation','manifest','chunk','writeChunk'])adapter[method]=(...args)=>mockCloud(method,args);
  adapter.commit=async(user,id,expected,value,guard)=>{guard();if(globalThis.injectSaveMutation){globalThis.injectSaveMutation=false;const current=JSON.parse(PocketEnvironment.storage.getItem('cognivex-pocket-state'));const next=PocketStorage.update(current,draft=>{draft.materials[0].questionSummary='isolated modification during upload';});PocketSyncMemory.apply(next,{restoreView:false});guard();}await mockCloud('commit',[user,id,expected,value]);guard();};
  adapter.watchHead=(user,handler,failed)=>{globalThis.mockHead=handler;globalThis.mockHeadError=failed;return()=>{if(globalThis.mockHead===handler)globalThis.mockHead=null;};};
  return {adapter,observe(handler){queueMicrotask(()=>handler({uid}));return()=>{};},async dispose(){}};
}`;
(async()=>{
 const browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 async function device(width=390,local=false){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
  await context.exposeFunction('mockCloud',async(method,args)=>{
   if(offline)throw Error('isolated network unavailable');
   if(method==='head')return structuredClone(head);if(method==='generation')return structuredClone(generation);
   if(method==='manifest')return structuredClone(manifests.get(args[1]));
   if(method==='chunk'){
    const [,id,index]=args;if(chunks.has(id+':'+index))return chunks.get(id+':'+index);
    const size=Math.ceil(initialText.length/fixture.cloud.snapshot.manifest.chunkCount),content=initialText.slice(index*size,(index+1)*size);
    return {uid:fixture.cloud.uid,generation:head.generation,index,content,hash:sha(content)};
   }
   if(method==='writeChunk'){chunks.set(args[1]+':'+args[2],args[3]);return;}
   if(method==='commit'){
    if(moveOnCommit){moveOnCommit=false;const id='isolated-other-device';manifests.set(id,{...manifests.get(head.snapshotId),revision:head.revision+1});head={...head,revision:head.revision+1,snapshotId:id};generation.lastRevision=head.revision;}
    const [uid,id,expected,value]=args;if(head.revision!==expected)throw Error('isolated CAS conflict');
    manifests.set(id,value);head={uid,generation:value.generation,revision:value.revision,snapshotId:id,dataHash:value.dataHash};generation.lastRevision=value.revision;uploads++;return;
   }
   throw Error('unexpected mock operation');
  });
  await context.route('**/*',route=>{
   const request=new URL(route.request().url());if(request.origin!==new URL(url).origin){external++;return route.abort();}
   const target=path.resolve(root,request.pathname.replace('/Cognivex-Pocket/','')||'index.html');if(!target.startsWith(root+path.sep))return route.abort();
   try{let body=fs.readFileSync(target);if(target.endsWith('firebase-adapter.js'))body=Buffer.from(body.toString('utf8').split('\n').slice(0,4).join('\n')+mock);return route.fulfill({body,contentType:target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':target.endsWith('.html')?'text/html':'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}
  });
  await context.addInitScript(({fixture,local})=>{
   globalThis.transactionFixture=fixture;
   if(!localStorage.getItem('isolated-seeded')){
    for(const row of [...fixture.local.entries,...fixture.local.records])row.content===null?localStorage.removeItem(row.key):localStorage.setItem(row.key,row.content);
    localStorage.setItem('pocket-device-mode-v1',JSON.stringify({version:1,authorized:!local,mode:local?'local-only':'cloud-sync'}));localStorage.setItem('isolated-seeded','true');
   }
  },{fixture,local});
  const page=await context.newPage();page.on('pageerror',error=>console.log('PAGE_ERROR',error.message));page.on('dialog',dialog=>dialog.accept());
  await page.goto(url,{waitUntil:'networkidle'});
  if(!local){
   await page.evaluate(async()=>{const record=transactionFixture.transactions.find(item=>item.journal).safety.record;await new Promise((resolve,reject)=>{const request=indexedDB.open('pocket-sync-safety-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('copies',{keyPath:'id'});request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('copies','readwrite');tx.objectStore('copies').put(record);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});});
   await page.waitForFunction(()=>PocketDeviceCloud.dataStatus().state==='ready');
   assert.equal(await page.evaluate(()=>PocketDeviceSyncUI.archiveAction('load')),true);
   await page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  }
  const value={context,page};devices.push(value);return value;
 }
 const state=page=>page.evaluate(()=>PocketCloudSession.state());
 const notify=async()=>{for(const {page} of devices)if(!page.isClosed())await page.evaluate(head=>globalThis.mockHead?.(head),head);};
 const mutate=async(page,field,value)=>page.evaluate(async({field,value})=>{
  await PocketCloudSession.check();const previous=JSON.parse(PocketEnvironment.storage.getItem('cognivex-pocket-state'));
  const next=PocketStorage.update(previous,draft=>{draft.materials[0][field]=value;});PocketSyncMemory.apply(next,{restoreView:false});
 },{field,value});
 try{
  const phone=await device(),tablet=await device(768);
  for(const {page} of [phone,tablet]){await page.locator('#pocket-home-button').click();assert.equal((await state(page)).kind,'ready');}
  const initial=await phone.page.evaluate(()=>PocketDeviceSync.KEYS.map(key=>localStorage.getItem(key)));
  await phone.page.locator('#pocket-exit-button').click();await phone.page.waitForSelector('#cloud-session-dialog[open]');
  assert.equal(await phone.page.locator('#cloud-session-dialog h2').textContent(),'已安全退出');assert.equal(uploads,0);
  await phone.page.locator('[data-session="primary"]').click();assert.equal((await state(phone.page)).exited,false);
  await mutate(phone.page,'questionSummary','isolated phone learning progress');
  await phone.page.locator('#pocket-exit-button').click();await phone.page.waitForSelector('#cloud-session-dialog[open]');
  assert.equal(await phone.page.locator('#cloud-session-dialog h2').textContent(),'请先保存至云端');
  await phone.page.locator('[data-session="secondary"]').click();assert.equal((await state(phone.page)).exited,false);
  await phone.page.locator('#pocket-exit-button').click();offline=true;
  await phone.page.locator('[data-session="primary"]').click();await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='unknown');
  assert.equal((await state(phone.page)).exited,false);assert.equal(uploads,0);offline=false;
  await phone.page.locator('[data-session="primary"]').click();await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  await phone.page.locator('[data-session="secondary"]').click();
  await phone.page.evaluate(()=>{globalThis.injectSaveMutation=true;});
  await phone.page.locator('#pocket-exit-button').click();await phone.page.locator('[data-session="primary"]').click();
  await phone.page.waitForFunction(()=>document.querySelector('#cloud-session-dialog').open);
  assert.equal((await state(phone.page)).exited,false);assert.equal(uploads,0);
  assert.equal(await phone.page.evaluate(()=>JSON.parse(localStorage.getItem('cognivex-pocket-state')).materials[0].questionSummary),'isolated modification during upload');
  await phone.page.locator('[data-session="secondary"]').click();
  await mutate(phone.page,'questionSummary','isolated phone learning progress');
  await phone.page.locator('#pocket-exit-button').click();await phone.page.locator('[data-session="primary"]').click();
  await phone.page.waitForFunction(()=>PocketCloudSession.state().exited);
  assert.equal(uploads,1);await notify();await tablet.page.waitForFunction(()=>PocketCloudSession.state().kind==='newer');
  const writeBlock=await tablet.page.evaluate(()=>{try{PocketEnvironment.storage.setItem('cognivex-pocket-state','{}');return false;}catch(_){return true;}});assert.equal(writeBlock,true);
  assert.equal(await tablet.page.locator('#cloud-session-dialog h2').textContent(),'请先从云端接续');
  await tablet.page.locator('[data-session="secondary"]').click();
  const entry=tablet.page.locator('#learning-tips');await entry.click();await tablet.page.waitForSelector('#cloud-session-dialog[open]');
  assert.equal(await tablet.page.locator('#device-principles').isVisible(),false);
  await tablet.page.locator('[data-session="primary"]').click();await tablet.page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  assert.equal(await tablet.page.evaluate(()=>JSON.parse(localStorage.getItem('cognivex-pocket-state')).materials[0].questionSummary),'isolated phone learning progress');
  await tablet.page.locator('#pocket-home-button').click();await mutate(tablet.page,'questionSummary','isolated tablet continued progress');
  assert.equal(await tablet.page.evaluate(()=>PocketDeviceSyncUI.archiveAction('save')),true);
  await phone.page.locator('[data-session="primary"]').click();await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='newer');
  await phone.page.locator('[data-session="primary"]').click();await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  assert.equal(await phone.page.evaluate(()=>JSON.parse(localStorage.getItem('cognivex-pocket-state')).materials[0].questionSummary),'isolated tablet continued progress');
  assert.deepEqual(await phone.page.evaluate(()=>PocketDeviceSync.KEYS.map(key=>localStorage.getItem(key))),await tablet.page.evaluate(()=>PocketDeviceSync.KEYS.map(key=>localStorage.getItem(key))));
  assert.equal(await phone.page.evaluate(()=>PocketDeviceCloud.accountStatus().state),'signed-in');
  await phone.page.reload({waitUntil:'networkidle'});await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  assert.equal(await phone.page.evaluate(()=>PocketNavigation.current().page),'home');
  assert.equal(await phone.page.evaluate(()=>PocketLearningContinuation.archivePending(PocketDeviceCloud.identity().uid)),false);
  offline=true;await phone.page.evaluate(()=>dispatchEvent(new Event('offline')));await phone.page.evaluate(()=>PocketCloudSession.check());assert.equal((await state(phone.page)).kind,'unknown');
  offline=false;await phone.page.evaluate(()=>dispatchEvent(new Event('online')));await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='ready');
  await phone.page.evaluate(()=>{const input=document.createElement('input');input.id='isolated-lease-input';document.body.append(input);globalThis.replayedInput=0;input.addEventListener('input',()=>{globalThis.replayedInput++;});PocketCloudSession.invalidate();input.value='preserved during fresh check';input.dispatchEvent(new Event('input',{bubbles:true}));});
  await phone.page.waitForFunction(()=>globalThis.replayedInput===1);assert.equal(await phone.page.locator('#isolated-lease-input').inputValue(),'preserved during fresh check');await phone.page.evaluate(()=>document.getElementById('isolated-lease-input').remove());
  await phone.page.evaluate(()=>{const input=document.createElement('textarea');input.id='isolated-draft';document.body.append(input);input.value='must preserve this draft';PocketDeviceSyncUI.preserveInput(input);});
  await phone.page.locator('#pocket-exit-button').click();assert.match(await phone.page.locator('.cloud-session-error').textContent(),/尚未提交/);
  assert.equal(await phone.page.locator('#isolated-draft').inputValue(),'must preserve this draft');await phone.page.locator('[data-session="secondary"]').click();
  await phone.page.evaluate(()=>document.getElementById('isolated-draft').remove());
  await mutate(phone.page,'questionSummary','unsaved phone change');await mutate(tablet.page,'title','isolated independent tablet edit');
  assert.equal(await tablet.page.evaluate(()=>PocketDeviceSyncUI.archiveAction('save')),true);await notify();await phone.page.waitForFunction(()=>PocketCloudSession.state().kind==='conflict');
  assert.equal(await phone.page.evaluate(()=>PocketDeviceSyncUI.archiveAction('load')),false);
  assert.equal(await phone.page.evaluate(()=>JSON.parse(localStorage.getItem('cognivex-pocket-state')).materials[0].questionSummary),'unsaved phone change');
  assert.equal(await phone.page.evaluate(()=>JSON.parse(localStorage.getItem('pocket-device-sync-v1')).conflict),true);
  await mutate(tablet.page,'questionSummary','isolated tablet pending before concurrent save');moveOnCommit=true;
  const priorUploads=uploads;await tablet.page.locator('#pocket-home-button').click();await tablet.page.locator('#pocket-exit-button').click();await tablet.page.locator('[data-session="primary"]').click();
  await tablet.page.waitForFunction(()=>PocketCloudSession.state().kind==='conflict');assert.equal((await state(tablet.page)).exited,false);assert.equal(uploads,priorUploads);
  assert.equal(await tablet.page.evaluate(()=>JSON.parse(localStorage.getItem('cognivex-pocket-state')).materials[0].questionSummary),'isolated tablet pending before concurrent save');
  const computer=await device(1024,true);assert.equal(await computer.page.evaluate(()=>PocketEnvironment.mode),'local-only');
  for(const width of [320,390,430,768,1024]){await phone.page.setViewportSize({width,height:844});assert.equal(await phone.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const rects=await phone.page.locator('#pocket-back-button, #pocket-home-button, #pocket-exit-button').evaluateAll(nodes=>nodes.map(node=>{const rect=node.getBoundingClientRect();return {left:rect.left,right:rect.right};}));rects.sort((a,b)=>a.left-b.left);assert.ok(rects[0].right<=rects[1].left&&rects[1].right<=rects[2].left);}
  assert.ok(initial[0]);assert.equal(external,0);assert.ok(fs.readFileSync(file).equals(original));
  console.log('PASS real evidence/native app: transaction finish; unchanged exit zero uploads; dirty exit/save/cancel/continue; two-device native save/receive; low-level fence; blocked entry; local-only; reload/foreground/offline; draft preservation; true conflict retains data; 320/390/430/768/1024 no overlap; no external requests; original evidence unchanged.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

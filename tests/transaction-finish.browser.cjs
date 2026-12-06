'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const file=process.argv[2];
if(!file){console.log('SKIP: supply an isolated copy of the reviewed transaction evidence.');process.exit(0);}
const original=fs.readFileSync(file),evidence=JSON.parse(original),root=path.resolve(__dirname,'..'),url='https://metaunit-core.github.io/Cognivex-Pocket/';
const adapterMock=`
export async function connectFirebase(){
  const fixture=globalThis.transactionFixture,uid=fixture.cloud.uid,backup=fixture.cloud.snapshot.backup,text=JSON.stringify(backup),count=fixture.cloud.snapshot.manifest.chunkCount;
  let currentHead=structuredClone(fixture.cloud.head),currentGeneration=structuredClone(fixture.cloud.generation);
  const manifests=new Map([[currentHead.snapshotId,structuredClone(fixture.cloud.snapshot.manifest)]]),uploadedChunks=new Map();
  const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),byte=>byte.toString(16).padStart(2,'0')).join('');
  const adapter={async head(){if(globalThis.finishFault==='network')throw Error('isolated offline');const head=structuredClone(currentHead);if(globalThis.finishFault==='cloud'||globalThis.remoteMoved)head.revision++;return head;},async generation(){return structuredClone(currentGeneration);},async manifest(user,id){return structuredClone(manifests.get(id));},async chunk(user,id,index){if(uploadedChunks.has(id+':'+index))return structuredClone(uploadedChunks.get(id+':'+index));const size=Math.ceil(text.length/count),content=text.slice(index*size,(index+1)*size);return {uid,index,generation:fixture.cloud.head.generation,content,hash:await sha(content)};},async writeChunk(user,id,index,value){uploadedChunks.set(id+':'+index,structuredClone(value));},async commit(user,id,expected,manifest,guard){guard();if(currentHead.revision!==expected)throw Error('isolated version conflict');manifests.set(id,structuredClone(manifest));currentHead={uid,revision:manifest.revision,generation:manifest.generation,snapshotId:id,dataHash:manifest.dataHash};currentGeneration.lastRevision=manifest.revision;globalThis.isolatedUploads=(globalThis.isolatedUploads||0)+1;}};
  return {adapter,observe(handler){queueMicrotask(()=>handler({uid}));return()=>{};},async dispose(){}};
}`;
(async()=>{
  const browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  let external=0;
  async function device(){
    const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const requested=new URL(route.request().url());if(requested.origin!==new URL(url).origin){external++;return route.abort();}
      const local=path.resolve(root,requested.pathname.replace('/Cognivex-Pocket/','')||'index.html');if(!local.startsWith(root+path.sep))return route.abort();
      try{let body=fs.readFileSync(local);if(local.endsWith('firebase-adapter.js'))body=Buffer.from(body.toString('utf8').split('\n').slice(0,4).join('\n')+adapterMock);return route.fulfill({body,contentType:local.endsWith('.js')?'text/javascript':local.endsWith('.css')?'text/css':local.endsWith('.html')?'text/html':'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}
    });
    await context.addInitScript(fixture=>{
      globalThis.transactionFixture=fixture;
      if(!localStorage.getItem('isolated-seeded')){
        for(const row of [...fixture.local.entries,...fixture.local.records])row.content===null?localStorage.removeItem(row.key):localStorage.setItem(row.key,row.content);
        localStorage.setItem('pocket-device-mode-v1',JSON.stringify({version:1,authorized:true,mode:'cloud-sync'}));localStorage.setItem('isolated-seeded','true');
      }
      const write=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
      globalThis.coreWrites=[];
      Storage.prototype.setItem=function(key,value){if(['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'].includes(key)){coreWrites.push(key);if(!globalThis.allowOrdinaryArchive)throw Error('core writes forbidden');}if(key==='pocket-device-sync-journal-v1'&&globalThis.rejectJournal)throw Error('isolated journal quota failure');if(key==='pocket-current-receive-finish-v1'&&globalThis.finishFault==='complete-no-journal'&&JSON.parse(value).value.phase==='complete'){globalThis.rejectJournal=true;throw Error('isolated completion failure');}if(key==='pocket-current-receive-finish-v1'&&(globalThis.finishFault==='receipt'||globalThis.finishFault===JSON.parse(value).value.phase))throw Error('isolated receipt failure');const result=write.call(this,key,value);if(key==='pocket-device-sync-v1'&&globalThis.finishFault==='cloudAfterBinding')globalThis.remoteMoved=true;if(key==='pocket-sync-vault-latest-v1'&&globalThis.finishFault==='mutation'){const next=JSON.parse(localStorage.getItem('cognivex-pocket-state'));next.review.lastReviewedAt=123;write.call(localStorage,'cognivex-pocket-state',JSON.stringify(next));}return result;};
      Storage.prototype.removeItem=function(key){if(['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'].includes(key)){coreWrites.push(key);if(!globalThis.allowOrdinaryArchive)throw Error('core removals forbidden');}return remove.call(this,key);};
      globalThis.isolatedOriginalWrite=(key,value)=>write.call(localStorage,key,value);
    },evidence);
    const page=await context.newPage();page.on('pageerror',error=>console.log('PAGE_ERROR',error.message));page.on('dialog',dialog=>dialog.accept());await page.goto(url,{waitUntil:'networkidle'});
    await page.evaluate(async()=>{
      const record=transactionFixture.transactions.find(transaction=>transaction.journal).safety.record;
      await new Promise((resolve,reject)=>{const request=indexedDB.open('pocket-sync-safety-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('copies',{keyPath:'id'});request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('copies','readwrite');tx.objectStore('copies').put(record);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
    });
    await page.waitForFunction(()=>PocketDeviceCloud.identity()?.uid===transactionFixture.cloud.uid);
    return {context,page};
  }
  async function load(page){await page.locator('[data-action="load"]').click();await page.waitForFunction(()=>!document.querySelector('[data-action="load"]').disabled);return page.locator('#cloud-archive-result').textContent();}
  async function inspect(page){return page.evaluate(()=>{
    const state=JSON.parse(localStorage.getItem('cognivex-pocket-state')),history=state.materials.flatMap(material=>material.relearningHistory||[]);
    return {core:PocketDeviceSync.KEYS.map(key=>[key,localStorage.getItem(key)]),writes:coreWrites,receipt:JSON.parse(localStorage.getItem(PocketCurrentReceiveFinish.RECEIPT)||'null'),journal:localStorage.getItem(PocketDeviceSync.JOURNAL),meta:JSON.parse(localStorage.getItem(PocketDeviceSync.META)),memory:JSON.stringify(PocketLearningMemoryEvidence.snapshot())===JSON.stringify(state),view:PocketNavigation.current().page,counts:[state.materials.length,state.materials.flatMap(material=>material.groups).length,state.materials.flatMap(material=>material.groups.flatMap(group=>group.runs)).length,history.length,history.flatMap(batch=>batch.groups.flatMap(group=>group.runs)).length]};
  });}
  try{
    let {context,page}=await device();const before=await inspect(page);assert.equal(before.memory,false);
    const result=await load(page);console.log('RESULT',result);assert.match(result,/接续成功/);
    const after=await inspect(page);assert.deepEqual(after.core,before.core);assert.deepEqual(after.writes,[]);assert.deepEqual(after.counts,[51,233,763,9,56]);assert.equal(after.memory,true);assert.equal(after.meta.revision,14);assert.equal(after.meta.conflict,false);assert.equal(after.journal,null);assert.equal(after.receipt.value.phase,'complete');assert.equal(after.view,'relearning');
    await page.evaluate(async()=>{const value=await PocketSyncVault.read(JSON.parse(localStorage.getItem(PocketCurrentReceiveFinish.RECEIPT)).value.backup);if(!value.evidence.transactions.find(transaction=>transaction.journal)?.safety.record.text)throw Error('missing original archive');if(!(await PocketLearningBackup.verify(JSON.stringify(value.local))).valid||!(await PocketLearningBackup.verify(JSON.stringify(value.remote))).valid)throw Error('legacy safety export shape must remain usable');const originalCopy=JSON.parse(transactionFixture.transactions.find(transaction=>transaction.journal).safety.record.text);if(value.local.rawState!==originalCopy.local.rawState)throw Error('original phone-only data must be exportable');PocketDeviceSync.recoveryReady();if(!PocketCloudBackup.resetHandoffComplete())throw Error('historical handoff must remain valid');if(PocketCloudSignal.localStatus()!=='已保存')throw Error('stale read failure status');});
    await page.reload({waitUntil:'networkidle'});const reopened=await inspect(page);assert.equal(reopened.memory,true);assert.deepEqual(reopened.core,before.core);assert.equal(reopened.journal,null);assert.equal(reopened.view,'home');
    await page.evaluate(()=>{if(PocketCurrentReceiveFinish.pending())throw Error('finish must be retired');globalThis.allowOrdinaryArchive=true;});
    const repeated=await load(page);assert.match(repeated,/接续成功/);assert.deepEqual((await inspect(page)).core,before.core);
    await page.locator('#pocket-home-button').click();
    await page.locator('[data-action="save"]').click();await page.waitForFunction(()=>!document.querySelector('[data-action="save"]').disabled);
    assert.match(await page.locator('#cloud-archive-result').textContent(),/保存成功/);assert.equal((await inspect(page)).meta.revision,15);assert.deepEqual((await inspect(page)).core,before.core);
    assert.equal(await page.evaluate(()=>isolatedUploads),1);console.log('PASS ordinary save after finished transaction; isolated native CAS revision 15 and readback');
    await context.close();
    for(const fault of ['cloud','network','receipt']){
      ({context,page}=await device());await page.evaluate(fault=>{globalThis.finishFault=fault;},fault);const prior=await inspect(page);const message=await load(page);assert.match(message,/未完成/);const current=await inspect(page);assert.deepEqual(current.core,prior.core);assert.ok(current.journal);assert.equal(current.meta.conflict,true);assert.deepEqual(current.writes,[]);await context.close();console.log('PASS safe stop',fault);
    }
    for(const fault of ['verified','complete']){
      ({context,page}=await device());const prior=await inspect(page);await page.evaluate(fault=>{globalThis.finishFault=fault;},fault);
      assert.match(await load(page),/未完成/);const interrupted=await inspect(page);assert.ok(interrupted.journal);assert.deepEqual(interrupted.core,prior.core);assert.deepEqual(interrupted.writes,[]);
      await page.reload({waitUntil:'networkidle'});assert.equal((await inspect(page)).memory,false);
      assert.match(await load(page),/接续成功/);const resumed=await inspect(page);assert.equal(resumed.memory,true);assert.equal(resumed.journal,null);assert.deepEqual(resumed.core,prior.core);await context.close();console.log('PASS interrupted refresh and safe retry',fault);
    }
    ({context,page}=await device());await page.evaluate(()=>{globalThis.finishFault='cloudAfterBinding';});
    assert.match(await load(page),/未完成/);const changedCloud=await inspect(page);assert.ok(changedCloud.journal);assert.equal(changedCloud.receipt.value.phase,'verified');assert.deepEqual(changedCloud.core,before.core);assert.deepEqual(changedCloud.writes,[]);await context.close();console.log('PASS cloud changes after local binding retain transaction protection');
    ({context,page}=await device());await page.evaluate(()=>{globalThis.finishFault='complete-no-journal';});
    assert.match(await load(page),/未完成/);assert.equal(await page.evaluate(()=>{try{PocketDeviceSync.recoveryReady();return false;}catch(_){return true;}}),true);
    await page.reload({waitUntil:'networkidle'});assert.equal((await inspect(page)).memory,false);assert.match(await load(page),/接续成功/);assert.deepEqual((await inspect(page)).core,before.core);await context.close();console.log('PASS protection survives journal reinsert failure and reopens safely');
    for(const fault of ['position','binding','missing-safety']){
      ({context,page}=await device());
      await page.evaluate(async fault=>{
        if(fault==='position'){const value=JSON.parse(localStorage.getItem('pocket-learning-continuation-v1'));value.position.anchor.question++;isolatedOriginalWrite('pocket-learning-continuation-v1',JSON.stringify(value));}
        if(fault==='binding'){const value=JSON.parse(localStorage.getItem(PocketDeviceSync.META));value.revision=12;isolatedOriginalWrite(PocketDeviceSync.META,JSON.stringify(value));}
        if(fault==='missing-safety')await new Promise((resolve,reject)=>{const request=indexedDB.open('pocket-sync-safety-v1');request.onsuccess=()=>{const db=request.result,tx=db.transaction('copies','readwrite');tx.objectStore('copies').delete(transactionFixture.transactions.find(transaction=>transaction.journal).safety.record.id);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
      },fault);
      const prior=await inspect(page);assert.match(await load(page),/未完成/);const stopped=await inspect(page);assert.deepEqual(stopped.core,prior.core);assert.ok(stopped.journal);assert.deepEqual(stopped.writes,[]);await context.close();console.log('PASS changed evidence rejected',fault);
    }
    ({context,page}=await device());
    await page.evaluate(()=>{globalThis.finishFault='mutation';});
    assert.match(await load(page),/未完成/);const modified=await inspect(page);assert.ok(modified.journal);assert.equal(JSON.parse(modified.core[0][1]).review.lastReviewedAt,123);assert.deepEqual(modified.writes,[]);await context.close();console.log('PASS new modification during archive preserved without rollback');
    console.log('CORE_SHA256',JSON.stringify(after.core.map(([key,content])=>({key,sha256:crypto.createHash('sha256').update(JSON.stringify([key,content])).digest('hex')}))));
    assert.equal(external,0);assert.ok(fs.readFileSync(file).equals(original));console.log('PASS real evidence/native lifecycle: no core writes; memory/position/binding completed; full archive retained; refresh normal; original evidence unchanged; zero external requests.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

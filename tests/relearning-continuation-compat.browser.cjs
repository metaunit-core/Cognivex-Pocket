'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..');
const {fixture}=require('./reflection-essay.browser.cjs');
(async()=>{
 const results=[];
 for(const revision of ['HEAD','3e68c51']){
  const app=await fixture(402),{page}=app;
  try{
   if(revision!=='HEAD')for(const file of ['js/relearning.js','js/learning-continuation.js'])await page.evaluate(source=>(0,eval)(source),execFileSync('git',['show',revision+':'+file],{cwd:root,encoding:'utf8'}));
   if(revision!=='HEAD')await page.evaluate(()=>PocketRelearning.attach({get:()=>PocketStorage.loadState(),save:change=>{const state=PocketStorage.loadState();change(state);PocketStorage.saveState(state);}}));
   await page.evaluate(()=>{
    PocketEnvironment.setMode('local-only');const state=PocketStorage.loadState();
    const source=state.materials[0],base=source.groups[0];
    state.materials=['a','b','c'].map((id,i)=>({...structuredClone(source),id,title:['赵高一春季 · 05:解三角形综合问题1','赵高一春季 · 06:解三角形综合问题2','赵高一春季 · 07:复数方法总结'][i],groups:[{...structuredClone(base),id:id+'-g1',start:1,end:i===2?19:10,questionRange:i===2?'1-19':'1-10'},{...structuredClone(base),id:id+'-g2',start:i===2?20:11,end:[19,18,38][i],questionRange:['11-19','11-18','20-38'][i]}],totalGroups:2}));
    delete state.relearning;delete state.pendingRelearningSelection;delete state.dailyReverseReview;
    PocketRelearning.start(state,['a','b','c']);PocketRelearning.metrics(state,PocketRelearning.checkpoint(state),'duration',2);PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketRelearning.open();
   });
   const evidence=await page.evaluate(async()=>{
    const store=PocketEnvironment.requireStorage(),state=PocketStorage.loadState(),saved=localStorage.getItem('cognivex-pocket-state');
    // Isolated adapters let the real capture serializer run; no production identity/network.
    const oldSession=PocketCloudSession,oldSignal=PocketCloudSignal,oldCloud=PocketDeviceCloud;
    const meta={uid:'diagnostic-mock',generation:'mock',revision:1,snapshotId:'mock-one',conflict:false};store.setItem(PocketDeviceSync.META,JSON.stringify(meta));
    window.PocketDeviceCloud={identity:()=>({uid:meta.uid}),requestSync(){}};
    window.PocketCloudSession={assertWrite(){}};window.PocketCloudSignal={ensureReady(){}};PocketEnvironment.setMode('cloud-sync');
    await PocketLearningContinuation.capture();
    const record=JSON.parse(store.getItem(PocketLearningContinuation.KEY)),actual=PocketLearningContinuation.localScene(record.position.view,state);
    window.PocketCloudSession=oldSession;window.PocketCloudSignal=oldSignal;window.PocketDeviceCloud=oldCloud;PocketEnvironment.setMode('local-only');
    window.__diagnosticBefore=saved;window.__diagnosticRecord=store.getItem(PocketLearningContinuation.KEY);
    return {record,actual,checkpoint:PocketRelearning.checkpoint(state),groups:state.relearning.engine.materials.map(m=>m.groups.length),equal:JSON.stringify(record.position.anchor)===JSON.stringify(actual.anchor)};
   });
   if(revision==='HEAD'){
    const checks=await page.evaluate(async()=>{
     const state=PocketStorage.loadState(),module=PocketLearningContinuation,store=PocketEnvironment.requireStorage();
     const original=store.getItem(module.KEY),record=JSON.parse(original),before=localStorage.getItem('cognivex-pocket-state');
     const results={};window.__invalidContinuations=[];
     const mutations={
      account:r=>r.uid='wrong-account',batch:r=>r.position.anchor.id='wrong-batch',
      task:r=>r.position.anchor.checkpoint.taskId='wrong-task',material:r=>r.position.anchor.checkpoint.materialId='wrong-material',
      group:r=>r.position.anchor.checkpoint.currentGroupIndex=1,run:r=>r.position.anchor.checkpoint.currentRunIndex=9,
      checkpoint:r=>r.position.anchor.checkpoint.currentStep='groupComplete',position:r=>r.position.view.outputPage='invalid',
      hash:r=>r.coreHash='0'.repeat(64),unverifiable:r=>delete r.coreHash,
      current:r=>r.position.anchor.current={groupId:'forged'},field:r=>r.position.anchor.extra=true
     };
     for(const [name,mutate] of Object.entries(mutations)){
      const candidate=structuredClone(record);mutate(candidate);store.setItem(module.KEY,JSON.stringify(candidate));
      window.__invalidContinuations.push({name,raw:JSON.stringify(candidate)});
      results[name]=(await module.validateLocalRecord(candidate,state))===null;
      if(store.getItem(module.KEY)!==JSON.stringify(candidate)||localStorage.getItem('cognivex-pocket-state')!==before)throw Error('destructive validation');
     }
     store.setItem(module.KEY,original);
     const scene=module.localScene(record.position.view,state);
     const enriched={...record,position:scene};results.validCurrent=!!await module.validateLocalRecord(enriched,state);
     const badTime=structuredClone(enriched);badTime.position.anchor.current.startedAt++;
     window.__invalidContinuations.push({name:'invalidEvidence',raw:JSON.stringify(badTime)});
     results.invalidEvidence=(await module.validateLocalRecord(badTime,state))===null;
     const changed=structuredClone(state);changed.relearning.engine.materials[0].groups[0].id='different-group-id';
     results.changedTrustedState=(await module.validateLocalRecord(record,changed))===null;
     return results;
    });
    assert.ok(Object.values(checks).every(Boolean),JSON.stringify(checks));evidence.rejectionChecks=checks;
   }
   if(revision!=='HEAD'){
    await page.reload({waitUntil:'networkidle'});
    await page.evaluate(()=>{PocketEnvironment.setMode('local-only');window.__diagnosticBefore=localStorage.getItem('cognivex-pocket-state');window.__diagnosticRecord=PocketEnvironment.requireStorage().getItem(PocketLearningContinuation.KEY);PocketLearning.showHome();});
   }else await page.locator('#pocket-home-button').click();
   await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();
   await page.locator('.relearning-unfinished-entry').click();
   if(revision==='HEAD'){
    const count=await page.evaluate(()=>__invalidContinuations.length);
    for(let index=0;index<count;index++){
     await page.evaluate(index=>{PocketEnvironment.requireStorage().setItem(PocketLearningContinuation.KEY,__invalidContinuations[index].raw);document.querySelector('.relearning-unfinished-error').textContent='';},index);
     await page.locator('.relearning-unfinished-continue').click();
     await page.waitForFunction(()=>!!document.querySelector('.relearning-unfinished-error').textContent);
     assert.ok(await page.evaluate(index=>localStorage.getItem('cognivex-pocket-state')===__diagnosticBefore && PocketEnvironment.requireStorage().getItem(PocketLearningContinuation.KEY)===__invalidContinuations[index].raw,index));
    }
    await page.evaluate(()=>{PocketEnvironment.requireStorage().setItem(PocketLearningContinuation.KEY,__diagnosticRecord);document.querySelector('.relearning-unfinished-error').textContent='';});
    await page.evaluate(()=>{
     window.__compatBackup=PocketCloudBackup;
     window.PocketCloudBackup={...__compatBackup,sha:async raw=>{const result=await __compatBackup.sha(raw);const changed=JSON.parse(__diagnosticRecord);changed.id='changed-during-validation';PocketEnvironment.requireStorage().setItem(PocketLearningContinuation.KEY,JSON.stringify(changed));return result;}};
    });
    await page.locator('.relearning-unfinished-continue').click();
    await page.waitForFunction(()=>document.querySelector('.relearning-unfinished-error').textContent.includes('学习位置记录已变化'));
    assert.ok(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')===__diagnosticBefore && JSON.parse(PocketEnvironment.requireStorage().getItem(PocketLearningContinuation.KEY)).id==='changed-during-validation'));
    await page.evaluate(()=>{window.PocketCloudBackup=__compatBackup;PocketEnvironment.requireStorage().setItem(PocketLearningContinuation.KEY,__diagnosticRecord);document.querySelector('.relearning-unfinished-error').textContent='';});
   }
   await page.locator('.relearning-unfinished-continue').click();
   await page.locator('#relearning').waitFor({state:'visible'});
   const outcome=await page.evaluate(()=>({restored:!document.getElementById('relearning').hidden,stateUnchanged:localStorage.getItem('cognivex-pocket-state')===__diagnosticBefore,recordUnchanged:PocketEnvironment.requireStorage().getItem(PocketLearningContinuation.KEY)===__diagnosticRecord}));
   assert.equal(evidence.equal,false);assert.ok(outcome.restored&&outcome.stateUnchanged&&outcome.recordUnchanged);
   results.push({revision,evidence,outcome,metrics:app.metrics()});console.log(revision+': '+JSON.stringify(outcome));
  }finally{await app.browser.close();}
 }
 fs.writeFileSync(path.join(root,'artifacts/relearning-compat-results.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});

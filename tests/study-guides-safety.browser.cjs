'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/study-guides-20261218');
(async()=>{
 const app=await fixture(402),{page}=app,results=[];
 try{
  await page.evaluate(()=>{
   PocketEnvironment.setMode('local-only');PocketNavigation.hideTools();PocketEnvironment.setMode('cloud-sync');
   const store=PocketEnvironment.requireStorage(),meta={uid:'guide-isolated',version:2,generation:'guide-generation',revision:5,snapshotId:'guide-five',base:JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)])),conflict:false};
   window.__guideMeta=meta;store.setItem('pocket-device-sync-v1',JSON.stringify(meta));window.__guideStatus='newer';
   window.PocketDeviceCloud={accountStatus:()=>({state:__guideStatus==='unknown'?'loading':'signed-in'}),dataStatus:()=>({state:'ready'}),async learningHead(){const revision=__guideStatus==='newer'?6:5;return {uid:meta.uid,head:{uid:meta.uid,generation:meta.generation,revision,snapshotId:revision===6?'guide-six':'guide-five',dataHash:'a'.repeat(64)},generation:{uid:meta.uid,generation:meta.generation,lastRevision:revision,protocolVersion:3,rulesVerified:true}};},watchLearningHead:()=>()=>{},requestSync(){}};
   window.PocketDeviceStatus={check:async()=>({kind:__guideStatus==='peer-dirty'?'D':'A',blocked:__guideStatus==='peer-dirty',reason:'平板存在未上传的学习进度'}),invalidateVersion(){},schedule(){},changed(){}};
   window.__guideSnapshot=()=>({storage:JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)])),nav:JSON.stringify(PocketNavigation.current()),session:JSON.stringify(PocketCloudSession.state()),stats:{...__essayStats},inputs:[...document.querySelectorAll('input,textarea')].map(node=>[node.id,node.value])});
  });
  for(const status of ['newer','peer-dirty','conflict','protected','unknown']){
   await page.evaluate(async status=>{window.__guideStatus=status;const store=PocketEnvironment.requireStorage();store.setItem('pocket-device-sync-v1',JSON.stringify({...__guideMeta,conflict:status==='conflict'}));if(status==='protected')store.setItem('pocket-device-sync-journal-v1','{"phase":"pending"}');else store.removeItem('pocket-device-sync-journal-v1');PocketCloudSession.invalidate();await PocketCloudSession.check();},status);
   assert.equal(await page.evaluate(()=>PocketCloudSession.state().kind),status);const before=await page.evaluate(()=>__guideSnapshot()),count=app.metrics().requests;
   await page.locator('#copy-learning-entry').click();const copy=page.locator('#study-guide-copy');await copy.locator(':scope > details > summary').nth(1).click();await copy.locator('.question-essay-copy').click();await page.waitForFunction(()=>document.querySelector('#study-guide-copy .question-essay-copy')?.textContent==='已复制');await copy.locator('.question-essay-full > summary').click();await copy.locator('pre').focus();await page.keyboard.press('Control+c');await page.locator('#pocket-back-button').click();await page.waitForTimeout(80);assert.deepEqual(await page.evaluate(()=>__guideSnapshot()),before);assert.equal(app.metrics().requests,count);
   await page.evaluate(()=>PocketStudyGuides.openSystem());await page.locator('#study-guide-system .study-entry').first().click();const map=page.locator('#study-guide-map');await map.locator(':scope > details > summary').nth(2).click();await map.locator('.question-essay-copy').click();await page.waitForFunction(()=>document.querySelector('#study-guide-map .question-essay-copy')?.textContent==='已复制');
   const injected=await page.evaluate(()=>{const button=document.createElement('button');button.id='guide-forbidden-write';button.textContent='实际学习写入';window.__guideForeignWrites=0;button.addEventListener('click',()=>__guideForeignWrites++);document.getElementById('study-guide-map').append(button);return PocketStudyGuides.isReadOnlyInteraction({type:'click',target:button});});assert.equal(injected,false);await page.locator('#guide-forbidden-write').click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>__guideForeignWrites),0);assert.ok(await page.evaluate(()=>__essayStats.checks)>before.stats.checks);
   await page.evaluate(()=>{document.getElementById('guide-forbidden-write').remove();document.getElementById('cloud-session-dialog').close();});await page.locator('#pocket-back-button').click();await page.locator('#pocket-back-button').click();
   assert.equal(await page.evaluate(()=>PocketCloudSession.state().kind),status);results.push({status,readonlyCloudRequests:0,exactStorageAndInputsPreserved:true,foreignActualOperationBlocked:true});
  }
  assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'safety-results.json'),JSON.stringify(results,null,2));console.log('PASS five actual CloudSession protection states; pure UI zero requests/writes/checkpoints; foreign operation blocked');
 }finally{await app.browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

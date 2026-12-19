'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const {setup}=require('./relearning-unfinished.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/relearning-unfinished-20261220');
async function run(){
 const app=await fixture(402),{page}=app,results=[];
 try{
  await setup(page,true);
  await page.evaluate(()=>{
   PocketEnvironment.setMode('cloud-sync');
   const store=PocketEnvironment.requireStorage(),meta={uid:'relearning-isolated',version:2,generation:'isolated-generation',revision:5,snapshotId:'isolated-five',base:JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)])),conflict:false};
   window.__relearningMeta=meta;window.__relearningRisk='newer';
   window.PocketDeviceCloud={identity:()=>({uid:meta.uid}),accountStatus:()=>({state:__relearningRisk==='unknown'?'loading':'signed-in'}),dataStatus:()=>({state:'ready'}),async learningHead(){const revision=__relearningRisk==='newer'?6:5;return {uid:meta.uid,head:{uid:meta.uid,generation:meta.generation,revision,snapshotId:revision===6?'isolated-six':'isolated-five',dataHash:'a'.repeat(64)},generation:{uid:meta.uid,generation:meta.generation,lastRevision:revision,protocolVersion:3,rulesVerified:true}};},watchLearningHead:()=>()=>{},requestSync(){}};
   window.PocketDeviceStatus={check:async()=>({kind:__relearningRisk==='peer-dirty'?'D':'A',blocked:__relearningRisk==='peer-dirty',reason:'平板存在未上传的学习进度'}),invalidateVersion(){},schedule(){},changed(){}};
   window.__relearningSnapshot=()=>({storage:Object.fromEntries(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)])),stats:{...__essayStats},protection:PocketCloudSession.state()});
  });
  const dialog=page.locator('#materials-dialog'),entry=page.locator('.relearning-unfinished-entry'),panel=page.locator('.relearning-unfinished-view'),confirm=page.locator('.relearning-cancel-dialog');
  await page.evaluate(()=>document.getElementById('materials-dialog').close());
  for(const risk of ['newer','peer-dirty','conflict','protected','unknown']){
   await page.evaluate(async()=>{window.__relearningRisk='ready';const store=PocketEnvironment.requireStorage();store.setItem('pocket-device-sync-v1',JSON.stringify(__relearningMeta));store.removeItem('pocket-device-sync-journal-v1');PocketCloudSession.invalidate();await PocketCloudSession.check();});
   await page.locator('#learned-material-details').click();
   await page.evaluate(async risk=>{window.__relearningRisk=risk;const store=PocketEnvironment.requireStorage();store.setItem('pocket-device-sync-v1',JSON.stringify({...__relearningMeta,conflict:risk==='conflict'}));if(risk==='protected')store.setItem('pocket-device-sync-journal-v1','{"phase":"pending"}');else store.removeItem('pocket-device-sync-journal-v1');PocketCloudSession.invalidate();await PocketCloudSession.check();},risk);
   assert.equal(await page.evaluate(()=>PocketCloudSession.state().kind),risk);
   if(!await dialog.isVisible())throw Error('unable to open isolated materials dialog for '+risk);
   const before=await page.evaluate(()=>__relearningSnapshot()),requests=app.metrics().requests;
   await entry.click();await panel.locator('.relearning-unfinished-content h3').click();
   await panel.locator('.relearning-unfinished-cancel').click();await confirm.locator('h2').click();
   await confirm.getByRole('button',{name:'返回',exact:true}).click();
   await panel.locator('.relearning-unfinished-cancel').click();await page.keyboard.press('Escape');
   assert.deepEqual(await page.evaluate(()=>__relearningSnapshot()),before,'readonly changes safety state: '+risk);assert.equal(app.metrics().requests,requests);
   await panel.locator('.relearning-unfinished-cancel').click();const state=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
   await confirm.getByRole('button',{name:'确认取消',exact:true}).click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),state,'cancel must retain original write protection');
   assert.ok(await page.evaluate(()=>__essayStats.checks)>before.stats.checks);
   await page.evaluate(()=>document.getElementById('cloud-session-dialog').close());await confirm.getByRole('button',{name:'返回',exact:true}).click();
   await panel.locator('.relearning-unfinished-continue').click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),state);
   await page.evaluate(()=>document.getElementById('cloud-session-dialog').close());
   await panel.getByRole('button',{name:'‹ 返回全部学习资料',exact:true}).click();
   await page.evaluate(()=>document.getElementById('materials-dialog').close());
   results.push({risk,readonlyWrites:0,readonlyCaptures:0,readonlyRequests:0,cancelBlocked:true,continueBlocked:true});
  }
  assert.deepEqual(app.metrics().errors,[]);fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'safety-results.json'),JSON.stringify(results,null,2));console.log('PASS five protection states: readonly inspection unchanged, real cancel/continue blocked');
 }finally{await app.browser.close();}
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});

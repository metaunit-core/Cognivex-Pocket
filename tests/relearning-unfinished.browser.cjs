'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/relearning-unfinished-20261220');
async function setup(page,linked=false,advanced=false){
 await page.evaluate(({linked,advanced})=>{
  PocketEnvironment.setMode('local-only');
  const state=PocketStorage.loadState();
  const material=state.materials[0],group=material.groups[0];
  material.groups=[{...structuredClone(group),start:1,end:7,questionRange:'1,3,7'},{...structuredClone(group),id:'isolated-second-group',start:10,end:12,questionRange:'10-12'}];material.totalGroups=2;
  PocketRelearning.start(state,['m1','m2']);
  if(advanced){PocketRelearning.transition(state,'outputDone',PocketRelearning.checkpoint(state));PocketRelearning.transition(state,'continue',PocketRelearning.checkpoint(state));}
  if(linked)PocketRelearning.stageSelection(state,PocketRelearning.selectionSnapshot(state,['m2']),null,JSON.stringify(state.relearning));
  PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketLearning.showHome();
 },{linked,advanced});
 await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();
}
async function snapshot(page){return page.evaluate(()=>({state:localStorage.getItem('cognivex-pocket-state'),stats:{...__essayStats},continuation:localStorage.getItem(PocketLearningContinuation.KEY)}));}
async function run(){
 fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   await setup(page,true);
   const entry=page.locator('.relearning-unfinished-entry'),panel=page.locator('.relearning-unfinished-view'),dialog=page.locator('#materials-dialog');
   assert.equal(await entry.locator('strong').textContent(),'查看未重学内容');
   const before=await snapshot(page),requests=app.metrics().requests;
   if([402,768,1280].includes(width))await dialog.screenshot({path:path.join(output,'entry-'+width+'.png')});
   await entry.click();await panel.waitFor();
   assert.ok((await panel.textContent()).includes('按分组记录进度'));
   assert.equal(await panel.locator('.relearning-selection-list > section').count(),2);
   assert.equal(await panel.locator('.relearning-unfinished-groups > li').count(),3);
   assert.ok((await panel.textContent()).includes('1、3、7'));
   assert.deepEqual(await snapshot(page),before,'view does not write data or capture continuation');
   assert.equal(app.metrics().requests,requests);
   const sizes=await panel.locator('.relearning-unfinished-actions > button').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
   assert.ok(Math.abs(sizes[0]-sizes[1])<1);
   assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth),'dialog overflow');
   if([402,768,1280].includes(width))await dialog.screenshot({path:path.join(output,'contents-'+width+'.png')});
   const boundary=await page.evaluate(()=>{
    const button=document.querySelector('.relearning-unfinished-cancel'),panel=button.closest('.relearning-unfinished-view'),host=panel.parentElement;
    const test=(target,type='click',key)=>PocketStudyGuides.isReadOnlyInteraction({type,key,target});
    const valid=test(button.querySelector('svg')),clone=button.cloneNode(true);button.parentElement.append(clone);const cloneDenied=!test(clone);clone.remove();
    const nested=document.createElement('button');button.append(nested);const nestedDenied=!test(nested);nested.remove();
    document.body.append(panel);const movedDenied=!test(button);host.append(panel);
    const action=document.querySelector('.relearning-unfinished-continue');
    return {valid,cloneDenied,nestedDenied,movedDenied,continueDenied:!test(action),continueEnterDenied:!test(action,'keydown','Enter'),escapeAllowed:test(action,'keydown','Escape')};
   });assert.ok(Object.values(boundary).every(Boolean),JSON.stringify(boundary));
   await panel.locator('.relearning-unfinished-cancel').click();
   const confirmation=page.locator('.relearning-cancel-dialog');await confirmation.waitFor();
   assert.equal(await confirmation.locator('.relearning-cancel-warning').textContent(),'此前待确认的新重学内容也将被取消，返回后可重新选择。');
   assert.equal(await confirmation.getByRole('heading').textContent(),'确认取消本次重学？');
   const confirmDenied=await confirmation.getByRole('button',{name:'确认取消',exact:true}).evaluate(node=>!PocketStudyGuides.isReadOnlyInteraction({type:'click',target:node}));assert.ok(confirmDenied);
   if([402,768,1280].includes(width))await confirmation.screenshot({path:path.join(output,'confirmation-'+width+'.png')});
   await confirmation.getByRole('button',{name:'返回',exact:true}).click();assert.deepEqual(await snapshot(page),before);
   await panel.locator('.relearning-unfinished-cancel').click();await page.keyboard.press('Escape');await confirmation.waitFor({state:'detached'});assert.deepEqual(await snapshot(page),before);
   await panel.getByRole('button',{name:'‹ 返回全部学习资料',exact:true}).click();assert.ok(await entry.isVisible());assert.deepEqual(await snapshot(page),before);
   await entry.click();await panel.locator('.relearning-unfinished-cancel').click();
   await confirmation.getByRole('button',{name:'确认取消',exact:true}).click();await page.waitForFunction(()=>!PocketRelearning.pending(PocketStorage.loadState()));
   assert.equal(await entry.count(),0);assert.ok(await page.locator('#materials-dialog-title').isVisible());
   const cancelled=await page.evaluate(()=>{const state=PocketStorage.loadState();return {pending:PocketRelearning.pending(state),engine:!!state.relearning.engine,choice:!!state.pendingRelearningSelection,archives:state.relearningArchives.length,counts:state.materials.map(PocketRelearning.count),materials:JSON.stringify(state.materials)};});
   assert.deepEqual({...cancelled,materials:undefined},{pending:false,engine:false,choice:false,archives:1,counts:[0,0],materials:undefined});
   assert.equal(cancelled.materials,JSON.stringify(JSON.parse(before.state).materials));
   await page.reload({waitUntil:'networkidle'});assert.equal(await page.evaluate(()=>PocketRelearning.pending(PocketStorage.loadState())),false);
   await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();assert.equal(await entry.count(),0,'cancelled batch never reappears');
   results.push({width,boundary,readonlyExtraRequests:0,passed:true});console.log('PASS unfinished browser '+width);
  }catch(error){await page.screenshot({path:path.join(output,'failure-'+width+'.png'),fullPage:true});throw error;}finally{await app.browser.close();}
 }
 const app=await fixture(402);try{
  await setup(app.page,false,true);await app.page.locator('.relearning-unfinished-entry').click();
  await app.page.locator('.relearning-unfinished-cancel').click();assert.equal(await app.page.locator('.relearning-cancel-warning').count(),0);
  await app.page.locator('.relearning-cancel-dialog').getByRole('button',{name:'返回',exact:true}).click();
  const checkpoint=await app.page.evaluate(()=>JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState())));
  assert.equal(JSON.parse(checkpoint).currentGroupIndex,1,'fixture resumes an advanced group, not the first group');
  await app.page.locator('.relearning-unfinished-continue').click();await app.page.locator('#relearning').waitFor({state:'visible'});
  assert.equal(await app.page.evaluate(()=>JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState()))),checkpoint);
  assert.deepEqual(app.metrics().errors,[]);console.log('PASS continue original checkpoint, no linked selection');
 }finally{await app.browser.close();}
 const failure=await fixture(402);try{
  const {page}=failure;await setup(page,true);await page.locator('.relearning-unfinished-entry').click();await page.locator('.relearning-unfinished-cancel').click();
  const original=await snapshot(page);
  await page.evaluate(()=>{window.__unfinishedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cognivex-pocket-state')throw Error('isolated quota failure');return __unfinishedSet.call(this,key,value);};});
  const confirm=page.locator('.relearning-cancel-dialog');await confirm.getByRole('button',{name:'确认取消',exact:true}).click();
  assert.ok((await confirm.textContent()).includes('isolated quota failure'));assert.deepEqual(await snapshot(page),original);
  await page.evaluate(()=>{Storage.prototype.setItem=__unfinishedSet;});
  await confirm.getByRole('button',{name:'确认取消',exact:true}).evaluate(node=>{node.click();node.click();});
  assert.equal(await page.evaluate(()=>PocketStorage.loadState().relearningArchives.length),1,'duplicate confirmation never archives twice');
  assert.equal(await page.locator('.relearning-unfinished-entry').count(),0);console.log('PASS failed write keeps task and selection; duplicate cancellation archives once');
 }finally{await failure.browser.close();}
 fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={run,setup,snapshot};

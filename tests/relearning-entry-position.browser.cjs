'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/relearning-entry-position-20261220');
async function run(){
 fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280])for(const route of ['materials','review']){
  const app=await fixture(width),{page}=app;
  const shot=async name=>{if([402,768,1280].includes(width))await page.screenshot({path:path.join(output,`${route}-${width}-${name}.png`)});};
  const openList=async()=>{await page.waitForTimeout(150);const target=page.locator(route==='materials'?'#learned-material-details':'#selected-review-entry');if(!await target.isVisible())await page.locator(route==='materials'?'#home-learned-shortcut':'#home-review-shortcut').click();await target.waitFor({state:'visible'});await target.click();};
  const snapshot=()=>page.evaluate(()=>({state:localStorage.getItem('cognivex-pocket-state'),position:localStorage.getItem(PocketLearningContinuation.KEY),control:localStorage.getItem(PocketLearningContinuation.CONTROL),stats:{...__essayStats}}));
  try{
   await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.locator('#pocket-home-button').click();await openList();
   const entry=page.locator('.relearning-unfinished-entry'),relearn=page.locator('#relearn-selected-materials');
   assert.equal(await entry.count(),0);assert.equal(await relearn.evaluate(node=>node.parentElement.className),'materials-dialog-actions');await shot('01-no-task');
   await page.locator('input[data-material-id="m1"]').check();await page.locator('input[data-material-id="m2"]').check();await relearn.click();await page.locator('#relearning').waitFor({state:'visible'});
   const id=await page.evaluate(()=>PocketStorage.loadState().relearning.id);
   await page.locator('#relearning .current-task > .output-task-complete').last().click();await page.locator('#pocket-home-button').click();await openList();
   await entry.waitFor({state:'visible'});await page.locator('input[data-material-id="m1"]').check();
   const geometry=await entry.evaluate(node=>{const left=node.previousElementSibling,a=left.getBoundingClientRect(),b=node.getBoundingClientRect();return {width:Math.abs(a.width-b.width),height:Math.abs(a.height-b.height),right:b.x>a.x,parent:node.parentElement.parentElement.className,animation:getComputedStyle(node).animationName,overflow:node.closest('dialog').scrollWidth>node.closest('dialog').clientWidth};});
   assert.ok(geometry.width<1&&geometry.height<1&&geometry.right&&!geometry.overflow,JSON.stringify(geometry));assert.equal(geometry.animation,'relearning-entry-reminder');assert.equal(await entry.locator('small').count(),0);assert.equal(await page.locator('#materials-dialog > .relearning-unfinished-entry').count(),0);
   await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await entry.evaluate(node=>getComputedStyle(node).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});await shot('02-pending');
   await relearn.click();const old=page.locator('.relearning-selection-dialog');await old.waitFor();assert.equal(await old.locator('.relearning-unfinished-entry').count(),0);await old.getByRole('button',{name:'取消',exact:true}).click();
   await entry.scrollIntoViewIfNeeded();const before=await snapshot(),requests=app.metrics().requests;await entry.click();const panel=page.locator('.relearning-unfinished-view');await panel.waitFor();await shot('03-details');
   assert.equal(await panel.locator('.relearning-selection-list > section').count(),2);assert.ok((await panel.textContent()).includes('按分组记录进度'));
   await panel.locator('.practice-back').click();assert.deepEqual(await snapshot(),before);assert.equal(app.metrics().requests,requests);assert.equal(await page.locator('input[data-material-id="m1"]').isChecked(),true);
   const boundary=await entry.evaluate(node=>{const test=target=>PocketStudyGuides.isReadOnlyInteraction({type:'click',target}),valid=test(node.querySelector('svg')),clone=node.cloneNode(true);node.parentElement.append(clone);const cloneDenied=!test(clone);clone.remove();return {valid,cloneDenied,relearnDenied:!test(node.previousElementSibling)};});assert.ok(Object.values(boundary).every(Boolean),JSON.stringify(boundary));
   await entry.click();const checkpoint=await page.evaluate(()=>JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState())));await panel.locator('.relearning-unfinished-continue').click();await page.locator('#relearning').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>JSON.stringify(PocketRelearning.checkpoint(PocketStorage.loadState()))),checkpoint);assert.equal(await page.evaluate(()=>PocketStorage.loadState().relearning.id),id);
   await page.locator('#pocket-home-button').click();await openList();await entry.click();await panel.locator('.relearning-unfinished-cancel').click();const cancel=page.locator('.relearning-cancel-dialog');await cancel.waitFor();await shot('04-cancel');await cancel.getByRole('button',{name:'返回',exact:true}).click();await panel.locator('.relearning-unfinished-cancel').click();await cancel.getByRole('button',{name:'确认取消',exact:true}).click();await page.waitForFunction(()=>!PocketRelearning.pending(PocketStorage.loadState()));assert.equal(await entry.count(),0);assert.equal(await relearn.evaluate(node=>node.parentElement.className),'materials-dialog-actions');await shot('05-cancelled');
   assert.deepEqual(app.metrics().errors,[]);results.push({width,route,geometry,boundary,readonlyExtraRequests:0,passed:true});console.log('PASS original UI '+route+' '+width);
  }finally{await app.browser.close();}
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1;});

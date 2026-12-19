'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs'),{review}=require('./knowledge-guides.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/output-top-complete-20261220');
async function run(){
 fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [402,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   let topResult;
   for(const target of ['top','bottom']){
    await review(page,'review');
    const task=page.locator('#learning-content .current-task[data-output-task]'),buttons=task.locator(':scope > .output-task-complete');
    assert.equal(await buttons.count(),2);assert.ok(await buttons.first().evaluate(node=>node===node.parentElement.firstElementChild));
    assert.equal(await buttons.last().evaluate(node=>node===node.parentElement.lastElementChild),true);
    const identical=await buttons.evaluateAll(nodes=>{
     const properties=['height','width','backgroundColor','color','borderRadius','fontSize','fontWeight','padding','border','minHeight'];
     return {html:nodes[0].innerHTML===nodes[1].innerHTML,styles:properties.every(key=>getComputedStyle(nodes[0])[key]===getComputedStyle(nodes[1])[key]),disabled:nodes[0].disabled===nodes[1].disabled,noDuplicateIds:nodes[0].querySelectorAll('[id]').length===0&&!nodes[0].id};
    });assert.ok(Object.values(identical).every(Boolean),JSON.stringify(identical));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(target==='top'){await task.screenshot({path:path.join(output,'buttons-'+width+'.png')});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,'output-'+width+'.png'),fullPage:true});}
    await page.evaluate(()=>{window.__outputWrites=0;window.__outputNativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cognivex-pocket-state')__outputWrites++;return __outputNativeSet.call(this,key,value);};});
    if(target==='top')await buttons.first().evaluate(node=>{node.click();node.click();});else await buttons.last().click();
    const result=await page.evaluate(()=>({step:PocketStorage.loadState().currentSession.currentStep,writes:__outputWrites}));
    assert.notEqual(result.step,'output');assert.equal(result.writes,1,'one original task transition and one state write');
    if(target==='top')topResult=result;else assert.deepEqual(result,topResult,'both controls execute the same original transition');
    await page.evaluate(()=>{Storage.prototype.setItem=__outputNativeSet;});
   }
   await review(page,'review');await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
   const before=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
   await page.locator('#learning-content [data-output-complete-copy]').click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before,'original cloud safety still blocks the new control');
   assert.deepEqual(app.metrics().errors,[]);results.push({width,identical:true,topWrites:1,bottomWrites:1,detachedDoubleClickIgnored:true,safetyBlocked:true});console.log('PASS OUTPUT top/bottom '+width);
  }finally{await app.browser.close();}
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});

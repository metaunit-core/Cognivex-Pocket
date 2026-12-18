'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/video-step1-folds-20261216');
(async()=>{
 fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page,view,open,snapshot}=app;
  try{
   await open('bottomUp');await view.locator('.question-teaching-navigation button').first().click();
   const cards=view.locator('.question-video-fusion > details'),guide=view.locator('.question-fusion-guide'),toggle=node=>node.locator(':scope > summary');
   assert.equal(await cards.count(),3);assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);assert.ok(await view.locator('section.question-gold').isVisible());assert.ok(await view.locator('.question-fusion-next').isEnabled());
   async function shot(name){if([402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,name+'-'+width+'.png'),fullPage:true});}}
   await shot('default');const before=await snapshot(),requests=app.metrics().requests;
   for(let index=0;index<3;index++){await toggle(cards.nth(index)).click();assert.ok(await cards.nth(index).evaluate(node=>node.open));await toggle(cards.nth(index)).click();}
   for(let index=0;index<3;index++)await toggle(cards.nth(index)).click();
   const original=await page.evaluate(()=>PocketReviewUI.firstStageSteps()[1].querySelector('.video-step-body').textContent);assert.equal(await guide.locator('.video-step-body').textContent(),original);
   assert.equal(await view.locator('.question-video-key-mark').textContent(),'③ 只做关键标记，不做笔记');assert.equal(await view.locator('.question-video-key-mark + p').textContent(),'重点笔记后面会手写思考过程。');assert.equal(await view.getByText('③ 针对性记录笔记',{exact:true}).count(),0);
   await toggle(guide).click();await toggle(cards.nth(1)).click();await toggle(cards.nth(1)).click();assert.ok(await guide.evaluate(node=>node.open));
   await open('bottomUp');await page.waitForTimeout(80);assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(node=>node.open)),[true,true,true]);assert.ok(await guide.evaluate(node=>node.open));
   const after=await snapshot();assert.deepEqual(after.storage,before.storage);assert.deepEqual(after.stats,before.stats);assert.equal(app.metrics().requests,requests);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await view.locator('.question-fusion-svg').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().width>160&&node.getBoundingClientRect().right<=innerWidth+1)));await shot('expanded');
   for(const mode of [null,'topDown','bottomUp']){await open(mode);assert.equal(await cards.count(),3);}
   await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));const cloudBefore=await snapshot(),requestCount=app.metrics().requests;for(let index=0;index<3;index++){await toggle(cards.nth(index)).click();await toggle(cards.nth(index)).click();}await page.waitForTimeout(80);const cloudAfter=await snapshot();assert.deepEqual(cloudAfter.storage,cloudBefore.storage);assert.deepEqual(cloudAfter.stats,cloudBefore.stats);assert.equal(app.metrics().requests,requestCount);assert.ok(await page.evaluate(()=>{try{PocketCloudSession.assertWrite('cognivex-pocket-state');return false;}catch(_){return true;}}));
   await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.reload({waitUntil:'networkidle'});await open('bottomUp');await toggle(cards.nth(0)).click();await view.locator('#video-current-question').fill('8');await view.locator('#video-current-question').press('Tab');await page.waitForTimeout(150);assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);
   await view.locator('.question-fusion-next').click();await view.locator('.question-teaching-failed > summary').click();await view.locator('.question-retry').click();assert.ok(await cards.nth(1).evaluate(node=>node.open));assert.ok(await guide.isVisible());
   await page.reload({waitUntil:'networkidle'});await open('bottomUp');assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);results.push({width,passed:true,extraCloudRequests:0});console.log('PASS '+width);
  }finally{await app.browser.close();}
 }
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});

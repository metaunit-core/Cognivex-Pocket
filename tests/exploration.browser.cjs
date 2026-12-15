'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/exploration-20261216');
(async()=>{fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page,view,open,snapshot}=app;
  try{
   for(const mode of [null,'bottomUp','topDown']){
    await page.reload({waitUntil:'networkidle'});await open(mode);await view.locator('.question-teaching-navigation button').first().click();const cards=view.locator('.question-video-fusion > details'),explore=cards.nth(1),toggle=explore.locator(':scope > summary');assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.open)),[false,false,false]);
    if(mode===null&&[402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,'default-'+width+'.png'),fullPage:true});}
    const before=await snapshot(),count=app.metrics().requests;await toggle.click();assert.deepEqual(await explore.locator(':scope > h4').allTextContents(),['知识点','批量做题']);assert.deepEqual(await explore.locator(':scope > p').allTextContents(),['自主理解并复述。','尝试独立做这一部分视频进度条的所有题目。']);assert.deepEqual(await explore.locator('aside span').allTextContents(),['将不懂的地方记录在讲义上。','卡住的地方，在题目旁边记录精准提问。']);assert.equal(await explore.locator('details,button,input,.question-fusion-choices,.question-fusion-guide').count(),0);assert.equal(await view.getByText('标注问题与精准提问指南',{exact:true}).count(),0);
    assert.deepEqual(await explore.locator('aside').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor)),['rgb(32, 43, 58)','rgb(53, 32, 37)']);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual((await snapshot()).storage,before.storage);assert.deepEqual((await snapshot()).stats,before.stats);assert.equal(app.metrics().requests,count);
    if(mode===null&&[402,768,1280].includes(width)){await explore.evaluate(n=>scrollTo(0,n.getBoundingClientRect().top+scrollY-110));await explore.screenshot({path:path.join(output,'exploration-'+width+'.png')});}
    await open(mode);await page.waitForTimeout(60);assert.ok(await explore.evaluate(n=>n.open));await cards.nth(0).locator('summary').click();await cards.nth(2).locator('summary').click();assert.equal(await view.locator('.question-fusion-svg').count(),2);assert.equal(await view.locator('.question-boundary-deep p').count(),2);assert.equal(await view.locator('.question-boundary-study > h3').textContent(),'04单题深度突破');
    await view.locator('.question-fusion-next').click();await view.locator('.question-teaching-failed > summary').click();await view.locator('.question-retry').click();assert.ok(await explore.evaluate(n=>n.open));assert.ok(await explore.evaluate(n=>n.getBoundingClientRect().top<innerHeight));await view.locator('.question-fusion-next').click();
   }
   await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));await page.evaluate(()=>PocketVideoLearningUI.open({view:'question'}));
   await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.reload({waitUntil:'networkidle'});await open('bottomUp');await view.locator('.question-teaching-navigation button').first().click();
   const explore=view.locator('.question-video-fusion > details').nth(1);await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));const saved=await snapshot(),count=app.metrics().requests;await explore.locator(':scope > summary').click();await explore.locator('aside span').first().click();await page.waitForTimeout(80);assert.deepEqual((await snapshot()).storage,saved.storage);assert.deepEqual((await snapshot()).stats,saved.stats);assert.equal(app.metrics().requests,count);assert.ok(await page.evaluate(()=>{try{PocketCloudSession.assertWrite('cognivex-pocket-state');return false;}catch(_){return true;}}));
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);results.push({width,modes:3,passed:true,extraRequests:0});console.log('PASS '+width);
  }finally{await app.browser.close();}
 }fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});

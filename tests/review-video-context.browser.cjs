'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs'),{review}=require('./knowledge-guides.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/review-video-context');
const expectedQuestion='请沿着我目前的思路，引导我独立完成这道题。\n\n每次只解决我当前卡住的一步，讲清楚为什么这样做、怎么想到的，然后停下来，让我自己动手继续做，等待我反馈后再继续。\n\n如果我再次卡住，就继续解决下一处卡点。\n\n如果我的思路能够推进，优先保留我的思路；如果存在错误，就进行最小程度的修正。\n\n不要提前展示后续步骤或完整答案，也不要替我完成本来能够独立完成的思考。\n\n每次讲解前先自行核验，确保准确、简单、易懂。';
(async()=>{fs.mkdirSync(output,{recursive:true});
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.locator('#home-video-shortcut').click();
   const hub=page.locator('#knowledge-video-hub'),modes=page.locator('#video-learning-modes'),video=page.locator('#video-learning-system');
   const original=await hub.innerHTML();if([402,768,1280].includes(width))await page.screenshot({path:path.join(output,`home-hub-${width}.png`),fullPage:true});await hub.locator('.practice-back').click();
   for(const role of ['review','relearning']){
    await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.reload({waitUntil:'networkidle'});await page.evaluate(()=>{const state=PocketStorage.loadState();state.videoLearning.guidance.learningMode='topDown';PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});});await review(page,role);
    const source=page.locator(role==='review'?'#learning-content':'#relearning'),entry=source.locator('.output-entry').filter({hasText:'视频辅助学习'});
    await entry.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
    await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));await page.waitForTimeout(100);
    const before=await app.snapshot(),requests=app.metrics().requests;let illustrations=0;
    const countIllustration=request=>{if(new URL(request.url()).pathname.endsWith('/assets/boundary-learning-model.png'))illustrations++;};page.on('request',countIllustration);
    await page.evaluate(()=>{window.__reviewWrites=[];window.__reviewSet=Storage.prototype.setItem;window.__reviewRemove=Storage.prototype.removeItem;Storage.prototype.setItem=function(k,v){__reviewWrites.push('set:'+k);return __reviewSet.call(this,k,v);};Storage.prototype.removeItem=function(k){__reviewWrites.push('remove:'+k);return __reviewRemove.call(this,k);};});
    await entry.click();await hub.waitFor({state:'visible'});assert.equal(await hub.innerHTML(),original,'same hub renderer and content');
    const shot=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if([402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,`${role}-${name}-${width}.png`),fullPage:true});}};
    await shot('hub');
    await hub.locator('.study-light-button').click();await page.locator('#study-guide-light').waitFor({state:'visible'});await page.locator('#active-recall-back').click();await hub.waitFor({state:'visible'});
    await hub.locator('.study-entry').first().click();const knowledge=page.locator('#knowledge-video-page');await knowledge.locator('[data-knowledge-fold="after"] > summary').click();await knowledge.locator('[data-knowledge-fold="test"] > summary').click();await knowledge.locator('.knowledge-question-copy button').click();await page.waitForFunction(()=>document.querySelector('.knowledge-question-copy button').textContent==='已复制');await knowledge.locator('.practice-back').click();
    await hub.locator('.study-entry').last().click();await modes.locator('.video-mode-shortcut').first().click();await modes.locator(':scope > button.video-path-card').first().click();await video.waitFor({state:'visible'});
    const quick=video.locator('.question-quick-nav button');assert.equal(await quick.count(),5);
    for(const [index,label] of [[1,'返回当前部分进度条逐题重做'],[3,'返回累积复习'],[4,'返回最终独立重做']]){
     await quick.nth(index).click();await quick.nth(2).click();await quick.nth(2).click();await video.getByRole('button',{name:label,exact:true}).click();assert.equal(await quick.nth(index).getAttribute('aria-current'),'step');
    }
    await quick.nth(2).click();const ai=video.locator('.ai-step-card');await ai.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});await ai.locator('button').click();await page.waitForFunction(()=>document.querySelector('#video-learning-system .ai-step-card button').textContent==='已复制');assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),expectedQuestion);await quick.nth(4).click();
    await video.getByRole('button',{name:'学习新视频和做题',exact:true}).click();assert.equal(await quick.first().getAttribute('aria-current'),'step');await shot('segmented');
    await video.locator('.practice-back').click();await modes.locator('.practice-back').click();await modes.locator('.video-mode-shortcut').last().click();
    await modes.locator('.video-path-stage').first().click();await video.waitFor({state:'visible'});await video.locator('.video-learning-step-actions > button').last().click();await video.locator('.video-learning-step-actions > button').last().click();await video.getByRole('button',{name:'进入分段推进',exact:true}).click();await video.locator('.question-quick-nav button').nth(3).click();await video.locator('.practice-back').click();assert.ok((await video.locator('h1').textContent()).includes('知识模块速通'));
    await video.locator('.practice-back').click();await modes.locator('.practice-back').click();await modes.locator('.practice-back').click();await hub.waitFor({state:'visible'});await hub.locator('.practice-back').click();assert.ok(await entry.isVisible());
    assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);await page.waitForTimeout(100);
    assert.deepEqual(await app.snapshot(),before,'all auxiliary navigation preserves storage, guidance, checkpoints and task');assert.equal(app.metrics().requests,requests+illustrations,'only the existing static illustration may load');page.off('request',countIllustration);assert.deepEqual(await page.evaluate(()=>__reviewWrites),[],'no actual storage writes');
    await page.evaluate(()=>{Storage.prototype.setItem=__reviewSet;Storage.prototype.removeItem=__reviewRemove;PocketEnvironment.setMode('local-only');});
    await entry.click();await hub.locator('.practice-back').click();assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);
    await page.locator('#pocket-home-button').click();await page.locator('#home-video-shortcut').click();await hub.locator('.study-entry').last().click();await modes.locator('.video-mode-shortcut').first().click();await modes.locator(':scope > button.video-path-card').first().click();assert.equal(await video.locator('.question-quick-nav button').nth(2).getAttribute('aria-current'),'step','formal position remains question 3');
    console.log(`PASS full review video ${role} ${width}`);
   }
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);
  }finally{await app.browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

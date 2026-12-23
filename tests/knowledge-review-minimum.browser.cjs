'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs'),{review}=require('./knowledge-guides.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/knowledge-review-minimum');
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   for(const role of ['review','relearning']){
    await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.reload({waitUntil:'networkidle'});await review(page,role);
    const source=page.locator(role==='review'?'#learning-content':'#relearning'),basic=source.locator('.output-basic-review');
    await basic.locator('.knowledge-basic-entries .study-entry').first().click();
    const root=basic.locator('.knowledge-review-page'),part=key=>root.locator(`[data-knowledge-fold="${key}"]`),toggle=key=>part(key).locator(':scope > summary').click();
    const primary=['dictation','test','recite','copy','reflection'];
    assert.equal(await root.locator(':scope > .study-subtitle').textContent(),'独立输出 · 按需补强 · 心得迭代');
    assert.deepEqual(await root.locator('.knowledge-minimum-label').allTextContents(),['最低达标 01','最低达标 02']);
    for(const key of primary)assert.equal(await part(key).evaluate(n=>n.open),false);
    assert.equal(await root.locator('.knowledge-first').count(),1);assert.equal(await root.locator('.knowledge-results,.knowledge-final').count(),0);
    assert.deepEqual(await root.locator('[data-knowledge-template]').evaluateAll(nodes=>nodes.map(n=>n.dataset.knowledgeTemplate)),['check','recite','dictation','insight']);
    assert.deepEqual(await root.locator('.knowledge-minimum-requirement').allTextContents(),['能够脱离资料，独立讲解及默写完整的知识点内容与理解过程。','能够独立正确完成针对该知识点的检测题目。']);
    const inspect=async()=>{assert.ok(await root.locator('.knowledge-minimum-requirement').evaluateAll(nodes=>nodes.every(n=>n.getClientRects().length>0&&getComputedStyle(n).color==='rgb(232, 191, 98)')));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));};
    const shot=async name=>{await inspect();if([402,768,1280].includes(width)){await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0);});await page.screenshot({path:path.join(output,`${role}-${name}-${width}.png`),fullPage:true});}};
    await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
    const snapshot=()=>page.evaluate(()=>({storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),nav:PocketNavigation.current(),stats:{...__essayStats}}));
    const before=await snapshot(),requests=app.metrics().requests;
    await shot('collapsed');await toggle('dictation');await shot('output');
    const outputText=await part('dictation').textContent();
    for(const text of ['回忆手写思考过程','回忆重点与难点','能够回忆起知识点的重点、难点，以及自己曾经遇到的理解障碍和突破过程。','对于原本只有一句话心得、没有手写思考过程的简单知识点','不额外要求补写小论文。','一边讲解，一边默写'])assert.ok(outputText.includes(text),text);
    const issues=await root.locator('.knowledge-review-issues > .study-card').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {w:r.width,h:r.height,y:r.y};}));assert.equal(issues[0].y,issues[1].y);assert.equal(issues[0].h,issues[1].h);assert.ok(Math.abs(issues[0].w-issues[1].w)<1);
    await toggle('dictation');await toggle('test');await shot('test');
    const question=part('test').locator('[data-knowledge-template="check"]');assert.equal(await question.locator('pre,details').count(),0);assert.equal(await question.locator('button').textContent(),'AI 出题');
    await toggle('test');await toggle('recite');await toggle('copy');await shot('reinforcement');await toggle('recite');await toggle('copy');
    await toggle('reflection');await toggle('organize');await toggle('improve');await shot('reflection');
    for(const key of ['dictation','test','recite','copy'])await toggle(key);
    for(const key of primary)assert.equal(await part(key).evaluate(n=>n.open),true);await inspect();
    for(const key of ['check','recite','dictation','insight']){
     const template=root.locator(`[data-knowledge-template="${key}"]`);await template.locator('.question-essay-copy').click();
     await page.waitForFunction(key=>document.querySelector(`.knowledge-review-page [data-knowledge-template="${key}"] button`).textContent==='已复制',key);
     assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),await page.evaluate(key=>PocketKnowledgeGuideText[key],key));
    }
    for(const key of ['organize','improve',...primary])await toggle(key);
    await page.waitForTimeout(100);assert.deepEqual(await snapshot(),before,'guide actions must preserve task, checkpoint, storage and session checks');assert.equal(app.metrics().requests,requests);
    await root.locator(':scope > .knowledge-basic-back').click();await basic.locator('.knowledge-basic-entries .study-entry').last().click();assert.ok(await basic.locator('.basic-review-help').isVisible());
    assert.ok(await source.locator('.output-task-complete').evaluateAll(nodes=>nodes.length>0&&nodes.every(n=>!n.disabled)));
    console.log(`PASS review minimum ${role} ${width}`);
   }
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);
  }finally{await app.browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

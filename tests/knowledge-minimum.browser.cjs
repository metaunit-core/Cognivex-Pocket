'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/knowledge-minimum');
const expectedQuestion='这是我刚刚通过视频学习的知识点。\n\n请从最基础的定义、公式或原理出发，按照人的自然理解顺序，用简单、直观、口语化的方式帮我彻底理解这个知识点。\n\n重点解释：\n\n1. 这个知识点是什么？\n2. 为了解决什么问题，才提出了这个知识点？\n3. 这个知识点有什么用？在什么情况下应该想到并使用它？\n4. 应该如何通过理解进行记忆，让我能够脱离资料独立回忆这个知识点？\n5、知识点要解决什么问题，回头再回忆知识点具体内容\n\n如果涉及公式，请帮助我理解公式的推导逻辑、成立条件及适用范围。\n\n在讲解结束后，为了检测我是否真正掌握了这个知识点，请针对该知识点设计几道有代表性的题目，重点检测我对知识点的理解、记忆、辨析及实际运用能力，方便我知道知识点要解决什么问题，方便我回头再回忆知识点具体内容方式出题。\n（按照合适的理解顺序编写题目类型，比如：选择题、填空题、口述题等）\n\n题目数量根据知识点的复杂程度决定，不重复出题，不无必要地拓展其他知识点。\n\n先只给出题目，不提供答案、解析或解题提示，等我独立完成后，再逐题批改。\n\n如果我做错了，请定位我具体的知识漏洞，针对性地帮助我补强，并重新出题检测，直到我能够独立正确完成全部检测题目。\n\n请先自行核验知识点、推导、题目及答案的准确性，再进行回答。如果信息不足或存在不确定的地方，请如实说明，不要猜测或编造。';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketNavigation.hideTools();PocketStudyGuides.openVideo();});
   await page.locator('#knowledge-video-hub .study-entry').first().click();
   const root=page.locator('#knowledge-video-page'),after=root.locator('[data-knowledge-fold="after"]'),part=key=>root.locator(`[data-knowledge-fold="${key}"]`),toggle=key=>part(key).locator(':scope > summary').click();
   await toggle('after');
   assert.equal(await after.locator(':scope > summary small').textContent(),'自主输出 · 按需补强 · 最低达标');
   assert.deepEqual(await after.locator('[data-knowledge-fold]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.knowledgeFold,n.open])),[['explain',false],['test',false],['ask',false],['dialogue',false]]);
   assert.equal(await root.locator('.knowledge-first').count(),1);assert.equal(await after.locator('.knowledge-first').count(),1);
   assert.equal(await part('test').locator('.knowledge-results').count(),0);
   assert.deepEqual(await after.locator('.knowledge-minimum-requirement').allTextContents(),['能够独立边讲边写，完整复现老师的知识内容及讲解思路，无实质性错误及遗漏。','能够独立正确完成 AI 针对该知识点出的全部检测题目。']);
   const inspect=async()=>{assert.ok(await after.locator('.knowledge-minimum-requirement').evaluateAll(nodes=>nodes.every(n=>n.getClientRects().length>0)));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));};
   const shot=async name=>{await inspect();if([402,768,1280].includes(width)){await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0);});await page.screenshot({path:path.join(output,`${name}-${width}.png`),fullPage:true});}};
   await shot('collapsed');
   await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
   const before=await app.snapshot(),requests=app.metrics().requests;
   await toggle('explain');
   for(const value of ['看着空白讲义上的知识点，回忆老师在课上是怎么讲解的，模仿老师的思考及讲解过程。','不看老师的笔记','一边讲解，一边写笔记','可选择录音，记录自己的讲解过程','将自己边讲边写的笔记与老师的笔记进行对比。','理解及推导错误','知识及思考断点','先尝试独立输出，再对标老师，找到自己真正需要补强的地方。'])assert.ok((await part('explain').textContent()).includes(value));
   await shot('explain');await toggle('explain');await toggle('test');await shot('test');
   const copy=part('test').locator('.knowledge-question-copy button');await copy.click();await page.waitForFunction(()=>document.querySelector('.knowledge-question-copy button').textContent==='已复制');
   assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),expectedQuestion);
   await toggle('test');await toggle('ask');await toggle('dialogue');await shot('reinforcement');
   const understanding=part('ask').locator('[data-knowledge-template="understanding"]');await understanding.locator('.question-essay-copy').click();await page.waitForFunction(()=>document.querySelector('[data-knowledge-template="understanding"] button').textContent==='已复制');
   assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),await page.evaluate(()=>PocketKnowledgeGuideText.understanding));
   await toggle('explain');await toggle('test');assert.ok(await after.locator('[data-knowledge-fold]').evaluateAll(nodes=>nodes.every(n=>n.open)));await inspect();
   for(const key of ['explain','test','ask','dialogue'])await toggle(key);
   await page.waitForTimeout(100);assert.deepEqual(await app.snapshot(),before);assert.equal(app.metrics().requests,requests);
   await toggle('after');assert.equal(await after.locator('.knowledge-minimum-requirement').first().isVisible(),false);
   assert.equal(await part('reflection').locator(':scope > summary strong').textContent(),'04 学习心得总结');assert.equal(await root.locator('.knowledge-final').count(),1);
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);console.log('PASS knowledge minimum '+width);
  }finally{await app.browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

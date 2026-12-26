'use strict';
const {fixture}=require('./reflection-essay.browser.cjs'),fs=require('fs'),assert=require('assert/strict');
const expected={"a":"参考我发给你的知识点或题目。\n\n为了达到顶尖高手应该有的能力，假设我目前是小白，模仿我采用费曼教学法，去内化这个内容。\n\n如果最终我是内化成功的，我应该输出的一段费曼台词是什么？\n\n最终用一句话口语化总结理解。","b":"请以原有的费曼教学段落为基础，结合我新提出的问题、解决问题的过程以及我的理解心得，将这些内容自然融入原来的费曼教学段落。\n\n保留此前已经理解的有效内容，不遗漏之前解决的问题，返回完整版本，供我再次进行空白复述教学。\n\n最终用一句话口语化总结理解。","c":"请将我的 B 版理解压缩成几句话或一小段适合手写的思考过程。\n\n保留关键的理解逻辑、思考过程、突破口以及我自己的理解心得，不要因为压缩文字而省略关键的思维步骤。\n\n如果我在手写过程中提出新的问题，请结合新问题、解决过程及我的理解心得，在 B 版理解的基础上进一步补强，再重新压缩，返回完整的 C 版手写思考过程。\n\n最终用一句话口语化总结理解。","stage":"参考我的学习目标、当前基础、现有资料及整体备考时间段，从达到满分所需的能力反推不同学习阶段。\n\n请根据达到满分的过程所需能力，将整个时间段划分为不同的阶段。\n\n每个阶段的能力标准必须具体、口语化、可检验，不要抽象。\n\n明确到这个阶段结束时，我面对知识点、常见题、陌生题或考试应该能做到什么。\n\n不要制定每日强制任务，只提供阶段性的能力参考标准，让我对自己的学习方向和阶段水平心里有数。"};
const output='artifacts/fusion';fs.mkdirSync(output,{recursive:true});
(async()=>{for(const width of [320,375,390,402,430,768,1280]){
 const app=await fixture(width),{page}=app;try{
 page.setDefaultTimeout(10000);
 const shot=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);if([402,768,1280].includes(width))await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0);});if([402,768,1280].includes(width))await page.screenshot({path:output+'/'+name+'-'+width+'.png',fullPage:true});};
 const check=async(root,key)=>{const b=root.locator('[data-guide-prompt="'+key+'"] button');await b.click();assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),expected[key]);};
 await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
 await page.evaluate(()=>{PocketLearning.showHome();PocketEnvironment.setMode('cloud-sync');});
 const snap=()=>page.evaluate(()=>({store:JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),stats:{...__essayStats}}));
 await page.waitForTimeout(120);const before=await snap();const home=page.locator('#home-shortcuts'),strategy=home.locator('#home-strategy'),flow=home.locator('#home-flow');
 assert.equal(await home.locator('details[open]').count(),0);await shot('home');
 await strategy.locator('summary').first().click();for(const summary of await strategy.locator('.study-fold-body > details > summary').all())await summary.click();
 assert.equal(await strategy.locator('details[open]').count(),4);await shot('strategy');await check(strategy,'stage');
 await strategy.locator('summary').first().click();await flow.locator('summary').click();await shot('flow');
 const link=flow.locator('a');assert.equal(await link.getAttribute('href'),'https://www.bilibili.com/video/BV1xB4y1P7QJ/');assert.equal(await link.getAttribute('target'),'_blank');
 if(width===402){const [tab]=await Promise.all([page.context().waitForEvent('page'),link.click()]);await tab.close();await page.bringToFront();assert.ok(await flow.isVisible());}
 await flow.locator('summary').click();await page.waitForTimeout(150);assert.deepEqual(await snap(),before);
 await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await page.locator('#home-review-shortcut').click();assert.ok(await page.locator('#home-review-panel').isVisible());await page.locator('#home-review-shortcut').click();await app.open('bottomUp');
 const q=app.view;await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));const saved=await snap();await shot('question');await q.locator('.guide-retelling > summary').click();await shot('ab');await q.locator('.guide-retelling .precise-follow-up').screenshot({path:output+'/follow-'+width+'.png'});await check(q,'a');await check(q,'b');await page.waitForTimeout(100);assert.deepEqual(await snap(),saved);await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
 await q.locator('.question-reflection-card > summary').click();for(const part of [app.thinking,app.parts.first()])if(!await part.evaluate(n=>n.open))await part.locator(':scope > summary').click();await shot('c');await check(q,'c');
 await page.evaluate(()=>{PocketNavigation.hideTools();PocketStudyGuides.openVideo();});await page.locator('#knowledge-video-hub .study-entry').first().click();
 const k=page.locator('#knowledge-video-page');for(const key of ['after','reflection','writing','imitation'])await k.locator('[data-knowledge-fold="'+key+'"] > summary').click();
 await k.locator('.knowledge-strengthen > details').last().locator(':scope > summary').click();await shot('knowledge');for(const key of ['a','b','c'])await check(k,key);
 assert.equal(app.metrics().external,width===402?1:0);assert.deepEqual(app.metrics().errors,[]);console.log('PASS ABC '+width);
 }finally{await app.browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs'),{review}=require('./knowledge-guides.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/copying-guidance-20261219');
const title='理解性抄写 · 模仿熟悉';
(async()=>{
  fs.mkdirSync(output,{recursive:true});const results=[];
  for(const width of [320,375,390,402,430,768,1280]){
    const app=await fixture(width),{page,view,open}=app;
    const foreign=[];page.on('request',request=>{const url=new URL(request.url());if(url.origin!=='https://metaunit-core.github.io')foreign.push(url.origin+url.pathname);});
    const snapshot=()=>page.evaluate(()=>({storage:Object.fromEntries(Object.keys(localStorage).sort().map(key=>{let value=localStorage.getItem(key);if(key==='pocket-last-view-v1'){const route=JSON.parse(value);delete route.scrollY;delete route.openDetails;value=JSON.stringify(route);}return [key,value];})),stats:{...__essayStats}}));
    const screenshot=async(name,root)=>{if([402,768,1280].includes(width)){await root.scrollIntoViewIfNeeded();await root.screenshot({path:path.join(output,name+'-'+width+'.png')});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,name+'-page-'+width+'.png'),fullPage:true});}};
    async function inspect(card,body,numbered=false){
      assert.equal(await card.count(),1);assert.ok(await card.isVisible());
      assert.equal(await card.locator(numbered?'strong':'h3').textContent(),title);
      assert.equal(await card.locator('p').textContent(),body);
      assert.equal(await card.locator('button,input,textarea,select,a,details').count(),0);
      assert.deepEqual(await card.evaluate(node=>{const style=getComputedStyle(node);return [style.backgroundColor,style.borderTopColor,getComputedStyle(node.querySelector('p')).color];}),['rgb(48, 39, 25)','rgb(184, 148, 72)','rgb(214, 194, 154)']);
      assert.equal(await card.locator(numbered?'strong':'h3').evaluate(node=>getComputedStyle(node).color),'rgb(232, 191, 98)');
      assert.ok(await card.evaluate(node=>node.scrollWidth<=node.clientWidth));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    try{
      await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketStudyGuides.openVideo();});
      await page.locator('#knowledge-video-hub .study-entry').first().click();
      const knowledge=page.locator('#knowledge-video-page'),after=knowledge.locator('[data-knowledge-fold="after"]'),copy=after.locator('.understanding-copy');
      assert.equal(await after.evaluate(node=>node.open),false);assert.equal(await copy.isVisible(),false);
      await page.waitForLoadState('networkidle');await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
      let before=await snapshot(),requests=app.metrics().requests;
      await after.locator(':scope > summary').click();
      await inspect(copy,'看完视频后，对照知识点内容，边理解、边抄写，熟悉知识点的定义、公式及推导过程。');
      assert.deepEqual(await after.locator(':scope > .study-fold-body > details').evaluateAll(nodes=>nodes.map(node=>[node.dataset.knowledgeFold,node.open])),[['ask',false],['dialogue',false],['test',false]]);
      assert.deepEqual(await copy.evaluate(node=>[node.previousElementSibling,node.nextElementSibling,node.nextElementSibling.nextElementSibling].map(item=>item?.className||null)),[null,'study-arrow','study-fold study-blue']);
      assert.equal(await knowledge.locator('.video-boundary-guide').count(),1);assert.equal(await knowledge.locator('.knowledge-first').count(),1);
      await screenshot('knowledge-after',after);
      await after.locator(':scope > summary').click();assert.equal(await copy.isVisible(),false);await after.locator(':scope > summary').click();
      await page.waitForTimeout(80);assert.deepEqual(await snapshot(),before);assert.equal(app.metrics().requests,requests);
      await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
      await open('bottomUp');await view.locator('.question-teaching-navigation button').first().click();
      const question=view.locator('.question-video-fusion'),questionCopy=question.locator(':scope > .understanding-copy');
      await inspect(questionCopy,'看完视频后，对照题目答案，边理解、边抄写，熟悉完整的解题思考过程。');
      assert.deepEqual(await question.locator(':scope > .question-fusion-card .question-number').allTextContents(),['01','02','03','04']);
      assert.deepEqual(await question.locator(':scope > details.question-fusion-card').evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);
      assert.equal(await questionCopy.evaluate(node=>node.previousElementSibling.className),'question-arrow');
      assert.equal(await questionCopy.evaluate(node=>node.previousElementSibling.previousElementSibling.querySelector('.question-number').textContent),'03');
      assert.equal(await questionCopy.evaluate(node=>node.nextElementSibling.className),'question-arrow');
      assert.ok(await questionCopy.evaluate(node=>node.nextElementSibling.nextElementSibling.classList.contains('question-boundary-selection')));
      assert.ok(await question.locator('.question-fusion-next').isEnabled());await screenshot('question-video',question);
      await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));before=await snapshot();requests=app.metrics().requests;
      await question.locator('.question-boundary-selection > summary').click();await question.locator('.question-boundary-selection > summary').click();
      await page.waitForTimeout(80);assert.deepEqual(await snapshot(),before);assert.equal(app.metrics().requests,requests);
      await page.evaluate(()=>PocketEnvironment.setMode('local-only'));await question.locator('.question-fusion-next').click();
      assert.equal(await view.locator('.question-teaching-navigation').isVisible(),true);
      await view.locator('.question-teaching-failed > summary').click();await view.locator('.question-retry').click();
      assert.equal(await question.locator('.question-fusion-card').nth(1).evaluate(node=>node.open),true);
      for(const role of ['review','relearning']){
        await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
        await page.reload({waitUntil:'networkidle'});await review(page,role);
        const source=page.locator(role==='review'?'#learning-content':'#relearning'),basic=source.locator('.output-basic-review');
        await basic.locator('.knowledge-basic-entries .study-entry').last().click();
        const help=basic.locator('.basic-review-help'),archive=help.locator('.basic-review-optional-archive');
        assert.equal(await help.locator(':scope > button').getAttribute('aria-expanded'),'false');assert.equal(await help.locator('.understanding-copy').isVisible(),false);
        await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));before=await snapshot();requests=app.metrics().requests;
        await help.locator(':scope > button').click();
        await inspect(help.locator('.understanding-copy'),'对照答案，边理解、边抄写，熟悉完整的解题思考过程。',true);
        assert.deepEqual(await help.locator(':scope > .basic-review-fold-body > .basic-review-timeline .basic-review-number').allTextContents(),['①','②','③','④']);
        assert.equal(await help.locator('.basic-review-loop h6').textContent(),'⑤ 循环补强');assert.equal(await help.locator('.basic-review-loop p').textContent(),'循环第 1—4 步，直到独立做对。');
        assert.equal(await archive.locator(':scope > button').getAttribute('aria-expanded'),'false');await archive.locator(':scope > button').click();
        assert.deepEqual(await archive.locator('.basic-review-number').allTextContents(),['⑥','⑦']);
        await help.locator(':scope > button').click();await help.locator(':scope > button').click();assert.equal(await archive.locator('.basic-review-fold-body').isVisible(),true);
        await screenshot(role+'-copying',help);await page.waitForTimeout(80);assert.deepEqual(await snapshot(),before);assert.equal(app.metrics().requests,requests);
        assert.ok(await source.locator('.output-task-complete').isEnabled());assert.equal(await basic.locator('.basic-review-insight').count(),1);
      }
      assert.equal(app.metrics().external,0,JSON.stringify(foreign));assert.deepEqual(app.metrics().errors,[]);results.push({width,passed:true,roles:['review','relearning'],readonlyExtraRequests:0});console.log('PASS copying guidance '+width);
    }catch(error){await page.screenshot({path:path.join(output,'failure-'+width+'.png'),fullPage:true});throw error;}finally{await app.browser.close();}
  }
  fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});

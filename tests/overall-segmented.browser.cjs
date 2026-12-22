'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/overall-segmented');
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  for(const width of [320,375,390,402,430,768,1280]){
    const app=await fixture(width),{page,view}=app;
    try{
      await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketNavigation.hideTools();PocketStudyGuides.openVideo();});
      await page.locator('#knowledge-video-hub .study-entry').last().click();
      const modes=page.locator('#video-learning-modes'),cards=modes.locator(':scope > button.video-path-card');
      const shot=async name=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if([402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,`${name}-${width}.png`),fullPage:true});}};
      assert.equal(await modes.locator('.video-note-test,.video-stage-instructions,.video-low-pressure,.video-use-guide,.video-path-auxiliary').count(),0);
      assert.deepEqual(await cards.last().locator('.video-path-heading strong,:scope > strong,.video-path-muted').allTextContents(),['整体推进模式','从整体到局部 · 快速学习','适用场景','已有一定知识基础，能够快速理解老师的讲解，适合先建立整体认识，适当拉倍速，再针对薄弱部分进行深入学习。']);
      await shot('selection');await cards.last().click();
      const stages=modes.locator('.video-path-stage');
      assert.equal(await stages.count(),2);assert.deepEqual(await stages.locator('.video-path-number').allTextContents(),['01','02']);
      assert.deepEqual(await stages.locator('.video-path-heading strong').allTextContents(),['知识模块速通','分段推进']);
      assert.ok(await stages.last().evaluate(n=>n.classList.contains('video-path-gold')));
      assert.ok((await modes.textContent()).includes('先建立整体认识，再通过分段推进深入学习。'));await shot('stages');
      const state=()=>page.evaluate(()=>PocketStorage.loadState());
      const before=await state();await stages.last().click();await view.waitFor({state:'visible'});
      assert.deepEqual(await state(),before,'entry must not change saved progress, task or materials');
      const quick=view.locator('.question-quick-nav button');assert.equal(await quick.count(),5);
      const check=async index=>{assert.equal(await quick.nth(index).getAttribute('aria-current'),'step');assert.equal(await view.locator('.question-quick-nav .is-current').count(),1);};
      // The fixture starts at an existing saved teaching position, not at a reset step.
      await check(2);await shot('segmented-entry');await quick.nth(0).click();await check(0);await shot('segmented');
      for(const [source,label] of [[1,'返回当前部分进度条逐题重做'],[3,'返回累积复习'],[4,'返回最终独立重做']]){
        await quick.nth(source).click();await quick.nth(2).click();await quick.nth(2).click();await check(2);
        await view.getByRole('button',{name:label,exact:true}).click();await check(source);
      }
      await view.locator('.practice-back').click();await modes.waitFor({state:'visible'});assert.equal(await stages.count(),2);
      const after=await state();delete before.videoLearning;delete after.videoLearning;assert.deepEqual(after,before);
      await stages.first().click();assert.equal(await view.locator('h1').textContent(),'知识模块速通');
      await view.locator('.video-learning-step-actions > button').last().click();await view.locator('.video-learning-step-actions > button').last().click();
      await view.getByRole('button',{name:'进入分段推进',exact:true}).click();await check(4);await view.locator('.practice-back').click();await modes.waitFor({state:'visible'});
      // Old bookmarked routes still use their original modules and positions.
      await page.evaluate(()=>PocketVideoLearningUI.open({view:'continuous',learningMode:'topDown'}));assert.equal(await view.locator('h1').textContent(),'分段看＋独立重做');assert.equal(await view.locator('.question-quick-nav').count(),0);
      if(width===402){const old=await state();await page.evaluate(()=>PocketNavigation.updateScene());await page.reload({waitUntil:'networkidle'});await view.waitFor({state:'visible'});assert.equal(await view.locator('h1').textContent(),'分段看＋独立重做');assert.deepEqual(await state(),old);}
      await page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'topDown'}));assert.equal(await view.locator('.question-quick-nav').count(),0);assert.ok((await view.locator('.question-final-heading > p').textContent()).includes('3/3'));
      await page.evaluate(()=>PocketVideoModes.open({view:'bottomUp'}));await modes.locator(':scope > button.video-path-card').filter({hasText:'分段推进'}).click();await view.locator('.practice-back').click();assert.ok(await modes.locator('h1').textContent()==='分段推进');
      await page.evaluate(()=>PocketVideoModes.open({view:'topDown'}));await stages.last().click();await quick.nth(4).click();const preGrouping=await state();await view.getByRole('button',{name:'进入新增资料分组',exact:true}).click();assert.ok(await page.locator('#home-grouping-panel').isVisible());assert.deepEqual(await state(),preGrouping);
      assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);
      console.log('PASS overall segmented '+width);
    }finally{await app.browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

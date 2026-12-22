'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/video-mode-basis');
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  for(const width of [320,375,390,402,430,768,1280]){
    const app=await fixture(width),{page}=app;
    try{
      await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketNavigation.hideTools();PocketStudyGuides.openVideo();});
      await page.locator('#knowledge-video-hub .study-entry').last().click();
      const modes=page.locator('#video-learning-modes'),basis=modes.locator('.video-mode-basis'),cards=modes.locator(':scope > button.video-path-card');
      assert.equal(await basis.count(),1);
      assert.equal(await basis.locator('.video-path-heading').textContent(),'学习模式选择依据');
      assert.equal(await basis.locator('.video-mode-question').textContent(),'连续看课时，我能不能跟上老师的思路，并且记住前面讲过的内容？');
      assert.equal(await basis.locator('svg').count(),1);
      assert.equal(await basis.locator('button').count(),2);
      assert.deepEqual(await basis.locator('.video-mode-choice').allTextContents(),['不能↓分段推进','能↓整体推进']);
      assert.equal(await cards.first().locator('.video-path-muted').last().textContent(),'知识陌生、基础不熟练，连续看课难以充分消化，需要根据自身能力划分学习范围，逐步掌握、逐渐拓展。');
      assert.equal(await cards.last().locator('.video-path-muted').last().textContent(),'已有一定知识基础，能够快速理解老师的讲解，适合先建立整体认识，适当拉倍速，再针对薄弱部分进行深入学习。');
      assert.equal(await cards.last().locator('.video-path-muted strong').textContent(),'适当拉倍速');
      const layout=await basis.evaluate(n=>{const boxes=[...n.querySelectorAll('.video-mode-choice')].map(x=>{const r=x.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,color:getComputedStyle(x).color,background:getComputedStyle(x).backgroundColor};});return {boxes,next:n.nextElementSibling.querySelector('.video-path-heading strong').textContent,overflow:document.documentElement.scrollWidth>innerWidth};});
      assert.equal(layout.next,'分段推进');assert.equal(layout.overflow,false);
      assert.equal(layout.boxes[0].y,layout.boxes[1].y);assert.ok(Math.abs(layout.boxes[0].width-layout.boxes[1].width)<1);assert.equal(layout.boxes[0].height,layout.boxes[1].height);
      assert.deepEqual(layout.boxes.map(x=>[x.color,x.background]),[['rgb(232, 191, 98)','rgb(48, 39, 25)'],['rgb(157, 187, 232)','rgb(25, 37, 54)']]);
      const before=await app.snapshot(),requests=app.metrics().requests;
      await basis.locator('.video-mode-choice > strong').first().click();await basis.locator('.video-mode-choice > strong').last().click();
      assert.deepEqual(await app.snapshot(),before,'static guidance must not change storage, checkpoint captures or cloud checks');assert.equal(app.metrics().requests,requests);
      if([402,768,1280].includes(width)){await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0);});await page.screenshot({path:path.join(output,`selection-${width}.png`),fullPage:true});}
      const sizes=await basis.locator('button').evaluateAll(nodes=>nodes.map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,disabled:n.disabled})));
      assert.ok(Math.abs(sizes[0].w-sizes[1].w)<1);assert.equal(sizes[0].h,sizes[1].h);assert.ok(sizes.every(n=>!n.disabled));
      for(const mode of ['bottomUp','topDown']){
        const transitions=[];
        for(const shortcut of [false,true]){
          await page.evaluate(()=>{PocketVideoModes.open({view:'selection'});window.__modeCheckpoint=0;window.__modeRemember=0;const checkpoint=PocketNavigation.checkpoint,remember=PocketNavigation.remember;window.__modeOriginal={checkpoint,remember};PocketNavigation.checkpoint=(...args)=>{__modeCheckpoint++;return checkpoint(...args)};PocketNavigation.remember=(...args)=>{__modeRemember++;return remember(...args)};});
          await (shortcut?basis.locator('button'):cards).nth(mode==='bottomUp'?0:1).click();
          transitions.push(await page.evaluate(()=>({view:PocketNavigation.current().view,state:PocketStorage.loadState(),checkpoint:__modeCheckpoint,remember:__modeRemember})));
          await page.evaluate(()=>Object.assign(PocketNavigation,__modeOriginal));
          await modes.locator('.practice-back').click();assert.equal(await modes.locator('h1').textContent(),'做题学习');
        }
        assert.deepEqual(transitions[1],transitions[0],'shortcut must use exactly the same transition as the original entry');
      }
      await cards.first().click();assert.equal(await modes.locator('h1').textContent(),'分段推进');
      await page.evaluate(()=>PocketVideoModes.open({view:'selection'}));await cards.last().click();assert.equal(await modes.locator('h1').textContent(),'整体推进模式');assert.equal(await modes.locator('.video-path-stage').count(),2);
      assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);console.log('PASS mode basis '+width);
    }finally{await app.browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

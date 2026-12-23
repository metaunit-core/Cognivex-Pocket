'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/review-question-isolation');
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page}=app;
  try{
   for(const role of ['review','relearning']){
    await page.evaluate(role=>{
     PocketEnvironment.setMode('local-only');PocketNavigation.hideTools();
     const state=PocketStorage.loadState();
     state.videoLearning.guidance={intro:0,continuous:0,question:3,currentQuestion:7,questionStepVersion:5};
     if(role==='review'){
      const group=state.materials[0].groups[0];group.runs.push({mode:'review',videoSkipped:true,outputCompleted:false,startedAt:Date.now(),completedAt:null});
      state.currentSession={materialId:'m1',currentGroupIndex:0,currentRunIndex:group.runs.length-1,currentStep:'output',mode:'review',schedulerState:{phase:'review',newGroupIndex:0,reviewGroupIndex:0}};state.activeSessionType='learning';
      PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketLearning.resume();
     }else{
      PocketRelearning.start(state,['m2']);PocketStorage.saveState(state);
      PocketRelearning.attach({get:()=>PocketStorage.loadState(),save:change=>{const next=PocketStorage.loadState();change(next);PocketStorage.saveState(next);}});PocketRelearning.open();
     }
    },role);
    const source=page.locator(role==='review'?'#learning-content':'#relearning');
    const deep=source.locator('.output-deep-review');
    // Use the real assistance entry, opening its containing details if necessary.
    await source.locator('.output-entry').filter({hasText:'视频辅助学习'}).evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
    await source.locator('.output-entry').filter({hasText:'视频辅助学习'}).click();
    const hub=page.locator('#knowledge-video-hub'),assistance=page.locator('#video-learning-modes');
    await hub.locator('.study-entry').last().click();await assistance.locator('.video-mode-shortcut').first().click();
    const before=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
    const button=assistance.locator('.video-path-card').first();
    assert.equal(await button.evaluate(n=>n.outerHTML),await page.evaluate(()=>PocketVideoModes.questionButton().outerHTML));
    await button.click();
    const view=page.locator('#video-learning-system');
    for(let step=0;step<5;step++){
     assert.equal(await view.locator('.video-learning-operation > .video-learning-muted, .question-final-heading > .video-learning-muted').textContent(),'当前步骤 '+(step+1)+'/5');
     assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before,'formal guidance and review task unchanged');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
     if([402,768,1280].includes(width))await page.screenshot({path:path.join(output,role+'-'+width+'-step'+(step+1)+'.png'),fullPage:true});
     if(step===0)await view.locator('.question-fusion-next').click();
     if(step===1){await view.locator('.question-boundary-deep').evaluate(n=>n.open=true);await view.locator('.question-boundary-deep > button').click();
     }
     if(step===2)await view.locator('.question-current-mastered').click();
     if(step===3){
      await view.locator('.question-cumulative-teaching').click();assert.equal(await view.locator('.question-current-mastered').count(),0);
      await view.getByRole('button',{name:'返回累积复习',exact:true}).click();await view.locator('.question-cumulative-advance button').nth(1).click();
     }
     if(step===4){await view.locator('.question-next-study').click();await view.getByRole('button',{name:'返回最终独立重做',exact:true}).click();}
    }
    await view.locator('.question-new-video').click();
    assert.equal(await view.locator('.video-learning-operation > .video-learning-muted').textContent(),'当前步骤 1/5');
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before,'new video button preserves formal guidance and review task');
    await view.locator('.question-fusion-next').click();
    await view.locator('.question-boundary-deep').evaluate(n=>n.open=true);await view.locator('.question-boundary-deep > button').click();
    await view.locator('.question-current-mastered').click();await view.locator('.question-cumulative-advance button').nth(1).click();
    await view.locator('.question-next-study').click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before);
    await view.locator('.practice-back').click();await assistance.waitFor({state:'visible'});
    await assistance.locator('.practice-back').click();await assistance.locator('.practice-back').click();await hub.locator('.practice-back').click();
    await source.locator('.output-entry').filter({hasText:'视频辅助学习'}).click();await hub.locator('.study-entry').last().click();await assistance.locator('.video-mode-shortcut').first().click();
    await assistance.locator(':scope > button.video-path-card').first().click();
    assert.equal(await view.locator('.video-learning-operation > .video-learning-muted, .question-final-heading > .video-learning-muted').textContent(),'当前步骤 1/5');
    await view.locator('.question-fusion-next').click();
    await view.locator('.question-boundary-deep').evaluate(n=>n.open=true);await view.locator('.question-boundary-deep > button').click();
    await view.locator('.question-current-mastered').click();await view.locator('.question-cumulative-advance button').nth(1).click();
    await view.locator('.video-path-primary').click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before,'final-step grouping must not mutate review task');
    await page.reload({waitUntil:'networkidle'});
   }
   // Formal entry still persists its own original progress.
   await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'});});
   await page.locator('#video-learning-system .question-current-mastered').click();
   assert.equal(await page.evaluate(()=>PocketStorage.loadState().videoLearning.guidance.question),4);
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);
   console.log('PASS '+width+' review/relearning isolation, reset, back, final action and formal save');
  }finally{await app.browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

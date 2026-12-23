'use strict';
const assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs'),{review}=require('./knowledge-guides.browser.cjs');
(async()=>{for(const role of ['review','relearning']){
 const app=await fixture(402),{page}=app;
 try{
  await review(page,role);
  const source=page.locator(role==='review'?'#learning-content':'#relearning');
  const enter=async()=>{const entry=source.locator('.output-entry').filter({hasText:'视频辅助学习'});await entry.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});await entry.click();};
  const hub=page.locator('#knowledge-video-hub'),modes=page.locator('#video-learning-modes'),video=page.locator('#video-learning-system');
  const doing=()=>hub.locator('.study-entry').last().click();
  const bottom=async()=>{await doing();await modes.locator('.video-mode-shortcut').first().click();await modes.locator(':scope > button.video-path-card').first().click();};
  const saved=await page.evaluate(()=>PocketStorage.loadState());
  await enter();await bottom();await video.locator('.question-quick-nav button').nth(3).click();await video.locator('.question-quick-nav button').nth(2).click();
  await video.locator('.practice-back').click();await modes.locator(':scope > button.video-path-card').first().click();await video.getByRole('button',{name:'返回累积复习',exact:true}).click();assert.equal(await video.locator('.question-quick-nav button').nth(3).getAttribute('aria-current'),'step');
  // Exact registered nodes only; cloned controls cannot acquire a read-only exemption.
  assert.ok(await page.evaluate(()=>{const button=document.querySelector('#video-learning-system .question-quick-nav button'),clone=button.cloneNode(true);button.parentElement.append(clone);const denied=!PocketStudyGuides.isReadOnlyInteraction({type:'click',target:clone});clone.remove();return denied;}));
  await video.locator('.practice-back').click();
  // Existing optional continuous page and its original recall template.
  await modes.locator('.video-path-optional > button').first().click();await video.locator('.video-learning-step-actions > button').last().click();await video.getByRole('button',{name:'看题 · 口述解法',exact:false}).count();
  const templateEntry=video.locator('.video-recall-template-entry');await templateEntry.evaluate(n=>{const panel=n.closest('.video-segment-panel'),tabs=n.closest('.video-segment-detection').querySelectorAll('.video-segment-tabs button');const panels=[...n.closest('.video-segment-detection').querySelectorAll('.video-segment-panel')];tabs[panels.indexOf(panel)].click();});await templateEntry.click();await page.locator('#study-review-recall-template').waitFor({state:'visible'});await page.locator('#study-review-recall-template .practice-back').click();assert.ok(await video.isVisible());
  await video.locator('.practice-back').click();await modes.locator('.practice-back').click();await modes.locator('.practice-back').click();await hub.locator('.practice-back').click();
  assert.deepEqual(await page.evaluate(()=>PocketStorage.loadState()),saved);
  // Explicit home cleans the context; detached former controls cannot write afterward.
  await enter();await bottom();await page.evaluate(()=>window.__staleReviewButton=document.querySelector('#video-learning-system .question-quick-nav button'));
  await page.locator('#pocket-home-button').click();await page.waitForFunction(()=>!PocketStudyGuides.active());assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);await page.evaluate(()=>__staleReviewButton.click());assert.deepEqual(await page.evaluate(()=>PocketStorage.loadState()),saved);
  await page.locator('#home-video-shortcut').click();assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);await hub.locator('.practice-back').click();
  // Refresh restores only the original validated scene, never an auxiliary formal route.
  await review(page,role);await enter();await bottom();await page.reload({waitUntil:'networkidle'});assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);assert.equal(await hub.isVisible(),false);assert.equal(await page.evaluate(()=>PocketStorage.loadState().videoLearning.guidance.question),3);
  // A changed task invalidates the captured context without writing to the replacement task.
  await review(page,role);await enter();await bottom();await page.evaluate(()=>{window.__invalidButton=document.querySelector('#video-learning-system .question-quick-nav button');const state=PocketStorage.loadState();state.videoLearning.guidance.currentQuestion=19;PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});});
  const changed=await page.evaluate(()=>PocketStorage.loadState());await page.evaluate(()=>__invalidButton.click());assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);assert.deepEqual(await page.evaluate(()=>PocketStorage.loadState()),changed);
  await review(page,role);await enter();const beforeExit=await page.evaluate(()=>PocketStorage.loadState());await page.locator('#pocket-exit-button').click();await page.getByText('已安全退出',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>PocketStudyGuides.reviewContext()),null);assert.deepEqual(await page.evaluate(()=>PocketStorage.loadState()),beforeExit);
  assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);console.log('PASS auxiliary lifecycle '+role);
 }finally{await app.browser.close();}
}})().catch(error=>{console.error(error);process.exitCode=1;});

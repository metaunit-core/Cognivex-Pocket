'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture,promptSha,digest}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/question-four-phases-20261220');
async function run(){
 fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page,view}=app;
  try{
   await page.evaluate(()=>{PocketEnvironment.setMode('local-only');const state=PocketStorage.loadState();PocketVideoLearning.saveProgress(state,'question','step',0);PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketVideoModes.open({view:'selection'});});
   const modeEntry=page.locator('#video-learning-modes > button.video-path-card').filter({hasText:'分段推进'});
   assert.ok((await modeEntry.textContent()).includes('自适应分段 · 累积复习 · 整体达标'));await modeEntry.click();
   await page.locator('#video-learning-modes > button.video-path-card').filter({hasText:'分段推进'}).click();
   const heading=view.locator('.video-learning-operation > h2,.question-final-heading > h2'),actions=view.locator('.video-learning-step-actions');
   const shot=async name=>{if([402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,name+'-'+width+'.png'),fullPage:true});}};
   const inspect=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await view.evaluate(node=>node.scrollWidth<=node.clientWidth));};
   assert.equal(await heading.textContent(),'第1步　视频学习');assert.equal(await view.locator('.question-boundary-selection').count(),0);
   assert.equal(await view.locator('.question-video-fusion > details').count(),3);assert.deepEqual(await view.locator('.question-video-fusion > details').evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);
   assert.equal(await view.locator('.understanding-copy > p').first().textContent(),'看完视频后，对照题目答案，边理解、边抄写，熟悉完整的解题思考过程。');
   await shot('stage1');await inspect();
   const divide=view.locator('.question-video-fusion > details').first();await divide.locator('summary').click();
   assert.deepEqual(await divide.locator('.question-segment').evaluateAll(nodes=>nodes.map(n=>Number(n.style.flexGrow))),[12,18,15,25,30]);
   assert.equal(await divide.locator('.question-segment-scope').textContent(),'当前划定的部分');
   assert.ok(await divide.locator('.question-segment-scope').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>parseFloat(getComputedStyle(n.previousElementSibling).fontSize)));
   assert.equal(await divide.locator('.study-gold-text').first().evaluate(n=>getComputedStyle(n).color),'rgb(232, 191, 98)');
   await shot('stage1-range');await inspect();await divide.locator('summary').click();
   await view.locator('.question-fusion-next').click();
   assert.equal(await heading.textContent(),'第2步　当前部分进度条逐题重做');assert.equal(await view.locator('.question-boundary-selection').count(),0);
   const folds=view.locator('.question-redo-body > details');assert.equal(await folds.count(),3);assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.open)),[false,false,false]);
   assert.equal(await page.evaluate(()=>PocketStorage.loadState().videoLearning.guidance.question),0,'new phase does not renumber the stable learning position');
   assert.equal(await page.evaluate(()=>PocketNavigation.current().stage),'question-redo');
   const scene=await page.evaluate(()=>PocketLearningContinuation.localScene(PocketNavigation.current(),PocketStorage.loadState()));assert.equal(scene.view.stage,'question-redo');assert.equal(scene.anchor.position,0);
   await shot('stage2-default');
   await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
   const foldSnapshot=()=>page.evaluate(()=>({storage:JSON.stringify(Object.keys(localStorage).sort().map(key=>{let value=localStorage.getItem(key);if(key==='pocket-last-view-v1'){const route=JSON.parse(value);delete route.scrollY;delete route.openDetails;value=JSON.stringify(route);}return [key,value];})),stats:{...__essayStats}}));
   const beforeFolds=await foldSnapshot(),foldRequests=app.metrics().requests;
   for(const fold of await folds.all())await fold.locator(':scope > summary').click();
   assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.open)),[true,true,true]);
   const afterFolds=await foldSnapshot();
   if(afterFolds.storage!==beforeFolds.storage){const before=Object.fromEntries(JSON.parse(beforeFolds.storage)),after=Object.fromEntries(JSON.parse(afterFolds.storage));fs.writeFileSync(path.join(output,'fold-storage-'+width+'.json'),JSON.stringify(Object.keys(after).filter(key=>after[key]!==before[key]).map(key=>({key,before:before[key],after:after[key]})),null,2));}
   assert.deepEqual(afterFolds,beforeFolds,'folds do not write or capture formal positions');assert.equal(app.metrics().requests,foldRequests);
   await view.locator('.question-boundary-deep > button').click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});assert.equal(await heading.textContent(),'第2步　当前部分进度条逐题重做');assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),JSON.parse(beforeFolds.storage).find(([key])=>key==='cognivex-pocket-state')[1]);
   await page.evaluate(()=>{document.getElementById('cloud-session-dialog').close();PocketEnvironment.setMode('local-only');});
   const note=view.locator('.question-redo-body .question-exploration-risk');assert.equal(await note.textContent(),'在原来答案讲义红笔标注重难点');assert.equal(await note.locator('button,input,a').count(),0);
   assert.ok(await note.evaluate(node=>node.nextElementSibling.tagName==='HR'));await shot('stage2-expanded');await inspect();
   await actions.getByRole('button',{name:'返回视频学习',exact:true}).click();assert.equal(await heading.textContent(),'第1步　视频学习');
   await view.locator('.question-fusion-next').click();assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.open)),[true,true,true]);
   await view.locator('.question-boundary-deep > button').click();assert.equal(await heading.textContent(),'第3步　教学法＋复盘');
   assert.equal(await page.evaluate(()=>PocketStorage.loadState().videoLearning.guidance.question),3);
   await shot('stage3-default');await inspect();
   const teachingHTML=await view.locator('.question-teaching-review').evaluate(node=>{const clone=node.cloneNode(true);clone.querySelectorAll('*').forEach(item=>{item.removeAttribute('id');item.removeAttribute('aria-controls');});return clone.innerHTML;});
   await actions.getByRole('button',{name:'返回当前部分进度条逐题重做',exact:true}).click();assert.equal(await heading.textContent(),'第2步　当前部分进度条逐题重做');
   await view.locator('.question-boundary-deep > button').click();await actions.locator('.question-current-mastered').click();
   assert.equal(await heading.textContent(),'第4步　累积复习 · 继续推进');
   assert.equal(await page.evaluate(()=>PocketNavigation.current().stage),'question-cumulative');
   assert.equal(await page.evaluate(()=>PocketStorage.loadState().videoLearning.guidance.question),4);
   const cumulative=view.locator('.question-cumulative-body');
   assert.deepEqual(await cumulative.locator('details').evaluateAll(nodes=>nodes.map(n=>n.open)),[false,false]);
   assert.equal(await cumulative.locator('.question-cumulative-video').textContent(),'回看视频倍速播放，拉动进度条，只看有问题的地方。');
   assert.equal(await cumulative.locator('.question-cumulative-video button,video,iframe').count(),0);
   await shot('stage4-default');await inspect();
   await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));
   const beforeCumulative=await foldSnapshot(),cumulativeRequests=app.metrics().requests;
   for(const fold of await cumulative.locator('details').all())await fold.locator(':scope > summary').click();
   assert.deepEqual(await foldSnapshot(),beforeCumulative);assert.equal(app.metrics().requests,cumulativeRequests);
   assert.equal(await cumulative.locator('.question-segments').count(),5);
   await shot('stage4-expanded');await inspect();
   await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
   await cumulative.getByRole('button',{name:'进入教学法＋复盘',exact:true}).click();
   assert.equal(await actions.locator('.question-current-mastered').count(),0);
   await actions.getByRole('button',{name:'返回累积复习',exact:true}).click();assert.equal(await heading.textContent(),'第4步　累积复习 · 继续推进');
   await cumulative.getByRole('button',{name:'还有未学内容 学习下一部分视频',exact:true}).click();assert.equal(await heading.textContent(),'第1步　视频学习');
   assert.equal(await view.locator('.question-video-fusion .ai-step-card').count(),0);
   await view.locator('.question-fusion-card').nth(2).evaluate(node=>node.open=true);await shot('stage1-without-ai');
   await view.locator('.question-fusion-next').click();await actions.locator('.question-current-mastered').click();
   await cumulative.getByRole('button',{name:'全部学习完成 进入最终独立重做',exact:true}).click();
   assert.equal(await heading.textContent(),'第5步　从头到尾独立重做');assert.equal(await actions.count(),0);
   assert.equal(await page.evaluate(()=>PocketNavigation.current().stage),undefined);
   const outcomes=view.locator('.question-four-final .question-fusion-choices > section');assert.equal(await outcomes.count(),2);
   assert.deepEqual(await outcomes.nth(0).locator('button').allTextContents(),['返回单题突破']);
   assert.deepEqual(await outcomes.nth(1).locator('button').allTextContents(),['学习新视频和做题','进入新增资料分组']);
   assert.equal(await outcomes.locator('button:disabled').count(),0);
   const colors=await outcomes.evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundColor));assert.deepEqual(colors,['rgb(53, 32, 37)','rgb(28, 48, 40)']);
   const widths=await outcomes.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().width));assert.ok(Math.abs(widths[0]-widths[1])<1);
   const quick=view.locator('.question-quick-nav');assert.equal(await quick.locator('button').count(),5);
   assert.deepEqual(await quick.locator('button').allTextContents(),['01看课','02重做','03复盘','04推进','05收尾']);
   assert.deepEqual(await quick.locator('button').evaluateAll(nodes=>nodes.map(node=>node.classList.contains('is-current'))),[false,false,false,false,true]);
   assert.equal(await quick.evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),5);
   const navSizes=await quick.locator('button').evaluateAll(nodes=>nodes.map(node=>{const box=node.getBoundingClientRect();return [box.width,box.height];}));assert.ok(navSizes.every(size=>Math.abs(size[0]-navSizes[0][0])<0.1&&size[1]===navSizes[0][1]));
   await shot('stage5');await inspect();
   await view.locator('.question-next-study').click();assert.equal(await heading.textContent(),'第3步　教学法＋复盘');
   assert.equal(await actions.locator('.question-current-mastered').count(),0);
   await view.locator('.question-failure-toggle').click();assert.equal(await view.locator('.question-retry').count(),0);assert.ok(!(await view.textContent()).includes('小问题直接在当前步骤解决，必要时返回标注问题。'));
   await actions.getByRole('button',{name:'返回最终独立重做',exact:true}).click();assert.equal(await heading.textContent(),'第5步　从头到尾独立重做');
   // Top step controls use the same source routing, without retaining other scenes.
   await view.locator('.video-question-progress button').nth(2).click();await actions.getByRole('button',{name:'返回最终独立重做',exact:true}).click();
   const beforeNew=await page.evaluate(()=>PocketStorage.loadState());await view.locator('.question-new-video').click();
   const afterNew=await page.evaluate(()=>PocketStorage.loadState());beforeNew.videoLearning.guidance.question=0;assert.deepEqual(afterNew,beforeNew);
   await view.locator('#question-exploration').click();assert.ok(await view.locator('#question-exploration').evaluate(node=>node.parentElement.open));
   await view.locator('.question-fusion-next').click();await page.evaluate(()=>PocketNavigation.updateScene());await page.reload({waitUntil:'networkidle'});
   await page.waitForFunction(()=>document.querySelector('#video-learning-system:not([hidden]) .question-redo-body'));assert.equal(await heading.textContent(),'第2步　当前部分进度条逐题重做');
   await actions.locator('.question-current-mastered').click();await page.evaluate(()=>PocketNavigation.updateScene());await page.reload({waitUntil:'networkidle'});
   await page.waitForFunction(()=>document.querySelector('#video-learning-system:not([hidden]) .question-cumulative-body'));assert.equal(await heading.textContent(),'第4步　累积复习 · 继续推进');
   assert.ok((await view.locator(':scope > h1').textContent()).startsWith('分段推进'));
   await view.locator('.question-cumulative-advance button').nth(1).click();await page.evaluate(()=>PocketNavigation.updateScene());await page.reload({waitUntil:'networkidle'});
   await page.waitForFunction(()=>document.querySelector('#video-learning-system:not([hidden]) .question-four-final'));assert.equal(await heading.textContent(),'第5步　从头到尾独立重做');
   await view.locator('.question-next-study').click();await page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));
   assert.equal(await actions.locator('.question-source-return').textContent(),'返回当前部分进度条逐题重做','reentry discards previous teaching source');
   for(const [position,title]of [[0,'第1步　视频学习'],[1,'第1步　视频学习'],[2,'第1步　视频学习'],[3,'第3步　教学法＋复盘'],[4,'第5步　从头到尾独立重做']]){
    await page.evaluate(position=>{const state=PocketStorage.loadState();state.videoLearning.guidance.question=position;PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'});},position);
    assert.equal(await heading.textContent(),title,'legacy internal position '+position);
   }
   await page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'topDown'}));assert.ok((await heading.textContent()).startsWith('第3步：'));assert.equal(await view.locator('.question-four-final').count(),0);
   await page.evaluate(()=>{const state=PocketStorage.loadState();PocketVideoLearning.saveProgress(state,'question','step',3);PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketVideoLearningUI.open({view:'question',learningMode:'topDown'});});
   const originalHTML=await view.locator('.question-teaching-review').evaluate(node=>{const clone=node.cloneNode(true);clone.querySelectorAll('*').forEach(item=>{item.removeAttribute('id');item.removeAttribute('aria-controls');});return clone.innerHTML;});assert.equal(originalHTML,teachingHTML,'teaching and reflection content retained exactly');
   await page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await actions.locator('.question-current-mastered').click();await view.locator('.question-cumulative-advance button').nth(1).click();
   await view.getByRole('button',{name:'进入新增资料分组',exact:true}).click();assert.equal(await page.evaluate(()=>PocketNavigation.current().page),'home');assert.ok(await page.locator('#home-grouping-panel').isVisible());
   assert.deepEqual(app.metrics().errors,[]);results.push({width,phases:5,stablePositions:[0,3,4],redoUsesExistingStage:true,teachingPreserved:true,passed:true});console.log('PASS five phases '+width);
  }catch(error){await page.screenshot({path:path.join(output,'failure-'+width+'.png'),fullPage:true});throw error;}finally{await app.browser.close();}
 }
 const templates=await fixture(402);try{
  const {page,view}=templates;
  await page.evaluate(()=>{PocketEnvironment.setMode('local-only');const state=PocketStorage.loadState();PocketVideoLearning.saveProgress(state,'question','step',3);PocketStorage.saveState(state);PocketSyncMemory.apply(state,{deferNavigation:true});PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'});});
  await view.locator('.question-reflection-card > summary').click();await view.locator('.question-thinking-process > summary').click();await view.locator('[data-essay-part="imitation"] > summary').click();
  await page.evaluate(async()=>{await PocketNavigation.updateScene();PocketEnvironment.setMode('cloud-sync');});
  const snapshot=()=>page.evaluate(()=>({core:localStorage.getItem('cognivex-pocket-state'),pending:localStorage.getItem(PocketLearningContinuation.KEY),control:localStorage.getItem(PocketLearningContinuation.CONTROL),scene:localStorage.getItem('pocket-local-scene-v1'),stats:{...__essayStats}}));
  const before=await snapshot(),requests=templates.metrics().requests;
  const cards=view.locator('[data-essay-part="imitation"] :not(.guide-writing-version *).question-essay-template');assert.equal(await cards.count(),2);
  for(let index=0;index<2;index++){
   const card=cards.nth(index),text=await card.locator('pre').textContent();
   if(index===0)assert.equal(digest(text),promptSha);else assert.equal(text,await page.evaluate(()=>PocketVideoLearningUI.localSentencePrompt));
   await card.locator('.question-essay-copy').click();await page.waitForFunction(index=>document.querySelectorAll('[data-essay-part="imitation"] :not(.guide-writing-version *).question-essay-copy')[index].textContent==='已复制',index);
   assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n'),text);
  }
  assert.deepEqual(await snapshot(),before);assert.equal(templates.metrics().requests,requests);assert.deepEqual(templates.metrics().errors,[]);console.log('PASS four-phase teaching: two original templates, clipboard and zero extra readonly writes/requests/captures');
 }finally{await templates.browser.close();}
 fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});

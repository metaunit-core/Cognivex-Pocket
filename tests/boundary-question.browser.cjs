'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
const output=path.resolve(__dirname,'../artifacts/boundary-final-20261216');
(async()=>{fs.mkdirSync(output,{recursive:true});const results=[];
 for(const width of [320,375,390,402,430,768,1280]){
  const app=await fixture(width),{page,view,open,snapshot}=app;
  try{
   for(const mode of [null,'bottomUp','topDown']){
    await open(mode);await view.locator('.question-teaching-navigation button').first().click();const body=view.locator('.question-video-fusion'),selection=body.locator('.question-boundary-selection'),study=body.locator('.question-boundary-study');
    assert.deepEqual(await body.locator(':scope > details').evaluateAll(nodes=>nodes.map(n=>n.open)),[false,false,false]);assert.equal(await selection.locator('button,a,details,input').count(),0);assert.deepEqual(await selection.locator('p').allTextContents(),['简单题： 自己可以快速做对。','难题： 题目、答案看不懂，视频讲解也听不懂。','边界题： 自己想不到，但看答案及视频后能理解。','重点题： 自己感到有收获和价值的题目。']);assert.equal(await selection.locator('.question-boundary-category').count(),2);assert.equal(await selection.locator('.question-boundary-deep hr').evaluate(n=>getComputedStyle(n).borderTopColor),'rgb(102, 85, 56)');assert.equal(await study.locator(':scope > h3').textContent(),'04单题深度突破');assert.equal(await study.locator('.question-fusion-next small').textContent(),'深挖边界题与重点题');assert.equal(await study.locator(':scope > p').count(),0);assert.ok(await study.locator('.question-fusion-next').isEnabled());
    assert.ok(await selection.evaluate(n=>n.previousElementSibling.classList.contains('question-arrow')&&n.previousElementSibling.previousElementSibling.tagName==='DETAILS'&&n.nextElementSibling.classList.contains('question-boundary-arrow')));
    assert.equal(await selection.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(33, 37, 47)');assert.equal(await study.evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(39, 35, 27)');
    assert.ok(await body.locator('.question-boundary-arrow').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).color==='rgb(232, 191, 98)')));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(mode===null&&[402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,'default-'+width+'.png'),fullPage:true});await selection.evaluate(n=>scrollTo(0,n.getBoundingClientRect().top+scrollY-110));await page.locator('.question-video-fusion').screenshot({path:path.join(output,'step1-'+width+'.png')});await study.screenshot({path:path.join(output,'study-'+width+'.png')});}
    const before=await snapshot(),requests=app.metrics().requests;await selection.locator('h4').first().click();await page.waitForTimeout(80);assert.deepEqual((await snapshot()).storage,before.storage);assert.deepEqual((await snapshot()).stats,before.stats);assert.equal(app.metrics().requests,requests);
    await study.locator('.question-fusion-next').click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 2/3');await view.locator('.question-success-next').click();assert.ok(await view.getByRole('button',{name:'学习下一道题',exact:true}).isEnabled());await view.locator('.question-final-navigation button').first().click();
   }
   assert.equal(app.metrics().external,0);assert.deepEqual(app.metrics().errors,[]);results.push({width,modes:3,passed:true,extraRequests:0});console.log('PASS '+width);
  }finally{await app.browser.close();}
 }fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});

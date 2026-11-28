'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),key='pocket-development-v1:cognivex-pocket-state',at=Date.now();
const baselineScripts=Object.fromEntries(['video-learning.js','video-learning-ui.js'].map(name=>[name,execFileSync('git',['show','HEAD:js/'+name],{cwd:root,encoding:'utf8'})]));
const server=http.createServer((request,response)=>{
  const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
  try{response.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'text/plain');response.end(fs.readFileSync(file));}catch(_){response.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    const origin=`http://127.0.0.1:${server.address().port}`;browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
    async function fixture(step,learningMode,baseline=false){
      const state=seed(2);require('./helpers/original-learning-fixture.cjs')(state,at);const group=state.materials[0].groups[0];group.runs.push({mode:'new',videoSkipped:true,outputCompleted:false,startedAt:at,completedAt:null});state.currentSession={materialId:'m1',currentGroupIndex:0,currentRunIndex:group.runs.length-1,currentStep:'output',mode:'new',schedulerState:{phase:'new',newGroupIndex:0,reviewGroupIndex:0}};
      state.videoLearning={version:1,records:[],guidance:{intro:1,continuous:3,question:step,currentQuestion:29,questionStepVersion:4,...(learningMode?{learningMode}:{})}};
      const context=await browser.newContext({viewport:{width:390,height:900}});await context.route('**/*',route=>{const url=route.request().url();if(!url.startsWith(origin+'/'))return route.abort();const name=url.split('/').pop();if(baseline&&baselineScripts[name])return route.fulfill({contentType:'text/javascript',body:baselineScripts[name]});return route.continue();});
      await context.addInitScript(({state,key,learningMode})=>{if(!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify(state));localStorage.setItem('pocket-development-v1:pocket-last-view-v1',JSON.stringify({page:'video-learning',view:'question',...(learningMode?{learningMode}:{})}));}},{state,key,learningMode});const page=await context.newPage();await page.goto(origin,{waitUntil:'networkidle'});return {context,page,state};
    }
    for(const learningMode of [undefined,'bottomUp','topDown'])for(let step=0;step<6;step++){
      const {context,page,state}=await fixture(step,learningMode),view=page.locator('#video-learning-system'),expected=[0,1,2,3,3,4][step];
      assert.equal(await view.locator('.video-learning-operation > p').textContent(),`当前步骤 ${expected+1}/5`);assert.equal(await view.locator('#video-current-question').inputValue(),'29');assert.equal(await view.locator('.video-question-progress > span').count(),5);
      assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),state,'restoring old position must not migrate eagerly');
      for(let repeat=0;repeat<2;repeat++){await page.reload({waitUntil:'networkidle'});assert.equal(await view.locator('.video-learning-operation > p').textContent(),`当前步骤 ${expected+1}/5`);}
      if([0,1,2,5].includes(step)){
        const old=await fixture(step,learningMode,true),oldView=old.page.locator('#video-learning-system');let oldBody=await oldView.locator('.video-learning-description').innerHTML();oldBody=oldBody.replace('按1-6步逐题突破','按1-4步逐题突破');assert.equal(await view.locator('.video-learning-description').innerHTML(),oldBody,'preserve original first 3 and final body');if(step===5)assert.equal(await view.locator('.video-module-handoff').evaluate(node=>{const copy=node.cloneNode(true);copy.querySelectorAll('.question-grouping-goal,.question-grouping-arrow').forEach(item=>item.remove());return copy.innerHTML;}),await oldView.locator('.video-module-handoff').innerHTML(),'preserve final grouping/optional handoff');await old.context.close();
      }
      if(expected===3){
        assert.equal(await view.locator('.question-advanced').getAttribute('open'),null);assert.equal(await view.locator('.question-teaching-review button').count(),2);
        await view.locator('.question-advanced > summary').click();
        assert.ok(await view.locator('.question-pair').evaluateAll(nodes=>nodes.every(node=>{const [left,right]=Array.from(node.children).map(item=>item.getBoundingClientRect());return left.top===right.top&&Math.abs(left.width-right.width)<1&&left.height===right.height;})));
        await view.locator('.question-advanced > summary').click();await view.getByRole('button',{name:'下一步 →',exact:true}).click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 5/5');await view.getByRole('button',{name:'上一步',exact:true}).click();assert.equal(await view.locator('.video-learning-operation > h2').textContent(),'第4步：教学法＋复盘');
        const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert.equal(saved.videoLearning.guidance.questionStepVersion,5);assert.equal(saved.videoLearning.guidance.currentQuestion,29);delete saved.videoLearning;const previous={...state};delete previous.videoLearning;assert.deepEqual(saved,previous);
      }
      await context.close();console.log(`PASS ${learningMode||'legacy/OUTPUT'} old step ${step+1} → ${expected+1}: reload, original bodies/handoff, unchanged task/question.`);
    }
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

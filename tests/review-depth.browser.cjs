'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),key='pocket-development-v1:cognivex-pocket-state',output=path.join(root,'artifacts/review-depth-20261209');
const server=http.createServer((request,response)=>{
 const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 try{response.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream');response.end(fs.readFileSync(file));}catch(_){response.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});fs.mkdirSync(output,{recursive:true});
  const origin='http://127.0.0.1:'+server.address().port,originalStyles=new Map();
  for(const width of process.argv[3]?[Number(process.argv[3])]:[320,390,768,1440])for(const role of process.argv[2]?['new',process.argv[2]]:['new','review','relearning','focus','daily','reverse']){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let external=0;
   await context.route('**/*',route=>{if(!route.request().url().startsWith(origin+'/')){external++;return route.abort();}return route.continue();});
   const initial=seed(2);require('./helpers/original-learning-fixture.cjs')(initial,Date.now());
   if(['new','review'].includes(role)){
    const group=initial.materials[0].groups[0];group.runs.push({mode:role,videoSkipped:true,outputCompleted:false,startedAt:Date.now(),completedAt:null});
    initial.currentSession={materialId:'m1',currentGroupIndex:0,currentRunIndex:group.runs.length-1,currentStep:'output',mode:role,schedulerState:{phase:role,newGroupIndex:0,reviewGroupIndex:0}};
    initial.activeSessionType='learning';
   }
   await context.addInitScript(({key,initial})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));},{key,initial});
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
   async function resume(){
    if(role==='relearning')await page.evaluate(()=>PocketRelearning.open());
    else if(role==='focus')await page.evaluate(()=>PocketFocusReviewUI.open({subject:'数学',focusGroup:PocketStorage.load().focusReview.groups[0].id}));
    else if(role==='daily')await page.evaluate(()=>PocketNavigation.resumeLearning({page:'daily-review'}));
    else await page.evaluate(()=>PocketLearning.resume());
   }
   if(role==='relearning')await page.evaluate(()=>{const current=PocketStorage.load();const next=PocketStorage.update(current,state=>PocketRelearning.start(state,['m1']));PocketSyncMemory.apply(next,{restoreView:false});});
   if(role==='focus')await page.evaluate(()=>{const current=PocketStorage.load();const next=PocketStorage.update(current,state=>{PocketFocusReview.add(state,'m1',0,'1');const id=PocketFocusReview.create(state,'数学',1,PocketFocusReview.available(state,'数学').map(question=>question.id));PocketFocusReview.start(state,id);});PocketSyncMemory.apply(next,{restoreView:false});});
   if(role==='daily'||role==='reverse')await page.evaluate(role=>{const current=PocketStorage.load();const next=PocketStorage.update(current,state=>role==='daily'?PocketDailyReverse.start(state):PocketMaterialReview.open(state));PocketSyncMemory.apply(next,{restoreView:false});},role);
   await resume();
   const source=page.locator(role==='relearning'?'#relearning':role==='focus'?'#focus-review':'#learning-content'),task=source.locator('.current-task');
   if(role==='new'){
    assert.equal(await task.locator('.output-basic-review,.output-deep-review').count(),0);
    assert.equal(await task.locator(':scope > .output-entries').count(),1);
    originalStyles.set(width,await task.locator(':scope > .output-entries > .output-entry').evaluateAll(nodes=>nodes.map(node=>{const style=getComputedStyle(node),title=getComputedStyle(node.querySelector('strong'));return {text:node.textContent,background:style.backgroundColor,border:style.borderColor,color:title.color};})));
    await context.close();continue;
   }
   const basic=task.locator('.output-basic-review'),deep=task.locator('.output-deep-review');
   assert.deepEqual(await basic.locator('h4,strong,p').allTextContents(),['基础复习','直接独立重做','做不出来 → 语音提问 AI → 再次独立重做，循环直到能够独立做对。','一句话心得','自己或 AI 简单总结一句心得，马上进入下一题。']);
   assert.equal(await deep.evaluate(node=>node.open),false);assert.equal(await deep.locator('.output-entries').isVisible(),false);
   assert.equal(await deep.locator('.output-deep-review-premise').textContent(),'当每次独立重做都能做对时，再按需选择深化操作。');
   const stable=()=>page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([key])=>!key.endsWith('pocket-last-view-v1')&&!key.endsWith('pocket-view-history-v1')).sort()));
   const before=await stable();await task.screenshot({path:path.join(output,role+'-collapsed-'+width+'.png')});
   await deep.locator('summary').click();assert.equal(await deep.evaluate(node=>node.open),true);
   assert.deepEqual(await deep.locator('.output-entry:visible > strong').allTextContents(),['视频辅助学习','训练内化','构建解题体系','自主刷题与实战']);
   assert.deepEqual(await deep.locator('.output-entry-emphasis').allTextContents(),['核心方法 · 必读','核心目标 · 必练']);
   assert.deepEqual(await deep.locator('.output-entry').evaluateAll(nodes=>nodes.map(node=>{const style=getComputedStyle(node),title=getComputedStyle(node.querySelector('strong'));return {text:node.textContent,background:style.backgroundColor,border:style.borderColor,color:title.color};})),originalStyles.get(width));
   await task.screenshot({path:path.join(output,role+'-expanded-'+width+'.png')});
   await deep.locator('summary').click();assert.equal(await stable(),before);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   for(const [name,target] of [['视频辅助学习','#output-video-assistance'],['构建解题体系','#summary-cards'],['自主刷题与实战','#independent-practice']]){
    await deep.locator('summary').click();await deep.getByRole('button',{name:new RegExp('^'+name)}).click();
    assert.equal(await page.locator(target).isVisible(),true);
    await page.reload({waitUntil:'networkidle'});await resume();assert.equal(await deep.evaluate(node=>node.open),false);
   }
   await deep.locator('summary').click();await deep.getByRole('button',{name:/^训练内化/}).click();
   assert.equal(await task.getByText('请选择本次输出内容',{exact:true}).isVisible(),true);
   const back=task.locator(':scope > .practice-back');
   assert.equal(await back.textContent(),'← 返回 OUTPUT');await back.click();assert.equal(await basic.isVisible(),true);
   assert.equal(await stable(),before);
   await page.reload({waitUntil:'networkidle'});await resume();assert.equal(await deep.evaluate(node=>node.open),false);
   const complete=task.locator('.output-task-complete');assert.equal(await complete.textContent(),'输出达标 → 下一步');await complete.click();
   const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   if(role==='relearning')assert.ok(saved.relearning.completedAt!==null);
   else if(role==='focus')assert.ok(saved.focusReview.groups[0].runs.at(-1).completedAt!==null);
   else if(role==='daily')assert.equal(saved.dailyReverseReview.round.tasks[0].run.outputCompleted,true);
   else if(role==='reverse')assert.ok(saved.materials.some(material=>material.groups.some(group=>group.runs.some(run=>run.mode==='material-review'&&run.outputCompleted))));
   else assert.equal(saved.currentSession.currentStep,'materialComplete');
   assert.deepEqual(errors,[]);assert.equal(external,0);await context.close();console.log('PASS '+role+' guidance, folds, unchanged storage, four functions, refresh, completion width '+width);
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/question-sources-20261207'),key='pocket-development-v1:cognivex-pocket-state';
const server=http.createServer((request,response)=>{
 const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 try{response.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream');response.end(fs.readFileSync(file));}catch(_){response.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});fs.mkdirSync(output,{recursive:true});
  const origin='http://127.0.0.1:'+server.address().port;
  for(const width of process.argv[2] ? [Number(process.argv[2])] : [320,390,768,1440]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let external=0;
   await context.route('**/*',route=>{if(!route.request().url().startsWith(origin+'/')){external++;return route.abort();}return route.continue();});
   const initial=seed(1),material=initial.materials[0],template=material.groups[0];
   material.groups=Array.from({length:4},(_,index)=>({...structuredClone(template),id:'original-'+index,start:index*3+1,end:index*3+3}));material.questionRange='1-12';material.groupSize=3;material.totalGroups=4;
   require('./helpers/original-learning-fixture.cjs')(initial,Date.now()-10000);
   initial.currentSession={materialId:'m1',currentGroupIndex:3,currentRunIndex:1,currentStep:'materialComplete',mode:'review',schedulerState:{phase:'complete',newGroupIndex:3,reviewGroupIndex:3}};initial.activeSessionType='learning';
   await context.addInitScript(({key,initial})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));},{key,initial});
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
   await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();await page.getByRole('button',{name:'查看「资料1」资料详情',exact:true}).click();await page.getByRole('button',{name:'更改资料',exact:true}).click();await page.getByRole('button',{name:'追加题目与分组',exact:true}).click();
   assert.equal(await page.locator('#append-source-choice').inputValue(),'existing');assert.equal(await page.locator('#append-source-title').isVisible(),false);
   assert.equal(await page.locator('.append-last-group-number').textContent(),`第${initial.materials[0].groups.length}组`);
   assert.equal(await page.locator('.append-last-group-range').textContent(),'题号10-12');
   assert.equal(await page.locator('.append-last-group-label').textContent(),'当前最后一组');
   assert.equal(await page.locator('.append-panel-title').evaluate(node=>getComputedStyle(node).color),'rgb(237, 195, 108)');
   assert.equal(await page.locator('.append-last-group').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(27, 38, 53)');
   const existingSource=page.getByRole('button',{name:'沿用原资料',exact:true}),newSource=page.getByRole('button',{name:'填写新资料名称',exact:true});
   assert.equal(await existingSource.getAttribute('aria-pressed'),'true');assert.equal(await newSource.getAttribute('aria-pressed'),'false');
   const beforeChoice=await page.evaluate(key=>localStorage.getItem(key),key);
   await newSource.click();assert.equal(await newSource.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#append-source-title').isVisible(),true);
   await page.locator('#append-source-title').fill('柜子里的函数专项题');await existingSource.click();await newSource.focus();await page.keyboard.press('Enter');
   assert.equal(await page.locator('#append-source-title').inputValue(),'柜子里的函数专项题');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),beforeChoice);
   await page.waitForFunction(()=>{
    const selected=getComputedStyle(document.querySelector('.append-source-option[aria-pressed="true"]')),other=getComputedStyle(document.querySelector('.append-source-option[aria-pressed="false"]'));
    return selected.backgroundColor==='rgb(48, 39, 25)' && selected.borderColor==='rgb(213, 174, 91)' && selected.color==='rgb(237, 195, 108)' && other.backgroundColor==='rgb(33, 37, 47)' && other.color==='rgb(185, 211, 245)';
   });
   const bounds=await page.locator('.append-source-option').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect(),s=getComputedStyle(node);return {x:r.x,y:r.y,width:r.width,height:r.height,background:s.backgroundColor,color:s.color,border:s.borderColor};}));
   assert.equal(bounds[0].y,bounds[1].y);assert.ok(Math.abs(bounds[0].width-bounds[1].width)<1);assert.equal(bounds[0].height,bounds[1].height);assert.ok(bounds[0].height>=44);
   assert.equal(bounds[1].background,'rgb(48, 39, 25)');assert.equal(bounds[1].border,'rgb(213, 174, 91)');assert.equal(bounds[1].color,'rgb(237, 195, 108)');
   assert.equal(bounds[0].background,'rgb(33, 37, 47)');assert.equal(bounds[0].color,'rgb(185, 211, 245)');
   assert.match(await page.locator('#training-external-information').textContent(),/提问AI我提的这个问题专业术语和搜索关键词是什么。通过小红书、微信公众号、搜索引擎等渠道寻找相关资料。/);
   assert.equal(await page.locator('#append-question-range').isVisible(),false);await page.locator('#append-group-size').fill('3');
   assert.equal(await page.getByRole('button',{name:'保存新增分组',exact:true}).isDisabled(),true);
   await page.locator('#append-original-range').fill('1-6');assert.equal(await page.getByRole('button',{name:'保存新增分组',exact:true}).isDisabled(),false);
   assert.match(await page.locator('#append-groups-panel').textContent(),/柜子里的函数专项题 · 题目：1-3/);
   await page.locator('#append-groups-panel').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.screenshot({path:path.join(output,'append-'+width+'.png'),fullPage:true});await page.getByRole('button',{name:'保存新增分组',exact:true}).click();
   assert.equal(await page.locator('#learning-content .material-title').textContent(),'柜子里的函数专项题');
   assert.equal(await page.locator('#learning-content .question-range').textContent(),'1-3');
   assert.equal(await page.locator('#learning-content .question-source-note').count(),0);
   await page.locator('#group-key-questions-panel > summary').click();
   const labels=await page.locator('#group-key-questions .focus-number-choice').allTextContents();
   assert.deepEqual(labels,['柜子里的函数专项题 · 第1题','柜子里的函数专项题 · 第2题','柜子里的函数专项题 · 第3题']);
   await page.locator('#group-key-questions-panel > summary').click();
   await page.screenshot({path:path.join(output,'learning-'+width+'.png'),fullPage:true});
   const snapshot=await page.evaluate(key=>localStorage.getItem(key),key);const saved=JSON.parse(snapshot);assert.equal(saved.materials[0].title,initial.materials[0].title);assert.equal(saved.materials[0].groups.length,6);assert.deepEqual(saved.materials[0].groups.slice(0,4),initial.materials[0].groups);
   await page.reload({waitUntil:'networkidle'});assert.equal(await page.evaluate(()=>PocketNavigation.current().page),'home');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),snapshot);
   await page.evaluate(()=>{
    const store=PocketEnvironment.requireStorage();let state=JSON.parse(store.getItem('cognivex-pocket-state')),guard=0;
    while(state.currentSession.currentStep!=='materialComplete'){
     if(++guard>100)throw Error('native training did not complete');const session=state.currentSession;
     state=PocketStorage.update(state,next=>PocketExecutor.transition(next,session.currentStep==='groupComplete'?'continue':'outputDone',{...session,sessionType:'learning'}));
    }
    state=PocketStorage.update(state,next=>{delete next.review.requiredAfterLearning;});PocketSyncMemory.apply(state,{restoreView:false});
   });
   await page.locator('#pocket-home-button').click();await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();await page.getByRole('button',{name:'查看「资料1」资料详情',exact:true}).click();await page.getByRole('button',{name:'更改资料',exact:true}).click();await page.getByRole('button',{name:'改分组情况',exact:true}).click();await page.locator('#review-group-size').fill('5');
   assert.equal(await page.locator('.append-last-group-number').textContent(),'第6组');
   assert.equal(await page.locator('.append-last-group-range').textContent(),'题号柜子里的函数专项题：4-6');
   assert.doesNotMatch(await page.locator('.append-last-group').textContent(),/16-18|系统题号/);
   assert.match(await page.locator('#review-regroup-panel').textContent(),/资料1：11-12/);assert.match(await page.locator('#review-regroup-panel').textContent(),/柜子里的函数专项题：1-3/);
   assert.deepEqual(await page.locator('.grouping-ui-statistics strong').allTextContents(),['18','6']);
   assert.equal(await page.locator('.grouping-ui-estimate strong').textContent(),'4');
   assert.equal(await page.locator('.grouping-ui-protection').textContent(),'只改变今后的复习分组，原学习分组、完成状态和历史记录保留。');
   await page.locator('#review-regroup-panel').screenshot({path:path.join(output,'regroup-'+width+'.png')});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.getByRole('button',{name:'确认重新分组',exact:true}).click();
   await page.evaluate(()=>{const current=PocketStorage.load();const next=PocketStorage.update(current,state=>PocketRelearning.start(state,['m1']));PocketSyncMemory.apply(next,{restoreView:false});PocketRelearning.open();});
   for(let index=0;index<2;index++)await page.evaluate(()=>{const current=PocketStorage.load();const next=PocketStorage.update(current,state=>PocketRelearning.transition(state,'outputDone',PocketRelearning.checkpoint(state)));PocketSyncMemory.apply(next,{restoreView:false});PocketRelearning.open();});
   assert.match(await page.locator('#relearning').textContent(),/资料1：11-12/);assert.match(await page.locator('#relearning').textContent(),/柜子里的函数专项题：1-3/);
   assert.doesNotMatch(await page.locator('#relearning').textContent(),/系统题号/);
   await page.screenshot({path:path.join(output,'mixed-relearning-'+width+'.png'),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const protectedBefore=await page.evaluate(key=>localStorage.getItem(key),key);
   await page.locator('#pocket-home-button').click();if(!await page.locator('#learned-material-details').isVisible())await page.locator('#home-learned-shortcut').click();await page.locator('#learned-material-details').click();await page.getByRole('button',{name:'查看「资料1」资料详情',exact:true}).click();await page.getByRole('button',{name:'更改资料',exact:true}).click();await page.getByRole('button',{name:'改分组情况',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'确认重新分组',exact:true}).isDisabled(),true);
   assert.equal(await page.locator('.grouping-ui-notice').textContent(),'这份资料正在重学，请先完成或结束本轮重学；原重学进度已保留。');
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),protectedBefore);
   await page.locator('#review-regroup-panel').screenshot({path:path.join(output,'regroup-protected-'+width+'.png')});
   assert.equal(external,0);assert.deepEqual(errors,[]);await context.close();console.log('PASS source UI/native lifecycle/layout width '+width);
   const groupingContext=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   await groupingContext.route('**/*',route=>route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
   const groupingState=seed(0);groupingState.currentSession={materialId:'grouping-draft',mode:'new',currentStep:'grouping',currentGroupIndex:0,draft:{subject:'数学',title:'初始分组显示测试',questionRange:'1-18',groupSize:'3',groups:[]}};groupingState.activeSessionType='learning';
   await groupingContext.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));},{key,state:groupingState});
   const groupingPage=await groupingContext.newPage(),groupingErrors=[];groupingPage.on('pageerror',error=>groupingErrors.push(error.message));await groupingPage.goto(origin,{waitUntil:'networkidle'});await groupingPage.evaluate(()=>PocketLearning.resume());
   const guide=groupingPage.locator('.grouping-ui-guide');assert.equal(await guide.evaluate(node=>node.open),false);
   assert.equal(await groupingPage.locator('.grouping-ui-material-title').textContent(),'初始分组显示测试');
   const stableState=()=>groupingPage.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([key])=>!key.endsWith('pocket-last-view-v1') && !key.endsWith('pocket-view-history-v1')).sort()));
   const beforeGuide=await stableState();
   await groupingPage.locator('#learning-content').screenshot({path:path.join(output,'initial-grouping-collapsed-'+width+'.png')});
   await guide.locator('summary').click();assert.equal(await guide.evaluate(node=>node.open),true);
   assert.deepEqual(await guide.locator('.grouping-ui-guide-step p').allTextContents(),['根据当前资料的题目难度和自己的能力，确定当前讲义每组处理多少道题。','在自由笔记里面设置空白、答案、分组图层，在分组图层每组最后一道题处标注好划分，然后回到空白图层做题，对完答案就清空空白页面的内容，分组图层要显示并且不动。']);
   assert.deepEqual(await guide.locator('.grouping-ui-layers span').allTextContents(),['空白图层','答案图层','分组图层']);
   assert.equal(await stableState(),beforeGuide);
   await groupingPage.locator('#learning-content').screenshot({path:path.join(output,'initial-grouping-expanded-'+width+'.png')});
   assert.equal(await groupingPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await guide.locator('summary').click();assert.equal(await stableState(),beforeGuide);
   await groupingPage.locator('#group-size').fill('0');assert.equal(await groupingPage.getByRole('button',{name:'确认分组，开始学习',exact:true}).isDisabled(),true);
   await groupingPage.locator('#group-size').fill('5');assert.equal(await groupingPage.getByRole('button',{name:'确认分组，开始学习',exact:true}).isDisabled(),false);
   assert.equal(await groupingPage.locator('.grouping-ui-preview > li').count(),4);
   await groupingPage.reload({waitUntil:'networkidle'});await groupingPage.evaluate(()=>PocketLearning.resume());assert.equal(await groupingPage.locator('.grouping-ui-guide').evaluate(node=>node.open),false);assert.equal(await groupingPage.locator('#group-size').inputValue(),'5');
   assert.deepEqual(groupingErrors,[]);await groupingContext.close();console.log('PASS initial grouping guide/default/no writes/input validation/refresh width '+width);
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

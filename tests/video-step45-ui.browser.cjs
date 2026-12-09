'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),key='pocket-development-v1:cognivex-pocket-state',output=path.join(root,'artifacts/video-step45-20261209');
const baseline=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
const server=http.createServer((request,response)=>{
 const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 try{response.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'text/plain');response.end(fs.readFileSync(file));}catch(_){response.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
  browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});fs.mkdirSync(output,{recursive:true});const origin='http://127.0.0.1:'+server.address().port;
  for(const [width,mode] of [[320,null],[390,null],[768,null],[1440,null],[390,'bottomUp'],[390,'topDown']]){
   const initial=seed(2);initial.videoLearning={version:1,records:[],guidance:{intro:1,continuous:3,question:3,currentQuestion:29,questionStepVersion:5,...(mode?{learningMode:mode}:{})}};
   async function fixture(old){
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let external=0;
    await context.route('**/*',route=>{const url=route.request().url();if(!url.startsWith(origin+'/')){external++;return route.abort();}if(old&&baseline&&new URL(url).pathname==='/js/video-learning-ui.js')return route.fulfill({contentType:'text/javascript',body:baseline});return route.continue();});
    await context.addInitScript(({key,initial})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));},{key,initial});
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
    const open=()=>page.evaluate(mode=>PocketVideoLearningUI.open({view:'question',...(mode?{learningMode:mode}:{})}),mode);await open();return {context,page,errors,open,external:()=>external};
   }
   const current=await fixture(false),old=baseline?await fixture(true):null,page=current.page,view=page.locator('#video-learning-system');
   const read=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const snapshot=locator=>locator.evaluate(node=>{const copy=node.cloneNode(true);copy.querySelectorAll('.question-manual-choice').forEach(item=>item.remove());const walker=document.createTreeWalker(copy,NodeFilter.SHOW_TEXT),texts=[];while(walker.nextNode()){const text=walker.currentNode.textContent.trim();if(text)texts.push(text);}return {texts:texts.sort(),svg:[...copy.querySelectorAll('svg')].map(svg=>svg.outerHTML)};});
   async function unchangedContent(){
    if(!old)return;const before=await snapshot(old.page.locator('#video-learning-system')),after=await snapshot(view);
    assert.deepEqual(after.texts,before.texts,'all original text remains');
    const remaining=after.svg.slice();for(const svg of before.svg){const index=remaining.indexOf(svg);assert.ok(index>=0,'original SVG subtree remains byte-for-byte');remaining.splice(index,1);}
   }
   assert.equal(await read(),JSON.stringify(initial));await unchangedContent();
   assert.deepEqual(await view.locator('.question-teaching-review h3').allTextContents(),['01教学法','教学与重做结果','教学或重做失败','教学与重做成功','02复盘笔记格式']);
   for(const selector of ['.question-teaching-card','.question-reflection-card','.question-teaching-failed','.question-teaching-success'])assert.equal(await view.locator(selector).evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(33, 37, 47)');
   assert.equal(await view.locator('.question-reflection-card > .question-subcard > h4').evaluate(node=>getComputedStyle(node).color),'rgb(237, 195, 108)');
   const advanced=view.locator('.question-advanced');assert.equal(await advanced.evaluate(node=>node.open),false);
   await advanced.locator('summary').click();await advanced.locator('summary').click();assert.equal(await read(),JSON.stringify(initial));
   assert.equal(await view.locator('.question-success-next').count(),1);assert.equal(await view.locator('.question-teaching-success button').count(),0);
   await view.locator('.question-teaching-review').screenshot({path:path.join(output,'step4-'+(mode||'shared')+'-'+width+'.png')});
   await view.locator('.question-retry').click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 2/5');
   await view.getByRole('button',{name:'进入下一步',exact:true}).click();await view.getByRole('button',{name:'下一步：教学法＋复盘',exact:true}).click();
   await view.locator('.question-success-next').click();if(old)await old.page.locator('.question-success-next').click();
   await unchangedContent();assert.equal(await view.locator('#video-learning-route').evaluate(node=>node.open),false);
   const layout=await view.locator('.video-learning-card').evaluate(node=>[...node.children].map(child=>child.id||child.className));
   const order=['question-final-heading','video-learning-route','video-question-progress','video-learning-operation','video-learning-step-actions','video-module-handoff'];
   const positions=order.map(token=>layout.findIndex(name=>name.includes(token)));assert.ok(positions.every((position,index)=>position>=0&&(!index||position>positions[index-1])));
   assert.equal(positions[0],0);
   assert.equal(await view.locator('.question-manual-choice').count(),2);
   assert.equal(await view.locator('.question-manual-next').textContent(),'本资料还有题目未完成独立重做时，点击「学习下一道题」。');
   assert.equal(await view.locator('.question-manual-grouping').textContent(),'本资料所有题目均已完成独立重做时，点击「进入新增资料分组」。');
   assert.equal(await view.locator('.question-next-study').count(),1);
   const finalRaw=await read();await view.locator('#video-learning-route > summary').click();await view.locator('#video-learning-route > summary').click();assert.equal(await read(),finalRaw);
   assert.equal(await view.locator('.video-question-progress > span').count(),5);
   if(old)assert.deepEqual(await view.locator('.video-question-progress > span').evaluateAll(nodes=>nodes.map(node=>node.className)),await old.page.locator('.video-question-progress > span').evaluateAll(nodes=>nodes.map(node=>node.className)));
   const next=view.locator('.question-next-study'),group=view.getByRole('button',{name:'进入新增资料分组',exact:true});assert.equal(await next.isEnabled(),true);assert.equal(await group.isEnabled(),true);
   const bounds=await view.locator('.question-final-navigation > button:visible').evaluateAll(nodes=>nodes.map(node=>{const rect=node.getBoundingClientRect();return {x:rect.x,y:rect.y,w:rect.width,h:rect.height};}));assert.equal(bounds.length,2);assert.equal(bounds[0].y,bounds[1].y);assert.equal(bounds[0].h,bounds[1].h);assert.ok(Math.abs(bounds[0].w-bounds[1].w)<1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await view.locator('.video-learning-card').screenshot({path:path.join(output,'step5-'+(mode||'shared')+'-'+width+'.png')});
   await view.getByRole('button',{name:'上一步',exact:true}).click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 4/5');await view.locator('.question-success-next').click();assert.equal(await next.isEnabled(),true);assert.equal(await group.isEnabled(),true);
   await group.click();assert.equal(await page.locator('#pocket-main').isVisible(),true);assert.deepEqual(JSON.parse(await read()).materials,initial.materials);
   await current.open();await next.click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 1/5');assert.equal(await view.locator('#video-current-question').inputValue(),'29');
   const final=JSON.parse(await read());assert.deepEqual(final.materials,initial.materials);assert.equal(final.currentSession,null);assert.deepEqual(final.videoLearning.records,[]);assert.deepEqual(Object.keys(final.videoLearning.guidance).sort(),Object.keys(initial.videoLearning.guidance).sort());
   assert.deepEqual(current.errors,[]);assert.equal(current.external(),0);await old?.context.close();await current.context.close();console.log('PASS step4/5 layout, text/SVG preservation, folds no writes, unchanged progress and enabled manual actions: '+width+' '+(mode||'shared'));
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

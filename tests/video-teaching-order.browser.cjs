'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),key='pocket-development-v1:cognivex-pocket-state',output=path.join(root,'artifacts/video-teaching-order-20261209');
const source=fs.readFileSync(path.join(root,'js/video-learning-ui.js'),'utf8');
const previous=source.replace('reflection.append(advanced);review.append(reviewCard,arrow(),results,arrow(),reflection);','reflection.append(advanced);review.append(reviewCard,reflection,results);');
assert.notEqual(source,previous);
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
   async function fixture(baseline){
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
    await context.route('**/*',route=>{const url=route.request().url();if(!url.startsWith(origin+'/'))return route.abort();if(baseline&&new URL(url).pathname==='/js/video-learning-ui.js')return route.fulfill({contentType:'text/javascript',body:previous});return route.continue();});
    await context.addInitScript(({key,initial})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));},{key,initial});
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});await page.evaluate(mode=>PocketVideoLearningUI.open({view:'question',...(mode?{learningMode:mode}:{})}),mode);return {context,page,errors};
   }
   const old=await fixture(true),current=await fixture(false),view=current.page.locator('#video-learning-system');
   for(const selector of ['.question-teaching-results','.question-advanced','.question-operation']){
    const signature=page=>page.locator('.question-teaching-review '+selector).evaluateAll(nodes=>nodes.map(node=>{const copy=node.cloneNode(true);if(copy.classList.contains('question-operation'))copy.querySelectorAll('.question-teaching-results,.question-advanced').forEach(child=>child.remove());const style=getComputedStyle(node);return {html:copy.outerHTML,color:style.color,background:style.backgroundColor,border:style.borderColor,font:style.fontSize};}));
    assert.deepEqual(await signature(current.page),await signature(old.page));
   }
   assert.deepEqual(await view.locator('.question-teaching-review').evaluate(node=>[...node.querySelectorAll('h3')].map(item=>item.textContent)),['01教学法','教学与重做结果','教学或重做失败','教学与重做成功','02复盘笔记格式']);
   assert.equal(await view.locator('.question-advanced').evaluate(node=>node.open),false);
   const navigation=view.locator('.question-teaching-navigation');
   assert.deepEqual(await navigation.locator('button:visible').allTextContents(),['← 上一步','下一步 →']);
   assert.equal(await view.locator('.question-teaching-success button').count(),0);
   assert.equal(await view.locator('.question-success-next').count(),1);
   const buttons=await navigation.locator('button:visible').evaluateAll(nodes=>nodes.map(node=>{const rect=node.getBoundingClientRect(),style=getComputedStyle(node);return {x:rect.x,y:rect.y,width:rect.width,height:rect.height,background:style.backgroundColor,color:style.color};}));
   assert.equal(buttons[0].y,buttons[1].y);assert.ok(Math.abs(buttons[0].width-buttons[1].width)<1);assert.equal(buttons[0].height,buttons[1].height);assert.ok(buttons[1].x>buttons[0].x);
   assert.equal(buttons[0].background,'rgb(32, 39, 51)');assert.equal(buttons[1].background,'rgb(157, 187, 227)');assert.equal(buttons[1].color,'rgb(13, 24, 38)');
   await current.page.evaluate(()=>{globalThis.originalNextButton=document.querySelector('.question-success-next');});
   await navigation.screenshot({path:path.join(output,'navigation-'+(mode||'shared')+'-'+width+'.png')});
   const raw=await current.page.evaluate(key=>localStorage.getItem(key),key);
   await view.locator('.question-advanced > summary').click();await view.locator('.question-advanced > summary').click();assert.equal(await current.page.evaluate(key=>localStorage.getItem(key),key),raw);
   await view.locator('.question-teaching-review').screenshot({path:path.join(output,(mode||'shared')+'-'+width+'.png')});assert.equal(await current.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await view.locator('.question-retry').click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 2/5');
   await view.getByRole('button',{name:'进入下一步',exact:true}).click();await view.getByRole('button',{name:'下一步：教学法＋复盘',exact:true}).click();
   assert.equal(await current.page.evaluate(()=>globalThis.originalNextButton===document.querySelector('.question-success-next')),true);
   await view.getByRole('button',{name:'← 上一步',exact:true}).click();assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 3/5');
   await view.getByRole('button',{name:'下一步：教学法＋复盘',exact:true}).click();assert.equal(await view.locator('.question-success-next').count(),1);await view.locator('.question-success-next').click();
   assert.equal(await view.locator('.question-final-heading > p').textContent(),'当前步骤 5/5');
   assert.equal(await view.locator('.question-success-next').count(),0);
   const saved=await current.page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert.deepEqual(saved.materials,initial.materials);assert.equal(saved.videoLearning.guidance.currentQuestion,29);assert.deepEqual(current.errors,[]);
   await old.context.close();await current.context.close();console.log('PASS teaching/results/reflection order; identical components/styles; fold no writes; retry/next; '+width+' '+(mode||'shared'));
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

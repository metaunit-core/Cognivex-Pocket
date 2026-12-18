'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/reflection-fusion-20261216'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const titles=['01　概括问题与做法','02　独立手写思考过程','03　对比做法 · 筛选考场解法','04　定位思维差距 · 补强能力','05　AI 核验 · 红笔修正'];
const content=[
 ['解决什么问题？','用一句话概括这道题需要解决的问题。','用简单的词语概括两种做法。','自己的做法','老师的做法','关键词概括','AI 辅助概括','可按照提问模板向 AI 提问，概括问题及不同做法的核心关键词。','一句话心得','用一句话记录本题最有价值的思维收获。','完成复盘后，回到笔记开头补充。'],
 ['① 独立手写思考过程','能够独立重做后，在答案讲义上独立手写完整的思考过程。','自己的思路及做法','还原看视频前真实的思考过程、做法及卡点。','老师的思路及做法','独立手写老师的思考过程及做法，重点解释为什么能够想到。','② 定位卡点 · 持续补强','写不下去时，将自己已写的思考过程交给 AI，发截图按模板针对卡点提问。理解后，自己继续写。','循环补强与手写','直到能够独立、完整地写出思考过程。'],
 ['自己的做法','老师的做法','哪种做法更容易想到？','哪种做法计算量更小、速度更快、出错率更低？','哪种做法更适合自己在考场上使用？'],
 ['我的想法与老师的想法差距在哪里？','为什么老师能想到，而我没有想到？','我原来的想法','定位并补足思维漏洞','知识 · 观察 · 联想 · 转化 · 策略','老师的想法','我应该补足什么思维漏洞，才能从自己原来的想法，自然过渡到老师的想法？'],
 ['① AI 核验与优化','将最终手写的完整思考过程交给 AI，按模板核验并优化自己的解题思维。','② 红笔标注与修正','将有价值的优化建议及心得用红笔标注在原有思考过程上，存在问题则理解后自行修正。']
];
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
 try{for(const width of [320,375,390,402,430,768,1280]){
  const initial=seed(2);require('./helpers/original-learning-fixture.cjs')(initial,Date.now());initial.videoLearning={version:1,records:[],guidance:{intro:0,continuous:0,question:3,currentQuestion:7,questionStepVersion:5}};
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let requests=0,external=0;const errors=[];
  await context.addInitScript(initial=>{if(!localStorage.getItem('cognivex-pocket-state'))localStorage.setItem('cognivex-pocket-state',JSON.stringify(initial));window.__reflectionStats={checks:0,captures:0};},initial);
  await context.route('**/*',route=>{requests++;const url=new URL(route.request().url());if(url.origin!==new URL(origin).origin){external++;return route.abort();}const file=path.resolve(root,url.pathname.replace('/Cognivex-Pocket/','')||'index.html');if(!file.startsWith(root+path.sep))return route.abort();try{let body=fs.readFileSync(file);if(file.endsWith('cloud-session.js'))body=Buffer.from(body.toString().replace('async function check() {','async function check() { globalThis.__reflectionStats.checks++;'));if(file.endsWith('learning-continuation.js'))body=Buffer.from(body.toString().replace('function capture(options) {','function capture(options) { globalThis.__reflectionStats.captures++;'));return route.fulfill({body,contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
  const view=page.locator('#video-learning-system'),reflection=view.locator('.question-reflection-card'),thinking=reflection.locator('.question-thinking-process'),archive=reflection.locator('.question-learning-storage'),parts=thinking.locator(':scope > .reflection-part');
  const open=mode=>page.evaluate(mode=>PocketVideoLearningUI.open({view:'question',...(mode?{learningMode:mode}:{})}),mode);
  const snapshot=()=>page.evaluate(()=>({storage:Object.fromEntries(Object.keys(localStorage).sort().map(key=>{let value=localStorage.getItem(key);if(key==='pocket-last-view-v1'){const route=JSON.parse(value);delete route.scrollY;delete route.openDetails;value=JSON.stringify(route);}return [key,value];})),stats:{...__reflectionStats}}));
  const toggler=locator=>locator.locator(':scope > summary');
  async function inspect(){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');assert.ok(await reflection.locator('svg:visible').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().right<=innerWidth+1)),'SVG clipping');}
  async function shot(name){if([402,768,1280].includes(width)){await page.evaluate(()=>{document.activeElement?.blur();scrollTo(0,0);});await page.screenshot({path:path.join(output,name+'-'+width+'.png'),fullPage:true});}}
  let canonical;
  for(const mode of ['bottomUp','topDown',null]){
   await open(mode);assert.equal(await view.locator('.video-learning-operation > p').textContent(),'当前步骤 2/3');assert.equal(await reflection.locator(':scope > details').count(),2);assert.equal(await reflection.locator('.question-archive-note,.question-thinking-next,.question-advanced').count(),0);assert.equal(await reflection.evaluate(node=>node.open),false);assert.ok(await view.locator('.question-teaching-success').isVisible());
   if(mode==='bottomUp')await shot('default');
   await toggler(reflection).click();assert.equal(await thinking.evaluate(node=>node.open),false);assert.equal(await archive.evaluate(node=>node.open),false);assert.equal(await parts.count(),5);assert.deepEqual(await parts.locator(':scope > summary h4').allTextContents(),titles);assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(false));
   assert.ok(await thinking.locator('.reflection-fold-label small').isVisible());assert.ok(await archive.locator('.reflection-fold-label small').isVisible());if(mode==='bottomUp')await shot('reflection-two-folds');
   const before=await snapshot(),beforeRequests=requests;await toggler(thinking).click();assert.ok(await thinking.locator('.question-thinking-standard').isVisible());assert.equal(await thinking.locator('.reflection-standards li').count(),5);assert.equal(await thinking.locator('input,textarea,select,button').count(),0);
   for(let index=0;index<5;index++){
    const part=parts.nth(index);for(const text of content[index])assert.ok((await part.textContent()).includes(text),text);await toggler(part).click();await inspect();if(mode==='bottomUp')await shot('part-'+String(index+1).padStart(2,'0'));await toggler(part).click();assert.ok(await thinking.locator('.question-thinking-standard').isVisible());
   }
   for(let index=0;index<5;index++)await toggler(parts.nth(index)).click();assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(true));
   for(const pair of await thinking.locator('.reflection-methods').all()){const boxes=await pair.locator(':scope > section').evaluateAll(nodes=>nodes.map(node=>{const box=node.getBoundingClientRect();return [box.width,box.height];}));assert.deepEqual(boxes[0],boxes[1]);}
   assert.equal(await parts.nth(3).evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(39, 35, 27)');assert.equal(await parts.nth(4).locator('.reflection-red-title').evaluate(node=>getComputedStyle(node).color),'rgb(226, 160, 167)');assert.equal(await thinking.locator('.question-thinking-standard').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(28, 48, 40)');
   const diagram=thinking.locator('.question-thinking-diagram');assert.ok(await diagram.evaluate(node=>node.getBoundingClientRect().width>130&&node.getBoundingClientRect().height>90));assert.equal(await diagram.locator('rect[stroke-dasharray]').count(),1);
   await toggler(thinking).click();await toggler(thinking).click();await toggler(reflection).click();await toggler(reflection).click();assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(true));
   await open(mode);assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(true),'same-question redraw');assert.ok(await thinking.evaluate(node=>node.open));
   await toggler(archive).click();for(const text of ['按照提问模板，让 AI 整理聊天记录中有价值的学习过程。','将题目截图及学会的过程存档至 OneNote。','实际存档后，在答案讲义上标注：','学会的过程已存档于 OneNote，复习时可查看。','手写笔记已完整记录学习收获时，无需重复存档。'])assert.ok((await archive.textContent()).includes(text),text);
   await inspect();if(mode==='bottomUp')await shot('all-expanded');
   const after=await snapshot();assert.deepEqual(after,before,'folding changed storage or formal checkpoint');assert.equal(requests,beforeRequests,'folding produced request');
   const text=await reflection.textContent();if(canonical)assert.equal(text,canonical,'shared component content differs');else canonical=text;
   await toggler(thinking).click();if(mode==='bottomUp')await shot('archive');await toggler(thinking).click();
   const entry=reflection.locator('.paper-guide-open');await entry.click();assert.ok(await page.locator('#paper-guide-dialog').isVisible());await page.locator('.paper-guide-close').click();assert.ok(await reflection.evaluate(node=>node.open));assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(true));
   await view.locator('.question-success-next').click();assert.equal(await view.locator('.question-final-heading > p').textContent(),'当前步骤 3/3');assert.ok(await view.getByRole('button',{name:'进入新增资料分组',exact:true}).isEnabled());await view.getByRole('button',{name:'学习下一道题',exact:true}).click();await view.locator('.question-fusion-next').click();assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(true));
   await view.locator('#video-current-question').fill('8');await view.locator('#video-current-question').press('Tab');assert.equal(await reflection.evaluate(node=>node.open),false);assert.equal(await thinking.evaluate(node=>node.open),false);assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(false));await view.locator('#video-current-question').fill('7');await view.locator('#video-current-question').press('Tab');
  }
  await open('bottomUp');await toggler(reflection).click();await toggler(thinking).click();await toggler(parts.nth(0)).click();await page.reload({waitUntil:'networkidle'});await open('bottomUp');assert.equal(await reflection.evaluate(node=>node.open),false);assert.equal(await thinking.evaluate(node=>node.open),false);assert.deepEqual(await parts.evaluateAll(nodes=>nodes.map(node=>node.open)),Array(5).fill(false));
  await page.evaluate(()=>PocketEnvironment.setMode('cloud-sync'));const readonly=await snapshot(),requestCount=requests;
  await toggler(reflection).click();await toggler(thinking).click();for(let index=0;index<5;index++)await toggler(parts.nth(index)).click();await toggler(archive).click();await page.waitForTimeout(80);assert.deepEqual(await snapshot(),readonly,'cloud-mode fold caused write, check or checkpoint capture');assert.equal(requests,requestCount);assert.equal(await page.evaluate(()=>{try{PocketCloudSession.assertWrite('cognivex-pocket-state');return false;}catch(_){return true;}}),true);
  assert.deepEqual(errors,[]);assert.equal(external,0);results.push({width,modes:3,parts:5,readonlyExtraRequests:0,readonlyExtraChecks:0,readonlyExtraCaptures:0,external,passed:true});await context.close();console.log('PASS '+width);
 }fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

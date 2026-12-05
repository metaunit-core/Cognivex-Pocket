'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const prior=process.env.POCKET_HABITS_BASELINE?fs.readFileSync(process.env.POCKET_HABITS_BASELINE,'utf8'):execFileSync('git',['show','HEAD:js/training-sop.js'],{cwd:root,encoding:'utf8'});
const words=node=>{const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),result=[];let text;while((text=walker.nextNode()))if(text.textContent.trim()&&!text.parentElement.closest('.habits-step-number,.habits-checklist li > span'))result.push(text.textContent.trim());return result;};
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const external=[],errors=[];
  async function open(old=false){
    const context=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:'block'});
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(!url.href.startsWith(origin)){external.push(url.origin);return route.abort();}
      const file=path.resolve(root,'.'+url.pathname.slice('/Cognivex-Pocket'.length).replace(/\/$/,'/index.html'));
      if(!file.startsWith(root+path.sep))return route.abort();
      try{await route.fulfill({body:old&&url.pathname.endsWith('/js/training-sop.js')?prior:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(file)]||'text/plain'});}catch(_){await route.fulfill({status:404,body:''});}
    });
    const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin,{waitUntil:'networkidle'});await page.locator('#pocket-home-button').click();await page.locator('#learning-tips').click();await page.locator('#training-learning-habits').waitFor({state:'visible'});
    return {page,context};
  }
  try{
    const previous=await open(true),oldText=await previous.page.locator('#training-learning-habits').evaluate(words);await previous.context.close();
    const {page,context}=await open();
    const module=page.locator('.habits-schedule');
    assert.equal(await module.evaluate(node=>node.previousElementSibling.classList.contains('habits-header')&&node.nextElementSibling.classList.contains('habits-normal')),true);
    const retained=await page.locator('#training-learning-habits').evaluate(words);
    assert.deepEqual(prior.includes('长期学习方向 · NUS CS')?retained:retained.filter(text=>!text.includes('NUS CS')),oldText,'every original phrase and its order retained');
    const folds=page.locator('#training-learning-habits .habits-fold-toggle');
    assert.equal(await folds.count(),5);
    assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('false'));
    assert.equal(await page.locator('#training-learning-habits input, #training-learning-habits textarea').count(),0);
    const core=()=>page.evaluate(()=>JSON.stringify([...PocketLearningBackup.KEYS.map(({key})=>key),PocketLearningContinuation.KEY,PocketLearningContinuation.CONTROL,PocketDeviceSync.META].map(key=>[key,localStorage.getItem(key)])));
    const before=await core(),out=path.join(root,'artifacts/firebase-emulator-tools/learning-schedule');fs.mkdirSync(out,{recursive:true});
    for(const width of [320,390,430,768,1024,1440]){
      await page.setViewportSize({width,height:900});
      await page.screenshot({path:path.join(out,'habits-default-'+width+'.png'),fullPage:true});
      for(let index=0;index<5;index++)if(await folds.nth(index).getAttribute('aria-expanded')==='false')await folds.nth(index).click();
      assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('true'));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.equal(await page.locator('#training-learning-habits').evaluate(node=>[...node.querySelectorAll('*')].some(child=>child.getClientRects().length&&child.getBoundingClientRect().right>innerWidth)),false);
      assert.deepEqual(await page.locator('#training-learning-habits .habits-fold').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).backgroundColor)),Array(5).fill('rgb(33, 37, 47)'));
      assert.equal(await module.locator('.habits-schedule-step').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0)');
      assert.equal(await module.locator('.habits-nus-direction').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(27, 38, 53)');
      assert.equal(await module.locator('.habits-nus-direction').evaluate(node=>node.previousElementSibling.classList.contains('habits-schedule-step')&&node.nextElementSibling.classList.contains('habits-schedule-insight')),true);
      await page.screenshot({path:path.join(out,'habits-expanded-'+width+'.png'),fullPage:true});
      for(let index=0;index<5;index++)await folds.nth(index).click();
      assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('false'));
      assert.equal(await page.locator('#training-learning-habits > .habits-insight').isVisible(),true);
      assert.equal(await module.locator('.habits-nus-direction').isVisible(),false);
      await page.waitForTimeout(100);assert.equal(await core(),before);
    }
    await folds.nth(0).click();await folds.nth(1).click();
    await page.locator('#learning-habits-back').click();await page.locator('#learning-tips').waitFor({state:'visible'});await page.locator('#learning-tips').click();await module.waitFor({state:'visible'});
    assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('false'));assert.equal(await core(),before);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
    console.log('PASS learning habits guide: complete original text/order, five independent default/all-open/all-closed folds, 320/390/430/768/1024/1440 layouts, fixed summary, return/reopen, unchanged learning/navigation/binding data and zero external requests.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

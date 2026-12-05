'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const prior=execFileSync('git',['show','HEAD:js/training-sop.js'],{cwd:root,encoding:'utf8'});
const normalize=text=>text.replace(/\s+/g,' ').trim();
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
    const previous=await open(true),oldText=normalize(await previous.page.locator('#training-learning-habits').textContent());await previous.context.close();
    const {page,context}=await open();
    const module=page.locator('.habits-schedule');
    assert.equal(await module.evaluate(node=>node.previousElementSibling.classList.contains('habits-header')&&node.nextElementSibling.classList.contains('habits-normal')),true);
    assert.deepEqual(await module.locator('h2,h3,h4,p').allTextContents(),[
      '阶段性学习安排','根据实际情况灵活变动','01 · 优先完成','刷完柜子里的纸质题目','按照原有学习机制进行分组、训练和内化。',
      '02 · 电子化沉淀','收集重点题目和心得笔记','将值得反复重做的重点题目拍照，并将解题心得、总结笔记统一整理到平板电子进步本中。','优先收集处于能力边界区、值得反复训练的题目，不盲目收集所有题目。',
      '03 · 后续安排','再去工作（灵活变动）','完成上述纸质资料的学习及电子化沉淀后，再根据实际情况灵活安排工作与学习。','一句话心得','先消化纸质资料，再将重点题目和心得沉淀为可随身携带、反复学习的电子资源，灵活安排工作与学习。']);
    const retained=await page.locator('#training-learning-habits').evaluate(node=>{const copy=node.cloneNode(true);copy.querySelector('.habits-schedule').remove();return copy.textContent;});
    assert.equal(normalize(retained),oldText,'all original text/order retained');
    assert.equal(await module.locator('button,input,textarea,select').count(),0);assert.equal(await module.locator('.habits-flow-arrow').count(),2);
    const core=()=>page.evaluate(()=>JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,localStorage.getItem(key)])));
    const before=await core(),out=path.join(root,'artifacts/firebase-emulator-tools/learning-schedule');fs.mkdirSync(out,{recursive:true});
    for(const width of [320,390,768,1024,1440]){
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.equal(await module.evaluate(node=>[...node.querySelectorAll('*')].some(child=>child.getClientRects().length&&child.getBoundingClientRect().right>innerWidth)),false);
      assert.equal(await module.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(48, 39, 25)');
      assert.equal(await module.locator('.habits-schedule-step').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(65, 53, 33)');
      await page.screenshot({path:path.join(out,'schedule-'+width+'.png'),fullPage:true});assert.equal(await core(),before);
    }
    await page.locator('#learning-habits-back').click();await page.locator('#learning-tips').waitFor({state:'visible'});await page.locator('#learning-tips').click();await module.waitFor({state:'visible'});assert.equal(await core(),before);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
    console.log('PASS learning schedule: exact wording, before normal learning, original text/order unchanged, static/no inputs, 320/390/768/1024/1440 layouts, return/reopen, unchanged core data and zero external requests.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

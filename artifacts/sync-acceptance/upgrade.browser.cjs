'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const playwright = require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root = path.resolve(__dirname,'../..'), origin = 'https://metaunit-core.github.io';
(async () => {
  const browser = await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}});
    let source = path.join(__dirname,'baseline'), external = 0, sdk = 0;
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if(url.origin!==origin || !url.pathname.startsWith('/Cognivex-Pocket/')) {external++; return route.abort();}
      const file = path.resolve(source,'.'+url.pathname.slice('/Cognivex-Pocket'.length).replace(/\/$/,'/index.html'));
      if(!file.startsWith(source+path.sep)) return route.abort();
      if(source===root && file===path.join(root,'js/firebase-adapter.js')) {
        sdk++;
        return route.fulfill({contentType:'text/javascript',body:`export async function connectFirebase() {
          window.__fakeCloud = {connected:1,reads:0,writes:0,watches:0};
          const adapter = new Proxy({}, {get(_,name) {return async () => { if (/write|commit|initialize|delete|claim/i.test(name)) window.__fakeCloud.writes++; else window.__fakeCloud.reads++; throw Error('No cloud operation expected'); };}});
          return {adapter,observe(callback) {window.__login=()=>callback({uid:'isolated-upgrade',email:'synthetic@example.invalid'}); callback(null); return ()=>{};},logout:async()=>{},dispose:async()=>{}};
        }`});
      }
      try {return route.fulfill({body:fs.readFileSync(file),contentType:({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'text/plain'});} catch(_) {return route.fulfill({status:404,body:''});}
    });
    const page=await context.newPage(), errors=[];
    page.on('pageerror', error=>errors.push(error.message));
    await page.goto(origin+'/Cognivex-Pocket/',{waitUntil:'networkidle'});
    let seed=await page.evaluate(() => {
      PocketLearning.startNewMaterial();
      const state=PocketStorage.loadState();
      state.currentSession.draft.title='升级前未完成资料设置';
      state.materials=Array.from({length:120},(_,i)=>({id:'upgrade-'+i,title:'模拟资料'+i,subject:'隔离科目',status:'completed',groups:Array.from({length:3},(_,j)=>({id:'g-'+i+'-'+j,runs:[{startedAt:1,completedAt:2}],keyQuestions:'第2题'})),materialReviewHistory:[{completedAt:2}]}));
      state.review.roundHistory=[{id:'old-round',completedAt:3}];
      state.future={history:'未知历史字段保留',padding:'测'.repeat(550000)};
      PocketStorage.saveState(state);
      localStorage.setItem('pocket-last-view-v1',JSON.stringify({page:'home'}));
      return localStorage.getItem('cognivex-pocket-state');
    });
    await page.reload({waitUntil:'networkidle'});
    const normalized=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
    const old=JSON.parse(seed), established=JSON.parse(normalized);
    assert.equal(established.materials.length,120);
    for(let i=0;i<120;i++) {
      assert.equal(established.materials[i].id,old.materials[i].id);
      for(let j=0;j<3;j++) assert.deepEqual(established.materials[i].groups[j].runs,old.materials[i].groups[j].runs);
      assert.deepEqual(established.materials[i].materialReviewHistory,old.materials[i].materialReviewHistory);
    }
    assert.deepEqual(established.currentSession,old.currentSession);
    assert.deepEqual(established.future,old.future);
    seed=normalized;
    assert.ok(Buffer.byteLength(seed)>1600000);
    source=root; external=0; sdk=0; errors.length=0;
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),seed);
    assert.equal(await page.evaluate(()=>PocketEnvironment.mode),'local-only');
    assert.equal(await page.evaluate(()=>PocketDeviceSync.PRODUCTION_ENABLED),false);
    assert.equal(external,0); assert.deepEqual(errors,[]);
    await page.evaluate(async()=>{await PocketDeviceCloud.setMode('cloud-sync'); await window.__login();});
    await page.waitForTimeout(1200);
    assert.deepEqual(await page.evaluate(()=>window.__fakeCloud),{connected:1,reads:0,writes:0,watches:0});
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),seed);
    await page.evaluate(async()=>{await PocketDeviceCloud.setMode('local-only'); const current=PocketStorage.loadState(); current.currentSession.draft.title='升级后继续原资料设置'; PocketStorage.saveState(current);});
    const saved=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
    const expected=JSON.parse(seed); expected.currentSession.draft.title='升级后继续原资料设置';
    assert.deepEqual(JSON.parse(saved),expected);
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),saved);
    assert.equal(await page.evaluate(()=>PocketEnvironment.mode),'local-only');
    assert.deepEqual(errors,[]); assert.equal(external,0);
    await page.screenshot({path:path.join(__dirname,'upgrade-390.png'),fullPage:true});
    const report={syntheticBytes:Buffer.byteLength(seed),materials:120,groups:360,runs:360,firstOpenBytesUnchanged:true,firstLoginBytesUnchanged:true,cloudOperationsDuringLogin:0,localLearningAndReopen:true,productionSyncEnabled:false,externalRequests:external,pageErrors:errors};
    fs.writeFileSync(path.join(__dirname,'upgrade-result.json'),JSON.stringify(report,null,2)); console.log(report);
    await context.close();
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

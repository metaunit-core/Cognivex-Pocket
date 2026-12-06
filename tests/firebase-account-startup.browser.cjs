'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
(async()=>{
  const browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  try {
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});let external=0;
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());if(url.origin!==new URL(origin).origin){external++;return route.abort();}
      const file=path.resolve(root,url.pathname.replace('/Cognivex-Pocket/','')||'index.html');if(!file.startsWith(root+path.sep))return route.abort();
      try {
        let body=fs.readFileSync(file);
        if(file.endsWith('firebase-adapter.js'))body=Buffer.from(body.toString('utf8').split('\n').slice(0,4).join('\n')+'\nexport async function connectFirebase(){return {adapter:{},observe(handler,error){globalThis.emitAccount=handler;globalThis.failAccount=error;return()=>{};},async dispose(){}};}');
        return route.fulfill({body,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream'});
      }catch(_){return route.fulfill({status:404,body:''});}
    });
    const page=await context.newPage();await page.addInitScript(()=>{
      localStorage.setItem('pocket-device-mode-v1',JSON.stringify({version:1,authorized:true,mode:'cloud-sync'}));
      localStorage.setItem('pocket-local-reset-v1',JSON.stringify({deviceOnly:true,status:'complete'}));
    });
    await page.goto(origin,{waitUntil:'networkidle'});await page.waitForFunction(()=>!!globalThis.emitAccount);
    assert.equal(await page.locator('#pocket-settings').getAttribute('open'),null);
    assert.match(await page.locator('#device-sync-status').textContent(),/正在核验云端账号/);
    assert.equal(await page.locator('[data-action="load"]').isDisabled(),true);
    await page.evaluate(()=>emitAccount(null));
    assert.match(await page.locator('#device-sync-status').textContent(),/尚未登录/);assert.equal(await page.locator('#pocket-settings').getAttribute('open'),null);
    await page.evaluate(()=>{document.getElementById('pocket-settings').open=true;failAccount(Error('network'));});
    assert.equal(await page.locator('#pocket-settings').getAttribute('open'),'');assert.match(await page.locator('#device-sync-status').textContent(),/加载失败/);
    await page.evaluate(()=>emitAccount({uid:'isolated-account'}));
    assert.equal(await page.locator('#pocket-settings').getAttribute('open'),'');
    assert.equal(await page.locator('[data-action="load"]').isDisabled(),false);
    assert.equal(await page.evaluate(()=>PocketBuild.view().state),'verified');
    for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
    assert.equal(external,0);
    console.log('PASS real homepage lifecycle with completed reset marker; delayed/null/failed/signed-in auth; archive controls; user-open settings retained; coherent build; responsive widths; zero external requests.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

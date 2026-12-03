'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const original=fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup=original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {').replace('observe(handler){','async logout(){},observe(handler){');
const boot=new Function('require','__dirname',setup+'\nreturn {device,install,cloud,core,errors,external,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha=value=>createHash('sha256').update(value).digest('hex');
(async()=>{
  const app=await boot(require,__dirname);
  try {
    const tablet=await app.device(1024),phone=await app.device(390);
    const authority=process.env.POCKET_ISOLATED_IPAD_BACKUP ? JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP,'utf8')) : await tablet.page.evaluate(async state=>PocketLearningBackup.createFromEntries(PocketLearningBackup.KEYS.map(({key})=>({key,content:key==='cognivex-pocket-state'?JSON.stringify(state):null}))),require('./helpers/pocket-cloud-fixture.cjs').initial());app.setAuthority(authority);
    const payload=JSON.stringify(authority),head={uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-home-archive',dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
    app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
    app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:0,groups:0,runs:0}});
    app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    await app.install(tablet);await app.install(phone);
    for(const device of [tablet,phone]){
      const page=device.page,core=await app.core(page),alerts=[];
      page.setDefaultTimeout(10000);
      page.on('dialog',async dialog=>{alerts.push(dialog.message());await dialog.accept();});
      await page.locator('#pocket-home-button').click();
      await page.waitForFunction(()=>PocketLearningContinuation.canReceive());
      await page.locator('#cloud-archive-actions [data-action="load"]').click();
      await page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('接续成功'));
      for(const action of ['save','load']){
        console.log('CHECK home archive',device===tablet?'tablet':'phone',action);
        await page.evaluate(()=>{document.getElementById('pocket-settings').open=true;});
        await page.locator('#pocket-home-button').click();
        await page.waitForFunction(()=>!document.getElementById('pocket-settings').open&&PocketLearningContinuation.canReceive());
        assert.equal(await app.core(page),core);
        await page.locator('#cloud-archive-actions [data-action="'+action+'"]').click();
        await page.waitForFunction(prefix=>document.getElementById('cloud-archive-result').textContent.startsWith(prefix),action==='save'?'保存成功':'接续成功');
      }
      await page.evaluate(()=>{const dialog=document.createElement('dialog');dialog.id='isolated-temporary';document.body.append(dialog);dialog.show();});
      await page.locator('#pocket-home-button').click();await page.waitForFunction(()=>!document.getElementById('isolated-temporary').open);
      await page.evaluate(()=>{const input=document.createElement('textarea');input.id='isolated-unsaved';document.body.append(input);});
      await page.locator('#isolated-unsaved').fill('preserve this unsaved draft');
      await page.waitForFunction(()=>PocketDeviceSyncUI.hasUnsubmitted());
      await page.locator('#pocket-home-button').click();
      await page.waitForFunction(()=>PocketDeviceSyncUI.hasUnsubmitted());
      assert.equal(await page.locator('#isolated-unsaved').inputValue(),'preserve this unsaved draft');
      await page.waitForTimeout(30);assert.ok(alerts.some(text=>text.includes('尚未提交的输入')));
      assert.equal(await app.core(page),core);
      await page.locator('#isolated-unsaved').fill('');await page.waitForFunction(()=>!PocketDeviceSyncUI.hasUnsubmitted());
      await page.locator('#pocket-home-button').click();
      await page.evaluate(()=>PocketDeviceSync.invalidate());
      await page.locator('#cloud-archive-actions [data-action="load"]').click();
      await page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.includes('存在未解决的学习数据冲突'));
      assert.equal(await app.core(page),core);
    }
    const localCore=await app.core(tablet.page);
    await tablet.page.evaluate(async()=>{
      await PocketDeviceCloud.setMode('local-only');
      globalThis.__homeCloudRequests=0;
      const continuation=PocketLearningContinuation;
      globalThis.PocketLearningContinuation={...continuation,foreground(){globalThis.__homeCloudRequests++;continuation.foreground();}};
      document.getElementById('pocket-settings').open=true;
    });
    await tablet.page.locator('#pocket-home-button').click();
    await tablet.page.waitForFunction(()=>!document.getElementById('pocket-settings').open);
    assert.equal(await tablet.page.evaluate(()=>globalThis.__homeCloudRequests),0);
    assert.equal(await app.core(tablet.page),localCore);
    assert.deepEqual(app.external,[]);assert.deepEqual(app.errors,[]);
    console.log('PASS isolated mobile/tablet: settings -> home -> save/load; temporary dialog closed; unsaved input and core state retained; true conflict still blocked; zero external requests.');
  } finally {await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

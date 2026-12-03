'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const original=fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup=original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {').replace('observe(handler){','async logout(){},observe(handler){');
const boot=new Function('require','__dirname',setup+'\nreturn {device,install,cloud,core,errors,external,offline,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha=value=>createHash('sha256').update(value).digest('hex');
(async()=>{
  const app=await boot(require,__dirname);
  try {
    assert.ok(process.env.POCKET_ISOLATED_IPAD_BACKUP,'isolated backup copy path required');
    const authority=JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP,'utf8'));app.setAuthority(authority);
    const payload=JSON.stringify(authority),head={uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-reminders',dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
    app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
    app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:51,groups:233,runs:763}});
    app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    const phone=await app.device(390),tablet=await app.device(1024);
    await app.install(phone);await app.install(tablet);
    const button=(page,action)=>page.locator('#cloud-archive-actions [data-action="'+action+'"]');
    const hint=page=>page.locator('#cloud-archive-reminder');
    const settled=async page=>{await page.waitForFunction(()=>!document.getElementById('cloud-archive-reminder').textContent.includes('云端状态待核验'));};
    const home=async page=>{await page.locator('#pocket-home-button').click();await page.waitForFunction(()=>PocketLearningContinuation.canReceive());};
    const run=async(page,action)=>{await button(page,action).click();await page.waitForFunction(prefix=>document.getElementById('cloud-archive-result').textContent.startsWith(prefix),action==='save'?'保存成功':'接续成功');};
    for(const {page}of [phone,tablet]){page.setDefaultTimeout(12000);await home(page);await page.evaluate(()=>PocketDeviceCloud.requestSync(0));await settled(page);assert.equal(await button(page,'save').evaluate(node=>node.classList.contains('cloud-archive-attention')),false);}
    await phone.page.evaluate(()=>{const state=PocketStorage.loadState();PocketSyncMemory.apply(PocketStorage.updateState(state,next=>{next.materials[0].questionSummary=(next.materials[0].questionSummary||'')+' isolated reminder note';}));});
    await phone.page.waitForFunction(()=>document.querySelector('[data-action="save"]').classList.contains('cloud-archive-attention'));
    assert.match(await hint(phone.page).textContent(),/离开本设备前/);
    assert.equal(await button(phone.page,'save').evaluate(node=>getComputedStyle(node).animationName),'daily-review-nudge');
    app.offline.add(phone.context);await button(phone.page,'save').click();await phone.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('未完成'));
    assert.equal(await button(phone.page,'save').evaluate(node=>node.classList.contains('cloud-archive-attention')),true);
    assert.match(await hint(phone.page).textContent(),/云端状态待核验/);
    app.offline.delete(phone.context);await run(phone.page,'save');
    await phone.page.waitForFunction(()=>!document.querySelector('[data-action="save"]').classList.contains('cloud-archive-attention'));
    const savedCore=await app.core(phone.page);
    await phone.page.reload({waitUntil:'networkidle'});await phone.page.evaluate(()=>__auth({uid:'A'}));await home(phone.page);await settled(phone.page);
    assert.equal(await app.core(phone.page),savedCore);
    assert.equal(await button(phone.page,'save').evaluate(node=>node.classList.contains('cloud-archive-attention')),false);
    let chunkReads=0;const chunk=app.cloud.adapter.chunk;app.cloud.adapter.chunk=async(...args)=>{chunkReads++;return chunk(...args);};
    await tablet.page.waitForTimeout(1100);await home(tablet.page);
    await tablet.page.waitForFunction(()=>document.querySelector('[data-action="load"]').classList.contains('cloud-archive-attention'));
    assert.equal(chunkReads,0,'reminder checks read head only');assert.match(await hint(tablet.page).textContent(),/开始学习前/);
    await run(tablet.page,'load');await tablet.page.waitForFunction(()=>!document.querySelector('[data-action="load"]').classList.contains('cloud-archive-attention'));
    assert.equal(await app.core(phone.page),await app.core(tablet.page));
    const core=await app.core(tablet.page);
    await tablet.page.evaluate(async()=>{PocketNavigation.navigate({page:'relearning'});await PocketLearningContinuation.capture();PocketDeviceCloud.requestSync(0);});
    await tablet.page.waitForFunction(()=>document.querySelector('[data-action="save"]').classList.contains('cloud-archive-attention'));
    assert.equal(await app.core(tablet.page),core,'valid position reminder does not modify learning data');
    await home(tablet.page);await run(tablet.page,'save');
    await tablet.page.evaluate(()=>{document.getElementById('pocket-settings').open=true;});await home(tablet.page);
    await tablet.page.waitForTimeout(100);assert.equal(await button(tablet.page,'save').evaluate(node=>node.classList.contains('cloud-archive-attention')),false);
    for(const width of [320,390,1024]){await tablet.page.setViewportSize({width,height:900});assert.equal(await tablet.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
    await tablet.page.evaluate(()=>PocketDeviceCloud.setMode('local-only'));
    let localReads=0;const read=app.cloud.adapter.head;app.cloud.adapter.head=async(...args)=>{localReads++;return read(...args);};
    await home(tablet.page);await tablet.page.evaluate(()=>{dispatchEvent(new Event('online'));dispatchEvent(new Event('pageshow'));});await tablet.page.waitForTimeout(100);
    assert.equal(localReads,0);assert.equal(await tablet.page.locator('#cloud-archive-actions').isVisible(),false);
    assert.deepEqual(app.external,[]);assert.deepEqual(app.errors,[]);
    console.log('PASS real-backup isolated browser reminders: dirty/verified clear, offline save retained, peer head-only load reminder, received core exact, position-only reminder, settings/home no false dirty, responsive and local-only isolation.');
  } finally {await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

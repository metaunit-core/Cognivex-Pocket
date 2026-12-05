'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const original=fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup=original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {');
const boot=new Function('require','__dirname',setup+'\nreturn {device,install,cloud,errors,external,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha=value=>createHash('sha256').update(value).digest('hex');
(async()=>{
  const app=await boot(require,__dirname);
  try{
    const authority=JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP,'utf8'));app.setAuthority(authority);
    const payload=JSON.stringify(authority),head={uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-habits-folds',dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
    app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
    app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:51,groups:233,runs:763}});
    app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    const device=await app.device(390),page=device.page;page.setDefaultTimeout(10000);await app.install(device);
    await page.locator('#pocket-home-button').click();await page.locator('#learning-tips').click();
    await page.evaluate(()=>PocketLearningContinuation.ready());await page.waitForTimeout(150);
    const snapshot=()=>page.evaluate(()=>JSON.stringify([...PocketLearningBackup.KEYS.map(({key})=>key),PocketLearningContinuation.KEY,PocketLearningContinuation.CONTROL,PocketDeviceSync.META].map(key=>[key,localStorage.getItem(key)])));
    const alerts=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#cloud-archive-actions button')).map(node=>node.className));
    const before=await snapshot(),beforeAlerts=await alerts(),commits=app.cloud.stats.commits;
    const folds=page.locator('#training-learning-habits .habits-fold-toggle');
    assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('false'));
    for(let round=0;round<3;round++)for(let index=0;index<5;index++)await folds.nth(index).click();
    await page.evaluate(()=>PocketLearningContinuation.ready());await page.waitForTimeout(150);
    assert.equal(await snapshot(),before);assert.deepEqual(await alerts(),beforeAlerts);assert.equal(app.cloud.stats.commits,commits);
    await page.locator('#learning-habits-back').click();await page.locator('#learning-tips').click();
    assert.deepEqual(await folds.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-expanded'))),Array(5).fill('false'));
    await page.waitForTimeout(150);assert.equal(await snapshot(),before);assert.deepEqual(await alerts(),beforeAlerts);assert.equal(app.cloud.stats.commits,commits);
    assert.deepEqual(app.external,[]);assert.deepEqual(app.errors,[]);
    console.log('PASS cloud-mode habits folds: repeated independent toggles preserve all five backup keys, continuation/control, binding and archive reminder classes; no uploads or external requests.');
  }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

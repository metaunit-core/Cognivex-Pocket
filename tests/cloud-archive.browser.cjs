'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), {createHash} = require('node:crypto');
const original = fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup = original.slice(0, original.indexOf('  try {\n    const tablet')).replace('(async () => {', 'return (async () => {');
const boot = new Function('require','__dirname',setup + '\nreturn {device,install,cloud,core,advance,errors,external,offline,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha = value => createHash('sha256').update(value).digest('hex');
(async () => {
  assert.ok(process.env.POCKET_ISOLATED_IPAD_BACKUP,'explicit isolated backup path required');
  const backup = JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP,'utf8'));
  const app = await boot(require,__dirname);
  try {
    const tablet = await app.device(1024), phone = await app.device(390);
    app.setAuthority(backup);
    assert.equal(await tablet.page.evaluate(async backup => (await PocketLearningBackup.verify(JSON.stringify(backup))).valid,backup),true);
    const payload = JSON.stringify(backup), head = {uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-archive-authority',dataHash:sha(JSON.stringify(backup.entries.map(entry=>[entry.key,entry.content])))};
    app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
    app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:50,groups:231,runs:759}});
    app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    await app.install(tablet);await app.install(phone);
    const home = async target => target.page.evaluate(()=>PocketNavigation.navigate({page:'home'}));
    const save = async target => {await home(target);await target.page.locator('#cloud-archive-actions [data-action="save"]').click();await target.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('保存成功'));};
    const load = async target => {await home(target);await target.page.locator('#cloud-archive-actions [data-action="load"]').click();await target.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('接续成功'));};
    assert.equal(app.cloud.stats.commits,0);
    await tablet.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));
    await app.advance(tablet);
    await tablet.page.waitForTimeout(700);assert.equal(app.cloud.stats.commits,0);
    await save(tablet);await load(phone);
    assert.equal(await app.core(phone.page),await app.core(tablet.page));
    assert.equal(await phone.page.evaluate(()=>PocketNavigation.current().page),'video-learning');
    assert.equal(await phone.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.loadState()).question),await tablet.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.loadState()).question));
    await phone.page.evaluate(()=>{const current=PocketStorage.loadState();const next=PocketStorage.updateState(current,state=>{PocketQuickMaterial.create(state,{subject:'隔离验收',title:'手机新增的完整资料',questionRange:'1-6',groupSize:2});});PocketSyncMemory.apply(next);});
    await save(phone);await load(tablet);
    assert.equal(await app.core(phone.page),await app.core(tablet.page));
    assert.equal(await tablet.page.evaluate(()=>PocketStorage.loadState().materials.length),51);
    for(let round=0;round<3;round++){
      const source=round%2?phone:tablet,receiver=round%2?tablet:phone;
      await source.page.evaluate(round=>{const current=PocketStorage.loadState(),next=PocketStorage.updateState(current,state=>{state.materials[0].questionSummary=(state.materials[0].questionSummary||'')+'\n隔离心得'+round;});PocketSyncMemory.apply(next);},round);
      await save(source);await load(receiver);assert.equal(await app.core(source.page),await app.core(receiver.page));
    }
    const stable=await app.core(phone.page),commits=app.cloud.stats.commits;
    await phone.page.reload({waitUntil:'networkidle'});await phone.page.evaluate(()=>__auth({uid:'A'}));
    assert.equal(await app.core(phone.page),stable);assert.equal(app.cloud.stats.commits,commits);
    app.offline.add(phone.context);await home(phone);
    await phone.page.locator('#cloud-archive-actions [data-action="load"]').click();
    await phone.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('未完成'));
    assert.equal(await app.core(phone.page),stable);app.offline.delete(phone.context);await load(phone);
    await tablet.page.evaluate(()=>{const current=PocketStorage.loadState(),next=PocketStorage.updateState(current,state=>{state.archiveIsolatedProgress=5;});PocketSyncMemory.apply(next);});await save(tablet);
    const before=app.cloud.stats.commits;await home(phone);await phone.page.locator('#cloud-archive-actions [data-action="save"]').click();
    await phone.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.includes('云端版本已更新'));
    assert.equal(app.cloud.stats.commits,before);await load(phone);
    for(const width of [320,390,430,1440]){await phone.page.setViewportSize({width,height:900});await home(phone);assert.equal(await phone.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const boxes=await phone.page.locator('.cloud-archive-grid button').evaluateAll(nodes=>nodes.map(node=>({x:node.getBoundingClientRect().x,y:node.getBoundingClientRect().y})));assert.equal(boxes[0].y,boxes[1].y);assert.ok(boxes[1].x>boxes[0].x);}
    const output=path.join(__dirname,'../artifacts/firebase-emulator-tools/cloud-archive');fs.mkdirSync(output,{recursive:true});await phone.page.setViewportSize({width:390,height:900});await phone.page.screenshot({path:path.join(output,'home-390.png')});
    assert.deepEqual(app.errors,[]);assert.deepEqual(app.external,[]);
    console.log('PASS real-backup full app lifecycle: 50/231/759 preserved, cumulative addition to51, alternating notes, native video-step resume, manual buttons, no background transfer, offline retry, stale upload blocked, refresh, 320/390/430/1440 and zero production requests');
  } finally {await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

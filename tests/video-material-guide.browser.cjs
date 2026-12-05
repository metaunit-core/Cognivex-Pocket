'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const original=fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup=original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {').replace("'.css': 'text/css'","'.png': 'image/png', '.css': 'text/css'");
const boot=new Function('require','__dirname',setup+'\nreturn {device,install,cloud,errors,external,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha=value=>createHash('sha256').update(value).digest('hex');
(async()=>{
  const app=await boot(require,__dirname);
  try {
    const device=await app.device(390),page=device.page;page.setDefaultTimeout(10000);
    const authority=JSON.parse(fs.readFileSync(process.env.POCKET_ISOLATED_IPAD_BACKUP,'utf8'));app.setAuthority(authority);
    const payload=JSON.stringify(authority),head={uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-static-guide',dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
    app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
    app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:51,groups:233,runs:763}});
    app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    await app.install(device);await page.evaluate(()=>PocketVideoModes.open());
    const snapshot=()=>page.evaluate(()=>JSON.stringify([...PocketLearningBackup.KEYS.map(({key})=>key),PocketLearningContinuation.KEY,PocketLearningContinuation.CONTROL,PocketDeviceSync.META].map(key=>[key,localStorage.getItem(key)])));
    const before=await snapshot(),commits=app.cloud.stats.commits;
    const guide=page.locator('.video-boundary-guide'),toggle=guide.locator('.video-boundary-toggle'),body=guide.locator('.video-boundary-body');
    const image=guide.locator('.video-boundary-preview img'),viewer=guide.locator('.video-boundary-viewer');
    assert.equal(await guide.locator('figcaption').textContent(),'边界区学习模型 · 逐步拓宽舒适区');
    assert.equal(await body.evaluate(node=>node.firstElementChild.tagName),'FIGURE');
    const learningSnapshot=()=>page.evaluate(()=>JSON.stringify([...PocketDeviceSync.KEYS,PocketLearningContinuation.KEY,PocketLearningContinuation.CONTROL,PocketDeviceSync.META].map(key=>[key,localStorage.getItem(key)])));
    const learningBefore=await learningSnapshot();
    const expected=[
      '核心原则','选择学习资料时，最重要的是判断资料的难度是否处于自己的边界区，也就是舒适区与学习区的交界处。','选择值得反复重做的资料，通过反复训练，将边界区转化为舒适区，逐步拓宽自己的能力边界。',
      '难度判断','舒适区：已经能够独立、快速、正确完成，定期复习即可。','边界区：具备一定基础，但存在具体卡点，经过学习和反复重做能够掌握。优先选择，重点训练。','学习区：存在较多知识或能力断点，需要拆解后逐步突破。','过载区：缺乏必要基础，难以理解解析，暂缓学习，先补足基础。',
      '选择资料前，问自己','① 这份资料是否建立在我已有的能力基础上？','② 我能否定位自己不会的具体地方？','③ 经过学习和反复重做，我能否达到独立、快速、正确完成的水平？','④ 掌握这份资料能否拓宽我的能力边界，并服务于当前学习目标？',
      '一句话心得','选择值得反复重做的资料，把边界区练成舒适区，再寻找新的边界区。'];
    assert.deepEqual(await body.locator('h3,p,li').allTextContents(),expected);
    assert.deepEqual(await guide.evaluate(node=>[node.nextElementSibling.querySelector('strong').textContent,node.nextElementSibling.nextElementSibling.querySelector('strong').textContent]),['逐题构建模式','整体推进模式']);
    const alerts=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#cloud-archive-actions button')).map(button=>button.className));
    const originalAlerts=await alerts();
    const output=path.join(__dirname,'../artifacts/firebase-emulator-tools/video-material-guide');fs.mkdirSync(output,{recursive:true});
    for(const width of [320,390,768,1024,1440]){
      await page.setViewportSize({width,height:900});
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await body.isVisible(),false);
      await toggle.click();await page.waitForTimeout(100);assert.equal(await body.isVisible(),true);
      await image.evaluate(node=>node.decode());
      assert.equal(await image.evaluate(node=>node.naturalWidth>0&&Math.abs(node.getBoundingClientRect().width/node.getBoundingClientRect().height-node.naturalWidth/node.naturalHeight)<0.01),true,'original aspect ratio retained');
      assert.equal(await toggle.evaluate(node=>node.lastElementChild.getBoundingClientRect().top>=node.firstElementChild.getBoundingClientRect().bottom),true,'subtitle stays below title on narrow screens');
      assert.equal(await guide.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(48, 39, 25)');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.equal(await guide.evaluate(node=>[...node.querySelectorAll('*')].some(child=>child.getClientRects().length&&child.getBoundingClientRect().right>innerWidth)),false);
      await page.screenshot({path:path.join(output,'guide-'+width+'.png'),fullPage:true});
      await toggle.click();await page.waitForTimeout(100);assert.equal(await body.isVisible(),false);
      assert.equal(await snapshot(),before,'guide toggle must not write learning, navigation, position or binding data');
      assert.deepEqual(await alerts(),originalAlerts);assert.equal(app.cloud.stats.commits,commits);
    }
    await toggle.click();
    for(const width of [320,768,1440]){
      await page.setViewportSize({width,height:900});
      await guide.locator('.video-boundary-preview').click();await viewer.waitFor({state:'visible'});
      assert.equal(await viewer.evaluate(node=>node.open),true);
      assert.equal(await viewer.evaluate(node=>node.getBoundingClientRect().left>=0&&node.getBoundingClientRect().right<=innerWidth),true);
      await page.screenshot({path:path.join(output,'image-enlarged-'+width+'.png'),fullPage:true});
      await page.keyboard.press('Escape');await viewer.waitFor({state:'hidden'});
      await guide.locator('.video-boundary-preview').click();await viewer.locator('button').click();await viewer.waitFor({state:'hidden'});
    }
    await page.waitForTimeout(100);assert.equal(await learningSnapshot(),learningBefore);assert.deepEqual(await alerts(),originalAlerts);assert.equal(app.cloud.stats.commits,commits);
    for(const mode of ['bottomUp','topDown']){
      await page.locator('#video-learning-modes > button.video-path-card').nth(mode==='bottomUp'?0:1).click();
      assert.equal(await page.locator('#video-learning-modes > h1').textContent(),mode==='bottomUp'?'逐题构建模式':'整体推进模式');
      await page.evaluate(()=>PocketVideoModes.open());assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    }
    assert.deepEqual(app.external,[]);assert.deepEqual(app.errors,[]);
    console.log('PASS material guide image: exact copy/order, default collapse, original PNG ratio/load, 320/390/768/1024/1440 layout, mobile/tablet/desktop enlarge and close, no learning writes/reminders/uploads, original modes functional.');
  } finally {await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

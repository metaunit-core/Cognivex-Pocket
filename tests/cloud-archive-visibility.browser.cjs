'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const original = fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup = original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {');
const boot = new Function('require','__dirname',setup+'\nreturn {device,cloud,errors,external,async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
(async()=>{
  const app = await boot(require,__dirname);
  const output = path.join(__dirname,'../artifacts/firebase-emulator-tools/cloud-archive-visibility');
  fs.mkdirSync(output,{recursive:true});
  try {
    for(const width of [320,390,430,1024]) {
      const device = await app.device(width), page = device.page;
      await page.waitForFunction(()=>!!globalThis.PocketDeviceSyncUI);
      assert.equal(await page.evaluate(()=>PocketEnvironment.mode),'cloud-sync');
      assert.equal(await page.evaluate(()=>PocketNavigation.current().page),'learning');
      await assertVisible(page);
      await page.locator('#cloud-archive-actions [data-action="save"]').click();
      await page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('未完成：'));
      assert.match(await page.locator('#cloud-archive-result').textContent(),/登录/);
      await assertVisible(page);
      await page.evaluate(()=>PocketNavigation.navigate({page:'home'}));await assertVisible(page);
      await page.evaluate(()=>PocketNavigation.navigate({page:'learning'}));await assertVisible(page);
      await page.evaluate(()=>PocketDeviceSyncUI.render({status:'已有学习数据冲突，双方数据保留。',reason:'隔离冲突可见性检查'}));
      await assertVisible(page);
      await page.screenshot({path:path.join(output,'cloud-'+width+'.png')});
      const before = await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
      await page.reload({waitUntil:'networkidle'});await assertVisible(page);
      assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before);
      await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketDeviceSyncUI.render({status:'本地数据模式，不参与同步。'});});
      assert.equal(await page.locator('#cloud-archive-actions').isVisible(),false);
      assert.equal(await page.evaluate(()=>PocketEnvironment.mode),'local-only');
      assert.equal(await page.locator('#cloud-archive-actions').isVisible(),false);
      await device.context.close();
    }
    assert.equal(app.cloud.stats.commits,0);
    assert.deepEqual(app.errors,[]);assert.deepEqual(app.external,[]);
    console.log('PASS cloud mode: initial learning/home/return/error/conflict/reload visible at320/390/430/1024; logged-out click blocked with reason; local-only hidden; no cloud commits or external requests. Screenshots: '+output);
  } finally {await app.close();}
  async function assertVisible(page) {
    await page.waitForFunction(()=>document.getElementById('cloud-archive-actions')?.hidden===false);
    assert.equal(await page.locator('#cloud-archive-actions').isVisible(),true);
    const boxes=await page.locator('.cloud-archive-grid button').evaluateAll(nodes=>nodes.map(node=>({x:node.getBoundingClientRect().x,y:node.getBoundingClientRect().y})));
    assert.equal(boxes[0].y,boxes[1].y);assert.ok(boxes[1].x>boxes[0].x);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

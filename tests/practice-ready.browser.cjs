'use strict';
const assert=require('node:assert/strict');
const {fixture}=require('./reflection-essay.browser.cjs');
(async()=>{const app=await fixture(402),{page}=app;try{
 await page.evaluate(()=>{PocketEnvironment.setMode('local-only');PocketPracticeReadiness.show('check');});
 const before=await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'));
 await page.locator('#practice-ready').click();await page.locator('#practice-ready-result').waitFor({state:'visible'});
 assert.equal(await page.locator('#practice-ready-result').count(),1);
 assert.equal(await page.evaluate(()=>localStorage.getItem('cognivex-pocket-state')),before);
 assert.deepEqual(app.metrics().errors,[]);assert.equal(app.metrics().external,0);
 console.log('PASS actual readiness button and current HTML result; no learning writes or external requests');
}finally{await app.browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});

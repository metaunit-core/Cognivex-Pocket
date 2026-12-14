'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/task06-status-scheduling'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
 try{for(const width of [320,375,390,402,430,768,1280])for(const type of ['phone','tablet']){
  const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let external=0;
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(!url.href.startsWith(origin)){external++;return route.abort();}const file=path.resolve(root,url.pathname.slice('/Cognivex-Pocket/'.length)||'index.html');if(!file.startsWith(root+path.sep))return route.abort();try{return route.fulfill({body:fs.readFileSync(file),contentType:({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
  assert.equal(external,0);assert.equal(await page.evaluate(()=>PocketDeviceStatus.diagnostics().state), 'inactive');
  await page.evaluate(async type=>{
   const store=PocketEnvironment.requireStorage(),uid='synthetic-scheduling',core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
   let meta={uid,generation:'scheduling_generation',revision:19,snapshotId:'nineteen',base:core,conflict:false};store.setItem(PocketDeviceSync.META,JSON.stringify(meta));PocketEnvironment.setMode('cloud-sync');
   const head={uid,generation:meta.generation,revision:19,snapshotId:meta.snapshotId,dataHash:'a'.repeat(64)},counts={versions:0,reads:0,reports:0},records=new Map(),reportTimings=[];let listener,gate=null,release,blocked=false,reportFailure=false,savedAt=null;
   const version=async()=>{counts.versions++;return{uid,head:{...head},generation:{uid,generation:head.generation,lastRevision:head.revision,protocolVersion:3,rulesVerified:true}};};
   PocketDeviceCloud={accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),learningHead:version,watchLearningHead:()=>()=>{},requestSync(){}};
   PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
   const peer={schemaVersion:1,sequence:1,deviceId:'synthetic-peer',deviceType:type==='phone'?'tablet':'phone',generation:meta.generation,baseline:{...head},pending:'dirty',hasChanges:true,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:Date.now()};records.set(peer.deviceId,peer);
   const adapter={watchDeviceStates:(_,handler)=>{listener=handler;return()=>{};},readDeviceStates:async()=>{counts.reads++;if(gate){blocked=true;await gate;}return[...records.values()];},reportDeviceStatus:async(_,id,value,guard)=>{counts.reports++;guard();if(reportFailure)throw Object.assign(Error('synthetic network failure'),{code:'unavailable'});const record={...value,sequence:(records.get(id)?.sequence||0)+1,reportedAt:Date.now()};records.set(id,record);if(savedAt!==null&&record.pending==='clean')reportTimings.push({saveToCleanMs:performance.now()-savedAt});return record;}};
   const session=PocketDeviceStatus.attach({adapter,store,uid,deviceType:type,sha:PocketCloudBackup.sha,current:()=>PocketEnvironment.mode==='cloud-sync',readVersion:version,localState:async()=>({meta,core,position:'null',dirty:false}),onChange:value=>{if(value.kind==='C'&&window.cleanDeliveredAt&&!window.cleanUnlockedAt)window.cleanUnlockedAt=performance.now();PocketDeviceSyncUI.deviceState(value);}});
   await session.refresh({report:true});await PocketCloudSession.check();
   window.schedulingTest={counts,core,reportTimings,blocked:()=>blocked,session,
    hold(){gate=new Promise(resolve=>{release=resolve;});window.pendingRead=session.refresh({force:true});},
    clean(){head.revision=20;head.snapshotId='twenty';records.set(peer.deviceId,{...peer,sequence:2,pending:'clean',hasChanges:false,reportedAt:Date.now(),baseline:{...head}});window.cleanDeliveredAt=performance.now();listener([...records.values()]);},
    release(){window.verificationReleasedAt=performance.now();gate=null;release();},
    async normalStatusAfterSave(){return PocketDeviceStatus.manual(async()=>{meta={...meta,revision:head.revision,snapshotId:head.snapshotId};store.setItem(PocketDeviceSync.META,JSON.stringify(meta));savedAt=performance.now();},{action:'save'});},
    async failStatusAfterSave(){reportFailure=true;head.revision++;head.snapshotId='next-save';PocketDeviceCloud.archive=async()=>PocketDeviceStatus.manual(async()=>{meta={...meta,revision:head.revision,snapshotId:head.snapshotId};store.setItem(PocketDeviceSync.META,JSON.stringify(meta));savedAt=performance.now();},{action:'save'});return PocketDeviceSyncUI.archiveAction('save');},
    recover(){reportFailure=false;window.dispatchEvent(new Event('online'));}
   };
  },type);
  assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);
  const before=await page.evaluate(()=>({...schedulingTest.counts}));await page.evaluate(()=>schedulingTest.hold());await page.waitForFunction(()=>schedulingTest.blocked());await page.evaluate(()=>schedulingTest.clean());
  await page.waitForFunction(()=>document.querySelector('#cloud-archive-reminder').textContent.includes('正在核验'));
  assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);
  if([402,768,1280].includes(width)&&type==='phone')await page.screenshot({path:path.join(output,'verifying-'+width+'.png'),fullPage:true});
  await page.evaluate(()=>schedulingTest.release());await page.waitForFunction(()=>PocketDeviceStatus.state().kind==='C'&&!document.querySelector('#cloud-archive-actions [data-action="load"]').disabled);
  const unlock=await page.evaluate(()=>({build:PocketBuild.view().loaderBuild,deliberateHoldMs:verificationReleasedAt-cleanDeliveredAt,afterReleaseMs:cleanUnlockedAt-verificationReleasedAt,counts:{...schedulingTest.counts},overflow:document.documentElement.scrollWidth>innerWidth,coreUnchanged:schedulingTest.core===JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,PocketEnvironment.requireStorage().getItem(key)]))}));
  assert.equal(unlock.overflow,false);assert.equal(unlock.coreUnchanged,true);assert.equal(await page.locator('#controlled-cloud-confirm').count(),0);
  if([402,768,1280].includes(width)&&type==='phone')await page.screenshot({path:path.join(output,'unlocked-'+width+'.png'),fullPage:true});
  let reportRecovery=null,normalSaveTiming=null;
  if(width===402){
   await page.evaluate(()=>schedulingTest.normalStatusAfterSave());await page.waitForFunction(()=>schedulingTest.reportTimings.length>0&&!PocketDeviceStatus.state().reportHint);
   normalSaveTiming=await page.evaluate(()=>schedulingTest.reportTimings[0]);
   assert.equal(await page.evaluate(()=>schedulingTest.failStatusAfterSave()),true);
   await page.waitForFunction(()=>document.querySelector('#cloud-archive-reminder').textContent.includes('学习进度已保存，设备状态待更新'));
   assert.equal(await page.locator('#cloud-archive-result').textContent(),'保存成功，完整学习存档已读回校验。');
   await page.screenshot({path:path.join(output,'status-pending-'+type+'.png'),fullPage:true});
   await page.evaluate(()=>schedulingTest.recover());await page.waitForFunction(()=>!PocketDeviceStatus.state().reportHint&&!PocketDeviceStatus.diagnostics().pending.report);reportRecovery=true;
  }
  assert.deepEqual(errors,[]);results.push({width,type,before,unlock,reportRecovery,normalSaveTiming,externalRequestsBlocked:external});await context.close();
 }
 fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({passed:results.length,viewports:7,bidirectional:true,productionRequests:0,output}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

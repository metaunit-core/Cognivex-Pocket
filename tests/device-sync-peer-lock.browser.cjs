'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/task06-peer-button-lock'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[];
 try{for(const width of [320,375,390,402,430,768,1280])for(const deviceType of ['phone','tablet']){
  const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let external=0;
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(!url.href.startsWith(origin)){external++;return route.abort();}const file=path.resolve(root,url.pathname.slice('/Cognivex-Pocket/'.length)||'index.html');if(!file.startsWith(root+path.sep))return route.abort();try{return route.fulfill({body:fs.readFileSync(file),contentType:({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>PocketEnvironment.mode==='local-only'&&PocketDeviceStatus.diagnostics().state==='inactive'&&document.querySelector('#cloud-archive-actions').hidden),true);
  assert.equal(external,0);
  await page.evaluate(async deviceType=>{
   const store=PocketEnvironment.requireStorage(),core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)])),uid='isolated-peer-lock',meta={uid,generation:'peer_lock_generation',revision:5,snapshotId:'five',base:core,conflict:false};
   store.setItem(PocketDeviceSync.META,JSON.stringify(meta));PocketEnvironment.setMode('cloud-sync');
   const head={uid,generation:meta.generation,revision:5,snapshotId:'five',dataHash:'a'.repeat(64)},records=new Map();let listener,executions=0;
   const version=async()=>({uid,head:{...head},generation:{uid,generation:head.generation,lastRevision:head.revision,protocolVersion:3,rulesVerified:true}});
   PocketDeviceCloud={accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),learningHead:version,watchLearningHead:()=>()=>{},requestSync(){},async archive(action){await PocketDeviceStatus.prepareSync(action);return PocketDeviceStatus.manual(async()=>{PocketDeviceStatus.assertSync(action);executions++;},{action});}};
   PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
   const peer={schemaVersion:1,sequence:1,deviceId:'peer',deviceType:deviceType==='phone'?'tablet':'phone',generation:meta.generation,baseline:{...head},pending:'dirty',hasChanges:true,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:Date.now()};records.set('peer',peer);
   const session=PocketDeviceStatus.attach({adapter:{watchDeviceStates:(_,handler)=>{listener=handler;return()=>{};},readDeviceStates:async()=>[...records.values()],reportDeviceStatus:async(_,id,value,guard)=>{guard();const record={...value,sequence:(records.get(id)?.sequence||0)+1,reportedAt:Date.now()};records.set(id,record);return record;}},store,uid,deviceType,sha:PocketCloudBackup.sha,current:()=>PocketEnvironment.mode==='cloud-sync',readVersion:version,localState:async()=>({meta,core,position:'null',dirty:false}),onChange:value=>PocketDeviceSyncUI.deviceState(value)});
   await session.refresh({report:true});await PocketCloudSession.check();
   window.peerLockTest={original:core,executions:()=>executions,upload(){head.revision=6;head.snapshotId='six';records.set('peer',{...peer,sequence:2,pending:'clean',hasChanges:false,reportedAt:Date.now(),baseline:{...head}});listener([...records.values()]);}};
  },deviceType);
  const locked=await page.evaluate(async()=>{
   const buttons=[...document.querySelectorAll('#cloud-archive-actions button')];
   for(const button of buttons){button.click();button.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
   for(const action of ['save','load']){if(await PocketDeviceSyncUI.archiveAction(action)!==false)throw Error('locked UI action accepted');try{await PocketDeviceCloud.archive(action);throw Error('bypass accepted');}catch(error){if(error.code!=='PEER_DIRTY_LOCKED')throw error;}}
   return{buttons:buttons.map(button=>({disabled:button.disabled,width:button.getBoundingClientRect().width,height:button.getBoundingClientRect().height,lockIcon:getComputedStyle(button.querySelector('.sync-lock-icon')).display})),executions:peerLockTest.executions(),state:PocketDeviceStatus.state(),overflow:document.documentElement.scrollWidth>innerWidth,dialogs:document.querySelectorAll('#controlled-cloud-confirm').length,coreUnchanged:peerLockTest.original===JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,PocketEnvironment.requireStorage().getItem(key)]))};
  });
  assert.ok(locked.buttons.every(button=>button.disabled&&button.lockIcon==='inline-block'));assert.equal(locked.buttons[0].width,locked.buttons[1].width);assert.equal(locked.buttons[0].height,locked.buttons[1].height);assert.equal(locked.executions,0);assert.equal(locked.dialogs,0);assert.equal(locked.overflow,false);assert.equal(locked.coreUnchanged,true);
  if([402,768,1280].includes(width))await page.screenshot({path:path.join(output,`locked-${deviceType}-${width}.png`),fullPage:true});
  await page.evaluate(()=>peerLockTest.upload());await page.waitForFunction(()=>PocketDeviceStatus.state().kind==='C'&&!document.querySelector('#cloud-archive-actions [data-action="load"]').disabled&&document.querySelector('#cloud-archive-actions [data-action="load"]').classList.contains('cloud-archive-attention'));
  assert.equal(await page.locator('#cloud-archive-actions .peer-sync-locked').count(),0);assert.deepEqual(errors,[]);results.push({width,deviceType,locked,unlocked:true,externalRequestsBlocked:external});await context.close();
 }
 fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({passed:results.length,viewports:7,symmetric:true,output}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

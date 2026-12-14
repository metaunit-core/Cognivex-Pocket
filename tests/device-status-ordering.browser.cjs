'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),child=require('node:child_process');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),origin='https://metaunit-core.github.io/Cognivex-Pocket/',baseline=process.env.POCKET_ORDERING_BASELINE==='1',output=path.join(root,'artifacts/task06-status-ordering');
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true}),results=[],baselineFiles=new Map();
 const read=file=>{if(!baseline)return fs.readFileSync(file);const relative=path.relative(root,file).replace(/\\/g,'/');if(!baselineFiles.has(relative))baselineFiles.set(relative,child.execFileSync('git',['show','HEAD:'+relative],{cwd:root}));return baselineFiles.get(relative);};
 try{for(const width of baseline?[402]:[320,375,390,402,430,768,1280])for(const type of baseline?['phone']:['phone','tablet']){
  const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:'block'});let external=0;
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(!url.href.startsWith(origin)){external++;return route.abort();}const file=path.resolve(root,url.pathname.slice('/Cognivex-Pocket/'.length)||'index.html');if(!file.startsWith(root+path.sep))return route.abort();try{return route.fulfill({body:read(file),contentType:({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});assert.equal(external,0);
  await page.evaluate(async type=>{
   const store=PocketEnvironment.requireStorage(),uid='synthetic-ordering',core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)])),meta={uid,generation:'ordering_generation',revision:19,snapshotId:'nineteen',base:core,conflict:false};
   const peer={schemaVersion:1,deviceId:'synthetic-peer',deviceType:type==='phone'?'tablet':'phone',sequence:1,generation:meta.generation,baseline:{generation:meta.generation,revision:19,snapshotId:'nineteen'},pending:'dirty',hasChanges:true,reportedAt:Date.now(),coreHash:'b'.repeat(64),positionHash:'c'.repeat(64)};
   store.setItem(PocketDeviceSync.META,JSON.stringify(meta));store.setItem(PocketDeviceStatus.CONTROL+':'+uid,JSON.stringify({peers:[peer]}));PocketEnvironment.setMode('cloud-sync');
   const head={uid,generation:meta.generation,revision:20,snapshotId:'twenty',dataHash:'a'.repeat(64)},counts={versions:0,reads:0,reports:0},records=new Map([[peer.deviceId,peer]]),trace=[];let listener,headListener,release,gate=new Promise(resolve=>{release=resolve;}),operations=0;
   const version=async()=>{counts.versions++;return{uid,head:{...head},generation:{uid,generation:head.generation,lastRevision:head.revision,protocolVersion:3,rulesVerified:true}};};
   PocketDeviceCloud={accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),learningHead:version,watchLearningHead:handler=>{headListener=handler;return()=>{};},requestSync(){},archive:async action=>{await PocketDeviceStatus.prepareSync(action);return PocketDeviceStatus.manual(async()=>{PocketDeviceStatus.assertSync(action);operations++;},{action});}};
   const realUI=PocketDeviceSyncUI;
   const capture=event=>{const buttons=[...document.querySelectorAll('#cloud-archive-actions button')];let admitted=true;try{PocketDeviceStatus.assertSync('load');}catch(_){admitted=false;}trace.push({event,device:PocketDeviceStatus.state().kind,session:PocketCloudSession.state().kind,reason:document.querySelector('#device-sync-status').textContent,hint:document.querySelector('#cloud-archive-reminder').textContent,disabled:buttons.map(button=>button.disabled),apiAdmitted:admitted,at:performance.now()});};
   PocketDeviceSyncUI={...realUI,deviceState:value=>{realUI.deviceState(value);capture('device:'+value.kind);},sessionState:value=>{realUI.sessionState(value);capture('session:'+value.kind);}};
   const session=PocketDeviceStatus.attach({uid,deviceType:type,store,sha:PocketCloudBackup.sha,current:()=>PocketEnvironment.mode==='cloud-sync',readVersion:async()=>{await gate;return version();},
    localState:async()=>({meta,core,position:'null',dirty:false}),adapter:{watchDeviceStates:(_,handler)=>{listener=handler;queueMicrotask(()=>handler([...records.values()]));return()=>{};},readDeviceStates:async()=>{counts.reads++;return[...records.values()];},reportDeviceStatus:async(_,id,value,guard)=>{counts.reports++;guard();const record={...value,sequence:(records.get(id)?.sequence||0)+1,reportedAt:Date.now()};records.set(id,record);return record;}},onChange:value=>PocketDeviceSyncUI.deviceState(value)});
   PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
   window.ordering={trace,counts,session,core,operations:()=>operations,head,peer,records,capture,
    release(){gate=null;release();},clean(){const clean={...peer,sequence:2,pending:'clean',hasChanges:false,reportedAt:Date.now(),baseline:{generation:head.generation,revision:head.revision,snapshotId:head.snapshotId}};records.set(peer.deviceId,clean);listener([...records.values()]);},
    oldDirty(){listener([peer]);},newDirty(){const newer={...peer,sequence:3,reportedAt:Date.now()};records.set(peer.deviceId,newer);listener([...records.values()]);},
    headChanged(){head.revision++;head.snapshotId='later';headListener?.({...head});},
    async foreground(){window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('focus'));await Promise.resolve();capture('foreground');}
   };
   window.initialVersionCheck=PocketCloudSession.check();window.initialDeviceCheck=session.refresh({force:true});
  },type);
  await page.waitForTimeout(30);
  const early=await page.evaluate(()=>{ordering.capture('before-release');const promise=PocketDeviceCloud.archive('load').then(()=>({allowed:true}),error=>({allowed:false,code:error.code}));window.admissionProbe=promise;return{trace:ordering.trace,counts:{...ordering.counts}};});
  if(baseline)assert.ok(early.trace.some(row=>row.session==='newer'&&!row.disabled[1]&&!row.apiAdmitted));
  else{assert.ok(early.trace.length>0);assert.ok(early.trace.every(row=>row.disabled.every(Boolean)),'Known dirty must never temporarily unlock');assert.ok(!early.trace.some(row=>row.session==='newer'),'No receive recommendation before clean');}
  await page.evaluate(()=>ordering.release());await page.waitForFunction(()=>PocketDeviceStatus.state().kind==='D');await page.evaluate(()=>Promise.all([initialDeviceCheck,initialVersionCheck]));
  const probe=await page.evaluate(()=>admissionProbe);assert.equal(probe.allowed,false);assert.equal(probe.code,'PEER_DIRTY_LOCKED');assert.equal(await page.evaluate(()=>ordering.operations()),0);
  const initialCounts=await page.evaluate(()=>({...ordering.counts}));
  if(baseline){await page.evaluate(()=>ordering.headChanged());await page.waitForFunction(()=>PocketCloudSession.state().kind==='newer');assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);await page.evaluate(()=>ordering.capture('warm-head-only-still-locked'));}
  if(!baseline){
   await page.evaluate(()=>ordering.headChanged());await page.waitForTimeout(30);assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);
   await page.evaluate(()=>ordering.foreground());assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);
   await page.evaluate(()=>ordering.clean());await page.waitForFunction(()=>PocketDeviceStatus.state().kind==='C'&&!document.querySelector('#cloud-archive-actions [data-action="load"]').disabled);
   const cleanIndex=await page.evaluate(()=>ordering.trace.length);await page.evaluate(()=>ordering.oldDirty());await page.waitForTimeout(30);
   const afterOld=await page.evaluate(index=>ordering.trace.slice(index),cleanIndex);assert.ok(afterOld.every(row=>!row.disabled[1]),'Old dirty cannot relock a newer verified clean');
   if([402,768,1280].includes(width)&&type==='phone')await page.screenshot({path:path.join(output,'verified-clean-'+width+'.png'),fullPage:true});
   await page.evaluate(()=>ordering.newDirty());await page.waitForFunction(()=>PocketDeviceStatus.state().kind==='D');assert.equal(await page.locator('#cloud-archive-actions button:disabled').count(),2);
  }
  const result=await page.evaluate(()=>({trace:ordering.trace,counts:ordering.counts,operations:ordering.operations(),build:PocketBuild.view().loaderBuild,overflow:document.documentElement.scrollWidth>innerWidth,coreUnchanged:ordering.core===JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,PocketEnvironment.requireStorage().getItem(key)]))}));
  assert.equal(result.overflow,false);assert.equal(result.coreUnchanged,true);assert.deepEqual(errors,[]);
  if(!baseline)assert.ok(result.trace.every(row=>row.apiAdmitted===!row.disabled[1]),'Every sampled receive button state must agree with ordinary API admission');
  results.push({width,type,baseline,initialCounts,...result});await context.close();
 }
 fs.writeFileSync(path.join(output,baseline?'before-browser.json':'after-browser.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({passed:results.length,baseline,externalProductionRequests:0,output}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const playwright = require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root = path.resolve(__dirname,'..');
const resetTest = process.env.POCKET_RESET_TEST === '1';
const task06Test = process.env.POCKET_TASK06_TEST === '1';
const peerLockTest = process.env.POCKET_PEER_LOCK_TEST === '1';
const output = path.join(root,peerLockTest ? 'artifacts/task06-peer-button-lock/recovery-integration' : task06Test ? 'artifacts/task06-device-status/recovery-integration' : resetTest ? 'artifacts/reset-protection-20261214' : 'artifacts/controlled-cloud-recovery-20261214');
const url = 'https://metaunit-core.github.io/Cognivex-Pocket/';
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser = await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const results = [];
  try {
    for (const width of [320,375,390,402,430,768,1280]) {
      const context = await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
      let external = 0;
      await context.route('**/*',async route=>{
        const requested = new URL(route.request().url());
        if (requested.origin !== new URL(url).origin) { external++;return route.abort(); }
        const file = path.resolve(root,requested.pathname.replace('/Cognivex-Pocket/','') || 'index.html');
        if (!file.startsWith(root+path.sep)) return route.abort();
        try { return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)] || 'application/octet-stream'}); }
        catch (_) { return route.fulfill({status:404,body:''}); }
      });
      const page = await context.newPage();
      const errors = [];page.on('pageerror',error=>errors.push(error.message));
      await page.goto(url,{waitUntil:'networkidle'});
      await page.evaluate(async resetTest=>{
        const store = PocketEnvironment.requireStorage(), api = PocketLearningBackup, uid='isolated-recovery-user', generation='isolated_dynamic_generation';
        const state = PocketStorage.getInitialState();
        state.review={...state.review,policyVersion:2,generation:0};
        state.videoLearning={version:1,records:[],guidance:{intro:0,continuous:0,question:3,currentQuestion:2,questionStepVersion:5}};
        const local={...state,isolatedLocalOnly:'safety preserved'};
        store.setItem('cognivex-pocket-state',JSON.stringify(local));
        const entries=api.KEYS.map(({key})=>({key,content:key==='cognivex-pocket-state'?JSON.stringify(state):null}));
        const coreHash=await PocketCloudBackup.sha(JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,entries.find(entry=>entry.key===key).content])));
        const position={view:{page:'video-learning',view:'question'},anchor:{kind:'video-guidance',mode:'question',position:3,question:2,task:null}};
        const envelope={kind:'pocket-learning-continuation',version:1,id:'isolated-position',coreHash,parent:{generation,revision:41,snapshotId:'isolated-parent'},position};
        entries.find(entry=>entry.key==='pocket-last-view-v1').content=JSON.stringify(envelope);
        const backup=await api.createFromEntries(entries),dataHash=await PocketCloudBackup.sha(JSON.stringify(backup.entries.map(entry=>[entry.key,entry.content])));
        const head={uid,generation,revision:42,snapshotId:'isolated-target-42',dataHash};
        const remote={uid,head,generation:{uid,generation,lastRevision:42,protocolVersion:3,rulesVerified:true},snapshot:{backup,manifest:{...head},report:await api.verify(JSON.stringify(backup))}};
        const sum='a'.repeat(64);
        const meta={version:2,uid,generation,revision:41,snapshotId:'isolated-parent',conflict:true,base:JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,null])),approval:{phoneVerified:true,authority:'ipad',authorityHash:sum,phoneReceivedChecksum:sum,sourceChecksums:{ipad:sum,phone:sum,cloud:sum}}};
        store.setItem(PocketDeviceSync.META,JSON.stringify(meta));
        if (resetTest) {
          const marker=JSON.stringify({version:1,status:'complete',uid,failed:false});
          const original=await api.create();
          meta.base=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,original.entries.find(entry=>entry.key===key).content]));
          store.setItem(PocketDeviceSync.META,JSON.stringify(meta));
          const safety=await PocketSyncVault.save({version:1,local:original,remote:original,handoff:{originalMarker:marker}});
          const previousHead={uid,generation,revision:41,snapshotId:'isolated-parent'};
          store.setItem('pocket-local-reset-v1',marker);
          store.setItem('pocket-reset-handoff-v1',JSON.stringify({version:1,status:'complete',uid,originalMarker:marker,head:previousHead,safety}));
          store.setItem('pocket-sync-bootstrap-v1',JSON.stringify({version:1,phase:'uploaded',uid,uploadedHead:previousHead,safety}));
          store.setItem('pocket-cloud-control-v1',JSON.stringify({version:1,owner:uid,generation,bound:true,pause:null}));
          if (!PocketTransactionEvidence.pending()) throw Error('protection-only evidence omitted');
        }
        PocketLearning.showHome();document.querySelector('#pocket-settings').open=false;
        PocketEnvironment.setMode('cloud-sync');
        let cloudWrites=0;
        const engine=PocketDeviceSync.create({transport:{inspectSync:async()=>structuredClone(remote)},adapter:{head:async()=>structuredClone(head),generation:async()=>structuredClone(remote.generation)},activationAllowed:true,manualOnly:true,
          hasInput:()=>PocketDeviceSyncUI.hasInput(),applyMemory:(value,options)=>PocketSyncMemory.apply(value,options),exclusive:work=>PocketDataDeletion.exclusive(work)});
        await engine.setUser({uid});
        window.isolatedRecovery={engine,remote,local,cloudWrites,original:store.getItem('cognivex-pocket-state'),meta:store.getItem(PocketDeviceSync.META)};
        window.PocketDeviceCloud={archive:action=>engine.archive(action),acceptedCloudRecovery:plan=>engine.acceptedCloudRecovery(plan),accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),requestSync(){}};
        PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
      },resetTest);
      if (task06Test || peerLockTest) await page.evaluate(async peerLockTest=>{
        const store=PocketEnvironment.requireStorage(),remote=isolatedRecovery.remote,records=new Map(),original=PocketDeviceCloud;
        window.PocketDeviceCloud={...original,
          archive:async action=>{await PocketDeviceStatus.prepareSync(action);return PocketDeviceStatus.manual(()=>original.archive(action),{action});},
          acceptedCloudRecovery:async plan=>{if(plan?.cancel)return original.acceptedCloudRecovery(plan);await PocketDeviceStatus.prepareSync('load',true);return PocketDeviceStatus.manual(()=>original.acceptedCloudRecovery(plan),{action:'load',controlled:true});},
          learningHead:async()=>({uid:remote.uid,head:remote.head,generation:remote.generation}),watchLearningHead:()=>()=>{}};
        const adapter={watchDeviceStates:()=>()=>{},readDeviceStates:async()=>[...records.values()],
          reportDeviceStatus:async(uid,id,value,guard)=>{guard();const result={...value,sequence:(records.get(id)?.sequence||0)+1,reportedAt:Date.now()};records.set(id,result);return result;}};
        if(peerLockTest)records.set('isolated-peer',{schemaVersion:1,sequence:1,deviceId:'isolated-peer',deviceType:'phone',generation:remote.head.generation,baseline:remote.head,pending:'dirty',hasChanges:true,coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:Date.now()});
        const status=PocketDeviceStatus.attach({adapter,store,uid:remote.uid,deviceType:'tablet',sha:PocketCloudBackup.sha,
          readVersion:PocketDeviceCloud.learningHead,current:()=>PocketEnvironment.mode==='cloud-sync',
          localState:async()=>{
            const meta=JSON.parse(store.getItem(PocketDeviceSync.META)),core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
            const dirty=await PocketLearningContinuation.archivePending(remote.uid);
            return {meta,core,position:JSON.stringify(JSON.parse(store.getItem(dirty?PocketLearningContinuation.KEY:PocketLearningContinuation.CONTROL)||'null')?.position||null),dirty:core!==meta.base||dirty};
          },onChange:value=>PocketDeviceSyncUI.deviceState(value)});
        await status.refresh({report:true});
        if(peerLockTest)window.isolatedPeerRecovery={async complete(){
          const previous=records.get('isolated-peer'),core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
          records.set('isolated-peer',{...previous,sequence:2,pending:'clean',hasChanges:false,reportedAt:Date.now(),coreHash:await PocketCloudBackup.sha(core),positionHash:await PocketCloudBackup.sha('null')});
          await status.refresh({force:true});
        }};
      },peerLockTest);
      if (resetTest && width===402) {
        const before=await page.evaluate(()=>{const store=PocketEnvironment.requireStorage();return JSON.stringify(PocketTransactionEvidence.RECORDS.concat(PocketLearningBackup.KEYS.map(item=>item.key)).map(key=>[key,store.getItem(key)]));});
        const download=page.waitForEvent('download');
        await page.evaluate(()=>document.querySelector('#export-sync-transaction-evidence').click());
        const file=await download;
        const evidence=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
        assert.ok(evidence.protections.some(item=>item.key==='pocket-local-reset-v1'));
        assert.equal(evidence.protections.find(item=>item.key==='pocket-sync-bootstrap-v1').safety[0].result.status,'verified');
        const after=await page.evaluate(()=>{const store=PocketEnvironment.requireStorage();return JSON.stringify(PocketTransactionEvidence.RECORDS.concat(PocketLearningBackup.KEYS.map(item=>item.key)).map(key=>[key,store.getItem(key)]));});
        assert.equal(after,before);
      }
      await page.locator('#cloud-archive-actions [data-action="load"]').click();
      await page.locator('#controlled-cloud-confirm').waitFor({state:'visible'});
      const geometry=await page.locator('#controlled-cloud-confirm').evaluate(node=>({overflow:node.scrollWidth>node.clientWidth,buttons:[...node.querySelectorAll('button')].map(button=>({width:button.getBoundingClientRect().width,height:button.getBoundingClientRect().height}))}));
      assert.equal(geometry.overflow,false);assert.equal(geometry.buttons[0].width,geometry.buttons[1].width);assert.equal(geometry.buttons[0].height,geometry.buttons[1].height);
      if ([402,768,1280].includes(width)) await page.screenshot({path:path.join(output,'confirm-'+width+'.png'),fullPage:true});
      await page.locator('#controlled-cloud-confirm [data-choice="cancel"]').click();
      assert.equal(await page.evaluate(()=>PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')===isolatedRecovery.original),true);
      assert.equal(await page.evaluate(()=>PocketEnvironment.requireStorage().getItem(PocketDeviceSync.META)===isolatedRecovery.meta),true);
      await page.locator('#cloud-archive-actions [data-action="load"]').click();
      await page.locator('#controlled-cloud-confirm [data-choice="receive"]').click();
      try { await page.waitForFunction(()=>document.querySelector('#cloud-archive-result').textContent.includes('接续成功'),{},{timeout:12000}); }
      catch (error) { console.error(await page.evaluate(()=>({result:document.querySelector('#cloud-archive-result').textContent,input:PocketDeviceSyncUI.inputDiagnostics(),page:PocketLearningContinuation.receiveDiagnostics(),receipt:PocketEnvironment.requireStorage().getItem(PocketDeviceSync.RECOVERY)}))); throw error; }
      const result=await page.evaluate(async()=>{
        const store=PocketEnvironment.requireStorage(),bound=JSON.parse(store.getItem(PocketDeviceSync.META)),copy=await PocketSyncVault.read(bound.rescueKey);
        return {exact:store.getItem('cognivex-pocket-state')===isolatedRecovery.remote.snapshot.backup.rawState,memory:JSON.stringify(PocketLearningMemoryEvidence.snapshot())===store.getItem('cognivex-pocket-state'),
          saved:copy.local.rawState===isolatedRecovery.original,valid:(await PocketLearningBackup.verify(JSON.stringify(copy.local))).valid,conflict:bound.conflict,phase:JSON.parse(store.getItem(PocketDeviceSync.RECOVERY)).value.phase,
          navigation:PocketNavigation.current(),journal:store.getItem(PocketDeviceSync.JOURNAL),pageOverflow:document.documentElement.scrollWidth>innerWidth};
      });
      assert.equal(result.exact,true);assert.equal(result.memory,true);assert.equal(result.saved,true);assert.equal(result.valid,true);assert.equal(result.conflict,false);assert.equal(result.phase,'complete');assert.equal(result.journal,null);assert.equal(result.navigation.page,'video-learning');assert.equal(result.navigation.view,'question');assert.equal(result.pageOverflow,false);
      if (resetTest) assert.equal(await page.evaluate(()=>PocketEnvironment.requireStorage().getItem('pocket-local-reset-v1')),null);
      if ([402,768,1280].includes(width)) await page.screenshot({path:path.join(output,'restored-'+width+'.png'),fullPage:true});
      const originalCore=await page.evaluate(()=>PocketEnvironment.requireStorage().getItem('cognivex-pocket-state'));
      if (width===402) {
        const safety=await page.evaluate(async()=>{const bound=JSON.parse(PocketEnvironment.requireStorage().getItem(PocketDeviceSync.META));return (await PocketSyncVault.read(bound.rescueKey)).local;});
        const restoreContext=await browser.newContext({viewport:{width:402,height:900},serviceWorkers:'block'});
        await restoreContext.route('**/*',async route=>{
          const requested=new URL(route.request().url());
          if(requested.origin!==new URL(url).origin)return route.abort();
          const file=path.resolve(root,requested.pathname.replace('/Cognivex-Pocket/','')||'index.html');
          if(!file.startsWith(root+path.sep))return route.abort();
          try{return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}
        });
        await restoreContext.addInitScript(entries=>{for(const entry of entries)if(entry.content!==null)localStorage.setItem(entry.key,entry.content);},safety.entries);
        const restoredPage=await restoreContext.newPage();await restoredPage.goto(url,{waitUntil:'networkidle'});
        assert.equal(await restoredPage.evaluate(()=>PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')),safety.rawState);
        assert.equal(await restoredPage.evaluate(()=>JSON.stringify(PocketLearningMemoryEvidence.snapshot())),safety.rawState);
        await restoreContext.close();
        if(peerLockTest)await page.evaluate(()=>isolatedPeerRecovery.complete());
        await page.evaluate(()=>{
          PocketLearning.showHome();
          const store=PocketEnvironment.requireStorage(),meta=JSON.parse(store.getItem(PocketDeviceSync.META));
          store.setItem(PocketDeviceSync.META,JSON.stringify({...meta,conflict:true}));
          const set=Storage.prototype.setItem;
          Storage.prototype.setItem=function(key,value){
            if (key===PocketDeviceSync.RECOVERY && JSON.parse(value).value.phase==='core-written') { Storage.prototype.setItem=set;throw Error('isolated browser interruption'); }
            return set.call(this,key,value);
          };
        });
        await page.locator('#cloud-archive-actions [data-action="load"]').click();
        await page.locator('#controlled-cloud-confirm [data-choice="receive"]').click();
        await page.waitForFunction(()=>document.querySelector('#cloud-archive-result').textContent.includes('isolated browser interruption'));
        await page.reload({waitUntil:'networkidle'});
        assert.equal(await page.evaluate(()=>PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')),originalCore);
        assert.equal(await page.evaluate(()=>{try{PocketDeviceSync.recoveryReady();return false;}catch(_){return true;}}),true);
        assert.equal(await page.locator('#export-sync-transaction-evidence').evaluate(node=>node.hidden),false);
      }
      await page.evaluate(()=>PocketEnvironment.setMode('local-only'));
      if (width!==402) assert.equal(await page.evaluate(async()=>{try{await isolatedRecovery.engine.acceptedCloudRecovery();return false;}catch(_){return true;}}),true);
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.evaluate(()=>PocketEnvironment.requireStorage().getItem('cognivex-pocket-state')),originalCore);
      results.push({width,passed:true,externalRequestsBlocked:external,errors,result});
      assert.deepEqual(errors,[]);
      await context.close();
    }
    fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));
    console.log(JSON.stringify(results,null,2));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});

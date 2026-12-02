'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
if (!process.env.POCKET_ISOLATED_IPAD_BACKUP) throw Error('Set POCKET_ISOLATED_IPAD_BACKUP to a read-only backup copy');
let harness = fs.readFileSync(path.join(__dirname, 'learning-continuation.browser.cjs'), 'utf8').split('  try {\n    const tablet = await device(1024)')[0];
if (!harness.endsWith('  }\n')) throw Error('Native lifecycle fixture boundary changed');
harness = harness.replace("const root = path.resolve(__dirname, '..'), origin", "const root = process.env.POCKET_PERF_ROOT || path.resolve(__dirname, '..'), origin");
harness = harness.replace('  let offline = new Set(), authority;', `  let offline = new Set(), authority;
  let traffic = [], failNextChunk = false;
  const latency = Number(process.env.POCKET_PERF_LATENCY || 40);
  const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));`);
harness = harness.replace('    await context.addInitScript(() => localStorage', `    await context.addInitScript(${instrument.toString()});
    await context.addInitScript(() => localStorage`);
harness = harness.replace("      try { await route.fulfill({ body: fs.readFileSync(file),", `      try { let body=fs.readFileSync(file);
        if(file.endsWith('cloud-backup.js'))body=body.toString().replace('const chunks = [];','const splitStart=performance.now();const chunks = [];').replace("if (chunks.length > 256)","globalThis.__perf.push({name:'snapshot.splitAndHash',ms:performance.now()-splitStart});if (chunks.length > 256)");
        await route.fulfill({ body,`);
harness = harness.replace("exposeBinding('__cloudRPC', ({ page }, method, args) =>", "exposeBinding('__cloudRPC', async ({ page }, method, args) =>");
harness = harness.replace('      return cloud.adapter[method](...args);', `      const start = performance.now();
      await pause(latency);
      if (failNextChunk && method === 'writeChunk') { failNextChunk=false; throw Error('isolated write failure'); }
      const result = await cloud.adapter[method](...args);
      traffic.push({method,ms:performance.now()-start,upload:Buffer.byteLength(JSON.stringify(args)),download:Buffer.byteLength(JSON.stringify(result) || '')});
      return result;`);
harness += `
  try {
    const tablet = await device(1024), phone = await device(390);
    authority = JSON.parse(supplied);
    const payload = JSON.stringify(authority), id='isolated-authority-snapshot';
    const head={uid:'A',generation:cloud.cycles.get('A').generation,revision:4,snapshotId:id,dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
    cloud.heads.set('A',head);cloud.cycles.get('A').lastRevision=4;
    cloud.manifests.set('A/'+id,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),counts:{materials:50,groups:231,runs:759}});
    cloud.chunks.set('A/'+id+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
    await install(tablet);await install(phone);await pause(1500);
    const report=[];
    async function metrics() {return (await Promise.all([tablet,phone].map(client=>client.page.evaluate(()=>__perf.splice(0))))).flat();}
    async function measure(name,action) {
      await pause(300);await metrics();traffic=[];
      const start=performance.now();await action();const elapsed=performance.now()-start;
      const samples=await metrics(), stages={};
      for(const item of traffic)samples.push({name:'network.'+item.method,ms:item.ms});
      for(const sample of samples){const item=stages[sample.name]||={count:0,total:0,max:0};item.count++;item.total+=sample.ms;item.max=Math.max(item.max,sample.ms);}
      for(const value of Object.values(stages)){value.total=+value.total.toFixed(2);value.max=+value.max.toFixed(2);}
      report.push({name,elapsedMs:+elapsed.toFixed(2),requests:traffic.length,uploadBytes:traffic.reduce((total,item)=>total+item.upload,0),downloadBytes:traffic.reduce((total,item)=>total+item.download,0),methods:traffic.reduce((out,item)=>(out[item.method]=(out[item.method]||0)+1,out),{}),stages});
      console.log(name+': '+elapsed.toFixed(0)+'ms, requests='+traffic.length);
    }
    async function settled(client) {
      await client.page.waitForFunction(()=>__perf.some(item=>item.name==='transport.inspectSync'));
      await saved(client);
    }
    await measure('unchanged foreground',async()=>{await foreground(tablet);await settled(tablet);});
    await measure('unchanged reopen and mock auth restoration',async()=>{await tablet.page.reload({waitUntil:'networkidle'});await tablet.page.evaluate(()=>{const start=performance.now();__auth({uid:'A'});__perf.push({name:'auth.injectedCallback',ms:performance.now()-start});});await settled(tablet);sameCore(await core(tablet.page),await core(phone.page));});
    await measure('saved note',async()=>{
      await foreground(phone);
      await tablet.page.evaluate(()=>{const next=PocketStorage.updateState(PocketStorage.loadState(),state=>{state.materials[0].summary=(state.materials[0].summary||'')+' 隔离性能验收';});PocketSyncMemory.apply(next);});
      await saved(tablet);await caughtUp(phone);sameCore(await core(phone.page),await core(tablet.page));
    });
    await measure('video step and cross-device resume',async()=>{
      await foreground(phone);await tablet.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await advance(tablet);
      await saved(tablet);await caughtUp(phone);await phone.page.waitForFunction(()=>PocketNavigation.current().page==='video-learning');
    });
    await measure('reverse direction task advance',async()=>{await foreground(tablet);await advance(phone);await saved(phone);await caughtUp(tablet);sameCore(await core(tablet.page),await core(phone.page));});
    await measure('position only',async()=>{await foreground(phone);await tablet.page.evaluate(()=>PocketVideoLearningUI.open({view:'intro',learningMode:'topDown'}));await tablet.page.evaluate(()=>PocketLearningContinuation.capture());await saved(tablet);await caughtUp(phone);});
    await measure('new native Run record',async()=>{await foreground(phone);await tablet.page.evaluate(()=>{const next=PocketStorage.updateState(PocketStorage.loadState(),state=>{const material=state.materials.find(item=>item.groups.some(group=>!group.questionsInactive));state.activeSessionType='learning';state.currentSession={materialId:material.id,currentStep:'output',mode:'review'};PocketExecutor.startRun(state,{groupIndex:material.groups.findIndex(group=>!group.questionsInactive),mode:'review'});});PocketSyncMemory.apply(next,{deferNavigation:true});PocketNavigation.resumeLearning({page:'learning'});});await saved(tablet);await caughtUp(phone);sameCore(await core(tablet.page),await core(phone.page));});
    await measure('offline reconnect',async()=>{offline.add(phone.context);await phone.page.evaluate(()=>dispatchEvent(new Event('offline')));await phone.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await advance(phone);await pause(1200);await foreground(tablet);offline.delete(phone.context);await phone.page.evaluate(()=>dispatchEvent(new Event('online')));await saved(phone);await caughtUp(tablet);});
    await measure('failed upload and safe retry',async()=>{await foreground(phone);failNextChunk=true;await advance(tablet);await tablet.page.waitForFunction(()=>document.getElementById('device-sync-status').textContent==='同步失败，等待重试。');await tablet.page.evaluate(()=>PocketDeviceCloud.requestSync(0));await saved(tablet);await caughtUp(phone);});
    await measure('concurrent offline conflict',async()=>{
      offline.add(phone.context);offline.add(tablet.context);
      for(const client of [phone,tablet])await client.page.evaluate(()=>dispatchEvent(new Event('offline')));
      await tablet.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await advance(tablet);
      await phone.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await phone.page.locator('#video-learning-system').getByRole('button',{name:'下一题',exact:true}).click();await pause(1200);
      const original=await core(phone.page);offline.delete(tablet.context);await tablet.page.evaluate(()=>dispatchEvent(new Event('online')));await saved(tablet);
      offline.delete(phone.context);await phone.page.evaluate(()=>dispatchEvent(new Event('online')));await phone.page.waitForFunction(()=>JSON.parse(localStorage.getItem(PocketDeviceSync.META)).conflict===true);sameCore(await core(phone.page),original);
    });
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    const output={environment:'isolated Edge actual app + memory adapter; artificial per-request latency, not Firebase production or Emulator',latencyMs:latency,backupBytes:Buffer.byteLength(supplied),cases:report};
    if(process.env.POCKET_PERF_OUTPUT)fs.writeFileSync(process.env.POCKET_PERF_OUTPUT,JSON.stringify(output,null,2));
    console.log(JSON.stringify(output,null,2));
  } finally {for(const context of contexts)await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});`;
vm.runInNewContext(harness, {require,__dirname,process,console,Buffer,URL,setTimeout,setImmediate,performance}, {filename:__filename});

function instrument() {
  globalThis.__perf=[];
  const record=(name,start)=>__perf.push({name,ms:performance.now()-start});
  const wrap=(api,names,prefix)=>Object.fromEntries(Object.entries(api).map(([key,value])=>[key,names.includes(key)&&typeof value==='function'?function(...args){const start=performance.now();try{const result=value.apply(api,args);if(result?.then)return result.finally(()=>record(prefix+'.'+key,start));record(prefix+'.'+key,start);return result;}catch(error){record(prefix+'.'+key,start);throw error;}}:value]));
  const intercept=(name,transform)=>{let current;Object.defineProperty(globalThis,name,{configurable:true,get:()=>current,set:value=>{current=transform(value);}});};
  intercept('PocketCloudBackup',api=>({...api,createEngine(...args){return wrap(api.createEngine(...args),['setUser','inspectSync','commitSync'],'transport');}}));
  intercept('PocketLearningBackup',api=>wrap(api,['create','createFromEntries','verify'],'backup'));
  intercept('PocketStorage',api=>wrap(api,['loadState','saveState','updateState'],'storage'));
  intercept('PocketSyncMemory',api=>wrap(api,['apply'],'memory'));
  intercept('PocketLearningContinuation',api=>wrap(api,['capture','plan','accept','renderIncoming'],'position'));
  intercept('PocketSyncVault',api=>({...wrap(api,['save','read'],'safety'),create(...args){return wrap(api.create(...args),['save','read'],'safety');}}));
  const timer=globalThis.setTimeout.bind(globalThis);
  globalThis.setTimeout=(fn,delay,...args)=>{const start=performance.now();return timer(()=>{if([250,1000].includes(delay))record('queue.'+delay+'ms',start);fn(...args);},delay);};
  const digest=crypto.subtle.digest.bind(crypto.subtle);
  crypto.subtle.digest=async(...args)=>{const start=performance.now();try{return await digest(...args);}finally{record('sha256',start);}};
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){const start=performance.now();try{return set.call(this,key,value);}finally{if(key==='cognivex-pocket-state')record('local.save',start);}};
  const stringify=JSON.stringify;
  JSON.stringify=function(...args){const start=performance.now(),result=stringify(...args);if(result?.length>100000)record('serialize.largeJSON',start);return result;};
}

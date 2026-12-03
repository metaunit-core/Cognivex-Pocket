'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
assert.ok(process.env.POCKET_HANDOFF_FIXTURES,'private isolated fixture path required');
const directory=process.env.POCKET_HANDOFF_FIXTURES,candidateText=fs.readFileSync(path.join(directory,'Pocket-offline-candidate.json'),'utf8');
const backup=role=>JSON.parse(fs.readFileSync(path.join(directory,role+'-original.json'),'utf8'));
const original=fs.readFileSync(path.join(__dirname,'learning-continuation.browser.cjs'),'utf8');
const setup=original.slice(0,original.indexOf('  try {\n    const tablet')).replace('(async () => {','return (async () => {');
const boot=new Function('require','__dirname',setup+'\nreturn {device,install,cloud,core,errors,external,offline,setAuthority(value){authority=value;},async close(){for(const context of contexts)await context.close();await browser.close();}};})();');
const sha=text=>createHash('sha256').update(text).digest('hex');
(async()=>{
 const app=await boot(require,__dirname);
 try {
  app.cloud.rotate('c23393e2-e582-4183-ac3f-baf9eecbd183');app.cloud.cycles.get('A').protocolVersion=3;
  const authority=backup('cloud'),payload=JSON.stringify(authority),head={uid:'A',generation:app.cloud.cycles.get('A').generation,revision:4,snapshotId:'isolated-existing-binding4',dataHash:sha(JSON.stringify(authority.entries.map(entry=>[entry.key,entry.content])))};
  app.cloud.heads.set('A',head);app.cloud.cycles.get('A').lastRevision=4;
  app.cloud.manifests.set('A/'+head.snapshotId,{...head,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(payload),payloadHash:sha(payload),exportedAt:authority.exportedAt,counts:{materials:51,groups:233,runs:763}});
  app.cloud.chunks.set('A/'+head.snapshotId+'/0',{uid:'A',generation:head.generation,index:0,content:payload,hash:sha(payload)});
  const tablet=await app.device(1024),phone=await app.device(390);app.setAuthority(authority);
  const alerts=[];
  for(const device of [tablet,phone])device.page.on('dialog',async dialog=>{if(dialog.type()==='alert')alerts.push(dialog.message());await dialog.accept();});
  await app.install(tablet);await app.install(phone);
  const latest={...head,revision:8,snapshotId:'isolated-real-cloud8'};
  app.cloud.heads.set('A',latest);app.cloud.cycles.get('A').lastRevision=8;
  app.cloud.manifests.set('A/'+latest.snapshotId,{...app.cloud.manifests.get('A/'+head.snapshotId),...latest});
  app.cloud.chunks.set('A/'+latest.snapshotId+'/0',{uid:'A',generation:latest.generation,index:0,content:payload,hash:sha(payload)});
  const markers=async page=>page.evaluate(()=>JSON.stringify(['pocket-local-reset-v1','pocket-reset-handoff-v1','pocket-sync-bootstrap-v1'].map(key=>[key,localStorage.getItem(key)])));
  const tabletMarkers=await markers(tablet.page),phoneMarkers=await markers(phone.page);
  await tablet.page.evaluate(source=>{
   for(const entry of source.entries)if(entry.content===null)localStorage.removeItem(entry.key);else localStorage.setItem(entry.key,entry.content);
   PocketDeviceSync.invalidate();PocketSyncMemory.apply(JSON.parse(source.rawState));
  },backup('ipad'));
  await phone.page.evaluate(()=>PocketDeviceSync.invalidate());
  const beforeTablet=await app.core(tablet.page),beforePhone=await app.core(phone.page);
  const openControls=async page=>page.evaluate(()=>{for(const id of ['pocket-settings','backup-advanced','device-sync-settings','oneoff-conflict-controls'])document.getElementById(id).open=true;});
  await openControls(phone.page);
  const downloaded=phone.page.waitForEvent('download');
  await phone.page.locator('[data-handoff="phone-check"]').click();
  const proof=JSON.parse(fs.readFileSync(await (await downloaded).path(),'utf8'));
  const originalCommit=app.cloud.adapter.commit;
  let lostAck=true;
  app.cloud.adapter.commit=async(...args)=>{await originalCommit(...args);if(lostAck){lostAck=false;throw Error('isolated lost acknowledgement');}};
  await openControls(tablet.page);
  await tablet.page.locator('#oneoff-conflict-file').setInputFiles(path.join(directory,'Pocket-offline-candidate.json'));
  await tablet.page.locator('#oneoff-phone-proof').setInputFiles({name:'Pocket-phone-handoff-proof.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(proof))});
  await tablet.page.locator('[data-handoff="ipad"]').click();
  await tablet.page.waitForFunction(()=>document.getElementById('oneoff-conflict-result').textContent.startsWith('已停止：'));
  const failed=await tablet.page.locator('#oneoff-conflict-result').textContent();
  assert.match(failed,/lost acknowledgement/);assert.equal(app.cloud.heads.get('A').revision,9);assert.equal(await app.core(tablet.page),beforeTablet);
  await tablet.page.reload({waitUntil:'networkidle'});await tablet.page.evaluate(()=>__auth({uid:'A'}));
  const originalMemory=await tablet.page.evaluate(()=>{globalThis.__oneoffMemory=PocketSyncMemory;globalThis.PocketSyncMemory={apply(){throw Error('isolated memory stopped');}};return true;});assert.equal(originalMemory,true);
  const applyFailure=await tablet.page.evaluate(async()=>{try{await PocketDeviceCloud.conflictHandoff('ipad',{confirmed:true});return '';}catch(error){return error.message;}});
  assert.match(applyFailure,/回退尚未确认/);
  assert.equal(await tablet.page.evaluate(()=>JSON.parse(localStorage.getItem(PocketConflictHandoff.KEY)).phase),'applying');
  await tablet.page.reload({waitUntil:'networkidle'});await tablet.page.evaluate(()=>__auth({uid:'A'}));
  const recovery=await tablet.page.evaluate(()=>PocketDeviceCloud.conflictHandoff('ipad',{confirmed:true}));
  assert.equal(recovery.reloadRequired,true);assert.equal(await app.core(tablet.page),beforeTablet);
  await tablet.page.reload({waitUntil:'networkidle'});await tablet.page.evaluate(()=>__auth({uid:'A'}));
  const result=await tablet.page.evaluate(()=>PocketDeviceCloud.conflictHandoff('ipad',{confirmed:true}));assert.equal(result.complete,true);assert.equal(result.revision,9);assert.equal(app.cloud.stats.commits,1);
  const candidate=JSON.parse(candidateText),expectedCore=JSON.stringify(['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'].map(key=>[key,candidate.entries.find(entry=>entry.key===key)?.content??null]));
  assert.equal(await app.core(tablet.page),expectedCore);
  assert.equal(await tablet.page.evaluate(()=>PocketNavigation.current().page),'relearning');
  assert.equal(await tablet.page.evaluate(()=>PocketRelearning.checkpoint(PocketStorage.loadState()).batchId),JSON.parse(candidate.rawState).relearning.id);
  const latestPhone=JSON.parse(fs.readFileSync(process.env.POCKET_HANDOFF_PHONE_CURRENT,'utf8'));
  const phoneExtra=await phone.page.evaluate(backup=>{
   localStorage.setItem('cognivex-pocket-state',backup.rawState);
   PocketSyncMemory.apply(JSON.parse(backup.rawState));
   const key=PocketDeviceSync.META,meta=JSON.parse(localStorage.getItem(key));
   localStorage.setItem(key,JSON.stringify({...meta,conflictReport:{reason:'updated conflict diagnostics'}}));
   return localStorage.getItem('cognivex-pocket-state');
  },latestPhone);
  assert.equal((await app.core(phone.page))!==beforePhone,true);
  const retained=await phone.page.evaluate(async()=>{
   const raw=localStorage.getItem('cognivex-pocket-state');
   localStorage.setItem('cognivex-pocket-state',JSON.stringify({...JSON.parse(raw),newPhoneNote:'must retain'}));
   try{await PocketDeviceCloud.conflictHandoff('phone',{confirmed:true});return '';}catch(error){return error.message;}
   finally{localStorage.setItem('cognivex-pocket-state',raw);}
  });
  assert.match(retained,/已授权舍弃的重学状态不一致/);assert.equal(app.cloud.stats.commits,1);
  const bindingRejection=await phone.page.evaluate(async()=>{
   const key=PocketDeviceSync.META,raw=localStorage.getItem(key),meta=JSON.parse(raw);
   localStorage.setItem(key,JSON.stringify({...meta,base:meta.base+' '}));
   try{await PocketDeviceCloud.conflictHandoff('phone',{confirmed:true});return '';}catch(error){return error.message;}
   finally{localStorage.setItem(key,raw);}
  });
  assert.match(bindingRejection,/绑定凭据变化：base/);
  const rollback=await phone.page.evaluate(async()=>{
   const memory=PocketSyncMemory;let once=true;
   globalThis.PocketSyncMemory={...memory,apply(...args){if(once){once=false;throw Error('isolated phone apply failed');}return memory.apply(...args);}};
   try{await PocketDeviceCloud.conflictHandoff('phone',{confirmed:true});return '';}catch(error){return error.message;}
   finally{globalThis.PocketSyncMemory=memory;}
  });
  assert.match(rollback,/isolated phone apply failed/);
  assert.equal(await phone.page.evaluate(()=>localStorage.getItem('cognivex-pocket-state'))===phoneExtra,true);
  assert.equal(app.cloud.stats.commits,1);
  await phone.page.reload({waitUntil:'networkidle'});await phone.page.evaluate(()=>__auth({uid:'A'}));
  await openControls(phone.page);await phone.page.locator('[data-handoff="phone"]').click();
  await phone.page.waitForFunction(()=>PocketConflictHandoff.complete());
  assert.ok(alerts.some(message=>message.includes('本次交接完成，revision 9 已完整核验')));
  assert.equal(await app.core(phone.page),expectedCore);assert.equal(await markers(tablet.page),tabletMarkers);assert.equal(await markers(phone.page),phoneMarkers);
  assert.equal(app.cloud.stats.commits,1);
  assert.equal(await phone.page.evaluate(async()=>{
   const operation=JSON.parse(localStorage.getItem(PocketConflictHandoff.KEY));
   const saved=await PocketSyncVault.read(operation.phoneTaskSafety);
   return saved.copy.local.rawState;
  }),phoneExtra);
  assert.equal(await phone.page.evaluate(()=>PocketCloudBackup.resetHandoffComplete()),true);
  for(const device of [tablet,phone]){
   await device.page.evaluate(()=>PocketDeviceSyncUI.render({status:'交接完成'}));
   assert.equal(await device.page.locator('#oneoff-conflict-controls').isVisible(),false);
   await device.page.reload({waitUntil:'networkidle'});await device.page.evaluate(()=>__auth({uid:'A'}));assert.equal(await app.core(device.page),expectedCore);
  }
  await tablet.page.evaluate(()=>PocketNavigation.navigate({page:'home'}));
  await tablet.page.locator('#cloud-archive-actions [data-action="save"]').click();await tablet.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('保存成功'));
  await phone.page.evaluate(()=>PocketNavigation.navigate({page:'home'}));
  await phone.page.locator('#cloud-archive-actions [data-action="load"]').click();await phone.page.waitForFunction(()=>document.getElementById('cloud-archive-result').textContent.startsWith('接续成功'));
  assert.equal(await app.core(phone.page),await app.core(tablet.page));assert.equal(app.cloud.heads.get('A').revision,10);
  assert.deepEqual(app.external,[]);assert.deepEqual(app.errors,[]);
  const out=path.join(__dirname,'../artifacts/firebase-emulator-tools/oneoff-handoff');fs.mkdirSync(out,{recursive:true});await phone.page.screenshot({path:path.join(out,'completed-phone.png')});
  console.log('PASS full real-backup browser lifecycle: original historical protections/binding retained, read-only phone proof, lost acknowledgement, postcommit/recovery interruption, restart safe rollback, no duplicate commit, exact candidate on both devices, iPad task resumed, spent entry, normal save/load, zero external requests');
 }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

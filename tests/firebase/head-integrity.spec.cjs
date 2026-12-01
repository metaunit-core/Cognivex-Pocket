'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {initializeTestEnvironment} = require('@firebase/rules-unit-testing');
const {doc,getDocFromServer,setDoc,updateDoc} = require('firebase/firestore');
const {local} = require('../helpers/pocket-cloud-fixture.cjs');
(async () => {
  if (!/^(localhost|127\.0\.0\.1):8085$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw Error('Only isolated local emulator port 8085 is allowed');
  const environment = await initializeTestEnvironment({projectId:'demo-pocket-backup-test',firestore:{rules:fs.readFileSync(path.join(__dirname,'../../firestore.rules'),'utf8')}});
  let engine;
  try {
    await environment.clearFirestore();
    const db = environment.authenticatedContext('A').firestore();
    const read = async suffix => {const snapshot=await getDocFromServer(doc(db,'users/A/'+suffix));return snapshot.exists()?snapshot.data():null;};
    const adapter = {head:()=>read('backup/head'),generation:()=>read('backup/generation'),manifest:(_,id)=>read('snapshots/'+id),chunk:(_,id,index)=>read('snapshots/'+id+'/chunks/'+index)};
    const device = local({adapter}); device.engine.dispose();
    engine = device.context.PocketCloudBackup.createEngine({adapter,passive:true});
    await engine.setUser({uid:'A'});
    const backup = await device.context.PocketLearningBackup.create();
    const content = JSON.stringify(backup), sha = device.context.PocketCloudBackup.sha;
    const generation='integrity-generation-0001', snapshotId='integrity-snapshot';
    const dataHash=await sha(JSON.stringify(backup.entries.map(entry=>[entry.key,entry.content])));
    const head={uid:'A',generation,revision:1,snapshotId,dataHash};
    await environment.withSecurityRulesDisabled(async context=>{
      const admin=context.firestore();
      await setDoc(doc(admin,'users/A/backup/generation'),{uid:'A',generation,protocolVersion:3,rulesVerified:true,lastRevision:1});
      await setDoc(doc(admin,'users/A/backup/head'),head);
    });
    assert.equal((await adapter.head()).snapshotId,snapshotId);
    assert.equal(await adapter.manifest('A',snapshotId),null);
    await assert.rejects(engine.inspectSync(),/快照描述无效/);
    const manifest={uid:'A',generation,revision:1,formatVersion:1,status:'complete',chunkCount:1,bytes:Buffer.byteLength(content),payloadHash:await sha(content),dataHash};
    await environment.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'users/A/snapshots/'+snapshotId),manifest));
    await assert.rejects(engine.inspectSync(),/分片缺失或损坏/);
    await environment.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'users/A/snapshots/'+snapshotId+'/chunks/0'),{uid:'A',generation,index:0,content,hash:await sha(content)}));
    const checked=await engine.inspectSync();
    assert.equal(checked.snapshot.report.valid,true);
    assert.equal(checked.snapshot.backup.rawState,backup.rawState);
    await environment.withSecurityRulesDisabled(async context=>updateDoc(doc(context.firestore(),'users/A/snapshots/'+snapshotId+'/chunks/0'),{content:'corrupted'}));
    await assert.rejects(engine.inspectSync(),/分片缺失或损坏/);
    console.log('PASS real SDK + local Firestore emulator: dangling head refused, missing chunks refused, native complete SHA-256 verification and corrupt chunk refusal.');
  } finally {engine?.dispose();await environment.cleanup();}
})().catch(error=>{console.error(error);process.exitCode=1;});

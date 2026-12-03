'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync(path.join(__dirname,'device-sync.test.cjs'),'utf8');
const prefix=original.slice(0,original.indexOf('(async () => {')).replace('activationAllowed: true,','activationAllowed: true, manualOnly: true,');
const {device,cloud}=new Function('require','__dirname',prefix+'\nreturn {device,cloud};')(require,__dirname);
const wait=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,10));}assert.fail('reminder did not settle');};
(async()=>{
  const a=device(),b=device();
  try {
    await a.login();await a.transport.bindLocal(await a.transport.compare());await b.login();await a.initialize();await b.initialize();
    await a.sync.setUser({uid:'A'});await b.sync.setUser({uid:'A'});
    assert.deepEqual(JSON.parse(JSON.stringify(a.sync.view().archiveReminder)),{save:false,load:false,unknown:false,conflict:false,reason:''});
    const commits=cloud.stats.commits,base=a.store.get('cognivex-pocket-state');
    a.edit(state=>{state.materials[0].title='isolated saved progress';});
    await wait(()=>a.sync.view().archiveReminder.save);
    cloud.stats.fail=true;await assert.rejects(a.sync.archive('save'));assert.equal(a.sync.view().archiveReminder.save,true);assert.equal(a.sync.view().archiveReminder.unknown,true);
    cloud.stats.fail=false;await a.sync.archive('save');assert.equal(a.sync.view().archiveReminder.save,false);
    assert.equal(cloud.stats.commits,commits+1);
    await b.sync.setUser({uid:'A'});assert.equal(b.sync.view().archiveReminder.load,true);assert.equal(b.sync.view().archiveReminder.save,false);
    assert.equal(b.store.get('cognivex-pocket-state'),base,'head checks never receive learning data');
    b.input(true);await assert.rejects(b.sync.archive('load'),/输入/);assert.equal(b.sync.view().archiveReminder.load,true);
    b.input(false);await b.sync.archive('load');assert.equal(b.sync.view().archiveReminder.load,false);assert.equal(b.sync.view().archiveReminder.save,false);
    b.context.PocketLearningContinuation={archivePending:async()=>true};
    b.sync.request();await wait(()=>b.sync.view().archiveReminder.save);delete b.context.PocketLearningContinuation;
    a.edit(state=>{state.materials[0].title='remote progress';});await a.sync.archive('save');
    b.edit(state=>{state.materials[0].title='local progress retain';});await b.sync.setUser({uid:'A'});
    assert.equal(b.sync.view().archiveReminder.conflict,true);assert.equal(b.sync.view().archiveReminder.save,true);assert.equal(b.sync.view().archiveReminder.load,true);
    const protectedState=b.store.get('cognivex-pocket-state');await assert.rejects(b.sync.archive('load'),/本机有尚未上传/);assert.equal(b.store.get('cognivex-pocket-state'),protectedState);
    let reads=0;const head=cloud.adapter.head;cloud.adapter.head=async(...args)=>{reads++;return head(...args);};
    await b.sync.setUser({uid:'A'});const before=reads;for(let i=0;i<20;i++)b.sync.request(0);await new Promise(resolve=>setTimeout(resolve,20));assert.equal(reads,before,'foreground burst reuses recent head');
    const commit=cloud.adapter.commit;
    cloud.adapter.commit=async(...args)=>{await commit(...args);a.edit(state=>{state.materials[0].title='new edit during upload';});};
    a.edit(state=>{state.materials[0].title='upload in flight';});
    await assert.rejects(a.sync.archive('save'),/保存期间本机发生修改/);
    assert.equal(a.sync.view().archiveReminder.save,true);
    assert.equal(JSON.parse(a.store.get('cognivex-pocket-state')).materials[0].title,'new edit during upload');
    console.log('PASS archive reminders: local progress/position, verified save/load, offline and input failure retention, independent-change protection, head-only burst coalescing and local-only isolation.');
  } finally {await a.stop();await b.stop();}
})().catch(error=>{console.error(error);process.exitCode=1;});

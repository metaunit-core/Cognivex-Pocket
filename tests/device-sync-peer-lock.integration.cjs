'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const test=fs.readFileSync(path.join(__dirname,'device-sync.test.cjs'),'utf8'),prefix=test.slice(0,test.indexOf('(async () => {')).replace('activationAllowed: true,','activationAllowed: true, manualOnly: true,');
const {device,cloud}=new Function('require','__dirname',prefix+'\nreturn {device,cloud};')(require,__dirname);
(async()=>{
 const target=device();let blocked=false,action='save',passed=0;
 try{
  await target.login();await target.transport.bindLocal(await target.transport.compare());await target.initialize();
  target.context.PocketDeviceStatus={changed(){},assertSync(value){if(blocked&&['save','load'].includes(value||action))throw Object.assign(Error('isolated peer dirty'),{code:'PEER_DIRTY_LOCKED'});}};
  target.edit(state=>{state.materials[0].title='synthetic independent progress';});
  const local=target.store.get('cognivex-pocket-state'),commits=cloud.stats.commits;
  blocked=true;await assert.rejects(target.sync.archive('save'),/peer dirty/);assert.equal(cloud.stats.commits,commits);assert.equal(target.store.get('cognivex-pocket-state'),local);passed++;
  blocked=false;cloud.stats.onWrite=()=>{blocked=true;};
  await assert.rejects(target.sync.archive('save'),/peer dirty/);assert.equal(cloud.stats.commits,commits);assert.equal(target.store.get('cognivex-pocket-state'),local);passed++;
  action='load';await assert.rejects(target.sync.archive('load'),/peer dirty/);assert.equal(target.store.get('cognivex-pocket-state'),local);passed++;
  console.log(JSON.stringify({passed,scope:'Real sync/backup engine with synthetic in-memory adapter; peer risk injected after chunk upload, before authoritative head commit. No Firebase.'}));
 }finally{await target.stop();}
})().catch(error=>{console.error(error);process.exitCode=1;});

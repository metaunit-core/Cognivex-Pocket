'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync(path.join(__dirname,'device-sync.test.cjs'),'utf8');
const prefix=original.slice(0,original.indexOf('(async () => {'));
const {device,cloud}=new Function('require','__dirname',prefix+'\nreturn {device,cloud};')(require,__dirname);
(async()=>{
  const target=device();
  try {
    await target.login();await target.transport.bindLocal(await target.transport.compare());await target.initialize();
    const baseline=new Map(target.store),commits=cloud.stats.commits,applied=target.applied();
    target.context.PocketNavigation={current:()=>({page:'home'})};
    const cases=[
      ['输入保护',()=>target.input(true)],
      ['页面保护',()=>{target.context.PocketLearningContinuation.canReceive=()=>false;}],
      ['学习原文与同步基线不同：cognivex-pocket-state',()=>{const state=JSON.parse(target.store.get('cognivex-pocket-state'));state.secret='never print learning text';target.store.set('cognivex-pocket-state',JSON.stringify(state));}],
      ['绑定元数据在核验期间变化：pocket-device-sync-v1；字段：lastCloudSaveAt',()=>{const key=target.context.PocketDeviceSync.META,meta=JSON.parse(target.store.get(key));target.store.set(key,JSON.stringify({...meta,lastCloudSaveAt:123}));}],
      ['学习位置在核验期间变化：test-position',()=>target.store.set('test-position','changed')]
    ];
    for(const [reason,change] of cases){
      target.store.clear();for(const [key,value]of baseline)target.store.set(key,value);target.input(false);
      target.context.PocketLearningContinuation={KEY:'test-position',CONTROL:'test-control',canReceive:()=>true,plan:async()=>null,
        receiveDiagnostics:()=>({engaged:true,hidden:false,openWindows:[],lastInteraction:{event:'click',tag:'BUTTON',id:'example'},capturing:false})};
      target.context.PocketDeviceSyncUI={inputDiagnostics:()=>({pending:[],focused:{tag:'INPUT',id:'example',type:'text'}})};
      let protectedState;
      target.options.exclusive=work=>{change();protectedState=new Map(target.store);return work();};
      await assert.rejects(target.sync.archive('load'),error=>{
        assert.ok(error.message.includes(reason),reason);assert.ok(error.message.includes('本地恢复尚未开始'));
        assert.equal(error.message.includes('never print learning text'),false);return true;
      });
      assert.deepEqual(target.store,protectedState);assert.equal(target.applied(),applied);assert.equal(cloud.stats.commits,commits);
    }
    console.log('PASS receive diagnostics: all five existing guards identify their reason; no local apply, journal, cloud write or learning text disclosure.');
  } finally {await target.stop();}
})().catch(error=>{console.error(error);process.exitCode=1;});

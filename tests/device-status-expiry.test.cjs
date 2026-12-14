'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto,createHash} = require('node:crypto');
const listeners = new Map();
const context = {crypto:webcrypto,setTimeout,clearTimeout,addEventListener:(name,handler)=>listeners.set(name,handler),removeEventListener:name=>listeners.delete(name),document:{visibilityState:'visible',addEventListener:(name,handler)=>listeners.set(name,handler),removeEventListener:name=>listeners.delete(name)}};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../js/device-status.js'),'utf8'),context);
const api = context.PocketDeviceStatus;
const base = {generation:'generation-test',revision:5,snapshotId:'five'};
const digest = value=>createHash('sha256').update(value).digest('hex');
const flush = async()=>{for(let index=0;index<12;index++) await Promise.resolve();};
let passed = 0;
async function scenario(name,work) {
 let clock=1000000,valid=true,callback,reads=0,writes=0,heads=0;
 const tasks=new Map(),cancelled=[],records=new Map(); let next=0;
 const local={meta:{...base},core:'core',position:'position',dirty:false};
 const peer={schemaVersion:1,sequence:1,deviceId:'peer',deviceType:'tablet',generation:base.generation,baseline:base,coreHash:digest('core'),positionHash:digest('position'),pending:'clean',hasChanges:false,reportedAt:clock};
 const timer=(handler,delay)=>{const id=++next;tasks.set(id,{handler,due:clock+delay});return id;};
 const clear=id=>{if(tasks.has(id))cancelled.push(tasks.get(id).handler);tasks.delete(id);};
 const adapter={watchDeviceStates:(_,handler)=>{callback=handler;return()=>{};},readDeviceStates:async()=>{reads++;return [peer];},reportDeviceStatus:async(_,id,value)=>{writes++;return {...value,sequence:1,reportedAt:clock};}};
 const device=api.create({adapter,store:{getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)},uid:'A',deviceType:'phone',sha:async value=>digest(value),localState:async()=>local,readVersion:async()=>{heads++;return {head:base};},current:()=>valid,now:()=>clock,setTimer:timer,clearTimer:clear});
 device.start();
 await device.refresh({report:true});
 const env={device,peer,local,tasks,cancelled,records,get clock(){return clock;},set clock(value){clock=value;},emit:()=>callback([peer]),invalidate:()=>{valid=false;},counts:()=>[reads,writes,heads],fire:async()=>{const due=[...tasks].filter(([,value])=>value.due<=clock);for(const[id,value]of due){tasks.delete(id);value.handler();}await flush();}};
 try {await work(env);passed++;console.log('PASS',name);} finally {device.stop();}
}
(async()=>{
 await scenario('fresh confirmed reports show both',async e=>assert.equal(e.device.view().both,true));
 await scenario('natural expiry automatically downgrades with zero cloud IO',async e=>{const before=e.counts();e.clock+=120000;await e.fire();assert.equal(e.device.view().both,false);assert.equal(e.device.view().kind,'unknown');assert.deepEqual(e.counts(),before);});
 await scenario('new peer report rearms deadline and old callback cannot change view',async e=>{e.clock+=1000;e.peer.reportedAt=e.clock;e.peer.sequence++;e.emit();await flush();const before=JSON.stringify(e.device.view());for(const handler of e.cancelled)handler();await flush();assert.equal(JSON.stringify(e.device.view()),before);assert.equal(e.device.view().both,true);});
 await scenario('fresh authority allows local-only agreement when peer expires',async e=>{e.clock+=119000;await e.device.refresh();e.clock+=1000;await e.fire();assert.equal(e.device.view().both,false);assert.equal(e.device.view().kind,'A');assert.match(e.device.view().reason,/本机与云端已核验一致/);});
 await scenario('foreground immediately rechecks delayed background expiry',async e=>{e.clock+=120001;listeners.get('visibilitychange')();await flush();assert.equal(e.device.view().both,false);});
 await scenario('dirty risk survives report expiry',async e=>{e.peer.pending='dirty';e.peer.hasChanges=true;e.emit();await flush();e.clock+=240000;listeners.get('focus')();await flush();assert.equal(e.device.view().kind,'D');assert.equal(e.device.view().blocked,true);});
 await scenario('invalidated head cannot claim local agreement',async e=>{e.device.invalidateVersion();await flush();assert.equal(e.device.view().kind,'unknown');});
 await scenario('account or mode change invalidates callbacks',async e=>{const before=JSON.stringify(e.device.view());e.invalidate();e.clock+=120001;await e.fire();assert.equal(JSON.stringify(e.device.view()),before);});
 await scenario('generation change does not reuse success',async e=>{e.local.meta={...base,generation:'new'};listeners.get('pageshow')();await flush();assert.equal(e.device.view().kind,'F');assert.notEqual(e.device.view().both,true);});
 await scenario('stop removes lifecycle handlers and timers',async e=>{e.device.stop();assert.equal(listeners.size,0);assert.equal(e.tasks.size,0);});
 console.log(`${passed} expiry scenarios passed`);
})().catch(error=>{console.error(error);process.exitCode=1;});

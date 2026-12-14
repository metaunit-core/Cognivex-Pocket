'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/task06-device-status');
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const results=[];
 try {
  for(const width of [320,375,390,402,430,768,1280]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   let external=0;
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://metaunit-core.github.io'){external++;return route.abort();}
    const file=path.resolve(root,url.pathname.replace('/Cognivex-Pocket/','')||'index.html');
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)]||'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}
   });
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto('https://metaunit-core.github.io/Cognivex-Pocket/',{waitUntil:'networkidle'});
   const result=await page.evaluate(async()=>{
    const store=PocketEnvironment.requireStorage(),core=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
    const meta={uid:'isolated-task06',version:2,generation:'isolated_task06_generation',revision:5,snapshotId:'five',base:core,conflict:false};
    store.setItem(PocketDeviceSync.META,JSON.stringify(meta));
    const head={uid:meta.uid,generation:meta.generation,revision:5,snapshotId:'five',dataHash:'a'.repeat(64)};
    PocketEnvironment.setMode('cloud-sync');
    window.PocketDeviceCloud={accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),learningHead:async()=>({head,generation:{uid:meta.uid,generation:meta.generation,lastRevision:5,protocolVersion:3,rulesVerified:true},uid:meta.uid}),watchLearningHead:()=>()=>{},requestSync(){}};
    PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
    const records=new Map();let reads=0,writes=0,bytes=0,localDirty=false,clock=Date.now();
    const adapter={watchDeviceStates:()=>()=>{},readDeviceStates:async()=>{reads++;return [...records.values()];},reportDeviceStatus:async(uid,id,value,guard)=>{guard();writes++;bytes+=new TextEncoder().encode(JSON.stringify(value)).length;const result={...value,sequence:(records.get(id)?.sequence||0)+1,reportedAt:Date.now()};records.set(id,result);return result;}};
    const start=performance.now();
    const session=PocketDeviceStatus.attach({adapter,store,uid:meta.uid,deviceType:'phone',sha:PocketCloudBackup.sha,readVersion:PocketDeviceCloud.learningHead,now:()=>clock,
     current:()=>PocketEnvironment.mode==='cloud-sync',localState:async()=>({meta,core,position:'null',dirty:localDirty}),onChange:value=>PocketDeviceSyncUI.deviceState(value)});
    await session.refresh({report:true});
    const elapsed=performance.now()-start;
    const firstWrites=writes;
    await session.refresh({report:true});
    if(writes!==firstWrites)throw Error('Repeated identical report');
    records.set('tablet',{schemaVersion:1,uid:meta.uid,deviceId:'tablet',deviceType:'tablet',generation:meta.generation,baseline:meta,pending:'dirty',coreHash:'b'.repeat(64),positionHash:'c'.repeat(64),reportedAt:1});
    clock+=5001;
    await session.refresh({report:true});await PocketCloudSession.check();
    if(PocketCloudSession.state().kind!=='peer-dirty')throw Error('Known peer dirty not protected');
    let blocked=false;try{PocketCloudSession.assertWrite('cognivex-pocket-state');}catch(_){blocked=true;}
    if(!blocked)throw Error('Bottom write protection bypass');
    document.querySelector('#cloud-session-dialog')?.close();
    const after=JSON.stringify(PocketDeviceSync.KEYS.map(key=>[key,store.getItem(key)]));
    if(after!==core)throw Error('Core data changed');
    return {reads,writes,bytes,elapsedMs:elapsed,coreUnchanged:core===after,state:session.view(),build:PocketBuild.view()};
   });
   assert.equal(result.state.kind,'D');assert.equal(result.build.state,'verified');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if([402,768,1280].includes(width))await page.screenshot({path:path.join(output,'peer-dirty-'+width+'.png'),fullPage:true});
   assert.deepEqual(errors,[]);results.push({width,...result,externalRequestsBlocked:external});await context.close();
  }
  fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

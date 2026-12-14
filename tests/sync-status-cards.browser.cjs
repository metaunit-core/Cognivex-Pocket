'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/sync-status-cards-20261214');
const origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const baseline=cp.execFileSync('git',['show','a151351:js/device-sync-ui.js'],{cwd:root,encoding:'utf8'});
const current=fs.readFileSync(path.join(root,'js/device-sync-ui.js'),'utf8');
const colors={red:'rgb(53, 32, 37)',gold:'rgb(48, 39, 25)',green:'rgb(28, 48, 40)',gray:'rgb(33, 37, 47)'};
const foregrounds={red:'rgb(226, 160, 167)',gold:'rgb(232, 191, 98)',green:'rgb(136, 204, 173)',gray:'rgb(165, 175, 190)'};
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const results=[];
 try{
  for(const width of [320,375,390,402,430,768,1280]){
   let previous;
   for(const old of [true,false]){
    const context=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});
    let external=0,requests=0;const errors=[];
    await context.route('**/*',route=>{
     requests++;const url=new URL(route.request().url());
     if(url.origin!==new URL(origin).origin){external++;return route.abort();}
     const file=path.resolve(root,url.pathname.replace('/Cognivex-Pocket/','')||'index.html');
     if(!file.startsWith(root+path.sep))return route.abort();
     try{let body=fs.readFileSync(file);if(old&&file===path.join(root,'js/device-sync-ui.js'))body=Buffer.from(baseline.replace(/^globalThis\.PocketBuild\?\.register\([^\n]*\);/m,current.match(/^globalThis\.PocketBuild\?\.register\([^\n]*\);/m)[0]));
      return route.fulfill({body,contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)]||'application/octet-stream'});
     }catch(_){return route.fulfill({status:404,body:''});}
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin,{waitUntil:'networkidle'});
    const initialRequests=requests;
    await page.evaluate(()=>{
     PocketEnvironment.setMode('cloud-sync');
     window.__cardCalls={archive:0,plan:0,execute:0,cancel:0,check:0,invalidate:0};
     window.__cardMode='success';window.__cardError='网络请求失败，原有学习数据与安全副本保持不变。';
     window.PocketCloudSession={state:()=>({kind:'ready'}),invalidate(){__cardCalls.invalidate++;},async check(){__cardCalls.check++;}};
     window.PocketDeviceCloud={async archive(){__cardCalls.archive++;if(__cardMode==='pending')await new Promise(resolve=>window.__finishCard=resolve);if(['failure','cancel','recovery','recovery-failure'].includes(__cardMode))throw Error(__cardError);},async acceptedCloudRecovery(plan){if(!plan){__cardCalls.plan++;if(__cardMode==='failure')throw Error(__cardError);return{id:'isolated-plan'};}if(plan.cancel)__cardCalls.cancel++;else{__cardCalls.execute++;if(__cardMode==='recovery-failure')throw Error(__cardError);}}};
     PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
     window.__cardStorage=JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]));
     window.__cardSnapshot=()=>({home:document.getElementById('device-sync-status').textContent,hint:document.getElementById('cloud-archive-reminder').textContent,hidden:document.getElementById('cloud-archive-reminder').hidden,result:document.getElementById('cloud-archive-result').textContent,buttons:[...document.querySelectorAll('#cloud-archive-actions button')].map(node=>({text:node.textContent,disabled:node.disabled,attention:node.classList.contains('cloud-archive-attention')})),calls:{...__cardCalls}});
     window.__setCard=(value)=>{PocketDeviceSyncUI.sessionState({kind:'ready',reason:'云端版本已核验'});PocketDeviceSyncUI.render({status:'手动云端存档模式',archiveReminder:{unknown:false}});PocketDeviceSyncUI.deviceState(value);};
    });
    const sequence=[];
    async function capture(name,selector,tone){
     const entry=await page.evaluate(({selector})=>{const node=document.querySelector(selector),style=getComputedStyle(node);return{snapshot:__cardSnapshot(),background:style.backgroundColor,textColor:style.color,card:node.classList.contains('sync-status-card'),overflow:document.documentElement.scrollWidth>innerWidth,htmlUnsafe:!!node.querySelector('img,script'),icons:node.querySelectorAll('svg').length,details:node.querySelectorAll('.sync-status-detail').length};},{selector});
     assert.equal(entry.overflow,false,name);assert.equal(entry.htmlUnsafe,false,name);
     if(!old&&tone){assert.equal(entry.card,true,name);assert.equal(entry.background,colors[tone],name);assert.equal(entry.textColor,foregrounds[tone],name);assert.equal(entry.icons,1,name);}
     if(!old&&tone===null)assert.equal(entry.card,false,name);
     sequence.push({name,...entry.snapshot});
     if(!old&&[402,768,1280].includes(width))await page.locator(selector==='#device-sync-status'?selector:'#cloud-archive-actions').screenshot({path:path.join(output,name+'-'+width+'.png')});
     return entry;
    }
    const cases=await page.evaluate(()=>{
     const meta={generation:'isolated_generation',revision:5,snapshotId:'five'},head={...meta},now=Date.now();
     const report={schemaVersion:1,sequence:1,generation:meta.generation,baseline:meta,pending:'clean',coreHash:'a'.repeat(64),positionHash:'b'.repeat(64),reportedAt:now};
     const options={meta,head,dirty:false,now};
     const classify=patch=>PocketDeviceStatus.classify({...options,...patch});
     const first=classify({complete:true,own:{...report,deviceId:'own',deviceType:'phone'},peers:[{...report,deviceId:'peer',deviceType:'tablet'}]});
     return[
      ['A1',first,'green'],['A2',{...classify({}),reason:'本机与云端已核验一致；其他设备最新状态待核验'},'green'],
      ['B',classify({dirty:true}),'red'],['C',classify({head:{...head,revision:6,snapshotId:'six'}}),'gold'],
      ...['tablet','phone','unknown'].map((deviceType,index)=>['D'+(index+1),classify({peers:[{...report,deviceType,pending:'dirty'}]}),'red']),
      ['E',classify({dirty:true,head:{...head,revision:6,snapshotId:'six'}}),'red'],['F1',classify({meta:{...meta,conflict:true}}),'red'],['F2',classify({protected:true}),'gray'],
      ['unknown',{kind:'unknown',reason:'其他设备状态尚未核验'},'gray'],
      ['D-error',{kind:'D',blocked:true,reason:'其他设备曾报告未上传进度，当前状态核验失败，请先在该设备保存'},'red'],
      ['D-listener',{kind:'D',blocked:true,reason:'设备状态监听中断：网络暂时不可用'},'red'],
      ['unknown-network',{kind:'unknown',reason:'其他设备状态未核验：网络暂时不可用'},'gray']
     ];
    });
    for(const [name,value,tone]of cases){await page.evaluate(value=>__setCard(value),value);const entry=await capture(name,'#cloud-archive-reminder',tone);assert.equal(entry.snapshot.hint,value.reason);if(!old&&['A2','D1','D2','D3'].includes(name))assert.equal(entry.details,1);assert.equal(entry.snapshot.buttons[1].disabled,false,'No dual-button lock '+name);}
    await page.evaluate(()=>{const value={kind:'D',blocked:true,reason:'平板存在未上传的学习进度，请先在对应设备保存至云端'};__setCard(value);PocketDeviceSyncUI.sessionState({kind:'peer-dirty',reason:value.reason});});
    assert.equal((await capture('deduplicated','#device-sync-status','red')).snapshot.hidden,true);
    await page.evaluate(()=>PocketDeviceSyncUI.sessionState({kind:'ready',reason:'云端版本已核验'}));
    assert.equal((await capture('dedup-restored','#cloud-archive-reminder','red')).snapshot.hidden,false);
    for(const [name,kind,reason,tone]of [['checking','checking','正在核验云端版本…','gray'],['cloud-newer','newer','云端存在更新的学习进度。请先从云端接续。','gold'],['conflict','conflict','双方存在不同的新进度或既有冲突，已暂停学习写入；请使用现有冲突诊断和安全备份。','red'],['network','unknown','网络不可用，请联网后重新核验。','gray']]){await page.evaluate(({kind,reason})=>PocketDeviceSyncUI.sessionState({kind,reason}),{kind,reason});await capture(name,'#device-sync-status',tone);}
    await page.evaluate(()=>{PocketDeviceSyncUI.sessionState({kind:'ready',reason:'云端版本已核验'});PocketDeviceSyncUI.setAccountState('loading');});await capture('account-checking','#device-sync-status','gray');
    await page.evaluate(()=>PocketDeviceSyncUI.setAccountState('error','云端账号核验失败，请重新核验。'));await capture('account-error','#device-sync-status','red');
    await page.evaluate(()=>{PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('loading','账号绑定检查');});await capture('data-checking','#device-sync-status','gray');
    await page.evaluate(()=>PocketDeviceSyncUI.setDataState('error','','学习数据完整性核验失败，原数据已保留。'));await capture('data-error','#device-sync-status','red');
    await page.evaluate(()=>{PocketDeviceSyncUI.setDataState('ready');PocketDeviceSyncUI.render({status:'本机学习内容已保存',archiveReminder:{unknown:false}});});await capture('local-save-not-cloud','#device-sync-status',null);
    for(const action of ['save','load']){
     await page.evaluate(action=>{__cardMode='pending';window.__actionCard=PocketDeviceSyncUI.archiveAction(action);},action);
     const working=await capture(action+'-processing','#cloud-archive-result','gray');assert.ok(working.snapshot.buttons.every(node=>node.disabled));
     await page.evaluate(async()=>{__finishCard();await __actionCard;});await capture(action+'-success','#cloud-archive-result','green');
    }
    await page.evaluate(async()=>{__cardMode='failure';__cardError='明确操作失败：'+('<img src=x onerror=alert(1)>长错误原文，'.repeat(20));await PocketDeviceSyncUI.archiveAction('save');});await capture('failure-long','#cloud-archive-result','red');
    for(const mode of ['cancel','recovery','recovery-failure']){
     await page.evaluate(mode=>{__cardMode=mode;window.__actionCard=PocketDeviceSyncUI.archiveAction('load');},mode);
     await page.locator('#controlled-cloud-confirm').waitFor({state:'visible'});
     await page.locator('#controlled-cloud-confirm [data-choice="'+(mode==='cancel'?'cancel':'receive')+'"]').click();
     await page.evaluate(()=>__actionCard);await capture(mode,'#cloud-archive-result',mode==='cancel'?'gray':mode==='recovery'?'green':'red');
    }
    await page.evaluate(()=>__setCard({kind:'A',both:false,reason:'本机与云端已核验一致；其他设备最新状态待核验'}));
    await capture('main-and-result','#cloud-archive-reminder','green');
    assert.equal(await page.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)]))===__cardStorage),true,'UI wrote storage');
    assert.equal(await page.evaluate(()=>typeof PocketDeviceStatus.assertSync),'undefined');
    assert.equal(await page.locator('.peer-sync-locked,.sync-lock-icon').count(),0);
    assert.equal(requests,initialRequests,'Extra UI network request');assert.equal(external,0);assert.deepEqual(errors,[]);
    if(!old){assert.deepEqual(sequence,previous,'Original texts, visibility, buttons or operation calls changed');if([402,768,1280].includes(width)){await page.evaluate(async()=>{__cardMode='success';await PocketDeviceSyncUI.archiveAction('load');});await page.screenshot({path:path.join(output,'home-'+width+'.png'),fullPage:true});}assert.equal(await page.evaluate(()=>PocketBuild.view().state),'verified');}else previous=sequence;
    results.push({width,baseline:old,scenarios:sequence.length,extraRequests:requests-initialRequests,external,coreAndControlUnchanged:true});await context.close();
   }
  }
  fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({passed:results.length,results},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

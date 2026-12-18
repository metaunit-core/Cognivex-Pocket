'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts/paper-guide-20261214'),origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 fs.mkdirSync(output,{recursive:true});const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});const results=[];
 try{
  for(const width of [320,375,390,402,430,768,1280]){
   const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});let requests=0,external=0;const errors=[];
   const initial=seed(2);require('./helpers/original-learning-fixture.cjs')(initial,Date.now());
   const group=initial.materials[0].groups[0];group.runs.push({mode:'review',videoSkipped:true,outputCompleted:false,startedAt:Date.now(),completedAt:null});
   initial.currentSession={materialId:'m1',currentGroupIndex:0,currentRunIndex:group.runs.length-1,currentStep:'output',mode:'review',schedulerState:{phase:'review',newGroupIndex:0,reviewGroupIndex:0}};
   initial.videoLearning={version:1,records:[],guidance:{intro:0,continuous:0,question:3,currentQuestion:2,questionStepVersion:5}};
   await context.addInitScript(initial=>{localStorage.setItem('cognivex-pocket-state',JSON.stringify(initial));window.__paperStats={checks:0,captures:0,reads:0,sync:0};},initial);
   await context.route('**/*',route=>{
    requests++;const url=new URL(route.request().url());if(url.origin!==new URL(origin).origin){external++;return route.abort();}
    const file=path.resolve(root,url.pathname.replace('/Cognivex-Pocket/','')||'index.html');if(!file.startsWith(root+path.sep))return route.abort();
    try{let body=fs.readFileSync(file);if(file.endsWith('cloud-session.js'))body=Buffer.from(body.toString().replace('async function check() {','async function check() { globalThis.__paperStats.checks++;'));
     if(file.endsWith('learning-continuation.js'))body=Buffer.from(body.toString().replace('function capture(options) {','function capture(options) { globalThis.__paperStats.captures++;'));
     return route.fulfill({body,contentType:({'.html':'text/html','.css':'text/css','.js':'text/javascript'})[path.extname(file)]||'application/octet-stream'});
    }catch(_){return route.fulfill({status:404,body:''});}
   });
   const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
   const home=page.locator('#paper-study-home > details');assert.equal(await home.count(),1);
   if([402,768,1280].includes(width))await home.screenshot({path:path.join(output,'home-entry-'+width+'.png')});
   await home.locator(':scope > summary').click();
   const canonical=await home.locator('.paper-guide').textContent();
   for(const text of ['01 独立做题','02 核对答案','03 错题与重点题处理','04 电子化积累','统一使用铅笔','只擦除铅笔痕迹，不擦除或修改原题印刷图形。','做对的重点题也需要标记五角星','即使自己的答案错误','本页的指定区域','本页正确答案记录区','工具使用速查'])assert.ok(canonical.includes(text),text);
   assert.deepEqual(await home.locator('.paper-guide-marks strong').allTextContents(),['√','×']);assert.equal(await home.locator('.paper-guide-marks button').count(),0);
   assert.equal(await home.locator('.paper-guide-tools .paper-guide-row').count(),4);assert.equal(await home.locator('.paper-guide-illustration svg text').filter({hasText:/^☆$/}).count(),2);
   if([402,768,1280].includes(width)){
    await home.locator('.paper-guide').screenshot({path:path.join(output,'complete-guide-'+width+'.png')});
    await home.locator('.paper-guide-illustration').screenshot({path:path.join(output,'illustration-'+width+'.png')});
    await home.locator('.paper-guide-tools').screenshot({path:path.join(output,'tools-'+width+'.png')});
   }
   await home.locator(':scope > summary').click();
   await page.evaluate(()=>{
    PocketEnvironment.setMode('cloud-sync');window.__paperMode='ready';window.__paperPeer={kind:'A',blocked:false};
    window.__paperKeys=PocketDeviceSync.KEYS;const store=PocketEnvironment.requireStorage();
    const meta={uid:'paper-isolated',version:2,generation:'paper_isolated_generation',revision:5,snapshotId:'paper-five',base:JSON.stringify(__paperKeys.map(key=>[key,store.getItem(key)])),conflict:false};
    store.setItem('pocket-device-sync-v1',JSON.stringify(meta));window.__paperBase=meta;
    window.PocketDeviceCloud={accountStatus:()=>({state:'signed-in'}),dataStatus:()=>({state:'ready'}),async learningHead(){__paperStats.reads++;const changed=__paperMode==='newer';return {uid:meta.uid,head:{uid:meta.uid,generation:meta.generation,revision:changed?6:5,snapshotId:changed?'paper-six':meta.snapshotId,dataHash:'a'.repeat(64)},generation:{uid:meta.uid,generation:meta.generation,lastRevision:changed?6:5,protocolVersion:3,rulesVerified:true}};},watchLearningHead:()=>()=>{},requestSync(){__paperStats.sync++;}};
    window.PocketDeviceStatus={check:async()=>__paperPeer,state:()=>__paperPeer,invalidateVersion(){},schedule(){},changed(){}};
    PocketDeviceSyncUI.setAccountState('signed-in');PocketDeviceSyncUI.setDataState('ready');
    window.__paperSnapshot=()=>({storage:JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,localStorage.getItem(key)])),nav:JSON.stringify(PocketNavigation.current()),stats:{...__paperStats},session:JSON.stringify(PocketCloudSession.state()),scroll:[scrollX,scrollY],folds:[...document.querySelectorAll('details')].filter(node=>!node.closest('#paper-guide-dialog')).map(node=>[node.className,node.open]),inputs:[...document.querySelectorAll('input,textarea')].filter(node=>!node.closest('#paper-guide-dialog')).map(node=>[node.id,node.value]),unsubmitted:PocketDeviceSyncUI.inputDiagnostics()});
   });
   await page.evaluate(()=>PocketCloudSession.check());
   await home.scrollIntoViewIfNeeded();await home.locator(':scope > summary').focus();await wait(60);
   const homeBefore=await page.evaluate(()=>__paperSnapshot()),homeRequests=requests;
   await home.locator(':scope > summary').click();await home.locator('.paper-guide-heading > h2').click();await home.locator(':scope > summary').focus();await page.keyboard.press('Enter');await wait(60);
   const homeAfter=await page.evaluate(()=>__paperSnapshot());assert.deepEqual({...homeAfter,scroll:homeBefore.scroll},homeBefore,'Cloud-mode home guide changed state');assert.equal(requests,homeRequests);
   let visits=0;
   async function openAndCheck(entry,name){
    await entry.scrollIntoViewIfNeeded();await entry.focus();await wait(60);const before=await page.evaluate(()=>__paperSnapshot()),beforeRequests=requests;
    for(let repeat=0;repeat<2;repeat++){
     await entry.click();const dialog=page.locator('#paper-guide-dialog');await dialog.waitFor({state:'visible'});
     const text=await dialog.locator('.paper-guide').evaluate(node=>{const copy=node.cloneNode(true);copy.querySelector('.paper-guide-close')?.remove();return copy.textContent;});assert.equal(text,canonical,name);
     await dialog.locator('.paper-guide-tools').scrollIntoViewIfNeeded();await dialog.locator('.paper-guide-tools > h3').click();assert.equal(await dialog.evaluate(node=>node.scrollHeight>node.clientHeight),true);
     assert.equal(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth),true,'Dialog overflow');
     if(!repeat&&[402,768,1280].includes(width)){await dialog.evaluate(node=>node.scrollTop=0);await dialog.screenshot({path:path.join(output,name+'-dialog-'+width+'.png')});}
     if(repeat)await page.keyboard.press('Escape');else await dialog.getByRole('button',{name:'关闭纸质题目学习规范'}).click();
     await dialog.waitFor({state:'hidden'});await wait(60);
    }
    assert.deepEqual(await page.evaluate(()=>__paperSnapshot()),before,name+' changed data/navigation/input/folds/session or called check/capture');assert.equal(requests,beforeRequests,name+' extra request');visits++;
   }
   await page.evaluate(()=>PocketLearning.resume());
   await page.locator('#learning-content .knowledge-basic-entries .study-entry').last().click();
   const insight=page.locator('#learning-content .basic-review-insight');await insight.locator('.basic-review-fold-toggle').click();
   await page.locator('#group-latest-accuracy').fill('7/');await wait(60);
   assert.ok((await page.evaluate(()=>PocketDeviceSyncUI.inputDiagnostics().pending)).some(node=>node.id==='group-latest-accuracy'),'Fixture must retain genuinely unsubmitted input');
   await page.evaluate(()=>PocketCloudSession.check());
   assert.equal(await insight.locator('.paper-digital-reminder').count(),1);
   assert.equal(await insight.locator('.paper-digital-reminder > h4').evaluate(node=>getComputedStyle(node).color),'rgb(232, 191, 98)');
   if([402,768,1280].includes(width)){await insight.evaluate(node=>scrollTo(0,node.getBoundingClientRect().top+scrollY-100));await insight.screenshot({path:path.join(output,'review-insight-'+width+'.png')});}
   await openAndCheck(insight.locator('.paper-guide-open'),'review');
   await page.evaluate(()=>{PocketEnvironment.setMode('local-only');const state=PocketStorage.loadState();PocketRelearning.start(state,['m2']);PocketStorage.saveState(state);PocketRelearning.attach({get:()=>PocketStorage.loadState(),save:change=>{const next=PocketStorage.loadState();change(next);PocketStorage.saveState(next);}});PocketRelearning.open();});
   await page.locator('#relearning .knowledge-basic-entries .study-entry').last().click();
   const relearning=page.locator('#relearning .basic-review-insight');await relearning.locator('.basic-review-fold-toggle').click();
   await page.evaluate(()=>{PocketEnvironment.setMode('cloud-sync');const store=PocketEnvironment.requireStorage();__paperBase.base=JSON.stringify(__paperKeys.map(key=>[key,store.getItem(key)]));store.setItem('pocket-device-sync-v1',JSON.stringify(__paperBase));return PocketCloudSession.check();});
   if([402,768,1280].includes(width))await relearning.screenshot({path:path.join(output,'relearning-insight-'+width+'.png')});
   await openAndCheck(relearning.locator('.paper-guide-open'),'relearning');
   for(const [name,mode]of [['question','bottomUp'],['overall','topDown'],['training',null]]){
    await page.evaluate(mode=>{PocketEnvironment.setMode('local-only');PocketVideoLearningUI.open({view:'question',...(mode?{learningMode:mode}:{})});},mode);
    const reflection=page.locator('#video-learning-system .question-reflection-card');if(!await reflection.evaluate(node=>node.open))await reflection.locator(':scope > summary').click();
    if(!await reflection.locator('.question-thinking-process').evaluate(node=>node.open))await reflection.locator('.question-thinking-process > summary').click();
    await page.evaluate(()=>{PocketEnvironment.setMode('cloud-sync');const store=PocketEnvironment.requireStorage();__paperBase.base=JSON.stringify(__paperKeys.map(key=>[key,store.getItem(key)]));store.setItem('pocket-device-sync-v1',JSON.stringify(__paperBase));return PocketCloudSession.check();});
    assert.equal(await reflection.locator(':scope > details').count(),2);assert.equal(await reflection.locator('.question-advanced').count(),0);
    assert.equal(await reflection.locator('.paper-digital-reminder > h4').evaluate(node=>getComputedStyle(node).color),'rgb(232, 191, 98)');
    if(name==='question'&&[402,768,1280].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(output,'question-reflection-'+width+'.png'),fullPage:true});}
    await openAndCheck(reflection.locator('.paper-guide-open'),name);
   }
   const entry=page.locator('#video-learning-system .paper-guide-open');
   for(const kind of ['newer','peer-dirty','conflict','protected']){
    await page.evaluate(async kind=>{const store=PocketEnvironment.requireStorage();__paperMode=kind;__paperPeer=kind==='peer-dirty'?{kind:'D',blocked:true,reason:'平板存在未上传的学习进度，请先在对应设备保存至云端'}:{kind:'A',blocked:false};store.setItem('pocket-device-sync-v1',JSON.stringify({...__paperBase,conflict:kind==='conflict'}));store.removeItem('pocket-device-sync-journal-v1');if(kind==='protected')store.setItem('pocket-device-sync-journal-v1','{}');PocketCloudSession.invalidate();await PocketCloudSession.check();},kind);
    assert.equal(await page.evaluate(()=>PocketCloudSession.state().kind),kind);await openAndCheck(entry,kind);
    const denied=await page.evaluate(()=>{try{PocketCloudSession.assertWrite('cognivex-pocket-state');return false;}catch(error){return error.code==='CLOUD_SESSION_LOCKED';}});assert.equal(denied,true,kind+' actual write must remain protected');
    await page.locator('#cloud-session-dialog').evaluate(node=>node.close());
   }
   const boundaries=await page.evaluate(()=>{
    const entry=document.querySelector('#video-learning-system .paper-guide-open'),path=entry.querySelector('svg path');
    const allowed=target=>PocketReviewUI.isPaperGuideInteraction({type:'click',target});
    const nested=document.createElement('button');nested.textContent='actual-learning-action';entry.append(nested);const nestedDenied=!allowed(nested)&&!allowed(path);nested.remove();
    const clone=entry.cloneNode(true);entry.after(clone);const cloneDenied=!allowed(clone.querySelector('span'));clone.remove();
    const home=document.querySelector('#paper-study-home'),parent=entry.parentElement,next=entry.nextSibling;home.append(entry);const movedDenied=!allowed(entry);parent.insertBefore(entry,next);
    const input=document.createElement('input');entry.append(input);const inputDenied=!PocketReviewUI.isPaperGuideInteraction({type:'beforeinput',target:input})&&!allowed(input);input.remove();
    return {nestedDenied,cloneDenied,movedDenied,inputDenied,legitimateNested:allowed(path)};
   });assert.ok(Object.values(boundaries).every(Boolean),JSON.stringify(boundaries));
   await entry.click();
   const dialogBoundaries=await page.evaluate(()=>{
    const guide=document.querySelector('#paper-guide-dialog .paper-guide'),node=document.createElement('button');node.textContent='实际学习操作';node.id='paper-foreign-operation';window.__foreignRuns=0;node.addEventListener('click',()=>__foreignRuns++);guide.append(node);
    const clone=guide.querySelector('h3').cloneNode(true);guide.append(clone);const cloneDenied=!PocketReviewUI.isPaperGuideInteraction({type:'click',target:clone});clone.remove();
    return cloneDenied&&!PocketReviewUI.isPaperGuideInteraction({type:'click',target:node});
   });assert.equal(dialogBoundaries,true);
   const guardChecks=await page.evaluate(()=>__paperStats.checks);
   await page.locator('#paper-foreign-operation').click();await page.locator('#cloud-session-dialog').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>__foreignRuns),0,'Injected actual operation bypassed protection');assert.ok(await page.evaluate(()=>__paperStats.checks)>guardChecks,'Outside operation skipped original check');
   await page.evaluate(()=>{document.getElementById('paper-foreign-operation').remove();document.getElementById('cloud-session-dialog').close();});
   await page.locator('#paper-guide-dialog').getByRole('button',{name:'关闭纸质题目学习规范'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);assert.equal(external,0);
   results.push({width,visits,boundaries,dialogBoundaries,external,build:await page.evaluate(()=>PocketBuild.view()),safe:true});await context.close();
  }
  fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({passed:results.length,results},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

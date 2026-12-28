'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/learning-scene-20261210');
const {chromium}=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const origin='https://metaunit-core.github.io/Cognivex-Pocket/';
const sceneKey='pocket-local-scene-v1',navKey='pocket-last-view-v1';
const tracked=['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1','pocket-learning-continuation-v1','pocket-learning-continuation-control-v1','pocket-device-sync-v1'];
const results=[],screenshots=[],requests=[],pageErrors=[];let browser;
function initial(){const state=seed(3),at=Date.now()-60000;state.materials.forEach((material,index)=>{material.title=['模拟·函数基础','模拟·几何专题','模拟·阅读'][index];material.subject=index===2?'英语':'数学';material.groupSize=3;material.groups=Array.from({length:2},(unused,groupIndex)=>({...structuredClone(material.groups[0]),id:'scene-'+index+'-'+groupIndex,start:groupIndex*3+1,end:groupIndex*3+3,keyQuestions:String(groupIndex*3+1)}));material.totalGroups=2;material.questionRange='1-6';});require('./helpers/original-learning-fixture.cjs')(state,at);state.currentSession={materialId:'m1',currentGroupIndex:1,currentRunIndex:1,currentStep:'materialComplete',mode:'review',schedulerState:{phase:'complete',newGroupIndex:1,reviewGroupIndex:1}};state.activeSessionType='learning';return state;}
async function makeCloud(state){const filename=path.join(__dirname,'device-sync.test.cjs'),text=fs.readFileSync(filename,'utf8');const fixture=new Function('require','__dirname',text.slice(0,text.indexOf('(async () => {'))+'\nreturn {device,cloud};')(require('node:module').createRequire(filename),__dirname);const device=fixture.device(new Map([['cognivex-pocket-state',JSON.stringify(state)]]));await device.login();await device.transport.bindLocal(await device.transport.compare());await device.initialize();fixture.cloud.entries=[...device.store];await device.stop();return fixture.cloud;}
async function open(options={}){const cloud=options.cloud,context=await browser.newContext({viewport:{width:options.width||402,height:900},serviceWorkers:'block'}),counts={},external=[];
 await context.exposeFunction('sceneCloud',async(method,args)=>{counts[method]=(counts[method]||0)+1;if(!cloud)throw Error('No mock cloud');if(method==='commit')args=args.slice(0,4);return cloud.adapter[method](...args);});
 await context.route('**/*',async route=>{const url=new URL(route.request().url());if(!url.href.startsWith(origin)){external.push(url.href);return route.abort();}const filename=path.resolve(root,url.pathname.slice('/Cognivex-Pocket/'.length)||'index.html');if(!filename.startsWith(root+path.sep))return route.abort();try{let body=fs.readFileSync(filename);if(filename.endsWith('firebase-adapter.js'))body=Buffer.from(body.toString().split('\n').slice(0,4).join('\n')+`export async function connectFirebase(){const adapter={};for(const key of ['head','generation','manifest','chunk','writeChunk','list'])adapter[key]=(...args)=>sceneCloud(key,args);adapter.commit=(uid,id,expected,value,guard)=>{guard();return sceneCloud('commit',[uid,id,expected,value]);};adapter.watchHead=(uid,callback)=>{globalThis.sceneHead=callback;return()=>{globalThis.sceneHead=null;};};return {adapter,observe(callback){queueMicrotask(()=>callback({uid:'A',email:'simulation@example.test'}));return()=>{};},dispose:async()=>{},login:async()=>{},logout:async()=>{},forgot:async()=>{}};}`);return route.fulfill({body,contentType:filename.endsWith('.js')?'text/javascript':filename.endsWith('.css')?'text/css':filename.endsWith('.html')?'text/html':filename.endsWith('.svg')?'image/svg+xml':filename.endsWith('.png')?'image/png':'application/octet-stream'});}catch(_){return route.fulfill({status:404,body:''});}});
 await context.addInitScript(({state,cloud,entries})=>{window.sceneDocument=crypto.randomUUID();if(!localStorage.getItem('scene-test-seed')){for(const [key,value] of entries||[['cognivex-pocket-state',JSON.stringify(state)]])localStorage.setItem(key,value);localStorage.setItem('pocket-device-mode-v1',JSON.stringify({version:1,mode:cloud?'cloud-sync':'local-only',authorized:cloud}));localStorage.setItem('scene-test-seed','yes');}},{state:options.state||initial(),cloud:!!cloud,entries:cloud?.entries});
 const page=await context.newPage();page.on('pageerror',error=>pageErrors.push(error.message));page.on('dialog',dialog=>dialog.dismiss());await page.goto(origin,{waitUntil:'networkidle'});if(cloud){await page.waitForFunction(()=>PocketDeviceCloud.dataStatus().state==='ready');await page.evaluate(()=>PocketCloudSession.check());}return {page,context,counts,external};}
async function edit(page,change){return page.evaluate(change=>{const state=PocketStorage.update(PocketStorage.load(),new Function('state',change));PocketSyncMemory.apply(state,{restoreView:false});},change);}
async function ready(page){await page.evaluate(()=>PocketNavigation.sceneReady());await page.waitForTimeout(30);}
async function snapshot(page){return page.evaluate(keys=>({page:PocketNavigation.current().page,view:PocketNavigation.current(),values:Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)])),scene:localStorage.getItem('pocket-local-scene-v1'),nav:localStorage.getItem('pocket-last-view-v1'),document:sceneDocument,session:PocketCloudSession.state(),settings:document.getElementById('pocket-settings').open,focus:document.activeElement?.tagName}),tracked);}
async function enter(page,kind,index=3,view='question',mode='bottomUp'){if(kind==='video'){await page.evaluate(({index,view,mode})=>{const next=PocketStorage.update(PocketStorage.load(),state=>PocketVideoLearning.saveProgress(state,view,'step',index));PocketSyncMemory.apply(next,{restoreView:false});PocketVideoLearningUI.open({view,learningMode:mode});},{index,view,mode});}else if(kind==='learned')await page.evaluate(()=>PocketNavigation.navigate({page:'learned-content'}));else if(kind==='output'){await edit(page,"const group=state.materials[0].groups[0];group.runs.push({mode:'review',videoSkipped:true,outputCompleted:false,startedAt:Date.now(),completedAt:null});state.currentSession={materialId:'m1',currentGroupIndex:0,currentRunIndex:group.runs.length-1,currentStep:'output',mode:'review',schedulerState:{phase:'review',newGroupIndex:0,reviewGroupIndex:0}};state.activeSessionType='learning';");await page.evaluate(()=>PocketLearning.resume());}else if(kind==='daily'){await edit(page,'PocketDailyReverse.start(state);');await page.evaluate(()=>PocketNavigation.resumeLearning({page:'daily-review'}));}else if(kind==='relearning'){await edit(page,"PocketRelearning.start(state,['m1']);");await page.evaluate(()=>PocketRelearning.open());}else if(kind==='focus'){await edit(page,"PocketFocusReview.add(state,'m1',0,'1,2');PocketFocusReview.create(state,'数学',2,PocketFocusReview.available(state,'数学').slice(0,2).map(question=>question.id));PocketFocusReview.start(state,state.focusReview.groups[0].id);");await page.evaluate(()=>PocketFocusReviewUI.open({subject:'数学',focusGroup:PocketStorage.load().focusReview.groups[0].id}));}await ready(page);}
async function test(name,work){if(process.env.SCENE_TEST_FILTER&&!new RegExp(process.env.SCENE_TEST_FILTER).test(name))return;try{await work();results.push({name,pass:true});console.log('PASS',name);}catch(error){results.push({name,pass:false,error:error.stack});console.error('FAIL',name,error.message);}}
async function reload(page,expected,before){await page.reload({waitUntil:'networkidle'});const after=await snapshot(page);assert.equal(after.page,expected);if(before)assert.deepEqual(after.values,before.values);assert.equal(after.settings,false);assert.ok(!['INPUT','TEXTAREA'].includes(after.focus));return after;}
async function foreground(page){return page.evaluate(()=>{dispatchEvent(new Event('blur'));Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));dispatchEvent(new Event('focus'));});}
async function rawChange(page,change){return page.evaluate(change=>{const state=JSON.parse(localStorage.getItem('cognivex-pocket-state'));new Function('state',change)(state);localStorage.setItem('cognivex-pocket-state',JSON.stringify(state));},change);}
(async()=>{fs.mkdirSync(path.join(out,'screenshots'),{recursive:true});browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
for(const kind of ['video','learned','output','daily','relearning','focus'])await test(kind+' foreground / reload / new document / home',async()=>{const fixture=await open();try{await enter(fixture.page,kind);const before=await snapshot(fixture.page);assert.ok(before.scene);await foreground(fixture.page);await ready(fixture.page);assert.equal((await snapshot(fixture.page)).page,before.page);assert.deepEqual((await snapshot(fixture.page)).values,before.values);const after=await reload(fixture.page,before.page,before);assert.notEqual(after.document,before.document);await fixture.page.close();fixture.page=await fixture.context.newPage();await fixture.page.goto(origin,{waitUntil:'networkidle'});assert.equal((await snapshot(fixture.page)).page,before.page);assert.deepEqual((await snapshot(fixture.page)).values,before.values);await fixture.page.locator('#pocket-home-button').click();await fixture.page.waitForTimeout(50);await reload(fixture.page,'home',before);}finally{await fixture.context.close();}});
for(const [view,count,mode] of [['intro',3,'topDown'],['continuous',4,'topDown'],['question',5,'bottomUp']])for(let index=0;index<count;index++)await test('video '+view+' step '+index,async()=>{const fixture=await open();try{await enter(fixture.page,'video',index,view,mode);const before=await snapshot(fixture.page);await reload(fixture.page,'video-learning',before);assert.equal(await fixture.page.evaluate(view=>PocketVideoLearning.progress(PocketStorage.load())[view],view),index);}finally{await fixture.context.close();}});
for(const issue of ['missing','corrupt','mismatch','invalid-task','same-route-new-batch','same-material-new-run','completed-batch','unrelated','long-delay'])await test('evidence '+issue,async()=>{
 const fixture=await open();
 try{
  await enter(fixture.page,issue==='same-material-new-run'?'output':'relearning');
  if(['missing','corrupt','mismatch'].includes(issue))await fixture.context.addInitScript(issue=>{
   if(issue==='missing')localStorage.removeItem('pocket-local-scene-v1');
   if(issue==='corrupt')localStorage.setItem('pocket-local-scene-v1','{bad');
   if(issue==='mismatch'){const value=JSON.parse(localStorage.getItem('pocket-last-view-v1'));value.outputPage='questions';localStorage.setItem('pocket-last-view-v1',JSON.stringify(value));}
  },issue);
  if(issue==='invalid-task')await rawChange(fixture.page,'state.relearning=null;');
  if(issue==='same-route-new-batch')await rawChange(fixture.page,"state.relearning.id='different-batch';");
  if(issue==='same-material-new-run')await rawChange(fixture.page,"state.materials[0].groups[0].runs[state.currentSession.currentRunIndex].startedAt+=1000;");
  if(issue==='completed-batch')await rawChange(fixture.page,"state.relearning.phase='complete';state.relearning.completedAt=Date.now();");
  if(issue==='unrelated')await rawChange(fixture.page,"state.materials[2].questionSummary='unrelated note';");
  if(issue==='long-delay')await fixture.context.addInitScript(()=>{const original=Date.now;Date.now=()=>original()+90*86400000;});
  const before=await snapshot(fixture.page);
  await reload(fixture.page,['unrelated','long-delay'].includes(issue)?'relearning':'home',before);
 }finally{await fixture.context.close();}
});
await test('task changes without navigation update evidence',async()=>{const fixture=await open();try{await enter(fixture.page,'video');const before=await snapshot(fixture.page);await fixture.page.evaluate(()=>{const next=PocketStorage.update(PocketStorage.load(),state=>PocketVideoLearning.saveProgress(state,'question','step',4));PocketSyncMemory.apply(next,{restoreView:false});});await ready(fixture.page);assert.notEqual((await snapshot(fixture.page)).scene,before.scene);await reload(fixture.page,'video-learning',await snapshot(fixture.page));}finally{await fixture.context.close();}});
await test('local safe exit / reopen',async()=>{const fixture=await open();try{await enter(fixture.page,'video');const before=await snapshot(fixture.page);await fixture.page.locator('#pocket-exit-button').click();await fixture.page.getByText('已安全退出',{exact:true}).waitFor();assert.equal(JSON.parse((await snapshot(fixture.page)).nav).page,'home');await reload(fixture.page,'home',before);}finally{await fixture.context.close();}});
await test('unsubmitted input survives foreground and blocked home',async()=>{const fixture=await open();try{await enter(fixture.page,'output');await fixture.page.evaluate(()=>{const input=document.createElement('textarea');input.id='scene-unsaved';input.value='synthetic unsubmitted note';document.getElementById('learning-content').append(input);PocketDeviceSyncUI.preserveInput(input);});await foreground(fixture.page);assert.equal(await fixture.page.locator('#scene-unsaved').inputValue(),'synthetic unsubmitted note');await fixture.page.locator('#pocket-home-button').click();await fixture.page.waitForTimeout(50);assert.equal(await fixture.page.locator('#scene-unsaved').inputValue(),'synthetic unsubmitted note');}finally{await fixture.context.close();}});
const local=await open();const settled=await local.page.evaluate(()=>PocketStorage.load());await local.context.close();
for(const scenario of ['same','newer','local-change','conflict','network','journal'])await test('cloud '+scenario+' reload / protection / requests',async()=>{
 const cloud=await makeCloud(settled),fixture=await open({state:settled,cloud});
 try{
  await fixture.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await ready(fixture.page);
  if(scenario==='local-change'||scenario==='conflict'){await edit(fixture.page,"state.materials[2].questionSummary='local pending';");await ready(fixture.page);}
  if(scenario==='newer'||scenario==='conflict'){const head=cloud.heads.get('A');cloud.heads.set('A',{...head,revision:head.revision+1,snapshotId:'newer-scene-test'});}
  if(scenario==='network')cloud.adapter.head=async()=>{throw Error('Offline simulated');};
  if(scenario==='journal')await fixture.page.evaluate(()=>localStorage.setItem('pocket-device-sync-journal-v1',JSON.stringify({version:2,phase:'prepared'})));
  const before=await snapshot(fixture.page),countsBefore={...fixture.counts};
  await reload(fixture.page,scenario==='journal'?'home':'video-learning',before);await fixture.page.evaluate(()=>PocketCloudSession.check());
  const after=await snapshot(fixture.page),expected={same:'ready',newer:'newer','local-change':'ready',conflict:'conflict',network:'unknown',journal:'protected'}[scenario];
  if(scenario!=='journal')assert.equal(after.session.kind,expected);
  if(!['same','local-change'].includes(scenario))await assert.rejects(fixture.page.evaluate(()=>PocketStorage.update(PocketStorage.load(),state=>{state.materials[0].questionSummary='forbidden';})));
  assert.equal(fixture.counts.manifest||0,0);assert.equal(fixture.counts.chunk||0,0);
  requests.push({scenario,before:countsBefore,after:{...fixture.counts},state:after.session});
  if(scenario==='network'){cloud.adapter.head=async uid=>cloud.heads.get(uid);await fixture.page.waitForTimeout(50);await fixture.page.evaluate(()=>dispatchEvent(new Event('online')));await fixture.page.waitForTimeout(100);await fixture.page.evaluate(()=>PocketCloudSession.check());assert.equal((await snapshot(fixture.page)).session.kind,'ready');}
 }finally{await fixture.context.close();}
});
await test('cloud manual save / receive / new scene / reload / safe exit',async()=>{
 const cloud=await makeCloud(settled),sender=await open({state:settled,cloud}),receiver=await open({state:settled,cloud});
 try{
  await receiver.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await ready(receiver.page);const previous=await snapshot(receiver.page);
  await enter(sender.page,'video',2);await sender.page.evaluate(()=>PocketDeviceCloud.archive('save'));await ready(sender.page);
  await receiver.page.evaluate(()=>PocketCloudSession.check());
  await receiver.page.evaluate(()=>PocketDeviceCloud.archive('load'));await ready(receiver.page);
  const received=await snapshot(receiver.page);
  assert.notEqual(received.scene,previous.scene);assert.equal(received.page,'video-learning');
  assert.equal(await receiver.page.evaluate(()=>PocketVideoLearning.progress(PocketStorage.load()).question),2);
  const source=await snapshot(sender.page);for(const key of tracked.slice(0,3))assert.equal(received.values[key],source.values[key]);
  await reload(receiver.page,'video-learning',received);
  await receiver.page.evaluate(()=>PocketCloudSession.check());await receiver.page.locator('#pocket-exit-button').click();
  await receiver.page.getByText('已安全退出',{exact:true}).waitFor();await reload(receiver.page,'home',received);
  assert.equal(cloud.stats.commits,2);
  assert.equal(await receiver.page.evaluate(()=>PocketDeviceCloud.accountStatus().state),'signed-in');
  requests.push({scenario:'explicit manual save and receive',sender:sender.counts,receiver:receiver.counts,commits:cloud.stats.commits});
 }finally{await sender.context.close();await receiver.context.close();}
});
await test('cancel cloud exit keeps scene',async()=>{
 const cloud=await makeCloud(settled),fixture=await open({state:settled,cloud});
 try{await enter(fixture.page,'video');const before=await snapshot(fixture.page);await fixture.page.locator('#pocket-exit-button').click();await fixture.page.getByRole('heading',{name:'请先保存至云端',exact:true}).waitFor();await fixture.page.locator('#cloud-session-dialog [data-session="secondary"]').click();const cancelled=await snapshot(fixture.page);assert.equal(cancelled.page,before.page);assert.equal(cancelled.scene,before.scene);for(const key of tracked.slice(0,3))assert.equal(cancelled.values[key],before.values[key]);await reload(fixture.page,'video-learning',cancelled);}finally{await fixture.context.close();}
});
await test('desktop local scene has zero Firebase requests',async()=>{
 const fixture=await open({width:1280});try{await enter(fixture.page,'video');await foreground(fixture.page);await reload(fixture.page,'video-learning',await snapshot(fixture.page));assert.deepEqual(fixture.counts,{});assert.deepEqual(fixture.external,[]);}finally{await fixture.context.close();}
});
await test('scene storage boundary and no false archive reminder',async()=>{
 const cloud=await makeCloud(settled),fixture=await open({state:settled,cloud});
 try{
  await fixture.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));await ready(fixture.page);
  const before=await snapshot(fixture.page),record=JSON.parse(before.scene);
  assert.deepEqual(Object.keys(record).sort(),['routeHash','scopeHash','version']);
  assert.match(record.routeHash,/^[a-f0-9]{64}$/);assert.match(record.scopeHash,/^[a-f0-9]{64}$/);
  assert.equal(await fixture.page.evaluate(()=>PocketLearningBackup.KEYS.some(item=>item.key==='pocket-local-scene-v1')),false);
  assert.equal(await fixture.page.evaluate(()=>PocketDeviceSync.KEYS.includes('pocket-local-scene-v1')),false);
  assert.equal(await fixture.page.evaluate(()=>PocketCloudBackup.DATA_KEYS.includes('pocket-local-scene-v1')),false);
  const labels=await fixture.page.locator('#cloud-archive-actions').innerText();
  await reload(fixture.page,'video-learning',before);
  assert.equal(await fixture.page.evaluate(()=>PocketLearningContinuation.archivePending('A')),false);
  assert.ok(!labels.includes('有新进度尚未上传'));
  assert.ok(!(await fixture.page.locator('#cloud-archive-actions').innerText()).includes('有新进度尚未上传'));
 }finally{await fixture.context.close();}
});
await test('failed safe exit preserves scene and current page',async()=>{
 const fixture=await open();try{
  await enter(fixture.page,'video');const before=await snapshot(fixture.page);
  await fixture.page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='pocket-last-view-v1'&&JSON.parse(value).page==='home')throw Error('simulated navigation quota');return original.call(this,key,value);};});
  await fixture.page.locator('#pocket-exit-button').click();await fixture.page.waitForTimeout(80);
  const after=await snapshot(fixture.page);assert.equal(after.page,before.page);assert.equal(after.nav,before.nav);assert.equal(after.scene,before.scene);assert.deepEqual(after.values,before.values);assert.equal(after.session.exited,false);
 }finally{await fixture.context.close();}
});
await test('startup restoration cannot create learning writes',async()=>{
 const fixture=await open();try{
  await enter(fixture.page,'video');const before=await snapshot(fixture.page);
  await fixture.context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
   const original=PocketVideoLearningUI.open;
   PocketNavigation.register('video-learning',view=>{PocketStorage.update(PocketStorage.load(),state=>{state.materials[0].questionSummary='must not write';});return original(view);});
  }));
  await reload(fixture.page,'home',before);
 }finally{await fixture.context.close();}
});
for(const width of [320,402,768,1280])for(const kind of ['output','relearning'])await test('Notion entry '+kind+' '+width,async()=>{
 const fixture=await open({width});try{await enter(fixture.page,kind);const entry=fixture.page.locator('.review-question-template');await entry.waitFor({state:'visible'});await entry.click();const guide=fixture.page.locator('#study-prompts'),library=guide.locator('a');await guide.waitFor();assert.equal(await library.getAttribute('target'),'_blank');assert.equal(await library.getAttribute('rel'),'noopener noreferrer');assert.equal(await library.getAttribute('href'),'https://app.notion.com/p/432e7fc1a2c780d18309cec4f2454df7?source=copy_link');assert.equal(await entry.evaluate(node=>node.previousElementSibling.className),'output-basic-review');assert.equal(await entry.evaluate(node=>node.nextElementSibling.className),'output-deep-review');assert.equal(await fixture.page.locator('.output-deep-review').evaluate(node=>node.open),false);assert.equal(await fixture.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await guide.locator('.practice-back').click();const before=await snapshot(fixture.page),image=path.join(out,'screenshots',kind+'-'+width+'.png');await fixture.page.screenshot({path:image,fullPage:true});screenshots.push(image);const popup=fixture.context.waitForEvent('page');await entry.click();await library.click();const opened=await popup;await opened.waitForLoadState().catch(()=>{});await opened.close();await guide.locator('.practice-back').click();await ready(fixture.page);assert.deepEqual((await snapshot(fixture.page)).values,before.values);assert.equal((await snapshot(fixture.page)).nav,before.nav);assert.equal((await snapshot(fixture.page)).scene,before.scene);assert.ok(fixture.external.some(url=>url.startsWith('https://app.notion.com/p/432e7fc1a2c780d18309cec4f2454df7')));}finally{await fixture.context.close();}
});
}finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,requests,screenshots,pageErrors,simulated:true},null,2));console.log('SUMMARY',JSON.stringify({pass:results.filter(result=>result.pass).length,fail:results.filter(result=>!result.pass).length,pageErrors}));if(results.some(result=>!result.pass))process.exitCode=1;}})().catch(error=>{console.error(error);process.exitCode=1;});

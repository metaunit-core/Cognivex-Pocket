'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'../..');
const source='C:/Users/Y/Desktop/Pocket-backup-2026-12-01T13-50-23-213Z 3(2).json';
const archive='C:/Users/Y/Desktop/Pocket-learning-archive-2026-11-04T14-14-39-567Z.md';
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const original=fs.readFileSync(source),archiveOriginal=fs.readFileSync(archive),text=original.toString('utf8'),backup=JSON.parse(text);
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pocket-ipad-restore-'));
const url='http://127.0.0.1:43187/';
const archiveText=archiveOriginal.toString('utf8');
const archiveCounts=Object.fromEntries(['Material','Group','Run'].map(name=>[name,Number(archiveText.match(new RegExp(name+'[：:]\\s*(\\d+)'))?.[1])]));
const result={sourceBytes:original.length,sourceSHA256:hash(original),archiveBytes:archiveOriginal.length,archiveSHA256:hash(archiveOriginal),archiveCounts,profile,externalRequests:0,pageErrors:[],stages:[]};
function differences(a,b,p='$',out=[]) {
  if(JSON.stringify(a)===JSON.stringify(b)) return out;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)) {
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])) differences(a[key],b[key],p+'.'+key,out);
  } else out.push(p);
  return out;
}
function compareEntries(actual) {
  return backup.entries.map((entry,i)=>({key:entry.key,exact:entry.content===actual[i].content,semantic:JSON.stringify(entry.content===null?null:JSON.parse(entry.content))===JSON.stringify(actual[i].content===null?null:JSON.parse(actual[i].content)),changedPaths:differences(entry.content===null?null:JSON.parse(entry.content),actual[i].content===null?null:JSON.parse(actual[i].content))}));
}
let context;
async function open() {
  context=await playwright.chromium.launchPersistentContext(profile,{executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',async route=>{
    const request=new URL(route.request().url());
    if(request.origin!==new URL(url).origin){result.externalRequests++;return route.abort();}
    const file=path.resolve(root,'.'+request.pathname.replace(/\/$/,'/index.html'));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[path.extname(file)]||'text/plain'});}catch(_){return route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.on('pageerror',error=>result.pageErrors.push(error.message));
  await page.goto(url,{waitUntil:'networkidle'});return page;
}
const entries=page=>page.evaluate(()=>PocketLearningBackup.KEYS.map(({key})=>({key,content:PocketEnvironment.requireStorage().getItem(key)})));
(async()=>{
  try {
    let page=await open();
    result.nativeVerification=await page.evaluate(async text=>{const r=await PocketLearningBackup.verify(text);return {valid:r.valid,materials:r.materials,groups:r.groups,runs:r.runs,checksumValid:r.checksumValid,scope:r.scope,issues:r.issues};},text);
    assert.equal(result.nativeVerification.valid,true,'native full backup verification failed');
    assert.equal(result.nativeVerification.materials,50);assert.equal(result.nativeVerification.groups,231);assert.equal(result.nativeVerification.runs,759);
    result.restore=await page.evaluate(async text=>{const prepared=await PocketCloudBackup.prepareFileRestore(text);const r=await PocketCloudBackup.restoreFile(prepared);return {restored:r.restored,valid:r.valid};},text);
    result.stages.push({name:'immediatelyAfterNativeRestore',entries:compareEntries(await entries(page))});
    assert.ok(result.stages[0].entries.every(entry=>entry.exact),'native restore must preserve all five raw entries');
    await page.reload({waitUntil:'networkidle'});
    result.stages.push({name:'afterAppReload',entries:compareEntries(await entries(page))});
    result.mode=await page.evaluate(()=>({mode:PocketEnvironment.mode,isTest:PocketEnvironment.isTest,productionSync:PocketDeviceSync.PRODUCTION_ENABLED}));
    result.save=await page.evaluate(()=>{const state=PocketStorage.loadState();PocketStorage.saveState(state);return {notice:PocketStorage.getNotice()};});
    result.stages.push({name:'afterNativeLoadAndSave',entries:compareEntries(await entries(page))});
    await context.close();context=null;
    page=await open();
    result.stages.push({name:'afterBrowserCloseAndReopen',entries:compareEntries(await entries(page))});
    const exported=await page.evaluate(async()=>{const b=await PocketLearningBackup.create();const r=await PocketLearningBackup.verify(JSON.stringify(b));return {entries:b.entries.map(({key,content})=>({key,content})),valid:r.valid,materials:r.materials,groups:r.groups,runs:r.runs};});
    result.reexport={valid:exported.valid,materials:exported.materials,groups:exported.groups,runs:exported.runs,entries:compareEntries(exported.entries)};
    const downloaded=page.waitForEvent('download');
    await page.evaluate(()=>document.getElementById('export-learning-backup').click());
    const download=await downloaded,stream=await download.createReadStream(),buffers=[];for await(const buffer of stream)buffers.push(buffer);
    const downloadedText=Buffer.concat(buffers).toString('utf8');
    result.uiDownload=await page.evaluate(async text=>{const r=await PocketLearningBackup.verify(text);return {valid:r.valid,materials:r.materials,groups:r.groups,runs:r.runs};},downloadedText);
    result.uiDownload.entries=compareEntries(JSON.parse(downloadedText).entries);
    result.smoke=await page.evaluate(()=>{PocketLearning.showHome();const learned=PocketNavigation.navigate({page:'learned-content'});PocketLearning.showHome();const daily=PocketNavigation.navigate({page:'daily-review'});PocketLearning.showHome();PocketLearning.openVideoPanel();PocketLearning.showHome();PocketLearning.resume();return {learned,daily,documentOverflow:document.documentElement.scrollWidth>innerWidth};});
    result.stages.push({name:'afterHomeVideoAndResumeSmoke',entries:compareEntries(await entries(page))});
    for(const stage of result.stages)assert.ok(stage.entries.slice(0,3).every(entry=>entry.exact),stage.name+': learning state or auxiliary learning entries changed');
    assert.ok(result.reexport.entries.slice(0,3).every(entry=>entry.exact),'reexport lost learning data');
    assert.ok(result.uiDownload.entries.slice(0,3).every(entry=>entry.exact),'UI download lost learning data');
    assert.equal(result.externalRequests,0,'unexpected external request was blocked');assert.equal(result.pageErrors.length,0,'page errors detected');
    assert.equal(result.mode.mode,'local-only');assert.equal(result.mode.productionSync,false);
    assert.equal(hash(fs.readFileSync(source)),result.sourceSHA256,'original JSON changed');assert.equal(hash(fs.readFileSync(archive)),result.archiveSHA256,'original archive changed');
    result.originalFilesUnchanged=true;
  } finally {
    if(context)await context.close();
    fs.writeFileSync(path.join(__dirname,'real-ipad-restore-result.json'),JSON.stringify(result,null,2));
  }
  console.log(JSON.stringify({...result,stages:result.stages.map(stage=>({name:stage.name,entries:stage.entries.map(entry=>({...entry,changedPaths:entry.changedPaths.slice(0,30)}))}))},null,2));
})().catch(error=>{console.error(error.message);process.exitCode=1;});

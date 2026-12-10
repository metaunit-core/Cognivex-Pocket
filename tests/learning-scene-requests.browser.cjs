'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'learning-scene.browser.cjs'),'utf8');
const harness=new Function('require','__dirname',source.slice(0,source.indexOf('(async()=>{fs.mkdirSync'))+'\nreturn {chromium,open,makeCloud,ready,enter,snapshot,setBrowser:value=>browser=value};')(require,__dirname);
const originalRead=fs.readFileSync,filename=path.resolve(__dirname,'../js/navigation.js');
const current=originalRead(filename,'utf8'),baseline=Buffer.from(process.env.POCKET_BASELINE_NAV||'','base64').toString();
if(!baseline.includes('function restore()'))throw Error('Missing read-only Git HEAD navigation baseline');
let useBaseline=false;
fs.readFileSync=function(file,...options){
 if(useBaseline&&String(file)===filename){const result=current.split('\n').slice(0,2).join('\n')+'\n'+baseline.replace(/^\/\* pocket-build \*\/\s*globalThis\.PocketBuild\?\.register\([^\n]*\);\s*/,'');return options[0]==='utf8'?result:Buffer.from(result);}
 return originalRead.call(this,file,...options);
};
(async()=>{const browser=await harness.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});harness.setBrowser(browser);const results=[];try{
 const local=await harness.open(),settled=await local.page.evaluate(()=>PocketStorage.load());await local.context.close();
 for(const baselineMode of [true,false]){
  useBaseline=baselineMode;const cloud=await harness.makeCloud(settled),fixture=await harness.open({state:settled,cloud});
  try{await fixture.page.evaluate(()=>PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp'}));if(!baselineMode)await harness.ready(fixture.page);const before={...fixture.counts};await fixture.page.reload({waitUntil:'networkidle'});await fixture.page.evaluate(()=>PocketCloudSession.check());results.push({kind:baselineMode?'HEAD navigation startup':'new local scene startup',before,after:{...fixture.counts},page:await fixture.page.evaluate(()=>PocketNavigation.current().page)});}finally{await fixture.context.close();}
 }
 assert.deepEqual(results[0].before,results[1].before);assert.deepEqual(results[0].after,results[1].after);assert.equal(results[0].page,'home');assert.equal(results[1].page,'video-learning');
 const fixture=await harness.open();let lateRestore;
 try{
  await harness.enter(fixture.page,'video');const before=await harness.snapshot(fixture.page);
  await fixture.context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
   const original=crypto.subtle.digest.bind(crypto.subtle);
   crypto.subtle.digest=async(...args)=>{await new Promise(resolve=>setTimeout(resolve,800));return original(...args);};
  }));
  await fixture.page.reload({waitUntil:'domcontentloaded'});await fixture.page.evaluate(()=>PocketNavigation.navigate({page:'learned-content'}));await fixture.page.waitForTimeout(1000);
  const after=await harness.snapshot(fixture.page);assert.equal(after.page,'learned-content');assert.deepEqual(after.values,before.values);lateRestore={pass:true,page:after.page,coreAndBaselineUnchanged:true};
 }finally{await fixture.context.close();}
 fs.writeFileSync(path.resolve(__dirname,'../artifacts/learning-scene-20261210/request-comparison.json'),JSON.stringify({simulated:true,baselineRegistrationReplacedOnlyInTest:true,results,lateRestore},null,2));console.log('PASS same mock-cloud requests before/after navigation restoration: '+JSON.stringify(results));console.log('PASS late startup validation does not replace a newer user navigation');
}finally{fs.readFileSync=originalRead;await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});

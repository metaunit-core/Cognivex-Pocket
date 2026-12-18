// Run: node tests/navigation.test.cjs. All clocks, DOM and storage are isolated.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname,'executor.test.cjs'),'utf8');
const checks = `(async()=>{
const NAV_KEY='pocket-last-view-v1';
let navNow=new Date(2026,9,9,10).getTime();
class NavDate extends Date {constructor(...args){super(...(args.length?args:[navNow]));} static now(){return navNow;}}
const moduleNames=['storage','grouping','scheduler','history','executor','material-review','external-links','output-sop-data','video-learning','relearning','learning-continuation','navigation','output-sop','review-ui','app','training-sop','practice-readiness'];
const moduleSources=Object.fromEntries(moduleNames.map(name=>[name,fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8')]));
async function navBoot() {
  await app?.context.PocketNavigation?.updateScene();
  const previousView=JSON.parse(data.get(NAV_KEY)||'null'),hasScene=data.has('pocket-local-scene-v1'),beforeBoot=data.get('cognivex-pocket-state');
  const nodes={};
  const Node=require('./helpers/navigation-dom.cjs')(Element,nodes);
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const body=new Node('body'); body.innerHTML=html;
  nodes['pocket-main'].append(nodes['learning-content'],nodes['start-button']);
  body.append(nodes['pocket-main'],nodes['practice-tool'],nodes['pocket-home-button']);
  const listeners={}; const all=()=>[...new Set([...Object.values(nodes),...walk(body)])];
  const document={body,hidden:false,createElement:tag=>new Node(tag),createElementNS:(namespace,tag)=>{const node=new Node(tag);node.namespaceURI=namespace;return node;},createTextNode:text=>{const n=new Node('#text');n.textContent=text;return n;},
    getElementById:id=>nodes[id]||all().find(n=>n.id===id),querySelectorAll:selector=>body.querySelectorAll(selector),querySelector:selector=>body.querySelector(selector),
    addEventListener:(name,fn)=>{(listeners[name]||=[]).push(fn);}};
  const context=vm.createContext({document,Intl,Date:NavDate,URL,localStorage:{getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)},navigator:{userAgent:'Windows'},
    setInterval:()=>1,clearInterval:()=>{},setTimeout,clearTimeout,scrollY:0,scrollTo:(_,y)=>{context.scrollY=y;},
    addEventListener:(name,fn)=>{(listeners[name]||=[]).push(fn);},confirm:()=>false});
  require('./helpers/environment.cjs')(context);
  context.window=context;
  context.PocketStudyGuides={registerEntry(){},active:()=>false,close:()=>false,back:()=>false};
  context.PocketKnowledgeGuides={mountBasic(){}};
  context.PocketCloudBackup={sha:async value=>require('node:crypto').createHash('sha256').update(value).digest('hex')};
  context.PocketLearningMemoryEvidence={snapshot:()=>JSON.parse(data.get('cognivex-pocket-state')||'null')};
  for(const name of moduleNames)vm.runInContext(moduleSources[name],context);
  await Promise.all((listeners.DOMContentLoaded||[]).map(fn=>fn()));
  if(previousView && previousView.page!=='home' && !hasScene){assert.equal(data.get('cognivex-pocket-state'),beforeBoot);context.PocketNavigation.resumeLearning(previousView);}
  return{nodes,document,context,all,listeners};
}
const navLabel=node=>node.textContent+(node.children || []).map(navLabel).join('');
const navClick=async label=>{const node=app.all().find(n=>n.tag==='button'&&navLabel(n)===label);assert.ok(node,'Missing '+label);await node.fire('click');};
const nav=()=>JSON.parse(data.get(NAV_KEY));
const unchanged=before=>assert.equal(data.get('cognivex-pocket-state'),before);
const openOutput=()=>{const entry=app.all().find(node=>node.className==='output-entry'&&node.children.some(child=>child.tag==='strong'&&child.textContent==='训练内化'));assert.ok(entry);assert.ok(!entry.disabled);entry.fire('click');};
data.clear(); app=await navBoot(); assert.ok(text(app).includes('目前没有进行中的学习'));
await app.nodes['start-button'].fire('click'); fill(app,'subject','数学'); fill(app,'title','页面恢复');
const draftSnapshot=data.get('cognivex-pocket-state');
navNow+=3*86400000; app=await navBoot(); assert.equal(app.document.getElementById('title').value,'页面恢复'); unchanged(draftSnapshot);
await app.nodes['pocket-home-button'].fire('click'); assert.equal(nav().page,'home'); unchanged(draftSnapshot);
app=await navBoot(); assert.equal(nav().page,'home'); assert.equal(app.document.getElementById('title'),undefined); unchanged(draftSnapshot);
await app.nodes['start-button'].fire('click'); assert.equal(app.document.getElementById('title').value,'页面恢复');
submit(app); assert.equal(saved().currentSession.currentStep,'grouping');
app=await navBoot(); assert.equal(saved().currentSession.currentStep,'grouping');
const groupingSnapshot=data.get('cognivex-pocket-state');
await app.nodes['pocket-back-button'].fire('click');assert.equal(app.document.getElementById('title').value,'页面恢复');unchanged(groupingSnapshot);
assert.equal(saved().currentSession.currentStep,'grouping');app=await navBoot();assert.equal(app.document.getElementById('title').value,'页面恢复');
submit(app);assert.ok(app.document.getElementById('question-range'));unchanged(groupingSnapshot);
fill(app,'question-range','1-4'); fill(app,'group-size','2'); submit(app);
assert.equal(nav().page,'learning');
const setupOriginSnapshot=data.get('cognivex-pocket-state');
await app.nodes['pocket-back-button'].fire('click');
assert.equal(app.nodes['learning-heading'].textContent,'分组设置');
assert.equal(app.document.getElementById('question-range').value,'1-4');
assert.equal(app.document.getElementById('question-range').readOnly,true);
unchanged(setupOriginSnapshot);assert.equal(saved().currentSession.currentStep,'output');
await navClick('继续当前学习');assert.equal(nav().page,'learning');
const videoSnapshot=data.get('cognivex-pocket-state'); navNow+=7*86400000; app=await navBoot();
assert.equal(saved().currentSession.currentStep,'output'); assert.ok(text(app).includes('OUTPUT')); unchanged(videoSnapshot);
openOutput();
const outputSnapshot=data.get('cognivex-pocket-state'); navNow+=86400000; app=await navBoot();
assert.equal(nav().outputPage,'questions'); assert.equal(saved().currentSession.currentStep,'output'); unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');assert.equal(nav().outputPage,'');unchanged(outputSnapshot);openOutput();
app.document.getElementById('group-key-questions-panel').open=true;app.context.scrollY=220;
(app.listeners.pagehide||[]).forEach(fn=>fn());app=await navBoot();
assert.equal(app.context.scrollY,220);assert.equal(app.document.getElementById('group-key-questions-panel').open,true);unchanged(outputSnapshot);
const entries=app.all().filter(n=>n.className==='output-entry'&&n.children.some(c=>c.textContent==='做题'));
assert.equal(entries.length,1); entries[0].fire('click');
let tool=app.document.getElementById('output-sop');let list=tool.querySelector('#output-methodology-view');
walk(tool).find(n=>n.className?.includes('output-methodology-entry')).fire('click');
let card=list.children.filter(n=>n.tag==='details')[2];card.open=true;card.fire('toggle');card.children.find(n=>n.tag==='button').fire('click');
assert.equal(nav().page,'output-sop');assert.equal(nav().stage,2);
app=await navBoot();tool=app.document.getElementById('output-sop');assert.equal(tool.hidden,false);
assert.ok(walk(tool.querySelector('#output-methodology-view').nextElementSibling).some(n=>n.textContent==='内化｜把高手的路变成自己的路'));unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');assert.ok(tool.querySelector('#output-methodology-view').children.filter(n=>n.tag==='details')[2].open);
await app.nodes['pocket-home-button'].fire('click'); assert.equal(tool.hidden,true); unchanged(outputSnapshot);
await app.nodes['start-button'].fire('click');assert.equal(nav().outputPage,'questions');unchanged(outputSnapshot);
// Optional method B is restored together with its expanded parent stage.
const knowledge=app.all().find(n=>n.className==='output-entry'&&n.children.some(c=>c.textContent==='知识点'));knowledge.fire('click');
tool=app.document.getElementById('output-sop');walk(tool).find(n=>n.className?.includes('output-methodology-entry')).fire('click');card=tool.querySelector('#output-methodology-view').children.filter(n=>n.tag==='details')[1];card.open=true;
card.children.find(n=>n.tag==='button').fire('click');await navClick('方式 B｜知识拆成问题 →');
app=await navBoot();tool=app.document.getElementById('output-sop');assert.ok(walk(tool.querySelector('#output-methodology-view').nextElementSibling).some(n=>n.textContent==='方式 B｜知识拆成问题'));unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');await navClick('方式 C｜看知识出题 →');
app=await navBoot();tool=app.document.getElementById('output-sop');assert.ok(walk(tool.querySelector('#output-methodology-view').nextElementSibling).some(n=>n.textContent==='方式 C｜看知识出题'));unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');assert.ok(walk(tool.querySelector('#output-methodology-view').nextElementSibling).some(n=>n.textContent==='中标准｜独立生成'));unchanged(outputSnapshot);
// All training pages and practice results restore without touching learning state.
await app.nodes['pocket-home-button'].fire('click');await app.nodes['practice-readiness-button'].fire('click');
await app.nodes['training-build'].fire('click');app.nodes['training-status'].value='保留输入';app.nodes['training-status'].fire('input');
app=await navBoot();assert.equal(app.nodes['training-model'].hidden,false);assert.equal(app.nodes['training-status'].value,'保留输入');
app.nodes['training-form'].fire('submit');app=await navBoot();assert.equal(app.nodes['training-prompt'].hidden,false);assert.ok(app.nodes['training-prompt-text'].value.includes('保留输入'));
app.context.PocketPracticeReadiness.show('ready');app=await navBoot();assert.equal(app.nodes['practice-ready-result'].hidden,false);unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');assert.equal(app.nodes['training-prompt'].hidden,false);unchanged(outputSnapshot);
app.context.PocketTrainingSOP.show('detection');app=await navBoot();assert.equal(app.nodes['training-detection'].hidden,false);unchanged(outputSnapshot);
data.set(NAV_KEY,JSON.stringify({page:'listening',subject:'数学',localDate:'2026-10-09'}));
navNow+=2*86400000;app=await navBoot();assert.equal(nav().page,'learning');unchanged(outputSnapshot);
await app.nodes['pocket-home-button'].fire('click');app=await navBoot();assert.equal(nav().page,'home');unchanged(outputSnapshot);
await app.nodes['pocket-back-button'].fire('click');assert.equal(nav().page,'learning');unchanged(outputSnapshot);
await app.nodes['pocket-home-button'].fire('click');
await app.nodes['start-button'].fire('click');assert.equal(saved().currentSession.currentStep,'output');unchanged(outputSnapshot);
// Review queues are resumed on the exact same material/group/step across dates.
while(saved().currentSession.currentStep!=='materialComplete') {
  const step=saved().currentSession.currentStep;
  await navClick(step==='video'?'本组视频看完':step==='output'?'输出达标 → 下一步':'继续');
}
const reviewFixture=saved(),olderMaterial=JSON.parse(JSON.stringify(reviewFixture.materials[0]));olderMaterial.id='navigation-old-material';olderMaterial.title='旧资料导航复习';olderMaterial.addedToReviewAt=1;olderMaterial.groups.forEach((group,index)=>{group.id='navigation-old-group-'+index;group.addedToReviewAt=1;});reviewFixture.materials.unshift(olderMaterial);if(reviewFixture.dailyReverseReview)reviewFixture.dailyReverseReview.saveOrder=[olderMaterial.id,...reviewFixture.materials.slice(1).map(material=>material.id)];app.context.PocketStorage.saveState(reviewFixture);app.context.PocketSyncMemory.apply(reviewFixture,{deferNavigation:true});
assert.equal(app.context.PocketLearning.startNewMaterial(),true);assert.equal(app.nodes['learning-heading'].textContent,'新资料');await navClick('返回已学内容区 →');await navClick('当天新学资料复习');
const queueOrigin=data.get('cognivex-pocket-state');await app.nodes['pocket-back-button'].fire('click');
assert.equal(app.nodes['learning-heading'].textContent,'已学内容区');unchanged(queueOrigin);
await navClick('继续复习');unchanged(queueOrigin);
const reviewSnapshot=data.get('cognivex-pocket-state');navNow+=30*86400000;app=await navBoot();
assert.equal(saved().materialReviewSession.currentStep,'output');assert.equal(saved().materialReviewSession.currentGroupIndex,0);unchanged(reviewSnapshot);
await app.nodes['pocket-home-button'].fire('click');app=await navBoot();assert.equal(nav().page,'home');unchanged(reviewSnapshot);
await app.nodes['start-button'].fire('click');assert.equal(saved().activeSessionType,'material-review');unchanged(reviewSnapshot);
console.log('PASS: cross-day basic/grouping/OUTPUT, output subviews and SOP detail/method expansion, training forms/prompts/practice/detection, legacy listening redirect, explicit home and learning-state isolation.');
})();
`;
vm.runInNewContext(source+checks,{require,__dirname,console,URL,setTimeout,clearTimeout},{filename:__filename}).catch(error=>{console.error(error);process.exitCode=1;});

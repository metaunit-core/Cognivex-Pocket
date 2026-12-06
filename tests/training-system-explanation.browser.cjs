'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {seed}=require('./helpers/pocket-learning-ui.cjs');
const playwright=require(path.join(path.dirname(process.execPath),'node_modules/playwright'));
const root=path.resolve(__dirname,'..'),key='pocket-development-v1:cognivex-pocket-state';
const expected=`核心目标：通过针对性训练与持续检测，将知识和方法转化为长期稳定、能够独立迁移的实际能力。
一、能力链模型｜明确练什么
根据不同学科、领域的最终目标，拆解需要掌握的知识、思维方法和具体能力。
明确：
目标能力： 最终需要独立完成什么？
达标标准： 达到什么水平才算掌握？
当前表现： 已经具备哪些能力，哪些仍然薄弱？
能力断点： 是知识、理解、方法选择、执行、熟练度还是迁移存在问题？
核心作用：明确练什么、为什么练、练到什么程度。
二、OUTPUT｜明确怎么练
OUTPUT 是 Cognivex 的完整训练执行体系。
通过视频学习、分组循环、构建解题体系和实战操作，实现从模仿学习到独立解决陌生问题的能力发展。
① 视频三阶段｜学会
通过连续看课、视频分段看和逐题突破，反复尝试、琢磨老师的思路、对标理解、独立重做。
目标：从不会做，到能够不看答案独立做对原题，并解释关键思路。
② 分组循环训练｜巩固与深化
将视频阶段已经学会的题目纳入分组循环，通过反复独立重做、间隔复习和今日复习，减少遗忘，提高熟练度。
在训练过程中，结合训练内化和逐题突破，继续研究已学题目，发现理解断点并针对性补强。
目标：从刚刚会做，到长期记得、熟练做对、深入理解。
③ 构建解题体系｜提炼与贯通
从已学知识和题目中提炼：
题目结构与识别特征
解题突破口
方法选择依据
最优解题路径
方法适用条件与局限
不同题目之间的联系与迁移规律
通过主动回忆、总结、对标和变式训练，将零散的解题经验组织成能够独立调用的体系。
目标：从会做一道题，到理解一类题的解题规律。
④ 实战操作｜独立迁移
面对陌生题、综合题和真实任务，独立完成：
观察结构 → 寻找突破口 → 选择方法 → 执行验证 → 监控修正。
通过限时训练和实际任务检验解题能力。
目标：面对没见过的问题，也能够快速、准确地找到正确路径并独立解决。
三、检测反馈｜判断是否达标
通过 OUTPUT 各环节中的实际表现和专项检测，判断当前能力是否达到能力链模型规定的标准。
发现断点后，选择对应的 OUTPUT 操作：
原题不会 → 视频学习、逐题突破。
原题容易忘或不熟练 → 分组循环、今日复习。
理解不深入 → 训练内化、对标复盘。
方法不会提炼 → 构建解题体系。
陌生题不会迁移 → 实战分析、变式训练、针对性补强。
补强后重新检测，直至达到相应能力标准。
四、核心原则｜通用 OUTPUT × 领域专项能力
能力链模型：领域专项适配
根据不同学科和领域，定义需要训练的具体能力、薄弱表现和达标标准。
解决：
练什么？练到什么程度？
OUTPUT：通用训练框架
提供从学习、模仿、独立重做、循环巩固、深入理解、构建体系到实战迁移的完整训练方法。
根据领域特点与当前能力断点，选择和调整具体操作，不要求所有领域机械执行相同流程。
解决：
怎么练？
检测反馈：闭环优化
通过实际表现检验能力，定位断点，针对性补强，并重新检测。
解决：
练得怎么样？下一步应该补什么？
Cognivex 核心训练闭环
能力链模型：明确目标与达标标准
↓
OUTPUT：视频三阶段 → 分组循环 → 构建解题体系 → 实战操作
↓
实际检测：判断是否达标
↓
定位断点 → 选择对应 OUTPUT 操作 → 针对性补强
↓
再次检测，直到达标
最终目标
从模仿老师到独立做对，从重复练习到长期熟练，从深入理解到构建解题体系，最终能够面对陌生问题，独立识别结构、寻找突破口、选择正确方法并快速准确地解决。
核心公式：
能力链模型（练什么、练到什么程度） × OUTPUT（怎么练） × 检测反馈（是否达标）＝持续发展的独立解决问题能力。`.split('\n');
const server=http.createServer((request,response)=>{
 const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 try{response.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'text/plain');response.end(fs.readFileSync(file));}catch(_){response.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 const origin=`http://127.0.0.1:${server.address().port}`;
 try{
  browser=await playwright.chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  for(const width of [320,390,430,768,1440]){
   const context=await browser.newContext({viewport:{width,height:1024}});
   await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   await context.addInitScript(({key,initial})=>{if(!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify(initial));localStorage.setItem('pocket-development-v1:pocket-last-view-v1',JSON.stringify({page:'home'}));}},{key,initial:seed(2)});
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(origin,{waitUntil:'networkidle'});
   assert.equal(await page.locator('#environment-banner').textContent(),'测试环境｜不会连接 Firebase');
   const before=await page.evaluate(key=>localStorage.getItem(key),key);
   assert.equal(await page.locator('#practice-readiness-button .mechanism-entry-title').textContent(),'Cognivex 核心运行机制');
   assert.equal(await page.locator('#practice-readiness-button .mechanism-entry-subtitle').textContent(),'能力链模型 · OUTPUT · 检测反馈');
   assert.equal(await page.locator('#practice-readiness-button').count(),1);
   assert.ok(await page.locator('#practice-readiness-button').isVisible(),'entry is visible without opening a home panel');
   assert.ok(await page.evaluate(()=>{
    const entry=document.getElementById('practice-readiness-button');
    const header=document.querySelector('#pocket-main > .app-header');
    const navigation=document.getElementById('home-shortcuts');
    return entry.parentElement.className==='home-system-grid'&&header.nextElementSibling.id==='home-system-group'&&entry.getBoundingClientRect().bottom<=navigation.getBoundingClientRect().top;
   }),'entry follows the home header and precedes the four shortcuts');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.locator('#home-learned-shortcut').click();
   const externalEntry=page.locator('#external-information-entry');
   assert.equal(await externalEntry.count(),1);
   assert.equal(await externalEntry.evaluate(node=>node.previousElementSibling.id),'practice-readiness-button');
   assert.deepEqual(await externalEntry.locator('.mechanism-entry-copy > span').allTextContents(),['外部信息补强机制','主动检索 · 辅助理解 · 继续学习']);
   await externalEntry.click();
   const external=page.locator('#training-external-information');
   assert.ok(await external.isVisible());
   const externalText=['外部信息补强机制','核心目标： 当自己和 AI 都无法解决问题时，主动寻找外部资料，辅助理解，继续推进学习。','一、执行流程','明确问题： 找出自己不理解的知识或解题步骤。','提问 AI： 先让 AI 尝试解释和解决。','外部检索： AI 无法解决时，提问AI我提的这个问题专业术语和搜索关键词是什么。通过小红书、微信公众号、搜索引擎等渠道寻找相关资料。','AI 辅助理解： 将找到的资料提供给 AI，让 AI 帮助分析、解释，并核对正确性。','一句话总结： 自己暂时理解关键道理后，用一句话记录学习心得。','继续学习： 停止搜索，返回原来的学习任务。','二、停止深入原则','暂时理解关键道理后，用一句话总结心得，停止搜索，继续学习；后续逐步深化，遇到反复卡点再补强。','三、核心原则','不依赖单一老师、资料或 AI。','AI 无法解决，不代表问题无法解决。','外部资料和 AI 的解释都需要判断、核对。','不追求一次性彻底理解，允许随着后续学习逐步深化。','如果问题反复出现或阻碍后续学习，再针对性深入研究。','四、核心理念','遇到问题不停止，理解到位不过度深入，通过持续学习逐步深化认知。'];
   assert.deepEqual(await external.locator('h1,h2,p,li,.external-information-goal').allTextContents(),externalText);
   assert.equal(await external.locator('button,input,textarea,details').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.reload({waitUntil:'networkidle'});assert.ok(await external.isVisible());
   assert.deepEqual(await external.locator('h1,h2,p,li,.external-information-goal').allTextContents(),externalText);
   await page.locator('#training-back').click();assert.ok(await page.locator('#pocket-main').isVisible());
   assert.equal(await external.isVisible(),false);
   const recallEntry=page.locator('#active-recall-entry');assert.equal(await recallEntry.count(),1);
   assert.equal(await recallEntry.evaluate(node=>node.previousElementSibling.id),'external-information-entry');
   assert.equal(await recallEntry.evaluate(node=>node.nextElementSibling.id),'learning-tips');
   assert.equal(await page.locator('.home-system-grid > *').count(),4);
   await recallEntry.click();
   const recall=page.locator('#training-active-recall');assert.ok(await recall.isVisible());
   assert.deepEqual(await recall.locator('h1,h2,h3,h4,p,li,.recall-scenarios > div,.recall-writing > div').allTextContents(),[
    '主动回忆—内化机制','主动回忆 · 独立输出 · 循环复习','把学过的内容转化成问题，通过主动回忆、独立输出和循环复习，真正消化理解，逐渐形成长期记忆与独立运用能力。',
    '适用场景','课堂笔记','教材内容','题目总结','日常学习类视频','适用于任何新旧知识点的内化理解，取代画线、抄写等表面动作。',
    '日常学习类视频','正常观看视频','不必增加过多操作压力','看完后执行主动回忆—内化机制','第一次学习不必追求永久掌握',
    '第一次内化','将知识转化为能够独立输出的内容',
    '1笔记转问题','把课堂笔记、教材内容、题目总结或视频学习笔记发给 AI。','让 AI 根据笔记内容提出关键理解问题。','题目区','集中展示问题，不显示答案','答案区','答案及解析统一放在末端','目的：把被动阅读变成主动提取知识。',
    '2先口述回忆','不看笔记和答案','回忆老师是怎么讲的','自己先口述回答，并说明为什么','遇到不会的地方，先尝试独立回忆，不要立即查看答案。',
    '3再独立手写','对于重要问题，把答案独立写出来。','数学推导','解题过程','重要概念的逻辑关系','需要准确表达的知识','简单概念可以主要口述，不要求所有问题都手写。',
    '4核对答案，定位断点','对照老师的笔记、讲解或可靠答案。','问自己三个问题','哪里没有回忆出来？','哪里理解错误？','哪一步无法独立解释？','有问题就回到老师对应的讲解，重新理解。',
    '5再次复现','遮住答案','重新口述或手写','独立、正确地解释关键内容','第一次内化不必追求所有内容都达到长期掌握的程度，后续通过循环复习不断深化。',
    '本次内化达标标准','不看笔记和答案，能够独立回答关键问题，讲清楚理由，并在需要时写出完整的关键过程。','如果不能做到','返回对应知识或讲解','补强理解','再次回答',
    '长期循环复习','通过后续复习不断深化内化程度','6纳入复习循环','将值得长期掌握的学习内容纳入原有的新增资料分组及复习机制。','日常视频学习完成后',
    '原始视频','保留知识来源','方便针对性补强','内化内容','笔记 · 关键问题','答案解析 · 心得',
    '关联为同一份学习资料','原始视频＋对应内化内容','新增资料分组','与其他学习资料使用相同的学习机制','统一复习池','正式学习资料','日常视频资料','按照原有机制循环复习']);
   assert.equal(await recall.locator('details,input,textarea,a').count(),0);assert.equal(await recall.locator('button').count(),1);
   assert.equal(await page.locator('#training-back').isVisible(),false);
   assert.deepEqual(await recall.locator('.recall-scope-emphasis').evaluate(node=>{const css=getComputedStyle(node);return [css.color,css.fontWeight];}),['rgb(237, 195, 108)','700']);
   assert.deepEqual(await recall.locator('.recall-number').allTextContents(),['1','2','3','4','5','6']);
   assert.deepEqual(await recall.locator('.recall-phase > span').allTextContents(),['01','02']);
   assert.ok(await recall.locator('.recall-number').evaluateAll(nodes=>nodes.every(node=>{const box=node.getBoundingClientRect();return box.width===30&&box.height===30;})));
   assert.ok(await recall.locator('.recall-phase > span').evaluateAll(nodes=>nodes.every(node=>{const box=node.getBoundingClientRect();return box.width===32&&box.height===32;})));
   assert.equal(await recall.locator('.recall-steps > section').count(),5);assert.equal(await recall.locator('.recall-cycle').count(),1);
   assert.equal(await recall.locator('.recall-connection').textContent(),'第一次内化完成 ≠ 学习结束');
   assert.equal(await recall.locator(':scope > :last-child').getAttribute('class'),'recall-card recall-cycle');
   assert.equal(await recall.locator('.recall-cycle > :last-child').getAttribute('class'),'recall-card recall-gold recall-pool');
   assert.equal(await recall.locator('.recall-pool > :last-child').textContent(),'按照原有机制循环复习');
   for(const omitted of ['后续复习怎么做？','长期掌握标准','一句话心得','AI 提问模板','页面结束'])assert.equal(await recall.getByText(omitted,{exact:true}).count(),0);
   assert.ok(await recall.locator('.recall-grid').evaluateAll(nodes=>nodes.every(node=>{const boxes=Array.from(node.children).map(child=>child.getBoundingClientRect());return boxes.length%2===0&&boxes.every((box,index)=>Math.abs(box.width-boxes[0].width)<1&&box.height===boxes[0].height&&(index%2===0||box.top===boxes[index-1].top&&box.left>boxes[index-1].right));})));
   assert.ok(await recall.locator('svg').evaluateAll(nodes=>nodes.every(node=>{const box=node.getBoundingClientRect();return box.width===box.height&&getComputedStyle(node).stroke!=='none';})));
   assert.deepEqual(await recall.locator('.recall-steps').evaluate(node=>{const css=getComputedStyle(node);return [css.backgroundColor,css.borderTopColor];}),['rgb(27, 38, 53)','rgb(64, 86, 115)']);
   assert.deepEqual(await recall.locator('.recall-cycle').evaluate(node=>{const css=getComputedStyle(node);return [css.backgroundColor,css.borderTopColor];}),['rgb(33, 28, 20)','rgb(184, 148, 72)']);
   assert.ok(await recall.locator('section,.recall-card,.recall-subcard,h1,h2,h3,h4,p').evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth)));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before);
   await page.evaluate(()=>scrollTo(0,0));
   assert.ok(await recall.locator('.recall-header').evaluate(node=>node.getBoundingClientRect().top>=document.getElementById('pocket-back-button').getBoundingClientRect().bottom));
   if(process.env.POCKET_RECALL_SCREENSHOTS){fs.mkdirSync(process.env.POCKET_RECALL_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.POCKET_RECALL_SCREENSHOTS,`active-recall-${width}.png`),fullPage:true});}
   await page.reload({waitUntil:'networkidle'});assert.ok(await recall.isVisible());
   await page.evaluate(()=>PocketNavigation.navigate({page:'training',view:'recall-template'}));
   const templatePage=page.locator('#training-recall-template');assert.ok(await templatePage.isVisible());
   const template=await page.locator('#active-recall-template').inputValue();
   assert.equal(template,`下面是我的学习笔记，请根据笔记内容：
不要一下子全都回答，而是先回答第1个问题，我反馈，然后慢慢往下面方向带

1. 理解： 请用通俗易懂的口语化语言教会我真正理解这些知识，思考产生这个知识是为了解决什么问题
如果我是小孩我会怎么思考容易理解？
如果我是专业的人呢？
我如何用一句话口语化总结心得

2. 记忆： 请教我如何理解性地记住这些知识，并且能够独立回忆。
我如何用一句话口语化总结心得

3、地图：如果我在脑海中回忆笔记内容，回忆的地图是什么样的？

3. 考试： 如果你是出题人，你会怎样考查这些知识？
4. 检测： 请根据笔记内容出一套测试卷，检测我是否真正掌握。
5.运用：我如何运用这些知识在该领域进行创新型思考和实践应用。
严格要求： 试卷题目、答案和解析都必须以我提供的笔记为依据。请先认真学习和理解笔记，再根据笔记内容出题和解答，不要随意编造或超出笔记范围。

试卷分为两种形式：

- 形式一｜互动检测： 你现场出题，我现场选择或回答。每次回答后，你判断正误、讲解原因，帮助我边做题边理解学习。
- 形式二｜整理复习： 形式一全部答完后，把形式一中出现过的题目和答案解析整理成两个独立区域：前面统一为「题目区」，末端统一为「答案解析区」。方便我直接复制到笔记后面，以后遮住答案复习重做。`);
   await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.recallCopied=text;}}}));
   await page.locator('#active-recall-copy').click();assert.equal(await page.evaluate(()=>window.recallCopied),template);
   assert.equal(await page.locator('#active-recall-copy-status').textContent(),'已复制模板');
   await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new Error('denied');};});
   await page.locator('#active-recall-copy').click();assert.equal(await page.locator('#active-recall-copy-status').textContent(),'复制失败，请手动复制上方模板。');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.reload({waitUntil:'networkidle'});assert.ok(await templatePage.isVisible());
   await page.locator('#training-back').click();assert.ok(await recall.isVisible());
   await page.locator('#active-recall-back').click();assert.ok(await page.locator('#pocket-main').isVisible());
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before);
   if(!await page.locator('#home-learned-panel').isVisible())await page.locator('#home-learned-shortcut').click();
   const materialsEntry=page.locator('#learned-material-details');
   assert.equal(await materialsEntry.locator('.mechanism-entry-title').textContent(),'查看资料');
   assert.equal(await materialsEntry.locator('.mechanism-entry-subtitle').textContent(),'浏览已添加的学习资料');
   assert.ok(await materialsEntry.evaluate(button=>{
    const copy=button.querySelector('.mechanism-entry-copy').getBoundingClientRect();
    const arrow=button.querySelector('.mechanism-entry-arrow').getBoundingClientRect();
    return copy.right<=arrow.left&&button.getBoundingClientRect().width<=button.parentElement.getBoundingClientRect().width&&button.getBoundingClientRect().height>=70;
   }),'materials entry uses shared dimensions without overlapping text');
   await materialsEntry.locator('.mechanism-entry-icon').click();
   assert.ok(await page.locator('#materials-dialog').isVisible(),'icon click opens original materials dialog');
   await page.locator('#materials-dialog .materials-dialog-header button').click();
   assert.equal(await page.locator('#materials-dialog').isVisible(),false);
   await materialsEntry.locator('.mechanism-entry-arrow').click();
   assert.ok(await page.locator('#materials-dialog').isVisible(),'arrow click opens the same materials dialog');
   await page.locator('#materials-dialog .materials-dialog-header button').click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'learned panel entry does not overflow');
   assert.ok(await page.locator('#practice-readiness-button').evaluate(button=>{
    const copy=button.querySelector('.mechanism-entry-copy').getBoundingClientRect();
    const arrow=button.querySelector('.mechanism-entry-arrow').getBoundingClientRect();
    return copy.right<=arrow.left&&button.getBoundingClientRect().height>=44;
   }),'entry copy and arrow have separate touch-safe layout');
   await page.locator('#practice-readiness-button').click();
   assert.equal(await page.locator('#training-overview-title').textContent(),'核心运行机制');
   assert.deepEqual(await page.locator('.training-overview-header > *').allTextContents(),['COGNIVEX · CORE MECHANISM','核心运行机制','定义能力目标 · 执行 OUTPUT · 检测反馈 · 持续补强']);
   const overview=page.locator('#training-overview'),card=overview.locator('.training-system-explanation');
   assert.deepEqual(await overview.locator(':scope > *').evaluateAll(nodes=>nodes.map(n=>n.tagName)),['HEADER','SECTION','SECTION','SECTION']);
   assert.deepEqual(await card.evaluate(node=>{
    const copy=node.cloneNode(true);
    copy.querySelectorAll('.training-overview-phase').forEach(fold=>fold.querySelector('.training-overview-content').append(fold.querySelector('.training-overview-goal')));
    copy.querySelectorAll('summary').forEach(summary=>summary.remove());
    return Array.from(copy.querySelectorAll('h2,h3,p,li'),element=>element.textContent);
   }),expected.filter(text=>text!=='二、OUTPUT｜明确怎么练'),'all original body wording remains intact except the explicitly removed duplicate heading');
   assert.equal(await card.locator('h2').count(),5);assert.equal(await card.locator('h3').count(),7);
   assert.equal(await card.locator('li').count(),15);assert.equal(await card.locator('hr').count(),1);
   assert.equal(await card.locator('strong').count(),20);
   assert.equal(await overview.locator('.training-system-explanation').count(),1);
   assert.equal(await card.locator('details').count(),8);
   assert.equal(await card.locator(':scope > details').count(),4);
   assert.equal(await card.locator('details[open]').count(),1);
   assert.equal(await card.locator('.training-overview-output').getAttribute('open'),'');
   assert.equal(await card.locator('.training-overview-tags').count(),0);
   const folds=card.locator('details');
   for(const index of [0,2,3,4,5,6,7]){
    await folds.nth(index).locator(':scope > summary').click();
    assert.equal(await folds.nth(index).getAttribute('open'),'');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded content does not overflow');
   }
   assert.equal(await card.locator('details[open]').count(),8,'all modules and phases open independently');
   for(const index of [0,2,3,4,5,6,7])await folds.nth(index).locator(':scope > summary').click();
   await folds.nth(1).locator(':scope > summary').click();
   assert.equal(await card.locator('details[open]').count(),0);
   await folds.nth(1).locator(':scope > summary').click();
   assert.equal(await card.locator('details[open]').count(),1);
   assert.equal(await card.locator('button,input,a').count(),0,'static explanation introduces no operations');
   const originals=overview.locator(':scope > .practice-condition');
   assert.deepEqual(await originals.locator('h2').allTextContents(),['构建学科能力链模型','OUTPUT｜训练执行体系']);
   assert.deepEqual(await originals.locator(':scope > .practice-number').allTextContents(),['01','02']);
   assert.deepEqual(await originals.first().locator('p').allTextContents(),['给后续刷题和检测建立能力锚点']);
   assert.deepEqual(await originals.locator('button').allTextContents(),['开始构建 →','查看 OUTPUT 执行说明 →']);
   assert.equal(await overview.locator('#training-practice,#training-simulation').count(),0);
   assert.deepEqual(await originals.nth(1).locator('h3').allTextContents(),['01 视频三阶段','02 分组循环','03 构建解题体系','04 实战操作']);
   assert.deepEqual(await originals.nth(1).locator('p').allTextContents(),['从模仿学习到独立解决陌生问题','模仿、琢磨、独立重做 → 学会','循环巩固、训练内化 → 熟练与深化','提炼规律、贯通方法 → 迁移','陌生题独立解题 → 检验能力']);
   const boxes=await overview.locator(':scope > *').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width};}));
   for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].top>=boxes[i-1].bottom,'no card/module overlap');
   assert.equal(boxes[2].width,boxes[3].width);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.POCKET_TRAINING_PREVIEW){fs.mkdirSync(process.env.POCKET_TRAINING_PREVIEW,{recursive:true});await page.locator('#training-overview').screenshot({path:path.join(process.env.POCKET_TRAINING_PREVIEW,`training-system-explanation-${width}.png`)});}
   await page.locator('#training-build').click();assert.ok(await page.locator('#training-model').isVisible());
   await page.locator('#training-back').click();assert.ok(await overview.isVisible());
   await page.locator('#training-output-guide-entry').click();
   const outputGuide=page.locator('#training-output-guide');assert.ok(await outputGuide.isVisible());assert.equal(await overview.isVisible(),false);
   assert.equal(await outputGuide.locator('h1').textContent(),'OUTPUT｜训练执行体系');
   const expectedOutput=expected.slice(expected.indexOf('二、OUTPUT｜明确怎么练')+1,expected.indexOf('三、检测反馈｜判断是否达标'));
   expectedOutput[1]='通过视频三阶段、分组循环、构建解题体系和实战操作，实现从模仿学习到独立解决陌生问题的能力发展。';
   const expectedLoop=['训练闭环',...expected.slice(expected.indexOf('Cognivex 核心训练闭环')+1,expected.indexOf('最终目标'))];
   assert.deepEqual(await outputGuide.locator('h2,h3,p,li').allTextContents(),[...expectedOutput,...expectedLoop]);
   assert.equal(await outputGuide.locator('input,textarea,button').count(),0);
   assert.equal(await outputGuide.locator('li').count(),6);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.reload({waitUntil:'networkidle'});assert.ok(await outputGuide.isVisible());
   assert.deepEqual(await outputGuide.locator('h2,h3,p,li').allTextContents(),[...expectedOutput,...expectedLoop]);
   await page.locator('#training-back').click();assert.ok(await overview.isVisible());
   await page.evaluate(()=>PocketNavigation.navigate({page:'practice',view:'check'}));assert.ok(await page.locator('#practice-tool').isVisible());
   await page.locator('#pocket-back-button').click();assert.ok(await overview.isVisible());
   await page.evaluate(()=>PocketNavigation.navigate({page:'training',view:'detection'}));assert.ok(await page.locator('#training-detection').isVisible());
   await page.locator('#training-detection-overview').click();assert.ok(await overview.isVisible());
   await page.locator('#pocket-home-button').click();assert.ok(await page.locator('#pocket-main').isVisible());
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before);assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS localhost training: exact six-step recall guide, static nested flows and grids, unchanged template/overview/OUTPUT routes, refresh/back, 320/390/430/768/1440px, unchanged learning state.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

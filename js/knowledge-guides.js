/* pocket-build */
globalThis.PocketBuild?.register("js/knowledge-guides.js", "2026.12.06-archive-diag.1-38f9ef164d28", "578aed0414e51395f136c534eed5326387cd3eb2a92ad2818a4b6aeffed3d27a");
(function(global){
  'use strict';
  const guides=global.PocketStudyGuides,ui=guides.ui,text=global.PocketKnowledgeGuideText;
  const {element,heading,card,arrow,flow,graphic,svgNode,line,icon,template}=ui;
  let basicModel=null;
  const questionPrompt='这是我刚刚通过视频学习的知识点。\n\n请从最基础的定义、公式或原理出发，按照人的自然理解顺序，用简单、直观、口语化的方式帮我彻底理解这个知识点。\n\n重点解释：\n\n1. 这个知识点是什么？\n2. 为了解决什么问题，才提出了这个知识点？\n3. 这个知识点有什么用？在什么情况下应该想到并使用它？\n4. 应该如何通过理解进行记忆，让我能够脱离资料独立回忆这个知识点？\n5、知识点要解决什么问题，回头再回忆知识点具体内容\n\n如果涉及公式，请帮助我理解公式的推导逻辑、成立条件及适用范围。\n\n在讲解结束后，为了检测我是否真正掌握了这个知识点，请针对该知识点设计几道有代表性的题目，重点检测我对知识点的理解、记忆、辨析及实际运用能力，方便我知道知识点要解决什么问题，方便我回头再回忆知识点具体内容方式出题。\n（按照合适的理解顺序编写题目类型，比如：选择题、填空题、口述题等）\n\n题目数量根据知识点的复杂程度决定，不重复出题，不无必要地拓展其他知识点。\n\n先只给出题目，不提供答案、解析或解题提示，等我独立完成后，再逐题批改。\n\n如果我做错了，请定位我具体的知识漏洞，针对性地帮助我补强，并重新出题检测，直到我能够独立正确完成全部检测题目。\n\n请先自行核验知识点、推导、题目及答案的准确性，再进行回答。如果信息不足或存在不确定的地方，请如实说明，不要猜测或编造。';
  function fold(key,title,tone,graphicName,subtitle='') {const result=ui.fold(title,tone,graphicName,subtitle);result.node.dataset.knowledgeFold=key;return result;}
  function paragraphs(parent,items) {items.forEach(value=>parent.append(element('p',value)));return parent;}
  function listCard(title,items,tone='dark') {const node=card(title,'',tone);items.forEach((value,index)=>{if(index)node.append(element('hr'));node.append(element('p',value));});return node;}
  function prompt(host,key,title) {const result=template(host,text[key],title);result.template.dataset.knowledgeTemplate=key;return result;}
  function success(title,body='') {return card(title,body,'green','check');}
  function loopDiagram(items,caption) {
    const svg=graphic(280,items.length*78+50,items.map(item=>item[0]).join(' → ')+' → 返回补强');svg.classList.add('knowledge-loop');
    items.forEach(([label,tone],index)=>{const rect=document.createElementNS(svg.namespaceURI,'rect');for(const [key,value]of Object.entries({x:35,y:index*78,width:240,height:50,rx:7,class:'study-svg-'+tone}))rect.setAttribute(key,value);svg.append(rect);const parts=Array.from(label),lines=parts.length>11?[parts.slice(0,10).join(''),parts.slice(10).join('')]:[label];lines.forEach((value,lineIndex)=>{const node=document.createElementNS(svg.namespaceURI,'text');node.setAttribute('x','155');node.setAttribute('y',String(index*78+(lines.length===1?32:22+lineIndex*22)));node.setAttribute('text-anchor','middle');node.textContent=value;svg.append(node);});if(index<items.length-1)line(svg,`M155 ${index*78+54}v19m-5-6 5 6 5-6`,'gray');});
    const bottom=(items.length-1)*78+54;line(svg,`M155 ${bottom}v17H9V25h22m-5-4 5 4-5 4`,'red');
    const label=document.createElementNS(svg.namespaceURI,'text');label.setAttribute('x','140');label.setAttribute('y',String(items.length*78+35));label.setAttribute('text-anchor','middle');label.setAttribute('class','knowledge-svg-gold');label.textContent=caption;svg.append(label);return svg;
  }
  function results(left,right,learning=false) {
    const node=element('div','','study-columns knowledge-results'),failure=card(left[0],'','red','refresh'),passed=card(right[0],'','green','check');
    if(learning){paragraphs(failure,left.slice(1,3));failure.append(element('hr'));paragraphs(failure,left.slice(3));paragraphs(passed,right.slice(1,3));passed.append(element('hr'));paragraphs(passed,right.slice(3));}
    else{failure.append(element('hr'));paragraphs(failure,left.slice(1));passed.append(element('hr'));paragraphs(passed,right.slice(1));}
    node.append(failure,passed);return node;
  }
  function finalStandard(review=false) {
    const node=card(review?'必须达标':'知识点最终达标要求','',review?'gold':'green','trophy');node.classList.add('knowledge-final');node.append(element('p','独立默写 · 思考回忆 · 知识内化','study-secondary'));
    const titles=review?['独立默写知识点','回忆手写思考过程','回忆重点与难点']:['01 独立默写知识点','02 回忆理解过程','03 回忆重点与难点'];
    const bodies=['不借助任何资料及提示，能够独立、完整、正确地默写出知识点。','在默写知识点的过程中，能够自然回忆起当初理解这个知识点的手写思考过程。','能够回忆起知识点的重点、难点，以及自己曾经遇到的理解障碍和突破过程。'];
    titles.forEach((title,index)=>node.append(card(title,bodies[index],review?'dark':'green',review?'check':null)));node.append(element('hr'),element('p','不仅记住知识，还要记住理解知识的思考逻辑。','knowledge-centered study-gold-text'));
    node.append(element('p',review?'「必须达标」是用户自主执行的学习要求，不是系统强制锁定条件。':'最终达标是长期内化要求，不是每次首次学习必须立即完成的任务。','study-secondary'));
    node.append(element('p',review?'对于原本只有一句话心得、没有手写思考过程的简单知识点，能够回忆理解逻辑、重难点及一句话心得即可，不额外要求补写小论文。':'对于理解较快、没有手写思考过程的知识点，只需要能够回忆理解逻辑、重难点及一句话心得，不要求额外补写思考过程。','study-secondary'));return node;
  }
  const knowledgeEssay='请根据我们刚刚关于这个知识点的完整聊天记录，模仿我的思考方式及表达习惯，以第一人称提炼适合手写的知识点理解过程及学习心得。\n\n请按照人的自然认知顺序组织内容，重点还原我真实的理解过程，而不是单纯罗列知识点或照搬教材。根据实际交流选择有价值的内容，保留知识本质、理解逻辑、关键突破口、卡点解决过程及实际理解收获。涉及定义、公式、推导及成立条件时，请准确表达，说明如何通过理解、推导及知识联系记忆和运用。\n\n根据实际内容决定篇幅，不要求固定长度、固定格式或逐项回答。\n\n不要编造我的想法或学习经历。对于聊天记录中没有体现的内容，不要假装是我已经理解或想到的。\n\n先自行核验知识、推导及表达逻辑的准确性，再输出适合我逐句理解、模仿手写及自主修改的思考过程。\n\n最终用一句话口语化总结理解。';
  function minimum(part,number,requirement){
    part.node.querySelector('.study-fold-label').prepend(element('small','最低达标 '+number,'knowledge-minimum-label'));
    const wrapper=element('section','','knowledge-minimum');
    wrapper.append(part.node,success(requirement));return wrapper;
  }
  function dialogueGuide(){
    const goal='独立完成整个理解与推导过程';
    const diagram=graphic(310,270,'AI 讲解当前一步 → 自己独立推进 → 遇到卡点继续提问 → 返回 AI 讲解当前一步');
    diagram.classList.add('knowledge-step-loop');
    svgNode(diagram,'AI 讲解当前一步',10,4,262,'blue');
    svgNode(diagram,'自己独立推进',10,65,262,'blue');
    svgNode(diagram,'遇到卡点继续提问',10,126,262,'red');
    diagram.lastElementChild.previousElementSibling.setAttribute('height',76);
    diagram.lastElementChild.setAttribute('y',148);
    for(const [y,value] of [[169,'双击 AI 回答中不懂的地方，'],[187,'点击「询问 ChatGPT」即可。']]){
      const label=document.createElementNS(diagram.namespaceURI,'text');
      label.setAttribute('x',141);label.setAttribute('y',y);label.setAttribute('text-anchor','middle');
      label.classList.add('loop-menu');label.textContent=value;diagram.append(label);
    }
    line(diagram,'M141 43v18m-5-5 5 5 5-5M141 104v18m-5-5 5 5 5-5M141 205v18m-5-5 5 5 5-5','gray');
    line(diagram,'M273 164H296V22H276m6-5-6 5 6 5','gray');
    svgNode(diagram,goal,10,228,262,'green');
    return ui.aiStepCard(goal,null,[element('small','让 AI 每次只讲解当前卡住的一步，理解后自己继续推进。','study-secondary'),diagram,element('small','无对应菜单时，直接复制原文提问。','study-secondary')]);
  }
  function createVideo() {
    const node=ui.page('知识点学习','自主复述 · 理解记忆 · 做题检测','knowledge-video-page');node.classList.add('knowledge-guide');
    const before=fold('before','01 看视频前 · 自主复述','blue','brain','先尝试自己理解');before.body.append(element('p','尝试用自己的话独立复述：'),listCard('',['① 这个知识点是什么？','② 这个知识点有什么用？']),element('p','将自己无法理解及复述的地方记录下来。'));
    const during=fold('during','02 看视频时 · 带着问题听课','blue','play','对标老师 · 解决疑问');during.body.append(element('p','带着看视频前的两个问题听课。'),listCard('重点关注',['① 老师是如何解释这个知识点的？','② 老师是如何解释这个知识点的用途的？'],'blue'),element('p','重点解决自己在课前自主复述时遇到的问题。'));
    const after=fold('after','03 看完视频 · AI 理解与检测','blue','sparkles','自主输出 · 按需补强 · 最低达标');
    const ask=fold('ask','按模板向 AI 提问','dark','message','知识本质 · 产生原因 · 用途 · 记忆');ask.body.append(element('p','将知识点截图发给 AI，按照专属提问模板进行学习。'),listCard('理解与记忆',['① 这个知识点是什么？','② 为了解决什么问题提出的？','③ 有什么用？','④ 怎么记忆？'],'blue'));template(ask.body,text.understanding,'','复制提问模板');ask.body.append(element('small','知识点理解 · 记忆与达标检测','study-secondary'));
    const dialogue=fold('dialogue','持续与 AI 互动沟通','blue','messages','精准提问 · 循环理解');dialogue.body.append(dialogueGuide(),success('最终目标','脱离 AI，能够独立理解并完整复述。'));
    const copying=card('自主讲解 · 对标老师','看着空白讲义上的知识点，回忆老师在课上是怎么讲解的，模仿老师的思考及讲解过程。','gold','pen');copying.classList.add('knowledge-teach-back');
    const selfExplain=element('section','','knowledge-teach-back-output');selfExplain.append(element('p','不看老师的笔记','study-secondary'),icon('brain'),element('strong','一边讲解，一边写笔记'),element('p','可选择录音，记录自己的讲解过程','study-secondary'),arrow());
    const compare=card('对标老师的笔记','将自己边讲边写的笔记与老师的笔记进行对比。','dark','file');compare.classList.add('knowledge-teach-back-compare');compare.querySelector('h3 svg').replaceWith(icon('file'));
    const locate=element('div','','study-columns knowledge-teach-back-locate');
    const error=card('哪里有问题？','理解及推导错误','red','help'),missing=card('哪里有遗漏？','知识及思考断点','red','listFilter');
    [error,missing].forEach(item=>item.classList.add('knowledge-teach-back-issue'));locate.append(error,missing);
    copying.append(selfExplain,compare,locate,element('hr'),element('p','先尝试独立输出，再对标老师，找到自己真正需要补强的地方。','study-gold-text knowledge-teach-back-goal'));
    const test=fold('test','独立做题检测','blue','target');const questionCopy=template(test.body,questionPrompt,'','AI 出题');questionCopy.template.classList.add('ai-step-copy','knowledge-question-copy');test.body.append(element('hr'));test.body.append(flow([['AI 针对知识点出题','blue'],['自己独立完成全部题目','gold'],['AI 批改 · 核验掌握情况','blue']]));
    const explain=fold('explain','自主讲解 · 对标老师','blue','pen');
    explain.body.append(...[...copying.children].slice(1));
    const strengthen=fold('strengthen','未达标 · 按需补强','red','refresh','任意一个标准未达到，就针对问题选择以下补强操作。');strengthen.node.classList.add('knowledge-strengthen');
    const cycle=element('div','','knowledge-centered knowledge-strengthen-cycle');cycle.append(icon('refresh'),element('strong','重新讲解或独立做题'),element('p','循环补强，直到两个标准均已达到'));
    strengthen.body.append(ask.node,dialogue.node);
    const first=element('section','','study-card study-green knowledge-first knowledge-centered');first.append(icon('check'),element('strong','两个标准均已达到'),element('strong','知识点最低达标'));
    after.body.append(minimum(explain,'01','能够独立边讲边写，完整复现老师的知识内容及讲解思路，无实质性错误及遗漏。'),arrow(),minimum(test,'02','能够独立正确完成 AI 针对该知识点出的全部检测题目。'),arrow(),strengthen.node,cycle,arrow(),first,arrow(),element('strong','进入学习心得总结','study-gold-text knowledge-centered'));
    const reflection=fold('reflection','04 学习心得总结','gray','pen','根据理解难度 · 自主选择');reflection.body.classList.add('segment-review','knowledge-methods');
    const quick=fold('quick','理解较快 · 一句话心得','blue','message','轻量总结 · 提炼核心收获');quick.body.append(element('p','与 AI 沟通后，能够较快理解知识点，并独立做对检测题目。'),card('用一句口语化的话总结','这个知识点的本质是什么？有什么值得记住的收获？','gold'),element('p','无需完整手写思考过程。','study-secondary'));const writing=fold('writing','理解有难度 · 手写思考过程','gold','pen','深度总结 · 内化思考过程');
    reflection.body.append(quick.node,writing.node);
    writing.body.append(element('p','经过与 AI 多次沟通、补充基础知识及反复理解，才真正掌握的知识点。'));
    strengthen.body.classList.add('segment-review');
    ui.segmentReview(strengthen.body,writing.body,text.sentence,name=>name==='down'?ui.arrow():icon(name==='tick'?'check':name),{
      essay:knowledgeEssay,independent:text.independent
    });
    node.append(global.PocketVideoModes.learningChain(),global.PocketVideoModes.materialGuide('knowledge-video-boundary-guide-body'),ui.versionGuide(true),before.node,arrow(),during.node,arrow(),after.node,arrow(),reflection.node,arrow('',true),finalStandard());return node;
  }
  function reviewFailure() {
    const failure=fold('failure','默写失败','red','refresh','分析原因 · 局部补强');
    const locate=fold('locate','① 定位默写失败的地方','red','target');locate.body.append(element('p','核对原有知识点内容，找出自己默写失败、遗漏或写错的地方。'));
    const analyze=fold('analyze','② 提问 AI · 分析失败原因','blue','message');analyze.body.append(element('p','将默写情况及原有知识点发给 AI，弄清楚为什么会在这个地方默写失败。'));prompt(analyze.body,'dictation','知识点默写失败 · 断点分析');analyze.body.append(ui.preciseFollowUp());
    const copy=fold('copy','③ 理解后 · 针对性抄写','blue','pen');copy.body.append(element('p','弄清楚失败原因后，针对默写失败及遗漏的地方进行理解性抄写。'));
    const retry=fold('retry','④ 再次独立默写','gold','pen');retry.body.append(element('p','遮住资料，重新独立默写知识点，验证补强效果。'));
    const loop=loopDiagram([['默写失败','red'],['提问 AI · 理解失败原因','blue'],['针对性理解抄写','blue'],['再次独立默写','gold']],'循环补强，直到默写成功');loop.classList.add('knowledge-dictation-loop');failure.body.append(locate.node,arrow(),analyze.node,arrow(),copy.node,arrow(),retry.node,loop,success('独立默写成功','结束本轮默写补强'));return failure.node;
  }
  function noteDiagram() {
    const svg=graphic(300,260,'原有手写思考过程：红笔标注，新增问题与新增答案');svg.classList.add('knowledge-note-diagram');
    const background=document.createElementNS(svg.namespaceURI,'rect');for(const [key,value]of Object.entries({x:2,y:2,width:296,height:256,rx:10,class:'study-svg-dark'}))background.setAttribute(key,value);svg.append(background);
    function label(value,positionX,positionY,tone='') {const node=document.createElementNS(svg.namespaceURI,'text');node.setAttribute('x',positionX);node.setAttribute('y',positionY);if(tone)node.setAttribute('class','knowledge-svg-'+tone);node.textContent=value;svg.append(node);}
    label('原有手写思考过程',18,30);[54,77,100,123].forEach(positionY=>line(svg,`M18 ${positionY}h244`,'gray'));line(svg,'M38 81h112M150 81l23-15h27','red');label('红笔标注',191,61,'red');label('新增问题：',18,168,'red');line(svg,'M18 183h244','gray');label('新增答案：',18,214,'red');line(svg,'M18 233h244','gray');return svg;
  }
  function createReview() {
    const node=element('section','','study-guide-page knowledge-guide knowledge-review-page');node.append(element('h2','知识点'),element('p','独立输出 · 按需补强 · 心得迭代','study-subtitle'));
    const prerequisite=card('复习前提','','gold','eye');prerequisite.classList.add('knowledge-prerequisite');prerequisite.append(element('p','不看知识点内容及原有笔记，直接独立回忆。','study-bold'));
    const output=fold('dictation','独立讲解 · 独立默写','gold','pen');output.body.append(element('p','看着空白讲义上的知识点，独立回忆知识内容及原有的理解思路。'));
    const explain=element('div','','knowledge-review-output');explain.append(icon('brain'),element('strong','一边讲解，一边默写'),element('p','可选择录音','study-secondary'),arrow(),element('strong','对标原有笔记'));
    const issues=element('div','','study-columns knowledge-review-issues');issues.append(card('哪里有错误？','理解及推导问题','red'),card('哪里有遗漏？','知识及记忆断点','red'));
    output.body.append(explain,issues,card('默写过程中','尝试回忆理解这个知识点的手写思考过程，以及知识点的重点、难点。','dark'));
    // Retain the existing memory requirements, without a second standalone standard card.
    const memory=finalStandard(true);output.body.append(...[...memory.children].slice(3));
    const test=fold('test','独立做题检测','blue','target');const questionCopy=template(test.body,text.check,'','AI 出题');questionCopy.template.dataset.knowledgeTemplate='check';questionCopy.template.classList.add('ai-step-copy','knowledge-review-question-copy');test.body.append(element('hr'),flow([['AI 针对知识点出题','blue'],['自己独立完成全部题目','gold'],['AI 批改 · 核验掌握情况','blue']]));
    const strengthen=card('未达标 · 按需补强','哪里不会就补哪里，不需要重复已经掌握的内容。','dark','refresh');strengthen.classList.add('knowledge-strengthen');
    const recite=fold('recite','AI 精准补强','blue','messages','定位断点 · 持续沟通');recite.body.append(element('p','针对讲解、默写或做题过程中出现的问题，使用原有提问模板，与 AI 持续沟通，直到真正理解。'),element('p','不看知识点内容，直接将自己能够回忆起来的知识点复述给 AI 听。'),listCard('让 AI 核验自己的复述',['哪些地方复述正确？','哪些知识内容被遗漏了？','哪些地方存在理解错误？','自己的知识漏洞在哪里？']));prompt(recite.body,'recite','知识点复述 · 漏洞核验');
    recite.body.append(element('hr'),heading('h3','持续与 AI 沟通'),element('p','针对复述过程中出现的遗漏、错误及理解障碍，持续向 AI 提问。'),element('p','发现复述漏洞 → 持续向 AI 精准提问 → 理解并补强知识漏洞 → 再次独立复述知识点。'),element('hr'),heading('h3','定位默写失败的地方'),element('p','核对原有知识点内容，找出自己默写失败、遗漏或写错的地方。'),element('p','将默写情况及原有知识点发给 AI，弄清楚为什么会在这个地方默写失败。'));prompt(recite.body,'dictation','知识点默写失败 · 断点分析');
    recite.body.append(ui.preciseFollowUp(),element('p','存在错题时，继续提问，补强理解漏洞，重新检测。'));
    const copy=fold('copy','理解性抄写（按需）','blue','pen','模仿熟悉 · 恢复记忆');copy.body.append(element('p','已经理解，但无法独立复现时，对照原有笔记，边理解边抄写不熟练的部分。局部不会就补局部。'),element('p','弄清楚失败原因后，针对默写失败及遗漏的地方进行理解性抄写。'),element('hr'),element('p','遮住资料，重新独立默写知识点，验证补强效果。'));
    const cycle=element('div','','knowledge-centered knowledge-strengthen-cycle');cycle.append(icon('refresh'),element('strong','重新讲解、默写或独立做题'),element('p','循环补强，直到两个标准均已达到'));strengthen.append(recite.node,copy.node,element('hr'),cycle);
    const passed=element('section','','study-card study-green knowledge-first knowledge-centered');passed.append(icon('check'),element('strong','两个标准均已达到'),element('strong','本次知识点复习达标'));
    const reflection=fold('reflection','心得迭代（按需）','gray','notebook','问题＋答案 · 原有笔记持续优化');reflection.node.classList.add('knowledge-gold-heading');
    const organize=fold('organize','① 整理本次复习心得','blue','message','问题＋答案');organize.body.append(element('p','将本次复述、默写、补强及做题检测过程中有价值的收获，整理为问题＋答案的形式。'));const format=card('统一心得记录格式','','dark');format.append(card('问题','哪里出现了问题？为什么会出现这个问题？'),element('p','＋','knowledge-centered'),card('答案','我是如何理解及解决的？下次应该如何回忆及运用？','gold'));organize.body.append(format);prompt(organize.body,'insight','知识点复习 · 问答式心得整理');
    const improve=fold('improve','② 原有手写思考过程迭代','blue','notebook','标注 · 修改 · 新增');improve.body.append(element('p','查看原有的知识点手写思考过程，将本次复习中有价值的心得，用红色笔记进行标注、修改及新增。'),heading('h3','原有思考过程迭代示意'),noteDiagram(),element('p','保留原有思考过程，持续补充本次新增的理解及认知突破。'));
    const principle=card('心得迭代原则','','gold');principle.classList.add('knowledge-iteration-principle');principle.append(element('p','按需更新，非必要不完整重写手写思考过程。','study-bold study-gold-text'),element('p','只针对有价值的新增收获进行标注、修改及补充。'),element('p','如果本次复习没有新的理解、问题或心得，不需要强制更新笔记。'));reflection.body.append(element('p','用红色笔记标注、修改、新增已有的手写思考过程。','study-bold'),organize.node,arrow(),improve.node,principle);
    node.append(prerequisite,arrow(),minimum(output,'01','能够脱离资料，独立讲解及默写完整的知识点内容与理解过程。'),arrow(),minimum(test,'02','能够独立正确完成针对该知识点的检测题目。'),arrow(),strengthen,arrow(),passed,arrow(),reflection.node);return node;
  }
  function mountBasic(host,key,isContextCurrent) {
    if(!basicModel || basicModel.key!==key){if(basicModel?.knowledge)guides.releaseInline(basicModel.knowledge);basicModel={key,view:'hub',knowledge:null};}
    const model=basicModel,original=[...host.children].slice(1),header=host.firstElementChild,separator=element('hr'),hub=element('div','','study-entries knowledge-basic-entries'),doingBack=element('button','← 返回基础复习','practice-back knowledge-basic-back'),doingTitle=element('h5','做题','knowledge-doing-title');
    model.host=host;doingBack.type='button';let lineage=null;
    global.queueMicrotask(()=>{if(!host.isConnected || basicModel!==model || model.host!==host)return;lineage=[];for(let node=host;node && node!==document.body;node=node.parentElement)lineage.push([node,node.parentElement]);});
    const current=()=>basicModel===model && model.host===host && host.isConnected && !host.closest('[hidden]') && host.getClientRects().length>0 && !!lineage && lineage.every(([node,parent])=>node.parentElement===parent) && isContextCurrent();
    function paint(view=model.view){
      if(view==='hub' && model.knowledge){guides.releaseInline(model.knowledge);model.knowledge.remove();model.knowledge=null;}
      model.view=view;hub.hidden=view!=='hub';doingBack.hidden=view!=='doing';doingTitle.hidden=view!=='doing';original.forEach(node=>{node.hidden=view!=='doing';});
      if(view==='knowledge'){
        if(!model.knowledge){model.knowledge=createReview();const back=element('button','← 返回基础复习','practice-back knowledge-basic-back');back.type='button';back.addEventListener('click',()=>model.paint('hub'));model.knowledge.prepend(back);model.knowledgeBack=back;}
        host.append(model.knowledge);model.knowledge.hidden=false;guides.bindInline(model.knowledge,()=>current() && model.view==='knowledge' && model.knowledge.parentElement===host);guides.registerEntry(model.knowledgeBack,model.knowledge,()=>current() && model.view==='knowledge');
      }else if(model.knowledge)model.knowledge.hidden=true;
    }
    model.paint=paint;const knowledge=ui.entry('知识点','独立默写 · 回忆理解过程','blue','book',()=>paint('knowledge')),doing=ui.entry('做题','独立重做 · 心得迭代','gold','target',()=>paint('doing'));hub.append(knowledge,doing);doingBack.addEventListener('click',()=>paint('hub'));host.insertBefore(separator,header.nextSibling);host.insertBefore(hub,separator.nextSibling);host.insertBefore(doingBack,hub.nextSibling);host.insertBefore(doingTitle,doingBack.nextSibling);
    guides.registerEntry(knowledge,hub,()=>current() && model.view==='hub');guides.registerEntry(doing,hub,()=>current() && model.view==='hub');guides.registerEntry(doingBack,host,()=>current() && model.view==='doing');paint();
  }
  global.PocketKnowledgeGuides=Object.freeze({createVideo,mountBasic});
})(globalThis);

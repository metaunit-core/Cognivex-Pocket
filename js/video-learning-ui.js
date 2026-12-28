/* pocket-build */
globalThis.PocketBuild?.register("js/video-learning-ui.js", "2026.12.06-archive-diag.1-38f9ef164d28", "587fd038814421c829fd5accd407d2c94d8244b6759d987fab59e2030fd380de");
(function (global) {
  'use strict';
  const model=global.PocketVideoLearning;
  const reflectionEssayPrompt = "请完整回顾我们关于这道题的交流记录，结合我的疑问、想法、解题过程、遇到的卡点及最终的理解，模仿我的思考方式和语言表达习惯，以第一人称写一篇解题思考过程小论文。\n\n请严格按照以下格式整理：\n\n一、简单概括\n\n01｜核心题型问题\n\n用一句话概括这道题背后需要解决的核心题型问题。\n\n不要复述具体题目或求解目标，而是从具体题目中抽象出具有通用性、迁移价值的一类问题，明确这道题的学习能够帮助我解决以后遇到的什么类型的问题。\n\n概括应简单、准确、具体，既不要局限于本题，也不要过度抽象。\n\n02｜解题方法\n\n用简单、准确的词语分别概括：\n\n* 我的做法（如果有）\n* 老师的做法\n\n03｜一句话心得\n\n用一句简单、口语化、具有迁移价值的话，总结本题最值得积累的做题经验。\n\n二、手写思考过程\n\n按照真实的思考和理解顺序，以第一人称还原：\n\n* 我最初是如何观察题目、寻找切入点并展开思考的？\n* 我的做法及具体思考过程是什么？\n* 我在哪里卡住了？卡住的原因是什么？\n* 我是如何解决这些关键问题并逐步弄懂的？\n* 老师的做法是什么？每一步为什么可以这样做？\n* 老师为什么能够想到这种做法？从题目的哪些特征出发，可以自然想到这个突破口？\n\n重点还原思考过程，而不是单纯罗列解题步骤。保留有价值的疑问、想法、关键推导和认知突破，省略重复交流及无关内容。\n\n三、对比与思维提升\n\n01｜思维差距\n\n我的想法与老师的想法有什么区别？如果存在差距，具体体现在哪里？\n\n02｜差距产生的原因\n\n为什么老师能够想到，而我当时没有想到？是知识掌握、题目观察、知识调用、思维方式，还是解题经验方面的差异？\n\n03｜思维补强\n\n我应该补足哪些知识或思维上的漏洞？以后遇到类似的陌生题目，应该如何观察和思考，才能逐渐具备老师那样的解题能力？\n\n04｜考场做法选择\n\n客观比较我的做法和老师的做法，从思路识别难度、计算量、解题速度、错误风险及实际掌握程度等方面，判断哪种做法更适合考场使用，并说明原因。\n\n整理要求\n\n* 严格依据真实的交流记录，不要编造我没有产生过的想法。\n* 区分我自主想到的内容、老师提供的做法和 AI 引导后理解的内容。\n* 对老师为什么能够想到的分析，应基于解法和题目特征进行合理还原，不要将推测当成老师真实的思考过程。\n* 客观评价我的做法，不要盲目附和我，也不要默认老师的做法一定更好。\n* 如果我的思维已经足够合理、高效，请直接肯定，不要为了找问题而找问题。\n* 如果某部分没有相关记录，请如实说明，不要强行补充。\n* 请先自行梳理并核验，再进行整理。\n\n语言自然、口语化、精准、易懂，符合人的真实思考和理解顺序，像我自己理解题目后写下的思考笔记，而不是 AI 生成的标准答案。\n\n始终以强化独立解题能力、构建解题思维体系和提高考试得分能力为目标。";
  const reflectionReadOnly = new WeakMap();
  const explorationReadOnly = new WeakMap();
  let api,activePage,segmentSelection=0;
  const review=()=>global.PocketStudyGuides?.reviewContext();
  function selectedSegment(value){const context=review();if(value!==undefined){if(context)context.segmentSelection=value;else segmentSelection=value;}return context?context.segmentSelection || 0:segmentSelection;}
  function saveGuidance(change){const context=review();if(context)change(context.state);else api.save(change);}
  let questionFoldKey, questionFolds = {}, questionFoldReader, videoFoldReader;
  const element=(tag,text='',className='')=>{const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node;};
  const button=(text,action,className='secondary')=>{const node=element('button',text,className);node.type='button';node.addEventListener('click',global.PocketStudyGuides?.reviewAction(node,action,className==='video-module-review') || action);return node;};
  const recallTemplateEntry=()=>button('查看 AI 提问模板',()=>review()?global.PocketStudyGuides.openReviewTemplate():global.PocketNavigation.navigate({page:'training',view:'recall-template'}),'secondary video-recall-template-entry');
  function masteryCard() {
    const card=element('section','','video-mastery-card'),heading=element('div','','video-mastery-heading');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    [9,5,1].forEach(radius=>{
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
      circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r',String(radius));icon.append(circle);
    });
    heading.append(icon,element('strong','达标标准'));
    card.append(heading,element('p','能独立重做出来，并且自己可以像老师一样教清楚思路。'));return card;
  }
  function moduleAdvice(text) {
    const content=element('section','','video-module-advice'),parts=text.split('\n\n');
    const situations=element('div','','video-module-situations'),criteria=element('section','','video-mastery-card');
    const paths=['M8 5l11 7-11 7z','M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4','M12 3v6M12 9l-7 7m7-7 7 7M5 12v4h4m6 0h4v-4'];
    content.append(element('h3',parts[0]));
    for(let index=0;index<5;index++){
      const heading=element('p','','video-module-advice-heading'),paragraph=element('p',parts[index*2+2]);
      if(index<3){
        const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',paths[index]);icon.append(path);heading.append(icon);
      }
      heading.append(element('strong',parts[index*2+1]));
      if(index<3){
        const card=element('section','','video-module-situation');card.append(heading,paragraph);
        (index===0?content:situations).append(card);
      }else{
        heading.classList.add('video-mastery-heading');
        if(index===4)criteria.append(element('hr'));
        criteria.append(heading,paragraph);
      }
    }
    content.append(situations,criteria);return content;
  }
  function moduleReminder(learningMode) {
    const area=element('section','','video-module-completion');
    const reminder=element('section','','video-mastery-card');
    reminder.append(element('h2','当前资料内所有题目都可以独立重做，暂无大问题，点击进入分组循环复习','video-mastery-heading'),element('p','完成当前知识模块的视频学习后，将资料推进分组训练，按照原有学习机制完成新旧内容的循环训练，再继续学习新视频。'));
    const notice=element('p','','video-learning-notice');notice.setAttribute('role','status');
    reminder.append(button('进入新增资料分组',()=>{
      try{global.PocketLearning.openHomeGrouping();}catch(error){notice.textContent=error.message;}
    },'video-module-review'));
    area.append(reminder,button('开始新视频学习',()=>{
      try{saveGuidance(next=>model.saveProgress(next,'intro','step',0));selectedSegment(0);open({view:'intro',...(learningMode?{learningMode}:{})});}
      catch(error){notice.textContent=error.message;}
    }),notice);return area;
  }
  function foldStepContent(body,recall=false,rapid=false,compare=false) {
    const nodes=Array.from(body.children);body.replaceChildren();let content;
    function fold(title) {
      const section=element('details','','video-instruction-fold'),summary=element('summary');
      if(typeof title==='string')summary.textContent=title;else summary.append(title);
      content=element('div','','video-instruction-content');section.append(summary,content);body.append(section);
    }
    nodes.forEach(node=>{
      if(rapid && node.textContent==='优先检查课前问题：'){fold('优先检查课前问题');content.append(node);}
      else if(!recall && /^（[1-5]）/.test(node.textContent) && (node.className || '').includes('video-step-label'))fold(node);
      else if(recall && node.textContent==='先处理课前问题：'){fold('1、处理课前问题');content.append(node);}
      else if(recall && node.textContent==='（1）看标记，整理onenote笔记'){fold('2、复盘');content.append(node);}
      else if((node.className || '').includes('video-body-standard'))body.append(node);
      else (content || body).append(node);
    });
    if(recall && content){
      const notes=element('details','','video-instruction-fold'),noteContent=element('div','','video-instruction-content');
      noteContent.append(...Array.from(content.childNodes));
      notes.append(element('summary','1、整理onenote笔记'),noteContent);content.append(notes);
      const section=element('details','','video-instruction-fold'),instructions=element('div','','video-instruction-content');
      instructions.append(
        element('p','1、回答课前拆分的笔记问题并且对标参考答案，看自己问题出在哪里'),
        element('p','2、告诉AI自己的答案，分析与正确理解差距在哪里'),
        element('p','3、让AI用一个简短段落总结：我的最初理解、我的问题、正确理解，以及解决什么问题才能纠正理解、独立做对题目。'),
        element('p','4、回答笔记问题时，自己一边抄写相关笔记，一边想象自己是老师去讲解笔记内容，或者朗读笔记。'));
      section.append(element('summary','2、回答笔记问题'),instructions);content.append(section);
    }
  }
  function noteSelfTest() {
    const card=element('details','','video-note-test'),summary=element('summary');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M6 3h14v18H6zM3 7h5M3 12h5M3 17h5M11 8h5m-5 4h5m-5 4h3');icon.append(path);
    const heading=element('span');heading.append(element('strong','笔记理解—自测机制'),element('small','当场理解 · 深入出题 · 口述复习'));summary.append(icon,heading);
    const body=element('div','','video-note-test-body'),tabs=element('div','','video-note-test-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','笔记理解阶段');
    const stages=[
      {title:'阶段1｜知识模块速通',subtitle:'当场理解 · 口述检测 · 标记',steps:[['AI 解释','遇到不理解的老师笔记，提供给 AI，让 AI 帮助理解。'],['当场出题','AI 针对笔记出题，自己口述回答、解释为什么正确，并举反例，让 AI 判断。'],['标记笔记','理解并回答正确后，在讲义对应位置标记：','「阶段2重新出题检测理解」'],['继续看课','不复制题目，不深入拓展，继续观看视频。']],tip:'当场出的题能够口述正确、说明理由和举出有效反例即可。不要复制检测题到笔记，也不要求在这一阶段深入理解。'},
      {title:'阶段2｜视频分段看',subtitle:'重新检测 · 深入出题 · 保存',steps:[['找到标记','重点查看阶段1标记了需要重新检测的讲义笔记。'],['重新出题','再次复制对应笔记给 AI，让 AI 直接出题，自己口述回答并接受判断。'],['深入理解','向 AI 提问：','「根据笔记内容，出几道关键的题目让我可以透彻理解笔记的。」'],['保存题目','将 AI 生成的题目与答案复制到对应讲义笔记旁边。']],tip:'题目集中放在上方，参考答案集中放在最下方，方便以后遮住答案独立检测。'},
      {title:'阶段3｜逐题突破',subtitle:'反复口述 · 核对答案 · 补强',steps:[['反复检测','查看笔记中的题目，遮住答案，自己尝试口述。'],['核对答案','对照参考答案，或交给 AI 判断是否正确。'],['深入补强','对回答错误或不理解的问题，继续通过 AI 提问和口述检测。'],['一句话心得','只在对应的问题区记录一句学习心得，不抄写长篇解释。']],tip:'所有理解和检测以口述为主，只留下必要的一句话心得。'}
    ];
    const panels=[],controls=[];
    stages.forEach((stage,index)=>{
      const panel=element('section','','video-note-test-panel');panel.hidden=index!==0;panel.append(element('h4',stage.title),element('p',stage.subtitle,'video-note-test-muted'));
      const steps=element('ol');stage.steps.forEach(([title,...paragraphs])=>{const item=element('li');item.append(element('strong',title));paragraphs.forEach(text=>item.append(element('p',text)));if(index===1&&title==='重新出题')item.append(recallTemplateEntry());steps.append(item);});panel.append(steps);if(index>0)panel.append(global.PocketStudyGuides.ui.preciseFollowUp());
      const tip=element('div','','video-note-test-tip');tip.append(element('strong','重点提示：'),element('p',stage.tip));panel.append(tip);
      if(index===1){
        const preview=element('div','','video-note-test-preview');preview.append(element('h4','笔记保存格式预览'),element('strong','题目区'));
        ['Q1. 为什么这个结论成立？','Q2. 它适用于什么条件？','Q3. 能否举出一个反例？'].forEach(text=>preview.append(element('p',text)));
        const answers=element('details','','video-note-test-answers');answers.append(element('summary','答案区（位于最下方）'),element('p','A1–A3：由 AI 根据实际笔记生成对应答案。'));preview.append(answers,element('p','注意：这些只是格式示例，不是真正的 AI 出题功能。实际出题数量和内容应根据具体笔记决定，不要求每次必须包含反例题。','video-note-test-muted'));panel.append(preview);
      }
      const control=button('阶段'+(index+1),()=>{panels.forEach((node,position)=>{node.hidden=position!==index;controls[position].setAttribute('aria-pressed',String(position===index));});});control.setAttribute('aria-pressed',String(index===0));controls.push(control);panels.push(panel);tabs.append(control);
    });
    body.append(tabs,...panels);card.append(summary,body);return card;
  }
  function home(target,auxiliary=false) {
    const host=target || document.getElementById('video-learning-entry');if(!host || !api)return;
    const guideOpen=host.querySelector?.('.video-use-guide')?.open || false;
    const instructionsOpen=host.querySelector?.('.video-stage-instructions')?.open || false;
    const notes=host.querySelector?.('.video-note-test') || noteSelfTest();
    host.replaceChildren();
    const modeIcon=mode=>{
      const namespace='http://www.w3.org/2000/svg',icon=document.createElementNS(namespace,'svg');
      icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
      const path=document.createElementNS(namespace,'path');
      path.setAttribute('d',mode==='question'?'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 4h.01':mode==='continuous'?'M3 9h18v11H3ZM3 9V4h18v5M7 4l3 5m4-5 3 5M10 12l5 3-5 3Z':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM10 8l6 4-6 4Z');
      icon.append(path);return icon;
    };
    const heading=element('h3');heading.append(modeIcon('intro'),document.createTextNode('视频学习'));host.append(heading);
    host.append(notes);
    const instructions=element('details','','video-stage-instructions');instructions.open=instructionsOpen;
    const instructionsTitle=element('summary'),bookIcon=modeIcon('intro'),instructionsBody=element('div','','video-stage-instructions-body');
    bookIcon.firstChild.setAttribute('d','M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15');
    instructionsTitle.append(bookIcon,element('strong','三阶段使用说明'));
    [['逐题构建模式：','对于陌生、困难的知识内容，优先逐题突破。能够独立重做后，即可进入分组训练。分段看＋独立重做及知识模块速通仅为可选深化操作。'],
      ['整体推进模式：','对于已有一定基础的知识内容，可以先完整观看视频，再分段理解及独立重做，最后针对卡住的题目进行逐题突破。'],
      ['共同原则：','根据实际掌握程度自主选择学习操作，不必为了完成流程而重复学习。']].forEach(([label,text])=>{
      const paragraph=element('p');paragraph.append(element('strong',label),document.createTextNode(text));instructionsBody.append(paragraph);
    });
    instructions.append(instructionsTitle,instructionsBody);host.append(instructions);
    const actions=element('div','','video-learning-actions');
    const descriptions={
      intro:'阶段一：完整不暂停看完当前知识模块视频➡️截图录音➡️不重做',
      continuous:'阶段二：视频分段看➡️截图录音➡️自己重做',
      question:'阶段三：逐道题目重做➡️看视频讲解对标理解➡️复盘➡️进入到分组循环训练'
    };
    Object.entries(model.modes).forEach(([mode,title],index)=>{
      const buttonTitle=title;
      const entry=button('',()=>{selectedSegment(0);global.PocketNavigation.checkpoint();open({view:mode});});
      const titleRow=element('span','','video-mode-heading');titleRow.append(modeIcon(mode),element('strong',buttonTitle));
      entry.setAttribute('aria-label',buttonTitle);entry.append(element('span',String(index+1).padStart(2,'0'),'video-mode-number'),titleRow,element('span',descriptions[mode],'video-mode-description'));actions.append(entry);
      if(mode==='intro'){
        const transition=element('details','','video-low-pressure'),summary=element('summary'),icon=modeIcon('intro'),content=element('div','','video-low-pressure-body');
        icon.firstChild.setAttribute('d','m16 3 5 5-12 12-6 1 1-6ZM13 6l5 5M4 15l5 5');
        summary.append(icon,element('strong','低压力学习过渡（可选）'));
        [['✏️ ','抄写：',' 抄写笔记，先轻松动笔。'],['','复述：',' 边抄边用自己的话讲出来。'],['','思考：',' 边抄边想为什么这样做。']].forEach(([symbol,label,text])=>{
          const paragraph=element('p',symbol);paragraph.append(element('strong',label),document.createTextNode(text));content.append(paragraph);
        });
        const note=element('p','','video-low-pressure-note');note.append(element('strong','不要求抄完全部内容，进入状态后即可开始学习。'));
        content.append(note);transition.append(summary,content);actions.append(transition);
      }
    });
    const guide=element('details','','video-use-guide');guide.open=guideOpen;
    const guideBody=element('div');global.PocketReviewUI.videoFurtherStages(guideBody);
    guide.append(element('summary','熟练后的视频使用指南'),guideBody);
    const transition=actions.querySelector('.video-low-pressure');
    host.append(element('h4','三个学习阶段','video-modes-label'),actions,transition,guide);
    if(auxiliary){heading.remove();actions.remove();host.querySelector('.video-modes-label').remove();}
  }
  function questionIcon(name) {
    const paths={pencil:'m4 16 12-12 4 4L8 20l-5 1ZM14 6l4 4',book:'M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Zm0 0v15',down:'M12 3v18m-7-7 7 7 7-7',play:'M10 8l6 4-6 4ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',notebook:'M15 3H6v18h14v-8M3 7h5m-5 5h5m-5 5h5m7-9 5-5 2 2-5 5-3 1Z',message:'M3 3h18v14H8l-5 4Z',help:'M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',file:'M14 2H5v20h14V7Zm0 0v5h5M8 14l3 3 5-6',check:'m7 12 3 3 7-7M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',refresh:'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5',undo:'M3 10h11a7 7 0 0 1 0 14M3 10l6-6m-6 6 6 6'};
    paths.presentation='M3 3h18v13H3ZM12 16v5m-5 0 5-5 5 5M7 8h10M7 11h6';paths.chevron='m6 9 6 6 6-6';paths.tick='m5 12 4 4 10-10';paths.right='M4 12h16m-6-6 6 6-6 6';
    paths.lightbulb='M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4Z';
    paths.copy='M9 8h12v13H9ZM5 16H3V3h12v2';paths.fileText='M14 2H5v20h14V7Zm0 0v5h5M8 12h8m-8 4h8';
    paths.skip='m3 5 9 7-9 7Zm10 0 9 7-9 7ZM22 5v14';paths.target='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11v2';
    paths.listFilter='M4 6h16M7 12h10m-7 6h4';paths.pen='M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z';
    paths.scissors='M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 8l13 13M8 16 21 3';
    paths.trend='m3 17 6-6 4 4 8-10m-6 0h6v6';paths.trophy='M8 3h8v6a4 4 0 0 1-8 0ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v7m-4 1h8';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');path.setAttribute('d',paths[name]);icon.append(path);return icon;
  }
  const localSentencePrompt='这一句我没看懂，请更加口语化地解释，必要时拓展多几句话，把其中的思考逻辑讲清楚。\n\n只针对这一句解释，不要重新生成整篇小论文。最后给出一段可以直接替换原句的表达。';
  function isExplorationReadOnlyInteraction(event){
    if(event.type!=='click' || event.target?.closest?.('button,a,summary,input,textarea,select,[contenteditable]'))return false;
    const record=explorationReadOnly.get(event.target);
    return !!record && record.hint.contains(event.target) && record.hint.parentElement===record.explore && record.explore.parentElement===record.body && record.body.closest('#video-learning-system')===activePage && record.body.isConnected;
  }
  function isReflectionReadOnlyInteraction(event) {
    if(!['click','keydown'].includes(event.type))return false;
    const control=event.target?.closest?.('button,a,summary,input,textarea,select,[contenteditable]'),target=control || event.target,record=reflectionReadOnly.get(target);
    if(!record || !target.isConnected || !record.template.isConnected)return false;
    if(record.guideHost){if(!global.PocketStudyGuides?.ownsTemplate(record.template,record.guideHost))return false;}
    else if(record.template.closest('.question-reflection-card')!==record.reflection || record.template.parentElement!==record.container || (record.container!==record.content && record.container.parentElement!==record.content) || record.content.parentElement!==record.imitation || record.reflection.closest('#video-learning-system')!==activePage)return false;
    if(target===record.copy)return target.parentElement===record.template && target.type==='button';
    if(target===record.reading)return target.parentElement===record.fold && record.fold.parentElement===record.template && record.fold.open && !control;
    return target===record.fallback && target.parentElement===document.body && target.readOnly && document.activeElement===target;
  }
  function essayTemplate(imitation,content,reflection,text=reflectionEssayPrompt,name='手写解题思考过程小论文',container=content,guideHost=null,compact=false,copyLabel='复制提问模板') {
    const template=element('section','','question-essay-template'),fold=element('details','','question-essay-full'),summary=element('summary','','question-inner-toggle'),label=element('span','','reflection-fold-label');
    const title=element('h4');title.append(questionIcon('fileText'),document.createTextNode(name));const subtitle=element('small','提问模板 · 展开查看');label.append(title,subtitle);summary.append(label);
    const reading=element('pre',text,'question-essay-reading');reading.tabIndex=0;fold.append(summary,reading);
    const status=element('p','','question-essay-copy-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
    const copy=button('',copyPrompt,'question-essay-copy');template.append(...(compact?[copy,status]:[fold,copy,status]));
    const record={template,fold,copy,reading,imitation,content,container,reflection,guideHost};reflectionReadOnly.set(copy,record);reflectionReadOnly.set(reading,record);
    let timer=0,epoch=0,copying=false;
    function paint(success=false){copy.classList.toggle('is-copied',success);copy.replaceChildren(questionIcon(success?'check':'copy'),document.createTextNode(success?'已复制':compact?(typeof compact==='string'?compact:'复制提问词'):copyLabel));}
    function reset(){epoch++;global.clearTimeout(timer);timer=0;copying=false;paint();status.textContent='';status.hidden=true;}
    function fallback() {
      const field=element('textarea');field.value=text;field.readOnly=true;field.tabIndex=-1;field.setAttribute('aria-label','临时复制提问模板');field.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;';
      const previous=document.activeElement,selection=global.getSelection?.(),ranges=[];if(selection)for(let index=0;index<selection.rangeCount;index++)ranges.push(selection.getRangeAt(index).cloneRange());
      document.body.append(field);reflectionReadOnly.set(field,{...record,fallback:field});
      try{field.focus({preventScroll:true});field.select();field.setSelectionRange(0,field.value.length);if(!document.execCommand('copy'))throw Error('Clipboard copy failed');}
      finally{field.remove();reflectionReadOnly.delete(field);previous?.focus({preventScroll:true});if(selection){selection.removeAllRanges();ranges.forEach(range=>selection.addRange(range));}}
    }
    async function copyPrompt(event) {
      event.preventDefault();event.stopPropagation();if(copying)return;copying=true;const token=++epoch;global.clearTimeout(timer);timer=0;status.hidden=true;paint();
      try{
        if(global.navigator.clipboard?.writeText){try{await global.navigator.clipboard.writeText(text);}catch(_){fallback();}}
        else fallback();
        if(token!==epoch)return;paint(true);timer=global.setTimeout(()=>{if(token===epoch){paint();timer=0;}},1500);
      }catch(_){if(token!==epoch)return;paint();status.textContent=compact?'复制失败，请重试。':'复制失败，请展开模板后手动复制。';status.hidden=false;}
      finally{if(token===epoch)copying=false;}
    }
    fold.addEventListener('toggle',()=>{subtitle.textContent=fold.open?'提问模板 · 收起全文':'提问模板 · 展开查看';});paint();return {template,fold,reset};
  }
  function questionBodies(go,segmented=false) {
    let folds = {};
    const body=()=>element('div','','video-question-body');
    const card=(gold=false)=>element('section','',`question-card ${gold?'question-gold':'question-blue'}`);
    function line(text,icon,tag='h3') {const node=element(tag);node.append(questionIcon(icon),document.createTextNode(text));return node;}
    function arrow(text='',gold=false) {const node=element('div','',`question-arrow${gold?' question-gold-text':''}`);node.append(questionIcon('down'));if(text)node.append(element('span',text));return node;}
    function operation(number,title,text) {const node=element('section','','question-operation'),heading=element('h3');heading.append(element('span',number,'question-number'),document.createTextNode(title));node.append(heading);if(text)node.append(element('p',text));return node;}
    const first=body(),attempt=card(),imitate=card(true);
    attempt.append(line('自己尝试独立重做本道题','pencil'));imitate.classList.add('question-imitate');imitate.append(line('看标准答案','book'),arrow('',true),line('自己模仿答案重做','pencil'));
    first.append(attempt,arrow('做不出来',true),imitate);
    const watching=body(),watchCard=card(),locate=operation('01','定位视频片段','拉视频进度条到只讲这一道题或者这一部分的小段进度条。');
    const clip=element('div','','question-video-clip'),track=element('div','','question-video-track');track.append(element('span','','question-video-highlight'));clip.append(questionIcon('play'),track,element('p','对应讲解片段'));locate.append(clip);
    const explain=operation('02','带着问题看讲解','看老师是否讲到了第2步中自己标注的问题。'),notes=element('div','','question-subcard question-gold');
    notes.append(element('h4','老师讲到了标注的问题'),line('记下笔记到答案讲义','notebook','p'));explain.append(notes);watchCard.append(locate,explain);watching.append(watchCard);
    const review=body(),reviewCard=card(),teaching=operation('01','先复述后重做',segmented?'':'把自己当成老师，去教空气做这道题。');
    review.classList.add('question-teaching-review','question-step4-final');
    reviewCard.classList.add('question-teaching-card');
    if(segmented){
      review.classList.add('segment-review');

      function stepFold(number,label,subtitle){
        const fold=element('details','','sr-box blue sr-stage'),summary=element('summary');
        const heading=element('strong',label);
        heading.prepend(element('span',number,'question-number'));
        summary.append(heading,element('small',subtitle,number==='01'?'key':''));
        fold.append(summary);return fold;
      }
      const operations=element('section','','sr-operations'),assessment=element('section','','sr-assessment');
      const explainFold=stepFold('01','先复述后重做','先能独立讲解，再独立做题。');
      explainFold.classList.add('question-teaching-card');
      const notes=stepFold('02','复盘笔记','手写解题思考过程');
      const connector=element('div','','sr-down');connector.append(questionIcon('down'));
      operations.append(line('操作区','pen'),explainFold,connector,notes);
      assessment.append(line('达标自测区','check'));
      review.append(operations,element('hr'),assessment,element('hr'));
      const extra=global.PocketStudyGuides.ui.segmentReview(explainFold,notes,localSentencePrompt,questionIcon,null,assessment);
      extra.append(global.PocketReviewUI.createPaperDigitalReminder());

      for(const root of [explainFold,notes,extra])global.PocketStudyGuides.bindInline(root,()=>review.closest('#video-learning-system')===activePage);
      const panels=Array.from(review.querySelectorAll('details'));
      // Keep the existing fold indices stable for the learning operations.
      const guide=global.PocketStudyGuides.ui.versionGuide();
      review.prepend(guide);
      global.PocketStudyGuides.bindInline(guide,()=>review.closest('#video-learning-system')===activePage);
      function readFolds(){panels.forEach((panel,i)=>{folds['segmentReview'+i]=panel.open;});}
      for(const panel of panels)panel.addEventListener('toggle',()=>{if(questionFoldReader===readFolds)readFolds();});
      return {first,watching,review,readFolds,syncFolds(next){
        folds=next;
        panels.forEach((panel,i)=>{panel.open=!!folds['segmentReview'+i];});
      }};
    }
    function centered(text,graphic,gold=false){const item=element('div','',`question-subcard question-center${gold?' question-gold-subcard':''}`);item.append(questionIcon(graphic),element('strong',text));return item;}
    function guideSteps(items,offset=0) {
      const list=element('ol','','question-final-steps');
      items.forEach(([title,text],index)=>{
        const item=element('li'),content=element('div');
        content.append(element('strong',title),element('p',text));
        item.append(element('span',['①','②','③','④'][index+offset],'question-final-number'),content);list.append(item);
      });
      return list;
    }
    function loopNote(title,text) {
      const item=element('aside','','question-final-loop');item.append(line(title,'refresh','h4'),element('p',text));return item;
    }
    const order=element('div','','question-order-hint');order.append(element('strong','先能独立讲解，再独立做题'));const retelling=global.PocketStudyGuides.ui.retelling(teaching);
    retelling.classList.add('study-guide-page','guide-retelling');
    teaching.append(order,retelling);
    global.PocketStudyGuides.bindInline(retelling,()=>retelling.parentElement===teaching && teaching.closest('#video-learning-system')===activePage);
    const reflection=element('details','','question-operation question-card question-reflection-card'),reflectionSummary=element('summary','','question-reflection-toggle'),reflectionTitle=element('h3');
    reflectionTitle.append(element('span','02','question-number'),document.createTextNode('复盘笔记'));reflectionSummary.append(reflectionTitle);reflection.append(reflectionSummary);
    function innerFold(title,icon,className,subtitle='') {
      const panel=element('details','','question-learning-archive '+className),toggle=element('summary','','question-inner-toggle');
      if(subtitle){const label=element('span','','reflection-fold-label');label.append(line(title,icon,'h4'),element('small',subtitle));toggle.append(label);}
      else toggle.append(line(title,icon,'h4'));panel.append(toggle);return panel;
    }
    const thinking=innerFold('手写解题思考过程小论文','pencil','question-thinking-process reflection-fusion','模仿学习 · 自主修改 · 持续迭代 · 独立输出');
    const thinkingPanels=[];
    function reflectionPart(title,key,gold=false) {
      const panel=innerFold(title,'pencil','reflection-part'+(gold?' reflection-part-gold':''));
      panel.dataset.essayPart=key;const content=element('div','','reflection-part-body');panel.append(content);thinkingPanels.push(panel);thinking.append(panel);return content;
    }
    function reflectionNote(title,text,gold=false,icon) {
      const note=element('aside','',gold?'reflection-emphasis':'reflection-neutral');
      if(title)note.append(icon?line(title,icon,'h4'):element('strong',title));if(text)note.append(element('p',text));return note;
    }
    thinking.append(element('h4','手写方式选择','essay-choice-heading'));
    const imitation=reflectionPart('A　模仿式手写','imitation',true);
    imitation.parentElement.classList.add('question-imitation');
    global.PocketStudyGuides.ui.handwriting(imitation,host=>host.parentElement===imitation && imitation.parentElement.open && reflection.closest('#video-learning-system')===activePage);
    imitation.append(element('h4','① AI 生成小论文'),element('p','能够独立重做后，按照提问模板，让 AI 根据真实交流记录生成解题思考过程小论文。'));
    const prompt=essayTemplate(imitation.parentElement,imitation,reflection);imitation.append(prompt.template,element('hr'),element('h4','② 模仿手写 · 自主修改'),element('p','边抄写 · 边理解 · 边提问 · 边修改','essay-keypoint'),element('p','按照 AI 生成的小论文原文，一边抄写，一边理解。'));
    const unclear=element('aside','','question-sentence-unclear');unclear.append(element('h4','遇到某一句不理解'),element('p','针对这一句向 AI 提问，让 AI 更加口语化地解释，或者拓展多几句话详细解释。'));
    const sentencePrompt=essayTemplate(imitation.parentElement,imitation,reflection,localSentencePrompt,'局部理解与原句替换',unclear);sentencePrompt.template.classList.add('question-sentence-template');unclear.append(sentencePrompt.template,global.PocketStudyGuides.ui.preciseFollowUp());
    const replacement=element('aside','','question-sentence-replacement');replacement.append(element('h4','理解后，自主替换原句'),element('p','用自己真正理解的表达替换原来不懂的一句，然后按照原文继续往下抄写。'));
    imitation.append(unclear,arrow(),replacement,arrow(),loopNote('循环补强与手写','直到真正理解自己写下的全部内容。'));
    const independent=reflectionPart('B　独立手写','independent');
    independent.append(element('h4','① 独立手写小论文'),element('p','能够独立重做后，按照小论文结构，自主手写完整的解题思考过程。'),element('hr'),element('h4','② 定位卡点 · 持续补强'),element('p','写不下去时，将已写的思考过程发截图给 AI，按模板针对卡点提问，理解后自己继续写。'),loopNote('循环补强与手写','直到能够独立、完整地写出自己的思考过程。'));
    independent.append(global.PocketStudyGuides.ui.preciseFollowUp());
    const namespace='http://www.w3.org/2000/svg';
    function diagramNode(diagram,tag,attributes,text) {const node=document.createElementNS(namespace,tag);Object.entries(attributes).forEach(([key,value])=>node.setAttribute(key,value));if(text)node.textContent=text;diagram.append(node);return node;}
    const goal=reflectionNote('最终目标','');goal.classList.add('essay-final-goal');
    const direction=document.createElementNS(namespace,'svg');direction.setAttribute('viewBox','0 0 360 74');direction.setAttribute('role','img');direction.setAttribute('aria-label','模仿式手写逐渐过渡到独立手写');direction.classList.add('question-essay-direction');
    diagramNode(direction,'rect',{x:4,y:10,width:136,height:50,rx:8,fill:'#302719',stroke:'#B89448'});diagramNode(direction,'text',{x:72,y:41,'text-anchor':'middle',fill:'#E8BF62','font-size':17},'模仿式手写');diagramNode(direction,'path',{d:'M149 35h62m-7-7 7 7-7 7',fill:'none',stroke:'#A5AFBE','stroke-width':2});diagramNode(direction,'rect',{x:220,y:10,width:136,height:50,rx:8,fill:'#1C3028',stroke:'#426F59'});diagramNode(direction,'text',{x:288,y:41,'text-anchor':'middle',fill:'#88CCAD','font-size':17},'独立手写');
    goal.append(direction,element('p','逐渐脱离 AI，学完一道题后，第一次就能独立写出高质量的小论文。'));thinking.append(goal,arrow(),line('小论文内容结构','fileText','h4'));
    const overview=reflectionPart('01　简单概括','overview');
    overview.append(element('h4','① 核心题型问题'),element('p','这道题的学习，能够帮助我解决以后遇到的什么类型的问题？'),element('p','简单、准确地概括具有迁移价值的核心问题。','reflection-secondary'),element('hr'),element('h4','② 解题方法'),element('p','用简单的词语概括不同做法。'));
    const pair=element('div','','reflection-methods');[['我的做法','如果有','reflection-method-self'],['老师的做法','关键词概括','reflection-method-teacher']].forEach(([title,text,className])=>{const item=element('section','',className);item.append(element('strong',title),element('p',text));pair.append(item);});overview.append(pair,reflectionNote('③ 一句话心得','用一句简单、口语化、具有迁移价值的话，总结本题的做题经验。',true));
    const writing=reflectionPart('02　手写思考过程','process');
    writing.append(element('h4','① 我的思路及做法'),element('p','我是如何观察题目、寻找切入点并展开思考的？'),element('hr'),element('h4','② 卡点及认知突破','reflection-red-title'),element('p','我在哪里卡住了？为什么卡住？我是如何逐步弄懂的？'),element('hr'),element('h4','③ 老师的思路及做法','essay-keypoint'),element('p','老师的做法是什么？每一步为什么可以这样做？从题目的哪些特征出发，可以自然想到这种做法？'),reflectionNote('','以第一人称还原真实的思考过程，而不是单纯罗列解题步骤。不编造想法，不将推测当成事实。'));
    const comparison=reflectionPart('03　对比与思维提升','comparison',true);
    comparison.append(element('h4','① 思维差距'),element('p','我的想法与老师的想法有什么区别？差距在哪里？'),element('hr'),element('h4','② 差距产生的原因'),element('p','为什么老师能想到，而我没有想到？'),element('p','知识掌握 · 题目观察 · 知识调用 · 思维方式 · 解题经验','reflection-secondary'),element('hr'),element('h4','③ 思维补强'));
    const diagram=document.createElementNS(namespace,'svg');diagram.setAttribute('viewBox','0 0 360 230');diagram.setAttribute('role','img');diagram.setAttribute('aria-label','从我原来的想法，通过定位并补足思维漏洞，过渡到老师的想法');diagram.classList.add('question-thinking-diagram');
    diagramNode(diagram,'rect',{x:86,y:5,width:188,height:43,rx:8,fill:'#202B3A',stroke:'#405673'});diagramNode(diagram,'text',{x:180,y:33,'text-anchor':'middle',fill:'#9DBBE8','font-size':17},'我原来的想法');diagramNode(diagram,'path',{d:'M180 49v26m-6-6 6 6 6-6',fill:'none',stroke:'#8793A5','stroke-width':2});
    diagramNode(diagram,'rect',{x:28,y:85,width:304,height:50,rx:10,fill:'#352025',stroke:'#80505A','stroke-dasharray':'5 4'});diagramNode(diagram,'text',{x:180,y:116,'text-anchor':'middle',fill:'#E2A0A7','font-size':18},'定位并补足思维漏洞');diagramNode(diagram,'path',{d:'M180 137v30m-6-6 6 6 6-6',fill:'none',stroke:'#E8BF62','stroke-width':2});diagramNode(diagram,'rect',{x:86,y:180,width:188,height:43,rx:8,fill:'#302719',stroke:'#B89448'});diagramNode(diagram,'text',{x:180,y:208,'text-anchor':'middle',fill:'#E8BF62','font-size':17},'老师的想法');
    comparison.append(diagram,element('p','我应该补足什么思维漏洞？以后遇到类似的陌生题目，应该如何观察和思考？'),element('hr'),element('h4','④ 考场做法选择'),element('p','思路识别难度 · 计算量 · 解题速度 · 错误风险 · 实际掌握程度','reflection-secondary'),reflectionNote('哪种做法更适合自己在考场上使用？为什么？','',true),element('p','客观比较，不默认老师的做法一定更好。','reflection-secondary'));thinking.append(arrow());
    const verification=reflectionPart('AI 核验 · 红笔修正','verification');
    verification.append(element('h4','① AI 核验与优化'),element('p','将最终手写的小论文交给 AI，按模板核验并优化自己的解题思维。'),element('hr'),element('h4','② 红笔标注与修正','reflection-red-title'),element('p','将有价值的优化建议及心得用红笔标注在原有思考过程上，存在问题则理解后自行修正。'));
    const iteration=loopNote('长期迭代','后续复习时，在原有手写小论文上持续修改、补充及优化。');iteration.append(element('p','按需更新，非必要不完整重写。','essay-keypoint'));thinking.append(iteration);
    const achieved=element('aside','','question-thinking-standard');achieved.append(line('本次达标标准','tick','h4'));const checklist=element('ul','','reflection-standards');['理解并能独立重做题目','理解小论文中的全部内容','明确思维收获及补强方向','经 AI 核验无明显错误及重要逻辑断点'].forEach(text=>checklist.append(element('li','✓ '+text)));achieved.append(checklist);thinking.append(achieved);
    const archive=innerFold('按需存档 · 怎么学会','file','question-learning-storage reflection-optional-archive','仅存档有额外学习价值的内容。');
    const archiveContent=element('div','','reflection-part-body');archiveContent.append(element('h4','① 整理学会的过程'),element('p','按照提问模板，让 AI 整理聊天记录中有价值的学习过程。'),element('h4','② OneNote 存档'),element('p','将题目截图及学会的过程存档至 OneNote。'),element('h4','③ 标记存档位置'),element('p','实际存档后，在答案讲义上标注：'),reflectionNote('','学会的过程已存档于 OneNote，复习时可查看。'),element('p','手写笔记已完整记录学习收获时，无需重复存档。','reflection-secondary'));archive.append(archiveContent);
    reflection.append(thinking,archive,global.PocketReviewUI.createPaperDigitalReminder());
    const results=element('section','','question-teaching-results'),failed=element('details','','question-card question-gold question-teaching-failed');
    const failureSummary=element('summary','','question-failure-toggle');failureSummary.append(line('教学或重做失败','help'));
    failed.append(failureSummary,guideSteps([
      ['截图 · 精准提问','将题目截图固定在手机页面上，按模板向 AI 提问自己的卡点。'],
      ['持续沟通 · 补强理解','对不懂的地方不断向 AI 提问，必要时重新看视频。'],
      ['独立复述 · 教学验证','尝试完整、正确地讲解思考过程，有疑问就继续向 AI 提问。']
    ]),loopNote('循环沟通与教学','直到能够独立、完整、正确地讲解思考过程，没有未解决的疑问。'),arrow('',true),
      guideSteps([['独立动手重做','能够独立教学后，再动手独立做题。']],3),
      loopNote('重做失败，继续循环','定位新的卡点，循环第1—4步，直到独立做对。'));
    const aiHost=failed.querySelector('.question-final-steps > li:nth-child(2) > div');
    aiHost.append(global.PocketStudyGuides.ui.aiStepCard(undefined,node=>node.parentElement===aiHost && failed.contains(aiHost) && failed.closest('#video-learning-system')===activePage));
    const success=card();success.classList.add('question-teaching-success');success.append(line('教学与重做成功','check'));
    const standards=element('div','','question-subcard question-result-standards');
    ['能独立讲清楚解题思路','能独立完成解题过程'].forEach(text=>{const row=element('p');row.append(questionIcon('tick'),document.createTextNode(text));standards.append(row);});
    const successNext=button('下一步 →',()=>go(2),'question-success-next');
    success.append(standards);results.append(element('h3','教学与重做结果'),failed,success);
    reviewCard.append(teaching,element('hr'),results);
    function readFolds(){folds.failed=failed.open;folds.reflection=reflection.open;folds.thinking=thinking.open;folds.archive=archive.open;thinkingPanels.forEach((panel,index)=>{folds['thinking-'+index]=panel.open;});folds.prompt=prompt.fold.open;folds.sentencePrompt=sentencePrompt.fold.open;}
    function rememberFolds(){if(questionFoldReader===readFolds)readFolds();}
    [failed,reflection,thinking,archive,...thinkingPanels,prompt.fold,sentencePrompt.fold].forEach(panel=>panel.addEventListener('toggle',rememberFolds));
    reflection.append(element('p','下一步 →','question-reflection-next'));review.append(reviewCard,reflection);return {first,watching,review,successNext,readFolds,
      syncFolds(next){if(folds!==next){prompt.reset();sentencePrompt.reset();}folds=next;failed.open=!!folds.failed;reflection.open=!!folds.reflection;
        thinking.open=!!folds.thinking;archive.open=!!folds.archive;thinkingPanels.forEach((panel,index)=>{panel.open=!!folds['thinking-'+index];});prompt.fold.open=!!folds.prompt;sentencePrompt.fold.open=!!folds.sentencePrompt;}};
  }
  function questionVideoBody(go,fourPhase=false) {
    const body=element('div','','video-question-body question-video-fusion');
    const subtitle=element('p',fourPhase?'自主探索 · 标注问题':'自主探索 · 模仿对标 · 独立内化','question-fusion-subtitle');body.append(subtitle);
    function card(number,title) {
      const collapsible=number!=='04',section=element(collapsible?'details':'section','','question-card question-blue question-fusion-card'),heading=element('h3');
      heading.append(element('span',number,'question-number'),document.createTextNode(title));
      if(collapsible){const summary=element('summary','','question-inner-toggle question-video-toggle');summary.append(heading);section.append(summary);}else section.append(heading);
      return section;
    }
    function arrow(gold=false){const item=element('div','',gold?'question-arrow question-boundary-arrow':'question-arrow');item.append(questionIcon('down'));return item;}
    function graphic(kind) {
      const namespace='http://www.w3.org/2000/svg',svg=document.createElementNS(namespace,'svg');
      svg.setAttribute('viewBox',kind==='parts'?'0 0 360 124':'0 0 360 160');svg.setAttribute('role','img');svg.classList.add('question-fusion-svg');
      function node(tag,attributes,text){const child=document.createElementNS(namespace,tag);Object.entries(attributes).forEach(([name,value])=>child.setAttribute(name,value));if(text)child.textContent=text;svg.append(child);return child;}
      const title=node('title',{},kind==='parts'?'学习内容划分示意，数量仅作示例':'自己的思路与老师的思路对比');title.id='question-fusion-'+kind;svg.setAttribute('aria-labelledby',title.id);
      if(kind==='parts')for(let index=0;index<4;index++){
        const left=4+index*90,color=index===0?'#9DBBE8':'#A5AFBE',border=index===0?'#405673':'#48556A';
        node('rect',{x:left,y:8,width:82,height:65,rx:8,fill:index===0?'#192536':'#21252F',stroke:border});
        node('text',{x:left+41,y:34,'text-anchor':'middle',fill:color,'font-size':14},'部分 '+(index+1));
        node('text',{x:left+41,y:56,'text-anchor':'middle',fill:color,'font-size':12},'知识点+题目');
        node('path',{d:`M${left+41} 74v23M${left+4} 108h74`,stroke:border,'stroke-width':4,fill:'none'});
      }else{
        [['自己的思路',8,'#192536','#405673','#9DBBE8'],['老师的思路',196,'#302719','#B89448','#E8BF62']].forEach(([label,left,fill,stroke,color])=>{
          node('rect',{x:left,y:8,width:156,height:46,rx:8,fill,stroke});node('text',{x:left+78,y:37,'text-anchor':'middle',fill:color,'font-size':16},label);
        });
        node('path',{d:'M86 55v25h188V55M180 80v21m-6-6 6 6 6-6',stroke:'#8793A5',fill:'none','stroke-width':2});
        node('rect',{x:52,y:111,width:256,height:40,rx:8,fill:'#21252F',stroke:'#48556A'});node('text',{x:180,y:137,'text-anchor':'middle',fill:'#A5AFBE','font-size':15},'两种思路有什么区别？');
      }return svg;
    }
    const divide=card(fourPhase?'02':'01',fourPhase?'划分学习范围 · 确定看课方式':'划分学习内容');
    if(fourPhase){
      divide.classList.add('question-segment-division');divide.querySelector('h3').prepend(questionIcon('scissors'));
      divide.append(element('p','根据自主探索的结果，决定本次学习范围及视频观看方式。','question-segment-intro'));
      const choices=element('div','','question-segment-examples');
      function example(title,subtitle,scope,active,color,watch,detail){
        const item=element('section','','question-segment-example '+color),heading=element('h4',title),bar=questionSegments(active,true);bar.classList.add('question-segment-example-bar');bar.setAttribute('aria-label',title+'学习范围示意，不代表实际学习进度');
        item.append(heading,element('p',subtitle,'question-segment-example-subtitle'),element('hr'),element('small','学习范围','video-learning-muted'),element('strong',scope,'question-segment-example-scope'),bar,element('p','视频进度条','question-segment-example-caption'),element('hr'),element('small','视频观看方式','video-learning-muted'),element('strong',watch,'question-segment-example-watch'),element('p',detail,'question-segment-example-detail'));
        choices.append(item);
      }
      example('零基础','知识点陌生，尝试后仍然不会做题','一个知识点 ＋ 对应题目',0,'question-segment-example-gold','从头听课，不拉进度条。','完整跟随老师的讲解思路。');
      example('已有基础','能够独立做对，或看懂讲义答案后能够独立重做。','从开头到卡住的题目',2,'question-segment-example-blue','从头看课，可以倍速或拉进度条。','重点听不懂的部分。');
      divide.append(choices);
      const principle=element('section','','question-segment-principle');principle.append(element('p','根据知识点与题目的关联程度及自身能力，确定本次视频进度条的学习范围。'),element('hr'),element('p','随着能力提高，逐渐扩大范围','question-segment-center study-gold-text'),element('p','不固定时长及题量，以能够充分消化为原则。','video-learning-muted'));divide.append(principle);
    }else divide.append(element('p','浏览讲义，根据讲义内容划分视频进度条。'),graphic('parts'),element('p','每次集中学习一个部分','question-fusion-caption'));
    const explore=card(fourPhase?'01':'02',fourPhase?'自主探索 · 标注问题':'自主探索 · 标注问题');explore.firstElementChild.id='question-exploration';
    function explorationHint(text,red=false){const hint=element('aside','',red?'question-exploration-hint question-exploration-risk':'question-exploration-hint');hint.append(questionIcon('right'),element('span',text));[hint,...hint.querySelectorAll('*')].forEach(node=>explorationReadOnly.set(node,{hint,explore,body}));return hint;}
    if(fourPhase){
      function explorationFold(title,subtitle,content){const fold=element('details','','question-card question-blue question-exploration-fold'),summary=element('summary','','question-video-toggle question-exploration-toggle'),heading=element('h3',title);summary.append(heading,element('small',subtitle));fold.append(summary,content);return fold;}
      const knowledge=element('div','','question-exploration-fold-content');knowledge.append(element('p','自主阅读讲义，尝试理解并复述。'),element('p','将不懂的地方记录在讲义上。'));
      const problems=element('div','','question-exploration-fold-content');problems.append(element('p','按顺序独立做题，不提前观看视频。'),element('p','卡住时，查看讲义答案，尝试自主理解并独立重做。'),element('p','能独立重做就继续往下做，仍然不会则记录精准提问。'));
      const folds=element('div','','question-exploration-folds');folds.append(explorationFold('知识点','自主理解 · 独立复述 · 标注问题',knowledge),explorationFold('独立做题','自主做题 · 答案辅助 · 精准提问',problems));
      const hint=element('aside','','question-exploration-core');hint.append(element('strong','能自主解决就继续往下做'),questionIcon('down'),element('strong','直到遇到无法自主解决的题目','question-exploration-boundary'),element('small','再划分学习范围及确定视频观看方式。'));explore.append(folds,hint);
    }else explore.append(element('h4','知识点'),element('p','自主理解并复述。'),explorationHint('将不懂的地方记录在讲义上。'),element('hr'),element('h4','批量做题'),element('p','尝试独立做这一部分视频进度条的所有题目。'),explorationHint('卡住的地方，在题目旁边记录精准提问。',true));
    const watch=card(fourPhase?'03':'03','带着问题看视频 · 对标老师');watch.append(element('p','观看当前部分对应的视频。'));
    const emphasis=element('aside','','question-final-loop');emphasis.append(element('strong','看视频时，只重点关注自己记录的问题及解题思路。'));watch.append(emphasis);
    watch.append(element('h4','① 解决问题'),element('p','关注老师如何解决自己的疑问及卡点。'),element('hr'),element('h4','② 对比思路'),graphic('compare'),element('hr'),element('h4','③ 只做关键标记，不做笔记','question-video-key-mark'),element('p','重点笔记后面会手写思考过程。'));
    function selectionFold(title,icon,className,tag='h4'){const item=element('details','',className),summary=element('summary','','question-inner-toggle question-selection-toggle'),heading=element(tag,title);summary.append(questionIcon(icon),heading);item.append(summary);return item;}
    const selection=selectionFold('看完视频 · 筛选题目','listFilter','question-card question-boundary-selection','h3');
    const preparation=element('aside','','question-selection-preparation');preparation.append(element('h4',fourPhase?'逐题重做，按需选择学习深度':'先批量做题，再筛选题目'),element('p',fourPhase?'独立重做每一道题，根据题目的难度及自己的实际掌握情况，选择以下对应的学习操作。':'做完所有题目 ➡️ 核对答案 ➡️ 根据具体做题情况，跳过、简单复盘或筛选出需要深度突破的题目。'));
    if(fourPhase){
      const range=element('div','','question-segment-range');range.append(element('small','当前划定的视频进度条','video-learning-muted'),element('strong','仅重做当前部分','question-segment-scope'));preparation.insertBefore(range,preparation.lastElementChild);
      preparation.lastElementChild.textContent='独立重做当前部分的每一道题，根据题目的难度及自己的实际掌握情况，选择以下对应的学习操作。';
      preparation.append(element('hr'),element('strong','重点关注处于自己能力边界的题目。','question-selection-focus'));
    }
    function definition(label,text){const content=element('div','','question-selection-definition');content.append(element('strong',label),element('p',text));return content;}
    const skip=selectionFold('直接跳过','skip','question-boundary-category');skip.append(definition('简单题','自己能够快速独立做对。'),element('hr'),definition('难题','题目、答案看不懂，视频讲解也听不懂。'));
    const light=selectionFold('一句话心得 · 轻量补强','pen','question-boundary-category question-selection-light');
    const prompts=element('aside','','question-selection-prompts');['① 自己哪个点有问题？','② 为什么有问题？','③ 下次怎么解决？'].forEach(text=>prompts.append(element('p',text)));
    light.append(element('p','一开始有一点思路，看完答案后，花很少时间就能独立做出来的题目。'),element('hr'),element('strong','简单写一句心得','question-selection-blue'),prompts,element('p','无需进入单题深度突破。','question-selection-secondary'));
    if(fourPhase){const note=element('aside','','question-exploration-hint question-exploration-risk');note.append(questionIcon('pen'),element('strong','在原来答案讲义红笔标注重难点'));light.insertBefore(note,light.children[2]);}
    const deep=selectionFold('深度突破','target','question-boundary-category question-boundary-deep');deep.append(definition('边界题','一开始几乎没有思路，看完答案后能够理解约70%或以上，但需要花较长时间才能独立重做。'),element('hr'),definition('重点题','值得深挖的错题，以及做对了但有学习价值的题目。'),element('aside','仅边界题与重点题进入单题深度突破。','question-selection-goal'));selection.append(preparation,skip,light,deep);
    const imitate=card('04','单题深度突破');imitate.classList.add('question-gold','question-boundary-study');
    const next=button('',()=>go(1),'question-fusion-next');const label=element('span');label.append(element('strong',fourPhase?'进入第2步：逐道题目重做':'进入第2步：教学法＋复盘'));if(!fourPhase)label.append(element('small','深挖边界题与重点题'));next.append(questionIcon('book'),label,questionIcon('right'));
    imitate.append(arrow(true),next);
    const copying=element('section','','question-card question-gold understanding-copy'),copyingTitle=element('h3','理解性抄写 · 模仿熟悉');copyingTitle.prepend(questionIcon('pen'));
    copying.append(copyingTitle,element('p','看完视频后，对照题目答案，边理解、边抄写，熟悉完整的解题思考过程。'));
    copying.append(element('hr'),element('p','刚看完视频，不可能一下子就会独立做题。先通过理解性抄写慢慢消化老师的思路，再尝试独立重做。','understanding-copy-note study-gold-text'));
    const redo=element('div','','video-question-body question-redo-body');
    if(fourPhase){
      deep.querySelector('h4').textContent='单题深度突破';label.querySelector('strong').textContent='下一步 · 当前部分进度条逐题重做';
      redo.append(element('p','独立重做 · 自主判断 · 按需补强','question-fusion-subtitle'),preparation,skip,light,deep);
      deep.append(button('进入教学法＋复盘 →',()=>go(2),'question-fusion-next'));
      body.append(explore,divide,watch,copying,arrow(),next);
    }else body.append(divide,arrow(),explore,arrow(),watch,arrow(),copying,arrow(),selection,arrow(true),imitate);
    const folds=[divide,explore,watch,selection,skip,light,deep];
    let initialized=false;
    function readFolds(){if(initialized)folds.forEach((fold,index)=>{questionFolds['video-'+index]=fold.open;});}
    folds.forEach(fold=>fold.addEventListener('toggle',()=>{if(videoFoldReader===readFolds)readFolds();}));
    function syncFolds(){folds.forEach((fold,index)=>{fold.open=!!questionFolds['video-'+index];});initialized=true;}
    return {body,redo,explore,readFolds,syncFolds};
  }
  // Static illustrations: no video position, completion or learning records.
  function questionSegments(current=0,example=false){
    const bar=element('div','','question-segments');bar.setAttribute('role','img');bar.setAttribute('aria-label',example?'新内容及此前累积复习范围示意':'当前部分视频范围示意，非实际进度');
    [12,18,15,25,30].forEach((size,index)=>{const part=element('span','','question-segment'+(example?(index<current?' is-review':index===current?' is-new':''):(index===0?' is-review':'')));part.style.flex=String(size);bar.append(part);});return bar;
  }
  function questionCumulativeBody(go){
    const body=element('div','','video-question-body question-cumulative-body');
    const arrow=()=>{const item=element('div','','question-arrow');item.append(questionIcon('down'));return item;};
    const card=(title,tone,icon)=>{const item=element('section','','question-card '+tone),heading=element('h3',title);if(icon)heading.prepend(questionIcon(icon));item.append(heading);return item;};
    const main=card('01 累积复习','question-blue','refresh');
    main.append(element('p','完成当前部分学习后，返回此前所有已学部分进行复习。'),element('hr'),element('p','不看答案及笔记','question-segment-center video-learning-muted'),element('p','独立复述思考过程','question-segment-center'),arrow(),element('p','动手独立重做','question-segment-center'),arrow());
    const branches=element('div','','question-fusion-choices'),failure=card('仍然有问题','question-fusion-red'),success=card('全部掌握','question-fusion-green');
    const video=card('回看视频','question-blue question-cumulative-video','play');video.append(element('p','倍速播放，拉动进度条，只看有问题的地方。'));
    failure.append(arrow(),video,element('p','按需补强','video-learning-muted'),button('进入教学法＋复盘',()=>go(2),'question-cumulative-teaching'),arrow(),element('p','再次复述及重做'));
    success.append(arrow(),questionIcon('check'),element('p','继续推进'));branches.append(failure,success);
    const examples=element('details','','question-cumulative-examples');examples.append(element('summary','查看累积复习示例','question-inner-toggle'));
    ['学习第1部分 → 直接推进','学习第2部分 → 复习第1部分','学习第3部分 → 复习第1—2部分','学习第4部分 → 复习第1—3部分','学习第5部分 → 复习第1—4部分'].forEach((text,index)=>{const item=element('section');item.append(questionSegments(index,true),element('p',text));examples.append(item);});
    const legend=element('p','','question-segment-center');legend.append(element('span','新内容','question-selection-blue'),document.createTextNode('　'),element('span','累积复习','study-gold-text'));examples.append(legend);main.append(branches,element('hr'),examples);
    const cycle=element('details','','question-card question-gold question-cumulative-cycle'),summary=element('summary','','question-inner-toggle'),heading=element('h3','累积复习 · 正向循环');heading.prepend(questionIcon('trend'));summary.append(heading,element('small','越复习越熟练，越熟练复习越快'));
    cycle.append(summary,element('p','虽然累积复习会增加前期学习时间，但随着反复独立复述及重做，解题思考过程越来越熟练，单题复习速度也会逐渐提高。'),element('hr'),element('p','不要为了赶新课进度而牺牲复习，通过提高熟练度，逐渐降低复习成本，提高整体学习效率。','study-gold-text'));
    const advance=element('section','','question-cumulative-advance'),choices=element('div','','question-fusion-choices');
    const next=button('',()=>go(0),'question-card question-blue'),final=button('',()=>go(4),'question-card question-gold');
    next.append(element('small','还有未学内容','video-learning-muted'),questionIcon('play'),element('strong','学习下一部分视频'));
    final.append(element('small','全部学习完成','video-learning-muted'),questionIcon('trophy'),element('strong','进入最终独立重做'));choices.append(next,final);
    advance.append(element('h3','02 继续推进','question-selection-blue'),element('p','根据自身能力及内容关联程度，重新划分下一部分学习范围。'),choices);body.append(main,cycle,advance);return body;
  }
  function questionFinalBody() {
    const body=element('div','','video-question-body question-four-final');
    function card(title,text,tone,icon){const item=element('section','','question-card '+tone),heading=element('h3',title);heading.prepend(questionIcon(icon));item.append(heading,element('p',text));return item;}
    const arrow=element('div','','question-arrow');arrow.append(questionIcon('down'));
    const decision=element('section','每道题都能独立、完整地重做吗？','question-card question-four-decision');
    const branch=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(branch.namespaceURI,'path');branch.setAttribute('viewBox','0 0 360 40');branch.setAttribute('aria-hidden','true');path.setAttribute('d','M180 0v14M90 36V14h180v22M84 30l6 6 6-6m168 0 6 6 6-6');branch.append(path);branch.classList.add('question-four-branch');
    const outcomes=element('div','','question-fusion-choices');
    const failure=card('仍有题目不会','针对不能完整重做的题目，返回单题深度突破。','question-fusion-red','check');failure.querySelector('path').setAttribute('d','M9 9l6 6m0-6-6 6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0');
    outcomes.append(failure,card('全部独立做对','每道题都能够独立、完整、正确地重做。','question-fusion-green','check'));
    const standard=card('最终达标标准','从头到尾，每一道题都能够独立、完整、正确地重做。','question-gold','check');standard.querySelector('path').setAttribute('d','M8 3h8v6a4 4 0 0 1-8 0ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v7m-4 1h8');
    body.append(element('p','完整重做 · 查漏补缺 · 最终达标','question-fusion-subtitle'),card('从头到尾重做一遍','全部视频学习完成后，不看答案及笔记，按照顺序独立重做整个视频的所有题目。','question-blue','refresh'),arrow,decision,branch,outcomes,standard);return body;
  }
  function open(view={}) {
    if(!api)return false;
    // Review assistance owns only this render's steps; formal guidance is untouched.
    const context=review();
    const reviewGuidance=!!context || view.reviewGuidance===true && view.view==='question' && view.learningMode==='bottomUp';
    const temporary={intro:0,continuous:0,question:0,currentQuestion:1};
    const progress=()=>context?model.progress(context.state):reviewGuidance?temporary:model.progress(api.get());
    questionFoldReader?.();
    videoFoldReader?.();
    const learningMode=['bottomUp','topDown'].includes(view.learningMode)?view.learningMode:undefined,bottomUp=learningMode==='bottomUp';
    const enter=module=>{global.PocketNavigation.checkpoint();open({view:module,...(learningMode?{learningMode}:{})});};
    let mode=Object.hasOwn(model.modes,view.view)?view.view:'continuous';
    if(view.videoId && !context){try{mode=model.find(api.get(),view.videoId).mode;}catch(_) {}}
    const fourPhase=bottomUp && mode==='question',teachingIndex=fourPhase?2:1,finalIndex=fourPhase?4:2;
    const stage=view.stage || context?.questionStage;
    let redoStage=fourPhase && stage==='question-redo' && progress().question<3;
    // Keep old guidance positions intact. The existing scene stage distinguishes
    // cumulative review from final redo; teaching origin belongs to this render only.
    let cumulativeStage=fourPhase && stage==='question-cumulative' && progress().question===4,teachingSource=context?.teachingSource || 1,teachingContext;
    if(!context){global.PocketNavigation.hideTools();document.getElementById('pocket-main').hidden=true;}
    let page=context?null:document.getElementById('video-learning-system');
    if(!page || !page.isConnected){page=element('main','','practice-tool');page.id='video-learning-system';if(!context)document.body.append(page);}
    page.hidden=false;page.replaceChildren(button(bottomUp && mode==='question'?'← 分段推进':'← 返回',()=>{
      if(context)return global.PocketStudyGuides.back();
      if(reviewGuidance)return global.PocketNavigation.resumeLearning(global.PocketNavigation.current());
      if(fourPhase && view.fromTopDown===true)return global.PocketNavigation.resumeLearning({page:'video-learning-modes',view:'topDown'});
      return global.PocketNavigation.back();
    },'practice-back'));
    page.classList.toggle('video-question-four',fourPhase);
    page.classList.toggle('video-path-module',bottomUp);
    const title=element('h1',fourPhase?'分段推进':model.modes[mode]);title.tabIndex=-1;page.append(title);
    const notice=element('p','','video-learning-notice');notice.setAttribute('role','status');
    const card=element('section','','video-learning-card');
    const current=element('section','','video-learning-operation');current.setAttribute('aria-live','polite');
    const position=element('p','','video-learning-muted'),stepTitle=element('h2'),description=element('div','','video-learning-description');current.append(position,stepTitle,description);
    const preview=element('section','','video-learning-preview'),nextTitle=element('h2');preview.append(element('p','下一步','video-learning-muted'),nextTitle);
    const originalSteps=mode==='question'?global.PocketReviewUI.firstStageSteps():null;
    const questionEntry=button('进入逐题突破',()=>{
      try{
        if(bottomUp){enter('question');return;}
        saveGuidance(next=>{
          model.saveProgress(next,'question','step',0);
          model.saveProgress(next,'question','question',1);
        });
        enter('question');
      }catch(error){notice.textContent=error.message;}
    });
    questionEntry.hidden=true;current.append(questionEntry);
    const segmentedEntry=button(learningMode==='topDown'?'进入分段推进':'进入视频分段＋重做学习',()=>{
      try{
        if(learningMode==='topDown'){
          global.PocketNavigation.checkpoint();open({view:'question',learningMode:'bottomUp',fromTopDown:true});return;
        }
        selectedSegment(0);
        saveGuidance(next=>model.saveProgress(next,'continuous','step',0));
        enter('continuous');
      }catch(error){notice.textContent=error.message;}
    });
    segmentedEntry.hidden=true;current.append(segmentedEntry);
    const legacySteps=originalSteps?.map(node=>({title:node.children[0].children[0].textContent,body:Array.from(node.children).find(child=>child.className==='video-step-body')}));
    const bodies=originalSteps?questionBodies(index=>{save('step',index==='mark'?0:fourPhase?index+1:index);if(index==='mark'){fusion.explore.open=true;fusion.readFolds();fusion.explore.scrollIntoView({block:'start'});}},fourPhase):null;
    questionFoldReader=bodies?.readFolds || null;
    const fusion=originalSteps?questionVideoBody(index=>save('step',index),fourPhase):null;
    videoFoldReader=fusion?.readFolds || null;
    const steps=originalSteps?[
      {title:'视频学习',body:fusion.body},
      {title:'第2步：教学法＋复盘',body:bodies.review},
      {...legacySteps[6],title:'第3步：逐道题目都能独立重做'}
    ]:model.guideSteps[mode].map(step=>({...step}));
    if(bottomUp && mode==='continuous'){
      steps[0].text='重新观看一组已经逐题学习过的相关题目或知识内容，理解不同题目之间的联系，进一步吸收老师的解题思维。';
      steps[1].text=steps[1].text.replace('重点查看阶段一标记了「阶段2重新检测」的讲义笔记，以及尚未解决的疑问。','找到逐题突破及当前分段学习中标记的问题，以及值得进一步理解的知识笔记。').replace('阶段一标记的问题已经重新检测','标记的问题已经重新检测');
      steps[3]={title:'卡题补强',text:'如果仍然存在无法独立重做的题目，可以返回逐题突破进行针对性补强。'};
    }
    if(bottomUp && mode==='intro'){
      steps[0].text='从头到尾完整观看当前已经学习过的视频。\n\n利用现阶段已经掌握的知识和解题经验，进一步吸收老师的整体思维方式，理解不同知识点和题型之间的联系。\n\n核心原则：\n\n尽量连续观看，不必重复进行逐题突破，不必为了记录而频繁暂停。';
      steps[1].text='收获速记与问题筛选\n\n① 有收获 → 判断是否值得记录。\n\n- 值得记录 → 截图或简单记录新的理解、解题思路及知识之间的联系，然后继续看视频。\n- 不需要记录 → 直接继续看视频。\n\n② 有问题 → 判断是否影响继续理解。\n\n- 重要且影响理解的问题 → 可以暂停视频，针对性解决问题。\n- 暂时不影响理解的问题 → 简单标记，后续通过分组训练或返回对应学习模块处理。\n\n阶段一原则：有收获就吸收，没有新收获也可以直接看完。\n\n一句话心得：不必重新执行整个视频学习流程。';
      steps[2]={title:'当前知识模块学习完成',text:''};
    }
    if(bottomUp && mode==='question')steps[2]={title:'第3步：逐道题目都能独立重做',body:element('div')};
    if(fourPhase)steps.splice(0,steps.length,{title:'第1步　视频学习',body:fusion.body},{title:'第2步　当前部分进度条逐题重做',body:fusion.redo},{title:'第3步　教学法＋复盘',body:bodies.review},{title:'第4步　累积复习 · 继续推进',body:questionCumulativeBody(index=>save('step',index))},{title:'第5步　从头到尾独立重做',body:questionFinalBody()});
    if(originalSteps)steps[2].body.querySelectorAll('p').forEach(paragraph=>{if(paragraph.textContent.includes('按1-6步逐题突破'))paragraph.textContent=paragraph.textContent.replace('按1-6步逐题突破','按第1—2步逐题突破');});
    if(originalSteps)steps.forEach(step=>{
      step.body.querySelectorAll('p').forEach(paragraph=>{
        if(paragraph.textContent==='达标标准：能独立重做出来，并且自己可以像老师一样教清楚思路。')paragraph.replaceWith(masteryCard());
        else if(paragraph.textContent==='能独立重做出来，并且自己可以像老师一样教清楚思路。' && paragraph.parentElement.classList.contains('video-body-standard')){
          paragraph.parentElement.replaceWith(masteryCard());
        }
      });
    });
    if(originalSteps){foldStepContent(legacySteps[1].body);legacySteps[1].body.querySelectorAll('summary').forEach(summary=>summary.classList.add('question-inner-toggle'));}
    let segmentGuide;
    if(mode==='continuous'){
      segmentGuide=element('details','','video-instruction-fold');
      const content=element('div','','video-instruction-content'),list=element('ul');
      [['看内容：',' 老师讲完一个完整知识点或解题方法，就可以暂停。'],
        ['看题量：',' 一般连续看 3～5 道相关题目，再尝试独立重做。'],
        ['看效果：',' 如果前面的内容已经记不清，就缩短；如果频繁暂停太麻烦，就延长。']].forEach(([label,text])=>{
        const item=element('li');item.append(element('strong',label),document.createTextNode(text));list.append(item);
      });
      content.append(list);segmentGuide.append(element('summary','视频分段的简单判断'),content);
      list.children[1].append(masteryCard());
    }
    let question,previousQuestion,questionControls;
    function save(action,value) {
      try{
        const origin=stepIndex();
        const mapped=mode==='question'&&action==='step'?(fourPhase?[0,0,3,4,4]:[0,3,4])[value]:value;
        if(context){global.PocketVideoLearning.saveProgress(context.state,mode,action,mapped);}
        else if(reviewGuidance){
          if(action==='step' && Number.isInteger(value) && value>=0 && value<steps.length)temporary.question=mapped;
          else if(action==='question' && Number.isSafeInteger(value) && value>=1)temporary.currentQuestion=value;
          else throw Error('步骤位置无效。');
        }else saveGuidance(next=>model.saveProgress(next,mode,action,mapped));
        if(fourPhase && action==='step'){
          if(value===2 && origin!==2)teachingSource=[1,3,4].includes(origin)?origin:1;
          redoStage=value===1;cumulativeStage=value===3;remember();
          if(context){context.questionStage=redoStage?'question-redo':cumulativeStage?'question-cumulative':null;context.teachingSource=teachingSource;}
        }notice.textContent='';refresh();
      }catch(error){notice.textContent=error.message;}
    }
    if(mode==='question'){
      const controls=element('div','','video-learning-questions'),label=element('label','当前题号');label.htmlFor='video-current-question';
      question=element('input');question.id='video-current-question';question.type='number';question.min='1';question.step='1';
      question.addEventListener('change',()=>save('question',Number(question.value)));
      const actions=element('div','','video-learning-actions');
      previousQuestion=button('上一题',()=>save('question',progress().currentQuestion-1));
      actions.append(previousQuestion,button('下一题',()=>save('question',progress().currentQuestion+1)));
      controls.append(label,question,actions);card.append(controls);questionControls=controls;
    }
    const details=element('details');details.id='video-learning-route';details.append(element('summary','查看完整操作路线'));
    const route=element('ol'),questionRoute=fourPhase?['01 自主探索 · 标注问题','02 划分学习范围 · 确定看课方式','03 带着问题看视频 · 对标老师',...steps.slice(1).map(step=>step.title)]:['01 视频学习','02 教学法＋复盘','03 逐道题目都能独立重做'];steps.forEach((step,index)=>route.append(element('li',originalSteps?questionRoute[index]:step.text)));details.append(route);
    const actions=element('div','','video-learning-actions video-learning-step-actions');
    const stepIndex=()=>{const value=progress()[mode];return mode==='question'?(fourPhase?(value<3?(redoStage?1:0):value===3?2:cumulativeStage?3:4):value<3?0:value-2):value;};
    const previous=button('上一步',()=>save('step',stepIndex()-1));
    const next=button('进入下一步',()=>save('step',(stepIndex()+1)%steps.length));actions.append(previous,next);
    const studyNext=button('',()=>save('step',fourPhase?2:0),'question-next-study');studyNext.append(document.createTextNode(fourPhase?'返回单题突破':'学习下一道题'),questionIcon('right'));
    const newVideo=fourPhase?button('',()=>save('step',0),'question-new-video'):null;
    if(newVideo)newVideo.append(questionIcon('play'),element('span','学习新视频和做题'));
    const groupingNext=fourPhase?global.PocketVideoModes.completion('',learningMode).querySelector('.video-path-primary'):null;
    function remember(){if(!reviewGuidance)global.PocketNavigation.remember({page:'video-learning',view:mode,...(learningMode?{learningMode}:{}),...(redoStage?{stage:'question-redo'}:cumulativeStage?{stage:'question-cumulative'}:{})});}
    const returnToSource=button('',()=>save('step',teachingSource),'question-source-return');
    const mastered=button('当前部分已掌握 · 进入累积复习',()=>save('step',3),'question-current-mastered');
    if(fourPhase){
      const outcomes=steps[finalIndex].body.querySelector('.question-fusion-choices');
      outcomes.children[0].append(element('hr'),studyNext);outcomes.children[1].append(element('hr'),newVideo,groupingNext);
    }
    const nextChoice=element('p','本资料还有题目未完成独立重做时，点击「学习下一道题」。','question-manual-choice question-manual-next');
    const handoff=element('div','','video-module-handoff');
    const finalHeading=element('section','','question-final-heading');finalHeading.append(questionIcon('check'));
    let showingFinal=false;
    const progressTrack=element(fourPhase?'nav':'div','','video-question-progress'+(fourPhase?' question-quick-nav':''));progressTrack.hidden=mode!=='question';
    if(mode==='question')for(let index=0;index<steps.length;index++){
      const item=fourPhase?button('',()=>{if(index===2&&stepIndex()!==2)teachingSource=[1,3,4].includes(stepIndex())?stepIndex():1;save('step',index);}):element('span');
      if(fourPhase){item.classList.add('question-quick-nav-button');item.setAttribute('aria-label',steps[index].title);item.title=steps[index].title;item.append(element('strong',String(index+1).padStart(2,'0')),element('span',['看课','重做','复盘','推进','收尾'][index]));}
      progressTrack.append(item);
    }
    card.append(progressTrack);
    card.append(current,preview,details,notice,actions,handoff);
    function refresh() {
      questionFoldReader?.();
      videoFoldReader?.();
      const currentProgress=progress(),index=stepIndex();
      if(bodies){
        let task=null;
        try{task=reviewGuidance?global.PocketNavigation.current():global.PocketLearningContinuation?.localScene({...view,page:'video-learning',view:'question'},api.get())?.anchor?.task || null;}catch(_){}
        const key=JSON.stringify([currentProgress.currentQuestion,view.videoId || null,task]);
        if(teachingContext!==undefined && teachingContext!==key)teachingSource=1;
        teachingContext=key;
        if(key!==questionFoldKey){questionFoldKey=key;questionFolds={};}
        bodies.syncFolds(questionFolds);
        fusion?.syncFolds();
      }
      const finalStep=mode==='question' && index===finalIndex;
      page.classList.toggle('video-question-final',finalStep);
      if(finalStep){
        finalHeading.append(position,stepTitle);
        card.append(finalHeading,details,progressTrack);
        if(questionControls)card.append(questionControls);
        card.append(current,notice,...(fourPhase?[]:[nextChoice]),actions,handoff,preview);
        if(!showingFinal)details.open=false;
      }else{
        current.prepend(position,stepTitle);finalHeading.remove();nextChoice.remove();
        if(questionControls)card.append(questionControls);
        card.append(progressTrack,current,preview,details,notice,actions,handoff);
      }
      showingFinal=finalStep;
      preview.hidden=fourPhase && index===1;
      position.textContent=`当前步骤 ${index+1}/${steps.length}`;stepTitle.textContent=steps[index].title;
      const redesigned=mode==='question' && index<finalIndex;
      page.classList.toggle('video-question-redesign',redesigned);current.classList.toggle('question-current',redesigned);
      actions.classList.toggle('question-navigation',redesigned);actions.hidden=false;
      const teachingStep=mode==='question' && index===teachingIndex;
      actions.classList.toggle('question-teaching-navigation',teachingStep || fourPhase && index===1);
      if(bodies){if(teachingStep && !fourPhase)actions.append(bodies.successNext);else bodies.successNext?.remove();}
      previous.textContent=teachingStep || fourPhase?'← 上一步':'上一步';
      actions.classList.toggle('question-final-navigation',finalStep);
      if(!fourPhase){if(finalStep)actions.append(studyNext);else studyNext.remove();}
      previous.hidden=mode==='question' && (index===0 || fourPhase && finalStep);
      next.textContent=mode==='question'?({0:'下一步：标注问题',2:'下一步：教学法＋复盘'}[index] || '进入下一步'):'进入下一步';
      next.hidden=mode==='question' && !(fourPhase && index===1) || bottomUp && mode==='intro' && index===2;
      if(fourPhase && index===1)next.textContent='下一步 →';
      if(fourPhase){
        previous.hidden=index!==1;previous.textContent='返回视频学习';next.hidden=true;
        returnToSource.remove();mastered.remove();
        if(teachingStep){returnToSource.textContent=({1:'返回当前部分进度条逐题重做',3:'返回累积复习',4:'返回最终独立重做'})[teachingSource];actions.append(returnToSource);}
        if(index===1 || teachingStep && teachingSource===1)actions.append(mastered);
        actions.classList.add('question-segment-navigation');
        if(index===0 || index===3 || finalStep)actions.remove();
        preview.hidden=true;
      }
      if(fourPhase && questionControls)questionControls.hidden=true;
      progressTrack.setAttribute('aria-label',`当前步骤 ${index+1}/${steps.length}`);
      Array.from(progressTrack.children).forEach((node,position)=>{node.classList.toggle(fourPhase?'is-current':'is-current-or-before',position===index);node.setAttribute('aria-current',position===index?'step':'false');});
      current.classList.toggle('video-intro-first-step',mode==='intro' && index===0);
      if(originalSteps)description.replaceChildren(steps[index].body);else description.textContent=steps[index].text;
      if(mode==='intro' && index===0){
        if(bottomUp){description.replaceChildren();steps[index].text.split('\n\n').forEach(text=>description.append(element(text==='核心原则：'?'h3':'p',text)));}
        else description.replaceChildren(moduleAdvice(steps[index].text));
      }
      if(mode==='intro' && index===1){
        const content=element('div','','video-intro-selection');
        steps[index].text.split('\n\n').forEach((text,position)=>{
          if(position===0){content.append(element('h3',text));return;}
          if(text.startsWith('- ')){
            const list=element('ul');text.split('\n').forEach(line=>{
              const item=element('li'),value=line.slice(2),split=value.indexOf(' → ');
              item.append(element('strong',value.slice(0,split)),document.createTextNode(value.slice(split)));list.append(item);
            });content.append(list);return;
          }
          const paragraph=element('p');
          if(text.startsWith('①')||text.startsWith('②'))paragraph.append(element('strong',text));
          else if(text.startsWith('问自己：'))paragraph.append(document.createTextNode('问自己：'),element('strong',text.slice(4)));
          else {const split=text.indexOf('：')+1;paragraph.append(element('strong',text.slice(0,split)),document.createTextNode(text.slice(split)));}
          content.append(paragraph);
        });
        const tabs=element('div','','video-intro-selection-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','收获与问题');
        const panels=[element('section','','video-intro-selection-panel'),element('section','','video-intro-selection-panel')];
        const footer=element('div','','video-intro-selection-footer');let selectedPanel;
        Array.from(content.children).slice(1).forEach(node=>{
          if(node.textContent.startsWith('①'))selectedPanel=panels[0];
          else if(node.textContent.startsWith('②'))selectedPanel=panels[1];
          else if(node.textContent.startsWith('阶段一原则：')||node.textContent.startsWith('一句话心得：'))selectedPanel=footer;
          selectedPanel.append(node);
        });
        const controls=['有收获','有问题'].map((title,selected)=>{
          const control=button(title,()=>{panels.forEach((panel,position)=>{panel.hidden=position!==selected;controls[position].setAttribute('aria-pressed',String(position===selected));});});
          control.setAttribute('aria-pressed',String(selected===0));return control;
        });
        panels[1].hidden=true;tabs.append(...controls);content.append(tabs,...panels,footer);description.replaceChildren(content);
        if(bottomUp){const principle=element('section','','video-mastery-card');principle.append(element('h3','核心原则','video-mastery-heading'),element('p','有收获就吸收，没有新收获也可以直接看完。'),element('p','不必重新执行整个视频学习流程。'));footer.replaceChildren(principle);}
      }
      if(mode==='intro' && index===2){
        const completion=element('p','','video-learning-finished');
        completion.append(element('strong',learningMode==='topDown'?'当前知识模块已经速通完成，立即进入阶段二，进行分段推进。':steps[index].text));description.replaceChildren(completion);
      }
      if(segmentGuide && index===0 && !bottomUp){
        const highlight='当前知识模块的视频',parts=steps[index].text.split(highlight);
        description.replaceChildren(document.createTextNode(parts[0]),element('span',highlight,'video-inline-highlight'),document.createTextNode(parts.slice(1).join(highlight)),segmentGuide);
      }
      if(segmentGuide && index===0 && bottomUp)description.append(segmentGuide);
      if(mode==='continuous' && index===1){
        const content=element('div','','video-segment-detection');
        steps[index].text.split('\n\n').forEach(text=>{
          if(text.startsWith('- ')){const list=element('ul');text.split('\n').forEach(line=>list.append(element('li',line.slice(2))));content.append(list);}
          else if(/^[①②③④]/.test(text)||['重点提示：','完成标准：','补充说明：'].includes(text))content.append(element('h3',text));
          else content.append(element(text.startsWith('「')?'blockquote':'p',text));
        });
        const panels=[],cards=[],tabs=element('div','','video-segment-tabs');let group;
        tabs.setAttribute('role','group');tabs.setAttribute('aria-label','出题检测操作');
        Array.from(content.children).forEach(node=>{
          if(node.tagName==='H3'){
            if(/^[①②③④]/.test(node.textContent)){group=element('section','','video-segment-panel');panels.push(group);}
            else {group=element('section','','video-segment-info video-segment-info-'+cards.length);cards.push(group);}
          }
          if(node.tagName==='P'){
            const parts=node.textContent.split(/(「阶段2重新检测」|独立解释|值得保留)/g);node.replaceChildren();
            parts.forEach((part,index)=>node.append(index%2?element('span',part,'video-segment-emphasis'):document.createTextNode(part)));
          }
          group.append(node);
        });
        const controls=panels.map((panel,index)=>{
          panel.hidden=index!==selectedSegment();
          const control=button(panel.querySelector('h3').textContent,()=>{selectedSegment(index);panels.forEach((node,selected)=>{node.hidden=selected!==index;controls[selected].setAttribute('aria-pressed',String(selected===index));});});
          control.setAttribute('aria-pressed',String(index===selectedSegment()));return control;
        });
        panels[1].append(recallTemplateEntry());
        panels[2].append(global.PocketStudyGuides.ui.preciseFollowUp());
        tabs.append(...controls);content.replaceChildren(tabs,...panels,...cards);description.replaceChildren(content);
      }
      if(mode==='continuous' && index===2)description.append(masteryCard());
      questionEntry.hidden=mode!=='continuous' || index!==steps.length-1;
      segmentedEntry.hidden=mode!=='intro' || index!==steps.length-1;
      if(bottomUp){questionEntry.textContent='返回逐题突破';segmentedEntry.hidden=true;}
      handoff.replaceChildren();
      if((mode==='continuous' && index===2) || (mode==='question' && index===steps.length-1)){
        if(mode==='continuous'){
          const grouping=element('section','','video-module-grouping');
          grouping.append(element('p','当前知识模块视频学习已完成，若不用进入逐道题突破，可自行选择推入到分组训练。','video-learning-muted'));handoff.append(grouping);
        }
        if(!bottomUp)handoff.append(moduleReminder(learningMode));
      }
      if(mode==='continuous' && index===2){
        nextTitle.replaceChildren(document.createTextNode('所有题目可独立重做的点击下方进入分组循环单条资料'),element('br'),document.createTextNode('有卡住的题目进入逐题突破，暂不新增单条资料'));
      }else nextTitle.textContent=index===steps.length-1?'重新循环':steps[index+1].title;
      if(bottomUp){
        page.classList.add('video-path-module');
        if(mode!=='question')title.textContent=model.modes[mode]+' · 可选深化操作';
        const paths=global.PocketVideoModes;
        if(mode==='question'){const counter=element('span',`${index+1}/${steps.length}`,'video-path-step-count');title.classList.add('video-path-module-title');title.replaceChildren(document.createTextNode(fourPhase?'分段推进':model.modes[mode]),counter);}
        if(mode==='question' && index===finalIndex){preview.hidden=true;if(!fourPhase){const completion=paths.completion('当前知识模块的题目能够独立重做后，即可进入分组训练，按照原有学习机制完成新旧内容的循环训练。',learningMode,true);completion.querySelector('.video-path-heading')?.remove();completion.querySelector('.video-path-card > p')?.remove();handoff.append(completion);}}
        if(mode==='continuous' && index===2){
          nextTitle.textContent='仍然卡住的题目可以返回逐题突破，没问题的可以直接进入分组训练。';handoff.replaceChildren(paths.completion('完成当前分段的深化学习后，可以直接进入分组训练，按照原有学习机制完成新旧内容的循环训练。',learningMode));
          const auxiliary=element('div','','video-path-segment-options');auxiliary.append(button('返回逐题突破',()=>enter('question')),button('完整观看视频（可选）',()=>enter('intro')));handoff.firstChild.insertBefore(auxiliary,handoff.firstChild.lastChild);
        }
        if(mode==='intro' && index===2){description.replaceChildren();preview.hidden=true;handoff.append(paths.completion('完成当前知识模块的完整视频重看后，可以将资料推进分组训练，按照原有学习机制完成新旧内容的循环训练，再继续学习新视频。',learningMode));}
      }
      if(mode==='question' && index===2){
        const groupingEntry=handoff.querySelector('.video-path-primary, .video-module-review');
        if(groupingEntry)groupingEntry.before(element('p','本资料所有题目均已完成独立重做时，点击「进入新增资料分组」。','question-manual-choice question-manual-grouping'));
      }
      if(context)global.PocketStudyGuides.refreshReviewPage(page);
      previous.disabled=index===0;
      if(question){question.value=String(currentProgress.currentQuestion);previousQuestion.disabled=currentProgress.currentQuestion===1;}
    }
    try{refresh();}catch(error){notice.textContent=error.message;previous.disabled=true;next.disabled=true;}
    if(fourPhase)page.append(global.PocketVideoModes.learningChain(true));
    page.append(card);activePage=page;if(context)global.PocketStudyGuides.presentReviewPage(page,()=>{activePage=page;questionFoldReader=bodies?.readFolds || null;videoFoldReader=fusion?.readFolds || null;refresh();});remember();global.scrollTo?.(0,0);title.focus({preventScroll:true});return true;
  }
  global.PocketVideoLearningUI=Object.freeze({attach:bridge=>{api=bridge;global.PocketVideoModes?.attach(bridge);},home,open,isReflectionReadOnlyInteraction,isExplorationReadOnlyInteraction,localSentencePrompt,createGuideTemplate:(host,text,title,compact=false,copyLabel)=>essayTemplate(null,null,null,text,title,host,host,compact,copyLabel)});
  global.PocketNavigation.register('video-learning',open);
})(globalThis);

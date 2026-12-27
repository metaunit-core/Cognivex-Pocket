/* pocket-build */
globalThis.PocketBuild?.register("js/video-learning-modes.js", "2026.12.06-archive-diag.1-38f9ef164d28", "6d2ca532c602c202cefa216421cf7ffb37a238e15ba97a88dfcfa7d307bfa818");
(function(global){
  'use strict';
  let api,selectionFromHub=false;
  const review=()=>global.PocketStudyGuides?.reviewContext();
  const action=(node,callback,business=false)=>global.PocketStudyGuides?.reviewAction(node,callback,business) || callback;
  function saveGuidance(change){const context=review();if(context)change(context.state);else api.save(change);}
  const titles={bottomUp:'分段推进',topDown:'整体推进模式'};
  const node=(tag,text='',className='')=>{const item=document.createElement(tag);item.textContent=text;item.className=className;return item;};
  function icon(name){
    const paths={blocks:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',layers:'m3 7 9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11v2',play:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M10 8l6 4-6 4Z',repeat:'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5',right:'m9 5 7 7-7 7',down:'M12 3v18m-6-6 6 6 6-6',check:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M7 12l3 3 7-7'};
    const item=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');item.setAttribute('viewBox','0 0 24 24');item.setAttribute('aria-hidden','true');path.setAttribute('d',paths[name]);item.append(path);return item;
  }
  function card(title,subtitle,action,gold=false,graphic='layers'){
    const item=node(action?'button':'section','','video-path-card'+(gold?' video-path-gold':'')),heading=node('span','','video-path-heading');
    if(action){item.type='button';item.addEventListener('click',global.PocketStudyGuides?.reviewAction(item,action,action===grouping) || action);}
    heading.append(icon(graphic),node('strong',title));if(action)heading.append(icon('right'));item.append(heading);if(subtitle)item.append(node('span',subtitle,'video-path-muted'));return item;
  }
  const arrow=()=>{const item=node('div','','video-path-arrow');item.append(icon('down'));return item;};
  function enter(module,learningMode){global.PocketNavigation.checkpoint();global.PocketVideoLearningUI.open({view:module,learningMode});}
  function grouping(){global.PocketLearning.openHomeGrouping();}
  function questionButton(reviewGuidance=false){
    const primary=card('分段推进','自适应分段 · 累积复习 · 整体达标',()=>{
      global.PocketNavigation.checkpoint();
      global.PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp',...(reviewGuidance?{reviewGuidance:true}:{})});
    },false,'target');
    primary.querySelector('.video-path-heading').lastChild.replaceWith(node('small','主要操作','video-path-muted'));
    ['01 视频学习','02 当前部分进度条逐题重做','03 教学法＋复盘','04 累积复习 · 继续推进','05 从头到尾独立重做'].forEach(text=>primary.append(node('span',text,'video-path-sub')));
    primary.append(node('hr'),node('strong','达标标准'),node('span','逐道题目都能够独立重做。'));return primary;
  }
  function groupCard(defaultNext=false){const item=card('进入新增资料分组',defaultNext?'默认下一步':'按照原有学习机制循环训练',grouping,true);item.classList.add('video-path-grouping');if(defaultNext)item.append(node('hr'),node('span','按照原有学习机制循环训练'));return item;}
  function optional(learningMode,short=false){
    const area=node('section','','video-path-optional'),heading=node('h3','可选深化操作');if(!short)heading.append(node('small','按需执行'));area.append(heading,node('p','根据实际掌握程度自主选择，不必全部执行。','video-path-muted'));
    area.append(card('分段看＋独立重做',short?'关联组题 · 深化理解 · 查漏补缺':'需要进一步理解一组题目之间的联系时使用。',()=>enter('continuous',learningMode)),card('知识模块速通',short?'完整重看 · 整体整合 · 模仿思维':'需要整体整合知识、深化理解、模仿老师思维时使用。',()=>enter('intro',learningMode),false,'repeat'));return area;
  }
  function newVideo(learningMode){const item=node('button','开始新视频学习','video-path-new');item.type='button';item.addEventListener('click',action(item,()=>{saveGuidance(next=>global.PocketVideoLearning.saveProgress(next,'intro','step',0));enter('intro',learningMode);}));return item;}
  function completion(text,learningMode,withOptional=false){const area=node('section','','video-path-completion'),item=card('新旧内容循环推进','',null,true,'check');item.append(node('p',text));const entry=node('button','进入新增资料分组','video-path-primary');entry.type='button';entry.addEventListener('click',action(entry,grouping,true));item.append(entry);area.append(item);if(withOptional)area.append(optional(learningMode,true));area.append(newVideo(learningMode));return area;}
  function selectMode(mode){global.PocketNavigation.checkpoint();open({view:mode});}
  function summary(mode){
    const bottom=mode==='bottomUp',item=card(titles[mode],bottom?'自适应分段 · 累积复习 · 整体达标':'从整体到局部 · 快速学习',()=>selectMode(mode),bottom,bottom?'blocks':'layers');
    const scenario=node('span','','video-path-muted');
    if(bottom)scenario.textContent='知识陌生、基础不熟练，连续看课难以充分消化，需要根据自身能力划分学习范围，逐步掌握、逐渐拓展。';
    else scenario.append('已有一定知识基础，能够快速理解老师的讲解，适合先建立整体认识，',node('strong','适当拉倍速'),'，再针对薄弱部分进行深入学习。');
    item.append(node('hr'),node('strong','适用场景'),scenario);return item;
  }
  function selectionBasis(){
    const item=node('section','','video-path-card video-mode-basis'),heading=node('span','','video-path-heading');
    heading.append(global.PocketStudyGuides.ui.icon('brain'),node('strong','学习模式选择依据'));
    const choices=node('div','','video-mode-choices');
    for(const [answer,mode,tone] of [['不能','分段推进','gold'],['能','整体推进','blue']]){
      const choice=node('div','','video-mode-choice video-mode-choice-'+tone);
      const button=node('button',mode,'video-mode-shortcut');button.type='button';
      button.addEventListener('click',action(button,()=>selectMode(tone==='gold'?'bottomUp':'topDown')));
      choice.append(node('strong',answer),node('span','↓'),button);choices.append(choice);
    }
    item.append(heading,node('p','连续看课时，我能不能跟上老师的思路，并且记住前面讲过的内容？','video-mode-question'),node('hr'),choices);return item;
  }
  function learningChain(question=false) {
    const card=node('section','','learning-chain');
    const steps=question?['自主探索','对标老师','独立重做','讲懂做对','总结心得','累积复习','从头到尾独立重做']
      :['自主复述','对标老师','独立讲解','做题检测','总结心得','反复内化'];
    const grid=node('div','','chain-grid');
    card.append(node('strong','学习操作链','chain-title'),grid);
    steps.forEach((label,index)=>{
      if(index===3)grid.append(node('small','卡住 → AI 补强 → 重新输出','chain-help'));
      const tone=index===4?'insight':index===3 || index===6 || index===5 && !question?'goal':'';
      const item=node('span',label,'chain-node '+tone);
      item.style.gridArea=['1/1','1/3','1/5','3/5','3/3','3/1','5/1/6/6'][index];
      grid.append(item);
      if(index===steps.length-1)return;
      const arrow=node('span',['→','→','↓','←','←','↓'][index],'chain-arrow');
      arrow.style.gridArea=['1/2','1/4','2/5','3/4','3/2','4/1'][index];
      arrow.setAttribute('aria-hidden','true');grid.append(arrow);
    });
    return card;
  }
  function materialGuide(bodyId='video-boundary-guide-body'){
    const item=node('section','','video-path-card video-path-gold video-boundary-guide');
    const toggle=node('button','','video-boundary-toggle'),heading=node('span','','video-path-heading');
    toggle.type='button';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',bodyId);
    heading.append(node('strong','资料选择原则 · 边界区学习'),icon('right'));
    toggle.append(heading,node('span','拓宽舒适区，而不是盲目跳出舒适区。','video-path-muted'));
    const body=node('div','','video-boundary-body');body.id=bodyId;body.hidden=true;
    const figure=node('figure','','video-boundary-figure'),preview=node('button','','video-boundary-preview');preview.type='button';preview.setAttribute('aria-label','放大查看边界区学习模型');
    const image=node('img');image.src='assets/boundary-learning-model.png';image.alt='舒适区、边界区、学习区与过载区，以及逐步向外拓宽的示意图';image.loading='lazy';preview.append(image);
    figure.append(preview,node('figcaption','边界区学习模型 · 逐步拓宽舒适区'));
    const viewer=node('dialog','','video-boundary-viewer');viewer.setAttribute('aria-label','边界区学习模型放大图');
    const enlarged=image.cloneNode();enlarged.loading='eager';const close=node('button','关闭','secondary');close.type='button';close.addEventListener('click',()=>viewer.close());
    viewer.append(enlarged,close);viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close();});
    preview.addEventListener('click',()=>viewer.showModal());body.append(figure,viewer);
    body.append(node('h3','核心原则'),node('p','选择学习资料时，最重要的是判断资料的难度是否处于自己的边界区，也就是舒适区与学习区的交界处。'),node('p','选择值得反复重做的资料，通过反复训练，将边界区转化为舒适区，逐步拓宽自己的能力边界。'),node('h3','难度判断'));
    const list=node('ul');
    ['舒适区：已经能够独立、快速、正确完成，定期复习即可。','边界区：具备一定基础，但存在具体卡点，经过学习和反复重做能够掌握。优先选择，重点训练。','学习区：存在较多知识或能力断点，需要拆解后逐步突破。','过载区：缺乏必要基础，难以理解解析，暂缓学习，先补足基础。'].forEach(text=>list.append(node('li',text)));
    body.append(list,node('h3','选择资料前，问自己'));
    ['① 这份资料是否建立在我已有的能力基础上？','② 我能否定位自己不会的具体地方？','③ 经过学习和反复重做，我能否达到独立、快速、正确完成的水平？','④ 掌握这份资料能否拓宽我的能力边界，并服务于当前学习目标？'].forEach(text=>body.append(node('p',text)));
    const takeaway=node('section','','video-boundary-takeaway');takeaway.append(node('h3','一句话心得'),node('p','选择值得反复重做的资料，把边界区练成舒适区，再寻找新的边界区。'));body.append(takeaway);
    toggle.addEventListener('click',()=>{body.hidden=!body.hidden;toggle.setAttribute('aria-expanded',String(!body.hidden));});
    item.append(toggle,body);return item;
  }
  function open(view={}){
    if(!api)return false;
    const context=review();
    const mode=Object.hasOwn(titles,view.view)?view.view:'selection';
    if(mode!=='selection')saveGuidance(next=>{const model=global.PocketVideoLearning;model.records(next);if(!next.videoLearning?.guidance)model.saveProgress(next,'intro','step',0);next.videoLearning.guidance.learningMode=mode;});
    if(!context){global.PocketNavigation.hideTools();document.getElementById('pocket-main').hidden=true;}
    let page=context?null:document.getElementById('video-learning-modes');if(!page){page=node('main','','practice-tool video-path-page');page.id='video-learning-modes';if(!context)document.body.append(page);}page.hidden=false;
    const back=node('button','← 返回','practice-back');back.type='button';back.addEventListener('click',action(back,()=>{if(context)return global.PocketStudyGuides.back();if(!backToHub())global.PocketNavigation.back();}));const heading=node('h1',titles[mode]||'做题学习');heading.tabIndex=-1;page.replaceChildren(back,heading);
    if(mode==='selection' && !context){
      const current=()=>selectionFromHub && !page.hidden && global.PocketNavigation.current().page==='video-learning-modes' && global.PocketNavigation.current().view==='selection';
      global.PocketStudyGuides?.registerEntry(back,page,current);
      const navigationBack=document.getElementById('pocket-back-button');if(navigationBack)global.PocketStudyGuides?.registerEntry(navigationBack,navigationBack.parentElement,()=>global.PocketStudyGuides.active() || current());
    }
    if(mode==='selection'){
      page.append(node('h2','请选择视频学习模式'),node('p','根据当前的知识基础、理解能力及内容难度，选择适合自己的学习方式。','video-path-muted'),materialGuide(),selectionBasis(),summary('bottomUp'),summary('topDown'));
    }else if(mode==='bottomUp'){
      page.append(node('p','自适应分段 · 累积复习 · 整体达标','video-path-muted'));
      page.append(questionButton(),arrow(),groupCard(true),optional(mode));
    }else{
      const intro=card('从整体到局部','',null);intro.append(node('p','先建立整体认识，再通过分段推进深入学习。'));page.append(intro);
      const stages=[
        {title:global.PocketVideoLearning.modes.intro,stage:'阶段一',text:'完整观看视频，建立整体认识。',action:()=>enter('intro',mode)},
        {title:'分段推进',stage:'阶段二',text:'自适应分段 · 累积复习 · 整体达标',action:()=>{global.PocketNavigation.checkpoint();global.PocketVideoLearningUI.open({view:'question',learningMode:'bottomUp',fromTopDown:true});},gold:true}
      ];
      stages.forEach(({title,stage,text,action,gold},index)=>{
        if(index)page.append(arrow());
        const entry=card(title,text,action,gold);entry.classList.add('video-path-stage');
        const heading=entry.querySelector('.video-path-heading');heading.firstChild.remove();entry.insertBefore(node('span',stage,'video-path-stage-label'),heading);entry.prepend(node('span',String(index+1).padStart(2,'0'),'video-path-number'));page.append(entry);
      });page.append(arrow(),groupCard());
    }
    if(context)global.PocketStudyGuides.presentReviewPage(page);else global.PocketNavigation.remember({page:'video-learning-modes',view:mode});global.scrollTo?.(0,0);heading.focus({preventScroll:true});return true;
  }
  function openFromHub(){if(!review())selectionFromHub=true;return open({view:'selection'});}
  function backToHub(){const page=document.getElementById('video-learning-modes'),view=global.PocketNavigation.current();if(!selectionFromHub || page?.hidden!==false || view.page!=='video-learning-modes' || view.view!=='selection')return false;selectionFromHub=false;global.PocketNavigation.back();global.PocketStudyGuides.openVideo();return true;}
  document.getElementById('pocket-home-button')?.addEventListener('click',()=>{selectionFromHub=false;});
  global.PocketVideoModes=Object.freeze({attach:bridge=>{api=bridge;},open,openFromHub,backToHub,enter,optional,completion,card,node,grouping,learningChain,materialGuide,questionButton});
  global.PocketNavigation.register('video-learning-modes',open);
})(globalThis);

/* pocket-build */
globalThis.PocketBuild?.register("js/review-ui.js", "2026.12.06-archive-diag.1-d9fd8ff7844f", "55806cf5c93087421d9b0f84b0eba3005a62394ec5789e29fa45473e0e2452e9");
(function (global) {
  'use strict';
  let videoPage, videoSources=[], videoStateApi;
  let basicReviewKey, basicReviewSequence = 0, basicReviewFolds = {};
  function assistanceIcon(name) {
    const paths={target:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11v2',repeat:'M20 7H7a4 4 0 0 0-4 4M16 3l4 4-4 4M4 17h13a4 4 0 0 0 4-4M8 21l-4-4 4-4',play:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M10 8l6 4-6 4Z',note:'M5 3h12v7M5 3v18h14v-7M3 7h4M3 11h4M3 15h4M12 16l7-7 2 2-7 7-3 1Z',right:'m9 5 7 7-7 7',down:'M12 4v16m-6-6 6 6 6-6',bulb:'M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .9-1 1.6-1 2H9c0-.4 0-1.1-1-2Z'};
    paths.archive='M3 3h18v5H3Zm2 5v13h14V8M9 12h6';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');path.setAttribute('d',paths[name]);icon.append(path);return icon;
  }
  function openVideoAssistance(view={}) {
    const rewatch=view.view==='rewatch',titleText=rewatch?'完整重看已学视频':'视频辅助学习';
    global.PocketNavigation.hideTools();document.getElementById('pocket-main').hidden=true;
    let page=document.getElementById('output-video-assistance');
    if(!page){page=element('main','','practice-tool output-video-assistance');page.id='output-video-assistance';document.body.append(page);}
    page.hidden=false;
    const back=element('button','← '+titleText,'practice-back');back.type='button';back.addEventListener('click',()=>global.PocketNavigation.back());
    const heading=element('h1',titleText,'assistance-nav-title');heading.tabIndex=-1;
    page.replaceChildren(back,heading);
    if(rewatch){
      const card=element('section','','assistance-rewatch'),header=element('header'),labels=element('div');
      labels.append(element('h2',titleText),element('p','可选训练方式'));header.append(assistanceIcon('repeat'),labels);
      card.append(header,element('p','从头到尾重新观看已经学过的视频，利用现阶段的知识和解题经验，进一步吸收老师的思维方式。'));
      [['play','完整、连续地观看视频'],['note','有新收获就简单记录'],['repeat','继续原有学习与复习']].forEach(([icon,text],index)=>{
        if(index){const arrow=element('div','','assistance-down');arrow.append(assistanceIcon('down'));card.append(arrow);}
        const operation=element('div','','assistance-operation');operation.append(assistanceIcon(icon),element('strong',text));card.append(operation);
      });
      const principle=element('section','','assistance-principle');principle.append(element('h3','核心原则'),element('p','不必频繁暂停，不必逐题分析，不必强制记录，不必重新执行视频学习三个阶段。'),element('p','有收获就吸收，没有新收获也可以直接看完。'));card.append(principle);page.append(card);
    }else{
      page.append(element('h2','请选择视频学习方式'),element('p','根据当前的学习情况，自由选择适合的辅助学习方式。','assistance-intro'));
      [['target','逐题突破','某道题重做有问题可进入此操作，适用于某道题中有讲解视频的'],['repeat','完整重看已学视频','连续重看 → 深化理解 → 模仿思维']].forEach(([icon,title,description],index)=>{
        if(!index){page.append(global.PocketVideoModes.questionButton(true));return;}
        const entry=element('button','',`assistance-entry${index?' assistance-entry-rewatch':''}`),row=element('span','','assistance-entry-heading');entry.type='button';row.append(assistanceIcon(icon),element('strong',title),assistanceIcon('right'));entry.append(row,element('span',description,'assistance-entry-description'));
        entry.addEventListener('click',()=>{global.PocketNavigation.checkpoint();if(index)openVideoAssistance({view:'rewatch'});else global.PocketVideoLearningUI.open({view:'question'});});page.append(entry);
      });
    }
    global.PocketNavigation.remember({page:'output-video-assistance',view:rewatch?'rewatch':'selection'});global.scrollTo?.(0,0);heading.focus({preventScroll:true});
  }
  if(global.PocketNavigation)global.PocketNavigation.register('output-video-assistance',openVideoAssistance);
  else document.addEventListener?.('DOMContentLoaded',()=>global.PocketNavigation?.register('output-video-assistance',openVideoAssistance),{once:true});
  const videoStates = [['idle','○ 未开始'],['doing','◐ 进行中'],['done','✓ 已完成'],['stuck','! 卡住了']];
  function videoProgress(state) {
    const data=state.videoStageProgress;
    if(data===undefined)return {version:1,entries:[]};
    if(!data || data.version!==1 || !Array.isArray(data.entries) || new Set(data.entries.map(item=>item?.key)).size!==data.entries.length ||
      data.entries.some(item=>!item || typeof item.key!=='string' || !Array.isArray(item.states) || item.states.length!==7 ||
        ['cycles','revision'].some(field=>item[field]!==undefined && (!Number.isSafeInteger(item[field]) || item[field]<0)) ||
        item.states.some(value=>!videoStates.some(([key])=>key===value))))throw Error('VIDEO 环节状态异常，原数据已保留。');
    return data;
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function questionSources(container, material, group, numbers) {
    try {
      for (const line of global.PocketGrouping.sourceLines(material,group,numbers)) container.append(element('p',line,'question-source-note'));
    } catch (error) { container.append(element('p',error.message,'field-error')); }
  }
  const paperControls = new WeakSet(), paperBodies = new WeakSet(), paperBrowseNodes = new WeakSet();
  const paperTitle = '纸质题目学习规范', paperSubtitle = '独立做题 · 核对标记 · 反复重做 · 电子沉淀';
  let paperDialog;
  function paperIcon(name) {
    const shapes = {
      book:'<path d="M12 5C8 2 3 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-2-7-1-10 1Zm0 0v15"/>',
      right:'<path d="m9 5 7 7-7 7"/>',
      star:'<path d="m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1 3-6Z"/>',
      eraser:'<path d="m4 12 9-9 8 8-10 10H6l-4-4a3 3 0 0 1 0-4l2-1Zm0 0 8 8M13 22h9"/>',
      write:'<path d="m16 3 5 5-12 12-6 1 1-6ZM13 6l5 5M3 23h18"/>',
      answers:'<path d="M5 3h14v18H5ZM8 8h8M8 12h8M8 16h5"/>',
      scan:'<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M3 12h18M8 8h8v8H8Z"/>',
      upload:'<path d="M12 16V3m-4 4 4-4 4 4M3 16v5h18v-5"/>',
      note:'<path d="M4 3h13v6M4 3v18h16v-7m-9 1 8-8 3 3-8 8-4 1Z"/>',
      black:'<path d="m16 2 6 6-13 13-7 1 1-7Z" fill="#171B22" stroke="#A5AFBE"/><path d="m3 15 6 6m7-19-3 3 6 6 3-3M2 22l3-1"/>',
      red:'<path d="m16 2 6 6-13 13-7 1 1-7Z" fill="#C75A64" stroke="#E2A0A7"/><path d="m3 15 6 6m7-19-3 3 6 6 3-3M2 22l3-1"/>',
      pencil:'<path d="m16 2 6 6-13 13-7 1 1-7Z" fill="#DDB35B" stroke="#F1D897"/><path d="m3 15 6 6-7 1Z" fill="#E8CBA2"/><path d="m16 2-3 3 6 6 3-3Z" fill="#C77B8A"/><path d="M6 16 16 6m-14 16 3-1"/>'
    };
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    icon.setAttribute('class','paper-tool-icon paper-tool-'+name);icon.innerHTML=shapes[name];return icon;
  }
  function paperParagraph(text, emphasis=[]) {
    const paragraph=element('p');
    while (text) {
      const matches=emphasis.map(value=>({value,index:text.indexOf(value)})).filter(match=>match.index>=0).sort((left,right)=>left.index-right.index);
      if (!matches.length) { paragraph.append(document.createTextNode(text)); break; }
      const match=matches[0];paragraph.append(document.createTextNode(text.slice(0,match.index)),element('strong',match.value));text=text.slice(match.index+match.value.length);
    }
    return paragraph;
  }
  function paperRow(icon,title,paragraphs,emphasis=[]) {
    const row=element('div','','paper-guide-row'),copy=element('div','','paper-guide-copy');
    copy.append(element('h4',title));paragraphs.forEach(text=>copy.append(paperParagraph(text,emphasis)));row.append(paperIcon(icon),copy);return row;
  }
  function paperIllustration() {
    const figure=element('figure','','paper-guide-illustration');figure.append(element('h3','纸质讲义实际操作示意'));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 360 575');svg.setAttribute('role','img');svg.setAttribute('aria-label','纸质讲义操作示意：错题与做对的重点题标星，保留黑笔答案及红笔批改，擦除铅笔痕迹，正确答案集中记录。');
    svg.innerHTML='<rect x="1" y="1" width="358" height="573" rx="10" fill="#FCFAF5" stroke="#D7D4CF"/>'+
      '<g font-family="system-ui, sans-serif"><text x="22" y="32" fill="#272727" font-size="17" font-weight="700">纸质讲义 · 排版示例</text>'+
      '<text x="12" y="69" fill="#B94250" font-size="26">☆</text><text x="40" y="65" fill="#222" font-size="15">1. 求图中三角形的面积。</text><path d="M174 70h31" stroke="#222" stroke-width="2"/>'+
      '<path d="M55 163 106 89 161 163Z" fill="none" stroke="#222" stroke-width="2"/>'+
      '<path d="M170 132h13" fill="none" stroke="#8A8A8A"/><text x="190" y="119" fill="#777" font-size="13">铅笔痕迹已擦除</text><text x="190" y="141" fill="#777" font-size="13">保留原始题目图形</text>'+
      '<text x="40" y="197" fill="#222" font-size="16">原始答案：12</text><text x="155" y="199" fill="#B94250" font-size="25" font-weight="700">×</text><text x="40" y="224" fill="#777" font-size="14">保留错误答案</text>'+
      '<path d="M22 244h316" stroke="#DDD"/><text x="12" y="280" fill="#B94250" font-size="26">☆</text><text x="40" y="276" fill="#222" font-size="15">2. 根据题目条件计算结果。</text>'+
      '<text x="40" y="309" fill="#222" font-size="16">原始答案：8</text><text x="149" y="312" fill="#B94250" font-size="25" font-weight="700">√</text><text x="40" y="338" fill="#777" font-size="14">做对的重点题</text>'+
      '<path d="M22 358h316" stroke="#DDD"/><text x="40" y="391" fill="#222" font-size="15">3. 完成讲义上的普通练习。</text><text x="40" y="426" fill="#222" font-size="16">原始答案：5</text><text x="149" y="429" fill="#B94250" font-size="25" font-weight="700">√</text>'+
      '<rect x="22" y="458" width="316" height="88" rx="8" fill="#FBEAED" stroke="#C2636D" stroke-dasharray="5 4"/><text x="38" y="490" fill="#A53543" font-size="16" font-weight="700">本页正确答案记录区</text><text x="38" y="523" fill="#B94250" font-size="18">1. 16　　　2. 8</text></g>';
    figure.append(svg,element('figcaption','错题和重点题标☆，保留自己的答案，正确答案集中记录。'),element('p','示意图中的题目文字和答案数字仅用于说明纸质资料排版，不作为真实数学例题。','paper-guide-secondary'));return figure;
  }
  function createPaperGuide() {
    const guide=element('article','','paper-guide'),heading=element('header','','paper-guide-heading');
    heading.append(element('h2',paperTitle),element('p',paperSubtitle));guide.append(heading);
    const step=(title,tone)=>{const card=element('section','','paper-guide-card paper-guide-'+tone);card.append(element('h3',title));return card;};
    const note=(title,text,tone)=>{const card=element('aside','','paper-guide-note paper-guide-'+tone);if(title)card.append(element('h4',title));card.append(paperParagraph(text));return card;};
    const first=step('01 独立做题','blue');
    first.append(paperRow('black','黑色水笔',['标注题目关键词，独立做题，书写自己的答案。']),paperRow('pencil','铅笔',['在原题图形上画图、画辅助线及添加临时标记，统一使用铅笔。'],['统一使用铅笔']),note('','黑笔做题，铅笔画图，方便后续擦除图形痕迹并重新做题。','blue'));
    const second=step('02 核对答案','red'),marks=element('div','','paper-guide-marks');
    for(const [symbol,label] of [['√','答案正确'],['×','答案错误']]){const item=element('div');item.append(element('strong',symbol),element('span',label));marks.append(item);}
    second.append(paperRow('red','红色水笔',['做完题目后，核对答案，使用红色水笔打√或×。']),marks);
    const third=step('03 错题与重点题处理','blue');third.querySelector('h3').prepend(paperIcon('star'));
    third.append(note('','错题及重点题均执行以下操作','gold'),
      paperRow('eraser','① 擦除铅笔痕迹',['擦除原图上的辅助线、临时图形及铅笔做题痕迹。','只擦除铅笔痕迹，不擦除或修改原题印刷图形。']),
      paperRow('star','② 红笔标记五角星 ☆',['无论做对还是做错，只要属于重点题或错题，均标记五角星。','做对的重点题也需要标记五角星，不仅仅标记错题。']),
      paperRow('write','③ 保留自己的原始答案',['保留黑笔标注的题目关键词及自己原来写的答案，不直接在原题处订正为正确答案。','即使自己的答案错误，也保留原来的答案及红笔批改标记。'],['不直接在原题处订正']),
      paperRow('answers','④ 集中记录正确答案',['使用红色水笔，将正确答案按照题号统一写在本页的指定区域。','这里的指定区域指纸质讲义当前页面上用于集中记录正确答案的位置，不是 Cognivex 系统中的答案输入区域。'],['按照题号','本页的指定区域']));
    const repeat=note('后续反复重做','根据五角星标记定位题目，遮住原始答案及正确答案记录区，再次独立做题。','blue');repeat.append(element('strong','保留原始做题结果，恢复独立思考环境。','paper-guide-gold-text'));third.append(repeat);
    const fourth=step('04 电子化积累','gold');fourth.append(paperRow('scan','① 扫描标记题目',['将标记五角星的错题及重点题扫描成电子档。']),paperRow('upload','② 上传自由笔记',['将扫描后的题目图片上传至自由笔记。']),paperRow('note','③ 编写电子版笔记及资料',['整理有价值的思考过程、解题思想、心得笔记及学习资料。']));
    const purpose=element('aside','','paper-guide-note paper-guide-gold paper-guide-purpose');purpose.append(element('strong','纸质资料用于反复训练。'),element('strong','电子资料用于沉淀解题思想与经验。'));fourth.append(purpose);
    [first,second,third,fourth].forEach((card,index)=>{if(index){const arrow=element('div','↓','paper-guide-arrow');arrow.setAttribute('aria-hidden','true');guide.append(arrow);}guide.append(card);});
    const tools=element('section','','paper-guide-tools');tools.append(element('h3','工具使用速查'));
    for(const [icon,title,text] of [['black','黑色水笔','标注关键词、独立做题、书写自己的答案。'],['pencil','铅笔','在原题图形上画图、画辅助线及临时标记。'],['red','红色水笔','核对√×、标记☆、集中记录正确答案。'],['eraser','橡皮擦','擦除错题及重点题的铅笔痕迹。']])tools.append(paperRow(icon,title,[text]));
    guide.append(paperIllustration(),tools);paperBodies.add(guide);paperBrowseNodes.add(guide);
    guide.querySelectorAll('*').forEach(node=>paperBrowseNodes.add(node));return guide;
  }
  function isPaperGuideInteraction(event) {
    if (!['click','keydown'].includes(event.type)) return false;
    const target=event.target,control=target?.closest?.('button, a, summary, input, textarea, select, [contenteditable]');
    if (control) {
      const placed=control.matches('#paper-study-home > details.paper-study-rules > summary, .basic-review-insight > .basic-review-fold-body > .paper-digital-reminder > button.paper-guide-open, #video-learning-system .question-reflection-card > .paper-digital-reminder > button.paper-guide-open') || paperDialog?.open && control.matches('#paper-guide-dialog > .paper-guide > .paper-guide-heading > button.paper-guide-close');
      return !!placed && control.isConnected && paperControls.has(control) && !control.querySelector('button, a, summary, input, textarea, select, [contenteditable]');
    }
    if (event.type==='keydown' && !['Escape','Tab','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key)) return false;
    if (target===paperDialog && paperDialog?.open) return true;
    const body=target?.closest?.('.paper-guide');
    return paperBrowseNodes.has(target) && !!body && paperBodies.has(body) && !!body.closest('#paper-guide-dialog[open], #paper-study-home > details[open]');
  }
  function openPaperGuide() {
    const origin=document.activeElement,position={x:global.scrollX || 0,y:global.scrollY || 0};
    if (!paperDialog) {
      paperDialog=element('dialog','','paper-guide-dialog');paperDialog.id='paper-guide-dialog';paperDialog.setAttribute('aria-label',paperTitle);
      const content=createPaperGuide(),close=element('button','×','paper-guide-close');close.type='button';close.setAttribute('aria-label','关闭纸质题目学习规范');
      paperControls.add(close);close.addEventListener('click',()=>paperDialog.close());content.querySelector('header').append(close);paperDialog.append(content);document.body.append(paperDialog);
    }
    if (paperDialog.open) return;
    paperDialog.addEventListener('close',()=>{if(origin?.isConnected)origin.focus?.({preventScroll:true});global.scrollTo?.(position.x,position.y);},{once:true});
    paperDialog.showModal();paperDialog.scrollTop=0;paperDialog.querySelector('button').focus({preventScroll:true});
  }
  function createPaperDigitalReminder() {
    const card=element('section','','paper-digital-reminder'),entry=element('button','','paper-guide-open');entry.type='button';
    card.append(element('h4','纸质题目电子化'),element('p','如果是有收获的纸质题目，将题目图片扫描上传至自由笔记，并编写电子版心得、笔记及资料。'));
    entry.append(paperIcon('book'),element('span','查看完整纸质题目学习规范'),paperIcon('right'));paperControls.add(entry);entry.addEventListener('click',openPaperGuide);card.append(entry);return card;
  }
  function createPaperHomeEntry() {
    const card=element('details','','paper-study-rules paper-study-home-rules'),summary=element('summary'),label=element('span','','paper-study-entry-copy');
    label.append(element('strong',paperTitle),element('span',paperSubtitle));summary.append(paperIcon('book'),label,paperIcon('right'));
    paperControls.add(summary);card.append(summary,createPaperGuide());return card;
  }
  function createPaperRules() {
    const card=element('details','','paper-study-rules'),summary=element('summary'),body=element('div','','paper-study-rules-body');
    const namespace='http://www.w3.org/2000/svg',icon=document.createElementNS(namespace,'svg'),path=document.createElementNS(namespace,'path');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    path.setAttribute('d','m16 3 5 5-12 12-6 1 1-6ZM13 6l5 5M4 15l5 5');icon.append(path);
    summary.append(icon,element('strong','纸质资料做题规则'));
    [['✏️ ','铅笔：',' 先写过程'],['✓ ','红勾：',' 快速做对 → 水笔写答案、红笔打勾'],
      ['☆ ','五角星：',' 值得重做 → 画星、擦掉过程'],['↻ ','循环：',' 只重做五角星题，过关后打红勾']].forEach(([symbol,label,text])=>{
      const paragraph=element('p',symbol);paragraph.append(element('strong',label),element('span',text));body.append(paragraph);
    });
    card.append(summary,body);return card;
  }
  function videoIntroduction(container, context = null) {
    const progressKey=context ? JSON.stringify([context.materialId,context.groupKey]) : null;
    const counter=element('span','已循环 0 次','video-cycle-count'), updates=[];
    const refresh=()=>{
      const record=progressKey && videoStateApi ? videoProgress(videoStateApi.get()).entries.find(item=>item.key===progressKey) : null;
      counter.textContent=`已循环 ${record?.cycles ?? 0} 次`;
      updates.forEach(update=>update(record));
      return record;
    };
    const heading=element('p','一、完全陌生和能做一些题：','task-guidance video-guidance-stage');heading.append(counter);
    let stepIndex=0;
    const step=(title,paragraphs)=>{
      const index=stepIndex++, section=element('details','','task-guidance video-step');
      const summary=element('summary'), control=element('span','','operational-status-control');
      const status=element('button','','operational-status-button');status.type='button';
      status.setAttribute('aria-expanded','false');
      const menu=element('span','','operational-status-menu');menu.hidden=true;
      const notice=element('p','','field-error');notice.setAttribute('role','status');
      let saved='idle', selection=null;
      const update=()=>{status.textContent=videoStates.find(([key])=>key===saved)[1];status.setAttribute('data-state',saved);status.setAttribute('aria-label',title+'：'+status.textContent+'，选择步骤状态');};
      updates.push(record=>{saved=record?.states[index] || 'idle';update();});
      try {if(progressKey && videoStateApi)saved=videoProgress(videoStateApi.get()).entries.find(item=>item.key===progressKey)?.states[index] || 'idle';}
      catch(error){notice.textContent=error.message;status.disabled=true;}
      if(!progressKey || !videoStateApi)status.disabled=true;
      control.addEventListener('click',event=>{event.preventDefault();event.stopPropagation?.();});
      status.addEventListener('click',()=>{
        try {
          if(menu.hidden){const record=refresh();selection={revision:record?.revision ?? 0,used:false};}
          menu.hidden=!menu.hidden;status.setAttribute('aria-expanded',String(!menu.hidden));
        }catch(error){notice.textContent='状态未读取：'+error.message;}
      });
      videoStates.forEach(([value,label])=>{
        const option=element('button',label);option.type='button';
        option.addEventListener('click',()=>{
          if(!selection || selection.used || menu.hidden)return;
          try {
            videoStateApi.save(next=>{
              if(context.materialId!=='@focus' && !next.materials.some(material=>material.id===context.materialId))throw Error('资料已不存在，未修改环节状态。');
              const data=JSON.parse(JSON.stringify(videoProgress(next)));
              let record=data.entries.find(item=>item.key===progressKey);
              if(!record){record={key:progressKey,states:Array(7).fill('idle')};data.entries.push(record);}
              if((record.revision ?? 0)!==selection.revision)throw Error('本组状态已变化，请重新选择状态。');
              if(record.states[index]!==value){
                const revision=(record.revision ?? 0)+1;
                if(!Number.isSafeInteger(revision))throw Error('状态版本超出有效范围，未修改。');
                if(index===6 && value==='done'){
                  const cycles=(record.cycles ?? 0)+1;
                  if(!Number.isSafeInteger(cycles))throw Error('循环次数超出有效范围，未修改。');
                  record.cycles=cycles;record.states=Array(7).fill('idle');
                }else record.states[index]=value;
                record.revision=revision;
              }
              next.videoStageProgress=data;
            });
            selection.used=true;refresh();notice.textContent='';menu.hidden=true;status.setAttribute('aria-expanded','false');
          }catch(error){notice.textContent='状态未保存：'+error.message;}
        });menu.append(option);
      });
      control.append(status,menu);summary.append(element('span',title,'video-step-title'),control);
      section.append(summary);
      const body=element('div','','video-step-body');let paragraphGroup=body;
      paragraphs.forEach(([label,text,highlight,redHighlight])=>{
        if(label){
          if(['格式：','AI 提问模板：','录音格式：'].includes(label)){
            paragraphGroup=element('section','','video-body-inset');body.append(paragraphGroup);
          }else if(['完成标准：','达标要求：'].includes(label)){
            paragraphGroup=element('section','','video-body-standard');body.append(paragraphGroup);
          }else if(/^（\d+）/.test(label))paragraphGroup=body;
          const color=['优先检查课前问题：','完成标准：'].includes(label) ? ' video-label-warning' : /^（[123]）/.test(label) || ['本质问题：（课前不要求一定提出，不拖慢进度）','（4）带着问题听课'].includes(label) ? ' video-label-section' : '';const caption=element('p','','video-step-label'+color);caption.append(element('strong',label));paragraphGroup.append(caption);
        }
        const paragraph=element('p',highlight ? '' : text);
        if(highlight){
          const position=text.indexOf(highlight);
          const fragment=value=>{
            const node=element('span',value),redPosition=redHighlight ? value.indexOf(redHighlight) : -1;
            if(redPosition!==-1)node.replaceChildren(element('span',value.slice(0,redPosition)),element('span',redHighlight,'video-inline-red'),element('span',value.slice(redPosition+redHighlight.length)));
            return node;
          };
          paragraph.append(fragment(text.slice(0,position)),element('span',highlight,'video-inline-highlight'),fragment(text.slice(position+highlight.length)));
        }
        paragraphGroup.append(paragraph);
      });
      section.append(body,notice);update();return section;
    };
    container.append(element('p', '看视频的三个阶段', 'task-title'),
      heading,
      step('1、自己尝试', [['','自己尝试理解和重做讲义内容。'],['操作：','先自己独立做题、尝试理解知识点。'],['','想不出来 → 看题目答案。'],['','每次只参考答案的一步，然后遮住答案，从头尝试自己做。'],['','反复模仿、独立重做，争取不听网课，仅靠参考答案就能自己做出来。','争取不听网课，仅靠参考答案就能自己做出来。'],['','暂时做不到的题目不必一直卡住，标记后进入下一步。','暂时做不到的题目不必一直卡住，标记后进入下一步。']]),
      step('2、标注问题（课前）', [
        ['（1）标注卡点','独立看答案讲义，遇到不懂、不会的地方直接标注，不深入解决。'],
        ['（2）记录问题','白板记录题号，具体问题集中写进「课前问题笔记本」。','白板记录题号，具体问题集中写进「课前问题笔记本」。'],
        ['格式：','第几题 → 哪个选项或步骤 → 两句话精准提问：'],
        ['表面问题：','这里为什么这样做？我具体哪里不懂？'],
        ['本质问题：（课前不要求一定提出，不拖慢进度）','我为什么想不到？缺少什么知识、判断依据或思考能力？'],
        ['（3）训练精准提问','先自己尝试把困惑压缩成两句话。'],
        ['','不会就把完整描述发给 AI，让 AI 教自己如何压缩，并分析从表面问题找到本质问题的思考路径。'],
        ['AI 提问模板：','「这是我的问题描述：。'],
        ['','请教我如何删掉多余信息、保留关键条件，把困惑压缩成两句话：一句表面问题，一句本质底层核心问题。'],
        ['','再还原你从表面问题找到本质问题的思考过程，教我以后如何独立完成。不要附和我，不确定就说明。」'],
        ['（4）带着问题听课','重点听老师有没有解决课前提出的问题。'],
        ['完成标准：','标注卡点，记录题号，尽量提出两个精准问题，进入听课。']]),
      step('3、看视频', [['看视频','']]),
step('4、边看边速记（一个字：快！）', [['优先检查课前问题：','边听课边对照「课前问题笔记本」，检查老师有没有解决自己课前提出的问题。','边听课边对照「课前问题笔记本」'],['','老师讲解后，自己已经大致理解：在答案讲义对应的课前提问位置打 ✓。'],['','老师没有解决，或者自己仍然不理解：打 ✗。'],['','此时只标记 ✓ 或 ✗，不急着写答案。','此时只标记 ✓ 或 ✗，不急着写答案。'],['（1）百度网盘：标记位置','遇到不会的题、重要思路，直接在百度网盘视频的标记功能标注题号，不写长笔记，不反复暂停。','直接在百度网盘视频的标记功能标注题号'],['（2）OneNote：录音速记收获','发现新思路、疑问或关键步骤，截图此时网课页面＋直接在 OneNote 录音，不深入整理。','截图此时网课页面＋直接在 OneNote 录音'],['录音格式：','开头提问： 先提出一个能帮助自己以后回忆这里的理解或收获的问题。'],['','自由讲述： 接着把当时想到的思路、疑问、理解和收获直接讲出来，不要求组织得完整。'],['（3）答案讲义：符号速记','边看视频，边在答案讲义上用波浪线、圈画、箭头、问号等符号标记重点，不专门暂停写笔记。'],['完成标准：','课前问题已标记 ✓ 或 ✗，重要视频位置标好了，截图，收获和问题录下了，讲义重点圈好了。']]),
      step('5、关视频，主动回忆', [['先处理课前问题：','打开「课前问题笔记本」。'],['','打 ✓ 的问题： 不看视频+自己写问题答案'],['','打 ✗ 的问题： 提问 AI，复述，抄写默写，一句话问题答案'],['（1）看标记，整理onenote笔记','关掉视频，看百度视频标记和答案讲义。'],['','看onenote的截图和录音，自己提纯并写下录音中的问题，有收获的直接写收获在答案讲义上'],['（2）分析总结','1、自己尝试回答问题，然后截图和说一遍提纯后的问题发给AI，让AI分析'],['','2、告诉AI自己的答案，分析与正确理解差距在哪里'],['','3、让AI用一个简短段落总结：我的最初理解、我的问题、正确理解，以及解决什么问题才能纠正理解、独立做对题目。'],['完成标准：','能大致回忆重点，自己写出主要收获即可，不必完全理解。']]),
      step('6、再次独立重做', [['','重做题目→发现问题和收获→补充标注笔记→直到成功重做'],['达标要求：','能独立重做出来，并且自己可以像老师一样教清楚思路。']]),
      step('7、进入分组学习', [['','按1-6步逐题突破当前知识模块中有问题的题目后'],['','把当前知识模块的全部题目和对应的笔记及笔记拆分卷等（是所有题目，不是只有有问题的）\n→新增资料分组每组题目多少道题','（是所有题目，不是只有有问题的）','全部题目和对应的笔记及笔记拆分卷等'],['','根据当前能力，自主选择训练内化、构建解题体系、自主刷题和实战操作，分组循环训练题目','训练内化、构建解题体系、自主刷题和实战','分组循环训练题目']]));
    try {refresh();}catch(error){counter.textContent='循环状态无法读取';}
  }
  function videoFurtherStages(container) {
    const instruction=(number,title,text)=>{
      const paragraph=element('p','','task-guidance');
      if(number)paragraph.append(element('span',number,'video-guide-step-number'));
      paragraph.append(element('strong',title,'video-guide-step-label'),document.createTextNode(text));return paragraph;
    };
    container.append(element('p', '二、能独立做对很多题', 'task-guidance video-guidance-stage'),
      instruction('1. ','倍速查漏：',' 快速看视频，重点关注老师与自己不同的思路、方法和技巧。'),
      instruction('2. ','标注收获：',' 记录自己没想到的新方法，必要时暂停并独立复现。'),
      instruction('','原则：',' 已熟练的内容快速跳过，只学习有价值的新经验。'),
      element('p', '三、已经进入大量刷题阶段（选做）', 'task-guidance video-guidance-stage'),
      instruction('1. ','主动回忆：',' 脱离视频，回忆老师讲课的知识和解题思路。'),
      instruction('2. ','模仿讲解：',' 自己尝试讲出来，再核对、反思、补漏。'),
      instruction('','原则：',' 以独立复现为主，不强制重新看视频。'));
  }
  function firstStageSteps() {
    const container=element('div');videoIntroduction(container);
    const steps=Array.from(container.children).filter(node=>(node.className || '').split(' ').includes('video-step'));
    const questionBody=Array.from(steps[1].children).find(node=>node.className==='video-step-body');
    const standard=questionBody.querySelector('.video-body-standard');
    const questionHeading=element('p','','video-step-label video-label-section'),template=element('blockquote');
    questionHeading.append(element('strong','（5）拆分笔记问答'));
    template.append(element('p','请根据我的笔记内容，生成问题，要求我能看到问题，自己回答出笔记的内容。'),element('p','你的参考答案格式：原笔记内容 + 举例子。'));
    questionBody.insertBefore(questionHeading,standard);
    questionBody.insertBefore(element('p','把笔记交给 AI，提问：'),standard);
    questionBody.insertBefore(template,standard);
    questionBody.insertBefore(element('p','截图回答到答案讲义，用自由笔记的贴纸马赛克答案'),standard);
    questionBody.insertBefore(element('p','自己一边抄写笔记，一边想象自己是老师去讲解笔记内容，或者朗读笔记。'),standard);
    const added=element('details','','task-guidance video-step'),summary=element('summary'),body=element('div','','video-step-body');
    summary.append(element('span','5、独立重做','video-step-title'));
    body.append(element('p','尝试自己再次独立重做'));added.append(summary,body);steps.splice(4,0,added);
    steps.splice(2,1);
    [0,3].forEach(index=>{
      const stepBody=Array.from(steps[index].children).find(node=>node.className==='video-step-body');
      stepBody.append(element('p','达标标准：能独立重做出来，并且自己可以像老师一样教清楚思路。'));
    });
    const watchingBody=Array.from(steps[2].children).find(node=>node.className==='video-step-body');
    watchingBody.prepend(element('h3','边看边速记（一个字：快！）'));
    steps.forEach((node,index)=>{
      const title=node.children[0].children[0];
      title.textContent=index===2?'3、看视频':index===4?'5、复盘':index===6?'7、逐道题目都能独立重做→进入分组学习':title.textContent.replace(/^\d+、/,`${index+1}、`);
    });
    return steps;
  }
  function arrangeVideo(container) {
    const nodes=Array.from(container.children);
    container.replaceChildren();
    let stage, notes;
    nodes.forEach(node=>{
      if((node.className || '').includes('task-title') && node.textContent==='看视频的三个阶段')node.hidden=true;
      if ((node.className || '').includes('video-guidance-stage')) {
        stage=element('details','','video-stage');notes=element('div','','video-stage-notes');
        stage.hidden=node.textContent.startsWith('一、');
        const summary=element('summary',node.childNodes?.[0]?.textContent || node.textContent,node.className);
        summary.append(...Array.from(node.children));stage.append(summary);container.append(stage);
      } else if (stage && (node.className || '').includes('task-guidance')) {
        if ((node.className || '').includes('video-step') || /^\d+、/.test(node.textContent)) stage.append(node);
        else if (node.textContent.startsWith('小段观看')) {node.className+=' video-cycle';stage.append(node);}
        else {notes.append(node);if(notes.parentElement!==stage)stage.append(notes);}
      } else container.append(node);
    });
  }
  function output(task, options) {
    task.setAttribute('data-output-task','true');
    task.append(element('h3', '当前任务', 'task-eyebrow'), element('span', 'OUTPUT', 'step-badge'));
    const choices = element('div', '', 'output-entries'), video = element('section'), questions = element('section');
    let basicReview, deepReview, questionTemplate;
    if (options.reviewGuidance) {
      basicReview = element('section','','output-basic-review');
      if (basicReviewKey !== options.guidanceKey) {basicReviewKey=options.guidanceKey;basicReviewFolds={};}
      const folds = basicReviewFolds;
      function fold(title,name,className) {
        const wrapper=element('section','',className),toggle=element('button',title,'basic-review-fold-toggle'),body=element('div','','basic-review-fold-body');
        body.id='basic-review-fold-'+(++basicReviewSequence);toggle.type='button';toggle.setAttribute('aria-controls',body.id);
        const update=()=>{toggle.setAttribute('aria-expanded',String(!!folds[name]));body.hidden=!folds[name];};
        update();toggle.addEventListener('click',()=>{folds[name]=!folds[name];update();});wrapper.append(toggle,body);
        return {wrapper,body};
      }
      function result(title,text,symbol,className,withArrow=false) {
        const branch=element('div','','basic-review-result '+className),heading=element('h6',title),icon=element('span',symbol);
        icon.setAttribute('aria-hidden','true');heading.prepend(icon);branch.append(heading);
        if(withArrow)branch.append(element('div','↓','basic-review-flow-arrow'));
        branch.append(element('p',text));return branch;
      }
      const help=fold('做不出旧做法/学习新做法','help','basic-review-help');
      const optionalArchive=fold('','optionalArchive','basic-review-optional-archive'),archiveLabel=element('span');archiveLabel.append(element('strong','选做 · 学习过程存档'),element('small','按需整理有学习价值的内容。'));optionalArchive.wrapper.querySelector('button').append(assistanceIcon('archive'),archiveLabel);
      const guide=global.PocketStudyGuides,ui=guide.ui;
      const currentHelp=()=>task.isConnected && task.contains(help.body) && basicReviewKey===options.guidanceKey;
      const videoHelp=ui.fold('① 看视频（选做）','blue','play','快速回看 · 找回思路');
      const aiHelp=ui.fold('② AI 精准补强','blue','messages','定位卡点 · 逐步突破');
      const copyHelp=ui.fold('③ 理解性抄写（按需）','gold','pen','模仿熟悉 · 消化思路');
      function branches(items){const row=element('div','','basic-help-results');items.forEach(([title,lines,tone,graphic])=>{const box=ui.card(title,'',tone,graphic);lines.forEach(text=>box.append(text==='—'?element('hr'):element('p',text)));row.append(box);});return row;}
      videoHelp.body.append(element('p','倍速播放，拉动进度条，只看自己不懂的地方。'),ui.flow([['快速回看视频','blue'],['独立口述思考过程','blue'],['动手独立重做','blue']]),branches([['独立做对',['↓','心得迭代'],'green','check'],['仍然不会',['↓','AI 精准补强'],'gold','refresh']]));
      aiHelp.body.append(element('h4','截图 · 精准提问'),element('p','截图，告诉 AI 自己具体卡在哪里。'),element('hr'),element('h4','持续提问 · 理解断点'),element('p','哪里不懂就问哪里，理解后立即尝试自己继续做。'),ui.aiStepCard(undefined,node=>node.parentElement===aiHelp.body && aiHelp.node.parentElement===help.body && currentHelp()),element('p','能够独立做对，就不需要继续补强。','basic-help-success'));
      copyHelp.body.append(element('p','如果已经理解，但还不能独立复现思考过程，就对照答案，边理解、边抄写，熟悉自己不熟练的部分。'),element('hr'),element('p','局部不熟悉就抄局部，整体不熟悉再抄完整过程。','basic-help-gold'));
      help.body.classList.add('basic-help-guidance');
      help.body.append(ui.card('补强原则','哪里不会就补哪里，不需要每次都走完整个流程。只要能够独立做对，就可以进入心得迭代。','gold'),videoHelp.node,aiHelp.node,copyHelp.node,ui.card('④ 独立口述 · 动手重做','脱离答案，独立口述完整的思考过程，再动手重做整道题。','blue','brain'),ui.arrow(),branches([['仍然不会',['找到新的卡点','返回对应环节补强','—','再次独立重做'],'red','refresh'],['独立做对',['完成本次补强','不再重复无效操作','—','进入心得迭代'],'green','check']]));
      for(const nested of [videoHelp,aiHelp,copyHelp])guide.bindInline(nested.node,()=>nested.node.parentElement===help.body && currentHelp());
      const archiveTimeline=element('div','','basic-review-timeline');
      [['整理学会的过程','按模板让 AI 整理聊天记录，总结学会的过程。'],['OneNote 存档','将题目截图与学会的过程存档至 OneNote。']].forEach(([title,text],index)=>{const step=element('div','','basic-review-step'),content=element('div','','basic-review-step-content');content.append(element('strong',title),element('p',text));step.append(element('span',index?'⑦':'⑥','basic-review-number'),content);if(index)archiveTimeline.append(element('hr'));archiveTimeline.append(step);});
      optionalArchive.body.append(archiveTimeline);help.body.append(optionalArchive.wrapper);
      const insight=fold('02 心得迭代','insight','basic-review-insight'),insightSteps=element('ol');
      const firstInsight=element('li'),firstInsightText=element('div');
      firstInsightText.append(document.createTextNode('查看已有的 '),element('strong','OneNote 存档'),document.createTextNode('及'),element('strong','手写思考过程'),document.createTextNode('。'));
      firstInsight.append(element('span','① ','basic-review-insight-number'),firstInsightText);
      const secondInsight=element('li'),secondInsightText=element('div');
      secondInsightText.append(element('span','用红色笔记','basic-review-insight-red'),element('strong','标注、修改、新增'),element('strong','原有的手写思考过程','basic-review-insight-original'));
      secondInsight.append(element('span','② ','basic-review-insight-number'),secondInsightText);insightSteps.append(firstInsight,secondInsight);
      const improvement=element('aside','','basic-review-note basic-review-update');
      const improvementText=element('div','','basic-review-update-copy');
      improvementText.append(element('span','按需更新，','basic-review-update-lead'),element('span','非必要不完整重写手写思考过程。','basic-review-update-emphasis'));
      improvement.append(assistanceIcon('repeat'),improvementText);
      insight.body.append(insightSteps,improvement,createPaperDigitalReminder());
      const success=result('能独立做出来','进入 02 心得迭代。','✓','basic-review-first-success');
      const retry=fold('重做失败','retry','basic-review-retry');
      const retryLabel=retry.wrapper.querySelector('button');retryLabel.replaceChildren(assistanceIcon('note'),element('span','重做失败'));
      const different=element('section','','basic-review-method basic-review-different'),differentTitle=element('h6','自己的做法不同于旧笔记');
      differentTitle.prepend(assistanceIcon('bulb'));
      const differentFlow=element('div','','basic-review-method-flow');
      differentFlow.append(element('p','保留自己的思路'),element('div','↓','basic-review-flow-arrow'),element('strong','直接进入下方补强流程，学自己的新做法'));
      different.append(differentTitle,differentFlow);
      const same=element('section','','basic-review-method'),sameTitle=element('h6','自己的做法与旧笔记一致');sameTitle.prepend(assistanceIcon('note'));
      const sameFlow=element('div','','basic-review-method-flow'),outcomes=element('div','','basic-review-outcomes');
      const correct=result('独立做对','心得迭代','✓','basic-review-outcome-success',true),blocked=result('仍不懂或做不对','下方补强流程','ⓘ','basic-review-outcome-help',true);
      outcomes.append(correct,blocked);
      sameFlow.append(element('p','理解旧笔记，再次独立重做'),element('div','↓','basic-review-flow-arrow'),outcomes);same.append(sameTitle,sameFlow);
      retry.body.append(element('p','查看旧笔记及 OneNote 存档。'),element('hr'),different,element('hr'),same);
      const next=element('p','马上进入下一题。','basic-review-next');next.append(element('span',' →'));
      basicReview.append(element('h4','基础复习'),element('h5','01 独立重做'),element('strong','直接独立重做','basic-review-primary'),
        success,retry.wrapper,element('div','↓','basic-review-between'),help.wrapper,element('hr'),insight.wrapper,next);
      questionTemplate = element('a','','review-question-template');
      questionTemplate.href = 'https://app.notion.com/p/432e7fc1a2c780d18309cec4f2454df7?source=copy_link';
      questionTemplate.target = '_blank'; questionTemplate.rel = 'noopener noreferrer';
      const templateLabel = element('span','','review-question-template-label');
      templateLabel.append(element('strong','提问模板积累'),element('span','积累各学科可重复使用的通用提问'));
      const external = document.createElementNS('http://www.w3.org/2000/svg','svg'), externalPath = document.createElementNS('http://www.w3.org/2000/svg','path');
      external.setAttribute('viewBox','0 0 24 24'); external.setAttribute('aria-hidden','true'); externalPath.setAttribute('d','M14 3h7v7M21 3l-10 10M10 3H4v17h17v-6'); external.append(externalPath);
      questionTemplate.append(assistanceIcon('note'),templateLabel,external);
      deepReview = element('details','','output-deep-review');
      const summary = element('summary'), label = element('span','','output-deep-review-label');
      label.append(element('strong','深度复习'),element('span','当每次独立重做都能做对时，再按需选择深化操作。','output-deep-review-premise'));
      summary.append(label);deepReview.append(summary,choices);
    }
    questions.append(element('p', '请选择本次输出内容', 'task-title'),
      element('p', '根据自己当前的水平，在输出模型中选择一个合适阶段的操作执行，达到输出目标。', 'task-guidance'),
      global.PocketOutputSOP.createEntries(), options.outputLinks());
    const back = element('button', '← 返回 OUTPUT', 'practice-back'); back.type = 'button';
    const complete=options.complete();
    complete.className=((complete.className || '')+' output-task-complete').trim();
    const topComplete=complete.cloneNode(true);
    topComplete.removeAttribute('id');
    topComplete.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    topComplete.setAttribute('data-output-complete-copy','true');
    topComplete.addEventListener('click',()=>{
      if(topComplete.isConnected && complete.isConnected && !complete.disabled)complete.click();
    });
    task.prepend(topComplete);
    let sources=[],sourceScroll=0;
    function restoreSource() {
      sources.forEach(([node,hidden])=>{node.hidden=hidden;});
      if(videoPage)videoPage.hidden=true;
      task.append(complete);
    }
    function show(name, opening = false) {
      if (name === 'video') {
        if(opening)global.PocketNavigation?.checkpoint?.();
        if (!video.children.length) {options.video(video);arrangeVideo(video);}
        Array.from(video.children).filter(node=>(node.className || '').includes('video-stage')).forEach(stage=>{stage.open=false;});
        sources=videoPage && !videoPage.hidden ? videoSources : ['pocket-main','relearning','focus-review'].map(id=>document.getElementById(id)).filter(Boolean).map(node=>[node,node.hidden]);
        videoSources=sources;
        sourceScroll=global.scrollY || 0;
        if (!videoPage) {videoPage=element('main','','practice-tool video-learning-view');videoPage.id='video-learning-view';document.body.append(videoPage);}
        const videoBack=element('button','← 返回 OUTPUT','practice-back');videoBack.type='button';
        videoBack.addEventListener('click',()=>{
          if(global.PocketNavigation)global.PocketNavigation.back();
          if(!videoPage.hidden){restoreSource();show('');global.scrollTo?.(0,sourceScroll);}
          if(global.PocketNavigation?.current?.().page==='home')global.PocketLearning?.openVideoPanel?.();
        });
        const title=element('h1','VIDEO｜分阶段视频学习');title.tabIndex=-1;
        video.className='video-learning-content';video.hidden=false;
        videoPage.replaceChildren(videoBack,title,element('p','根据当前掌握程度，选择对应的视频学习方法。','practice-intro'),video,complete);
        global.PocketNavigation?.hideTools();
        sources.forEach(([node])=>{node.hidden=true;});videoPage.hidden=false;
        global.scrollTo?.(0,0);title.focus({preventScroll:true});
      }
      choices.hidden = !!name; questions.hidden = name !== 'questions'; back.hidden = !name;
      if (basicReview) {basicReview.hidden=!!name;questionTemplate.hidden=!!name;deepReview.hidden=!!name;}
      options.onView(name);
    }
    [['分阶段视频学习', 'video', '初次接触陌生题目，边做边模仿，对标视频学习高手思路。'],
      ['训练内化', 'questions', '每次复习深化操作，自由选择训练方式，把学过的方法练成自己的能力。']].forEach(([label, name, description]) => {
      if(name==='questions'){
        const questionEntry=element('button','','output-entry');questionEntry.type='button';
        questionEntry.append(element('strong','视频辅助学习'),element('span','逐题突破 · 完整重看已学视频'));
        const current=()=>task.isConnected && choices.contains(questionEntry) && (!options.reviewGuidance || basicReviewKey===options.guidanceKey);
        global.PocketStudyGuides.registerEntry(questionEntry,choices,current);
        questionEntry.addEventListener('click',()=>{if(current())global.PocketStudyGuides.openReviewVideo(task,current);});
        choices.append(questionEntry);
      }
      const entry = element('button', '', 'output-entry'); entry.type = 'button';
      entry.hidden=name==='video';
      entry.append(element('strong', label), element('span', description));
      entry.addEventListener('click', () => show(name, true)); choices.append(entry);
    });
    const summaryEntry=element('button','','output-entry output-core-method');summaryEntry.type='button';
    summaryEntry.append(element('strong','构建解题体系'),element('span','核心方法 · 必读','output-entry-emphasis'),element('span','单题 → 组题 → 章节 → 回忆补漏 → 综合验收'));
    global.PocketStudyGuides.registerEntry(summaryEntry,choices);
    summaryEntry.addEventListener('click',()=>global.PocketSummaryCards.open());
    choices.append(summaryEntry);
    const practiceEntry=element('button','','output-entry output-core-practice');practiceEntry.type='button';
    practiceEntry.append(element('strong','自主刷题与实战'),element('span','核心目标 · 必练','output-entry-emphasis'),element('span','自主筛题 → 脱离视频 → 大量刷题 → 全真模考 → 专题补强'));
    practiceEntry.addEventListener('click',()=>{global.PocketNavigation.checkpoint();global.PocketIndependentPractice.open();});
    choices.append(practiceEntry);
    complete.addEventListener('click',()=>{if(complete.parentElement===videoPage){restoreSource();show('');}},{capture:true});
    back.addEventListener('click', () => show(''));
    if (basicReview) task.append(basicReview,questionTemplate,deepReview,back,questions);
    else task.append(choices, back, questions);
    if(options.records)task.append(options.records);
    if(options.videoLinks)task.append(options.videoLinks());
    task.append(complete);show(options.view || '');
    if(basicReview)global.PocketKnowledgeGuides.mountBasic(basicReview,options.guidanceKey,()=>basicReviewKey===options.guidanceKey);
  }
  function metrics(container, options) {
    const group = options.values, keyStatus = options.status;
    const inputs = {};
    for (const [field, id, label, maximum] of [
      ['latestAccuracyPercent', 'group-latest-accuracy', '本组题目最新正确率（答对题数/总题数）', 100],
      ['latestDurationMinutes', 'group-latest-duration', '本组题目最新用时（分钟）', null]
    ]) {
      const wrapper = element('div'), caption = element('label', label); caption.setAttribute('for', (options.idPrefix || '') + id);
      const ratioField = field === 'latestAccuracyPercent';
      const input = element('input'); input.id = (options.idPrefix || '') + id; input.type = ratioField ? 'text' : 'number';
      inputs[field] = input;
      input.min = '0'; input.step = 'any'; input.inputMode = 'decimal';
      if (maximum !== null) input.max = String(maximum);
      if (ratioField) { input.inputMode = 'text'; input.placeholder = '例如：8/10'; }
      input.value = ratioField ? group.latestAccuracyRatio || '' : group[field] == null ? '' : String(group[field]);
      const display = ratioField ? element('p', '', 'data-management-help') : null;
      const showPercent = (value, ratio) => { if (display) display.textContent = value == null ? '未填写' : Number(value.toFixed(2)) + '%' + (ratio ? '（' + ratio + '）' : '（旧记录）'); };
      if (ratioField) showPercent(typeof group[field] === 'number' ? group[field] : null, group.latestAccuracyRatio);
      input.addEventListener('input', () => {
        const raw = input.value.trim(), match = ratioField && raw !== '' ? /^(\d+)\s*\/\s*(\d+)$/.exec(raw) : null;
        const numerator = match ? Number(match[1]) : NaN, denominator = match ? Number(match[2]) : NaN;
        const ratio = match ? match[1] + '/' + match[2] : null, value = raw === '' ? null : ratioField ? numerator / denominator * 100 : Number(raw);
        if ((ratioField && raw !== '' && (!match || !Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0 || numerator > denominator)) || input.validity?.badInput || (value !== null && (!Number.isFinite(value) || value < 0 || (maximum !== null && value > maximum)))) {
          keyStatus.textContent = ratioField ? '请填写答对题数/总题数，如 8/10；总题数须大于 0，答对题数不能超过总题数。' : '用时请填写非负数，或留空。'; return;
        }
        try { options.save(field, value, ratio); keyStatus.textContent = ''; if (ratioField) showPercent(value, ratio); }
        catch (_) { keyStatus.textContent = '保存失败，当前输入仍保留，请重试输入。'; }
      });
      wrapper.append(caption, input); if (display) wrapper.append(display); container.append(wrapper);
    }
    return inputs;
  }
  global.PocketReviewUI = Object.freeze({ output, metrics, questionSources, videoIntroduction, videoFurtherStages, videoProgress, firstStageSteps, createPaperRules, createPaperDigitalReminder, isPaperGuideInteraction, attachVideoState:api=>{videoStateApi=api;} });
  document.getElementById('paper-study-home')?.append(createPaperHomeEntry());
})(globalThis);

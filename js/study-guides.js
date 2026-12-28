/* pocket-build */
globalThis.PocketBuild?.register("js/study-guides.js", "2026.12.06-archive-diag.1-38f9ef164d28", "a4653a15d5fe855c216cee1f80de6ee0b246c0a8f50687807a4b3de233f49d2d");
(function (global) {
  'use strict';
  const copyPrompt = '我现在正在利用零碎时间抄写学习资料，遇到了一个不理解的地方。\n\n请只针对我当前提出的问题，按照最简单、直观、口语化的方式进行解释，讲清楚为什么，以及这一步是如何得到的。\n\n如果需要补充基础知识，只补充解决当前疑问所必需的内容。\n\n不要深度拓展，不要延伸其他知识点，不要重新讲解整道题目或完整知识体系。\n\n以让我快速理解当前疑问、能够继续抄写为目标。\n\n如果信息不足，请直接指出需要我补充什么，不要猜测或编造。';
  const mapPrompt = '这是我的解题体系导图，以及我独立默写时反复遗漏或默写失败的地方。\n\n请结合导图结构和我的实际默写情况，帮我分析：\n\n1. 为什么我总是默写不出来或遗漏这个地方？\n2. 问题可能出在我的知识理解、记忆方式，还是导图的组织结构及逻辑联系上？\n3. 应该如何优化这个地方，使导图更符合人的自然理解、联想及回忆顺序，让我能够更加轻松地独立默写出来？\n\n请优先保留原有知识内容及整体骨架，针对存在问题的地方进行最小调整，不要无必要地重新构建整份导图。\n\n如果仅凭现有信息无法确定原因，请说明需要我补充什么，不要随意推断。\n\n最终给出具体的优化方案及修改后的局部导图结构。\n\n以真正理解知识、独立回忆、灵活调用知识及提升陌生题解题能力为目标，而不是单纯追求机械记忆。';
  const entries = new WeakMap(), parents = new WeakMap(), templates = new WeakMap(), inlineOwners = new WeakMap(), inlineRoots = new WeakMap();
  let stack = [], source = [], sourceScroll = 0, sourceFocus = null, sourceBackDisabled = null;
  let reviewVideo = null;
  const reviewPages=new WeakSet(),reviewControls=new WeakSet(),reviewBusiness=new WeakSet();
  function reviewContext(){
    if(reviewVideo && !reviewVideo.valid()){close();throw Error('视频辅助来源已失效，请从当前复习任务重新进入。');}
    return reviewVideo;
  }
  function reviewAction(node,action,business=false){
    const context=reviewContext();if(!context)return action;
    (business?reviewBusiness:reviewControls).add(node);
    return (...args)=>{if(reviewVideo!==context || !context.valid()){if(reviewVideo===context)close();return false;}return action(...args);};
  }
  function refreshReviewPage(node){
    const context=reviewContext();if(!context || !reviewPages.has(node))return;
    registerTree(node);
    for(const control of node.querySelectorAll('button,summary'))if(reviewControls.has(control) && !reviewBusiness.has(control))
      registerEntry(control,control.parentElement,()=>reviewVideo===context && context.valid() && stack.at(-1)?.node===node && node.contains(control) && control.getClientRects().length>0);
  }
  function presentReviewPage(node,resume){
    const context=reviewContext();if(!context)return false;
    reviewPages.add(node);
    for(const control of node.querySelectorAll('button,summary'))if(!reviewBusiness.has(control) && !control.closest('.question-essay-template'))reviewControls.add(control);
    present(node);stack.at(-1).resume=resume;refreshReviewPage(node);return true;
  }
  function openReviewVideo(task,isCurrent){
    close();
    const state=JSON.stringify(global.PocketStorage.loadState()),route=JSON.stringify(global.PocketNavigation.current());
    const lineage=[];for(let node=task;node && node!==document.body;node=node.parentElement)lineage.push([node,node.parentElement]);
    reviewVideo={state:{},valid:()=>task.isConnected && isCurrent() && lineage.every(([node,parent])=>node.parentElement===parent) && JSON.stringify(global.PocketStorage.loadState())===state && JSON.stringify(global.PocketNavigation.current())===route};
    global.PocketVideoLearning.saveProgress(reviewVideo.state,'intro','step',0);
    return openVideo(true);
  }
  const element = (tag,text='',className='') => {const node=document.createElement(tag);node.textContent=text;node.className=className;return node;};
  const paths = {
    sunrise:'M2 18h20M4 21h16M6 15a6 6 0 1 1 12 0M12 2v3M3 6l2 2M21 6l-2 2M1 13h2m18 0h2',
    external:'M14 3h7v7M21 3 10 14M10 5H4v15h15v-6',
    calendar:'M3 5h18v16H3ZM7 2v6M17 2v6M3 10h18M7 14h3m4 0h3m-10 4h3',
    compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-3 5-5 3 3-5Z',
    pen:'m16 3 5 5-12 12-6 1 1-6ZM13 6l5 5M4 21h16',
    book:'M12 6Q7 2 3 5v15q4-3 9 0 5-3 9 0V5q-4-3-9 1Zm0 0v14',
    sigma:'M19 4H5l7 8-7 8h14',
    file:'M5 3h9l5 5v13H5ZM14 3v6h5M8 13h8M8 17h6',
    network:'M12 3v7M5 17v-7h14v7M9 2h6v4H9ZM2 17h6v5H2ZM9 17h6v5H9ZM16 17h6v5h-6Z',
    question:'M8 9a4 4 0 0 1 8 0c0 3-4 2-4 5m0 3h.01M21 11a9 9 0 0 1-9 9H3l2-5A9 9 0 1 1 21 11Z',
    target:'M21 12a9 9 0 1 1-9-9m6 9a6 6 0 1 1-6-6m0 6 9-9m-5 0h5v5',
    check:'m8 12 3 3 5-6M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z',
    trophy:'M8 3h8v8a4 4 0 0 1-8 0ZM8 5H3v4a4 4 0 0 0 5 4M16 5h5v4a4 4 0 0 1-5 4M12 15v6m-5 0h10',
    layers:'m3 7 9-5 9 5-9 5ZM3 12l9 5 9-5M3 17l9 5 9-5',
    brain:'M12 5a4 4 0 0 0-7-2 4 4 0 0 0-2 7 5 5 0 0 0 3 9 3 3 0 0 0 6 1 3 3 0 0 0 6-1 5 5 0 0 0 3-9 4 4 0 0 0-2-7 4 4 0 0 0-7 2Zm0 0v15',
    sparkles:'m12 3 3 6 6 3-6 3-3 6-3-6-6-3 6-3ZM20 2v4m-2-2h4',
    bookmark:'M6 3h12v18l-6-4-6 4Z',
    eye:'m3 3 18 18M10 5h2c6 0 10 7 10 7s-2 4-6 6M6 6a23 23 0 0 0-4 6s4 7 10 7h2m-4-9 4 4',
    refresh:'M3 10a9 9 0 1 1 2 8M3 3v7h7',
    right:'m9 5 7 7-7 7',
    play:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM10 8l6 4-6 4Z',
    message:'M3 3h18v14H8l-5 4ZM7 7h10M7 11h7',
    messages:'M3 3h14v11H7l-4 4ZM19 7h3v14l-4-3h-7v-2',
    notebook:'M5 3h12v7M5 3v18h14v-7M3 7h4M3 11h4M3 15h4M12 16l7-7 2 2-7 7-3 1Z',
    clipboard:'M9 4h6l1 2h4v15H4V6h4Zm0 0V3h6v3M8 11h8M8 15h8M8 19h5'
  };
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');path.setAttribute('d',paths[name] || paths.book);svg.append(path);return svg;
  }
  function heading(tag,text,graphic) {const node=element(tag);if(graphic)node.append(icon(graphic));node.append(document.createTextNode(text));return node;}
  function card(title,body='',tone='blue',graphic) {const node=element('section','','study-card study-'+tone);if(title)node.append(heading('h3',title,graphic));if(body)node.append(element('p',body));return node;}
  function fold(title,tone='blue',graphic='book',subtitle='') {
    const node=element('details','','study-fold study-'+tone),summary=element('summary'),label=element('span','','study-fold-label');
    label.append(element('strong',title));if(subtitle)label.append(element('small',subtitle));summary.append(icon(graphic),label);
    const body=element('div','','study-fold-body');node.append(summary,body);return {node,body};
  }
  function versionGuide(knowledge=false){
    const guide=fold('ABCD 学习分工（快捷口）','dark','layers','模仿 · 讲懂 · 内化 · 存档');
    guide.node.classList.add('version-guide');
    for(const [letter,title,description,actions] of [
      ['A','模仿','AI 生成，模仿理解。',[[learningPrompts.a,'复制 A 版生成模板']]],
      ['B','讲懂','独立复述，循环沟通，AI 整理。',[[learningPrompts.b,'复制理解补强模板'],[generateBPrompt,'复制 B 版生成模板']]],
      ['C','内化','压缩理解，动手复盘，融入自主思考。',[[compressBPrompt,'复制 B 版压缩模板']]],
      ['D','存档','AI 整理完整理解，按需存入 OneNote。',[[knowledge?knowledgeArchivePrompt:questionArchivePrompt,'复制 D 版完整存档模板']]]
    ]){
      const row=element('div','','version-row'),label=element('div');
      label.append(element('strong',title),element('small',description));
      for(const [prompt,caption] of actions)template(label,prompt,'',caption);
      row.append(element('span',letter),label);guide.body.append(row);
    }
    guide.body.append(element('hr'),element('strong','A、B 专注理解，C 动手复盘，D 按需存档。','version-note'),element('small','不重复整理中间版本。'));
    return guide.node;
  }
  function arrow(text='',gold=false) {const node=element('p','↓'+(text?' '+text:''),'study-arrow'+(gold?' study-gold-text':''));node.setAttribute('aria-hidden',text?'false':'true');return node;}
  function flow(items) {const node=element('div','','study-flow');items.forEach(([text,tone],index)=>{if(index)node.append(arrow());node.append(card(text,'',tone));});return node;}
  function svgNode(svg,text,positionX,positionY,width,tone='blue') {
    const rect=document.createElementNS(svg.namespaceURI,'rect'),label=document.createElementNS(svg.namespaceURI,'text');
    for(const [key,value] of Object.entries({x:positionX,y:positionY,width,height:36,rx:7,class:'study-svg-'+tone}))rect.setAttribute(key,value);
    label.setAttribute('x',positionX+width/2);label.setAttribute('y',positionY+23);label.setAttribute('text-anchor','middle');label.textContent=text;svg.append(rect,label);
  }
  function graphic(width,height,label) {const node=document.createElementNS('http://www.w3.org/2000/svg','svg');node.setAttribute('viewBox',`0 0 ${width} ${height}`);node.setAttribute('class','study-diagram');node.setAttribute('role','img');node.setAttribute('aria-label',label);return node;}
  function line(svg,path,tone='blue') {const node=document.createElementNS(svg.namespaceURI,'path');node.setAttribute('d',path);node.setAttribute('class','study-link study-link-'+tone);svg.append(node);}
  function tree(root,branch,leaves) {
    const svg=graphic(300,44+(branch.length+leaves.length)*50,[root,...branch,...leaves].join(' → '));svgNode(svg,root,0,0,230,'gold');
    let positionY=50;branch.forEach((text,index)=>{line(svg,`M${12+index*14} ${positionY-14}v32h18`);svgNode(svg,text,28+index*14,positionY,230-index*14);positionY+=50;});
    const stem=16+branch.length*14,start=positionY-14;
    leaves.forEach((text,index)=>{line(svg,`M${stem} ${start}V${positionY+18}h16`);svgNode(svg,text,32+branch.length*14,positionY,260-branch.length*14,index===leaves.length-1?'gold':'blue');positionY+=50;});return svg;
  }
  function template(host,text,title,compact=false,copyLabel) {const result=global.PocketVideoLearningUI.createGuideTemplate(host,text,title,compact,copyLabel);templates.set(result.template,{host,reset:result.reset});host.append(result.template);return result;}
  function registerTree(root) {for(const node of [root,...root.querySelectorAll('*')])parents.set(node,node.parentElement);}
  function registerEntry(node,parent=node.parentElement,isCurrent=()=>true) {registerTree(node);entries.set(node,{parent,isCurrent});}
  function bindInline(root,isCurrent) {
    const previous=inlineRoots.get(root);if(previous)previous.valid=false;
    const owner={root,parent:root.parentElement,isCurrent,valid:true};inlineRoots.set(root,owner);registerTree(root);
    for(const node of [root,...root.querySelectorAll('*')])inlineOwners.set(node,owner);
  }
  function currentInline(owner) {return !!owner?.valid && owner.root.isConnected && owner.root.parentElement===owner.parent && !owner.root.closest('[hidden]') && owner.root.getClientRects().length>0 && owner.isCurrent();}
  function releaseInline(root) {const owner=inlineRoots.get(root);if(owner)owner.valid=false;resetTemplates(root);}
  function validTree(node,root) {while(node && node!==root){if(parents.get(node)!==node.parentElement)return false;node=node.parentElement;}return node===root;}
  function isReadOnlyInteraction(event) {
    if(!['click','keydown'].includes(event.type))return false;
    const target=event.target,control=target?.closest?.('button,a,summary,input,textarea,select,[contenteditable]');
    const registered=control || target;
    if(registered && entries.has(registered)){const record=entries.get(registered);return registered.isConnected && record.parent===registered.parentElement && !registered.closest('[hidden]') && validTree(target,registered) && record.isCurrent(event);}
    const owner=inlineOwners.get(control || target);
    if(currentInline(owner) && target.getClientRects().length>0 && validTree(target,owner.root)){
      if(control)return control.tagName==='SUMMARY' && parents.has(control) && validTree(control,owner.root);
      return !target.closest?.('input,textarea,select,[contenteditable]');
    }
    if(!stack.length)return false;
    if(control===document.getElementById('pocket-back-button'))return true;
    const root=stack[stack.length-1].node;
    if(reviewVideo && !reviewVideo.valid())return false;
    if(!target?.isConnected || root.hidden || !root.contains(target) || !validTree(target,root))return false;
    if(control)return (!reviewPages.has(root) || reviewControls.has(control) && !reviewBusiness.has(control)) && (control.tagName==='SUMMARY' || (control.tagName==='BUTTON' && !control.closest('.question-essay-template'))) && validTree(control,root) && parents.has(control);
    return true;
  }
  function ownsTemplate(node,host) {
    const record=templates.get(node);if(!record || record.host!==host || node.parentElement!==host)return false;
    if(record.current)return node.isConnected && !node.closest('[hidden]') && node.getClientRects().length>0 && record.current(host);
    const owner=inlineOwners.get(host);if(currentInline(owner) && node.getClientRects().length>0 && validTree(host,owner.root))return true;
    const root=stack.at(-1)?.node;return !!root?.contains(host) && !root.hidden && validTree(host,root);
  }
  function isReadOnlyToggle(event) {
    const node=event.target,owner=inlineOwners.get(node);
    return event.type==='toggle' && node?.tagName==='DETAILS' && currentInline(owner) && validTree(node,owner.root);
  }
  function resetTemplates(root) {root.querySelectorAll('.question-essay-template').forEach(node=>templates.get(node)?.reset());}
  function close() {
    const endingReview=reviewVideo;
    reviewVideo=null;
    if(!stack.length)return false;
    stack.forEach(({node})=>{resetTemplates(node);restoreLight(node);node.hidden=true;node.remove();});stack=[];
    endingReview?.displaced?.forEach(([node,id])=>{if(node.isConnected)node.id=id;});
    source.forEach(([node,hidden])=>{if(node.isConnected)node.hidden=hidden;});source=[];
    const navigationBack=document.getElementById('pocket-back-button');if(navigationBack && sourceBackDisabled!==null)navigationBack.disabled=sourceBackDisabled;sourceBackDisabled=null;
    global.scrollTo?.(0,sourceScroll);if(sourceFocus?.isConnected)sourceFocus.focus({preventScroll:true});sourceFocus=null;return true;
  }
  function back() {
    if(!stack.length)return false;
    if(reviewVideo && !reviewVideo.valid()){close();return true;}
    if(stack.length===1)return close();
    const current=stack.pop();resetTemplates(current.node);restoreLight(current.node);current.node.remove();const previous=stack.at(-1);if(previous.id)previous.node.id=previous.id;previous.node.hidden=false;previous.resume?.();refreshReviewPage(previous.node);global.scrollTo?.(0,previous.scroll);return true;
  }
  function begin() {
    sourceScroll=global.scrollY;sourceFocus=document.activeElement;
    sourceBackDisabled=document.getElementById('pocket-back-button')?.disabled ?? null;
    source=[...document.querySelectorAll('body > main, body > .practice-tool, body > .training-sop, body > .output-sop, body > .video-learning-view')].filter(node=>!node.hidden && getComputedStyle(node).display!=='none').map(node=>[node,node.hidden]);
    source.forEach(([node])=>{node.hidden=true;});
  }
  function present(node) {
    if(!stack.length)begin();else{stack.at(-1).scroll=global.scrollY;stack.at(-1).node.hidden=true;}
    if(reviewVideo && node.id)for(const item of stack)if(item.node.id===node.id){item.id=item.node.id;item.node.removeAttribute('id');}
    if(reviewVideo && node.id)for(const other of document.querySelectorAll('[id]'))if(other!==node && other.id===node.id){(reviewVideo.displaced ||= []).push([other,other.id]);other.removeAttribute('id');}
    document.body.append(node);node.hidden=false;stack.push({node,scroll:0});registerTree(node);const navigationBack=document.getElementById('pocket-back-button');if(navigationBack)navigationBack.disabled=false;global.scrollTo?.(0,0);node.querySelector('h1')?.focus({preventScroll:true});
  }
  function page(title,subtitle='',id='') {const node=element('main','','practice-tool study-guide-page');node.id=id || 'study-guide-'+(title==='抄写学习'?'copy':title==='构建解题体系'?'system':'map');const backButton=element('button','← 返回','practice-back');backButton.type='button';backButton.addEventListener('click',back);const name=element('h1',title);name.tabIndex=-1;node.append(backButton,name);if(subtitle)node.append(element('p',subtitle,'study-subtitle'));return node;}
  function entry(title,subtitle,tone,graphic,action) {const node=element('button','','study-entry study-'+tone);node.type='button';const label=element('span');label.append(element('strong',title),element('small',subtitle));node.append(icon(graphic),label,icon('right'));node.addEventListener('click',action);return node;}
  function openPlanning() {
    if(stack.at(-1)?.node.id==='study-planning')return true;
    const node=page('备考学习规划','每日执行 · 阶段推进 · 长期达标','study-planning');
    function table(headers,rows){const t=element('table','','planning-table'),head=element('thead'),tr=element('tr'),body=element('tbody');headers.forEach(text=>tr.append(element('th',text)));head.append(tr);rows.forEach(row=>{const line=element('tr');row.forEach(text=>line.append(element('td',text,text==='当天不强制学习新课'?'study-gold-text':'')));body.append(line);});t.append(head,body);return t;}
    const daily=fold('01 每日学习执行原则','blue','calendar');
    daily.body.append(heading('h3','1、每日学习顺序'),flow([['Pocket 今日复习','gold'],['理科新内容学习','blue'],['语言副线学习','blue'],['保存学习断点','green']]),element('p','每天优先完成 Cognivex Pocket 的今日复习任务，再进入新内容学习。'),element('p','不固定每日复习时长，不规定每日新课数量，完成复习后，在剩余学习时间内能学多少新内容就学多少。'),heading('h3','2、每日时间安排'),table(['时间','学习安排'],[
      ['08:00—09:00','起床、早餐、洗漱'],['09:00—12:00','Pocket复习，完成后进入理科新内容学习'],['12:00—14:00','午餐、午休'],['14:00—17:00','继续复习或理科新内容学习'],['17:00—19:00','晚餐、运动、休息'],['19:00—21:00','语言副线（雅思／英语／语文）'],['21:00—22:00','弹性学习时间'],['22:00—23:30','自由时间'],['23:30—08:00','睡眠']]));
    const stats=element('div','','planning-stats');[['理科主线','6h','blue'],['语言副线','2h','gold'],['弹性学习','1h','green']].forEach(([title,time,tone])=>stats.append(card(title,time,tone)));
    const ratio=element('div','','planning-ratio');ratio.setAttribute('role','img');ratio.setAttribute('aria-label','理科主线6小时，语言副线2小时，弹性学习1小时');['blue','gold','green'].forEach(tone=>ratio.append(element('span','','planning-'+tone)));
    daily.body.append(stats,ratio,element('p','每日计划学习区间共9小时，期间根据实际状态安排短休息。'),heading('h3','3、复习与新课的动态分配'),table(['Pocket复习耗时','理科新内容学习时间'],[['1小时','5小时'],['2小时','4小时'],['3小时','3小时'],['4小时','2小时'],['5小时','1小时'],['6小时','当天不强制学习新课']]),element('p','随着复习次数增加，知识与解题能力逐渐熟练，单题复习成本有望降低，同时提高新内容的学习效率。'),heading('h3','4、英语副线安排'),card('雅思考试前','以雅思备考和英语能力积累为主。'),card('雅思考试后','切换为高考英语学习。'));
    const first=fold('02 第一阶段：集中完成理科新课','blue','book');first.body.append(element('p','按学科推进。'));[['第1组｜数学 + 英语（雅思）','集中学习数学新课，英语作为搭配科目。'],['第2组｜物理 + 语文','数学新课完成后，集中学习物理新课。'],['第3组｜化学 + 英语（雅思）','物理新课完成后，集中学习化学新课。'],['第4组｜生物 + 语文','最后集中完成生物新课。']].forEach(([title,text])=>first.body.append(card(title,text),arrow()));first.body.append(card('四门理科新课全部完成','','green'));
    const second=fold('03 第二阶段：多科穿插学习','blue','layers');second.body.append(element('p','四组搭配每天轮换，进入综合复习、刷题、补漏与能力训练。'),table(['星期','学习安排'],[['周一','第 1 组｜数学 + 英语（雅思）'],['周二','第 2 组｜物理 + 语文'],['周三','第 3 组｜化学 + 英语（雅思）'],['周四','第 4 组｜生物 + 语文'],['周五','数学 + 英语（雅思）'],['周六','物理 + 语文']]),card('周日 · 检测','检查本周学习情况、复习效果、新内容学习进度与实际能力，定期进行雅思模考，并安排适当休息。','gold'));
    const english=fold('04 雅思备考时间安排','blue','calendar'),timeline=element('ol','','planning-timeline');[['2026.12—2027.05','英语能力积累、雅思基础训练'],['2027.06','雅思模考、定位薄弱项'],['2027.07','雅思专项强化、报名考试'],['2027.08.01—08.20','雅思真题、全真模拟、精准补漏'],['2027.08.21','雅思正式考试（暂定）'],['2027.09—10','切换高考英语，必要时补考雅思'],['2027.11—2028.06','全面高考化']].forEach(([date,text])=>{const item=element('li');item.append(element('strong',date,date==='2027.08.21'?'study-gold-text':''),element('p',text));timeline.append(item);});english.body.append(timeline,element('p','雅思备考融入英语副线，不改变理科学习主线及 Pocket 复习优先机制。雅思考前可灵活使用晚间弹性学习时间进行专项强化。'));
    const core=fold('05 核心学习原则','gold','target');core.body.append(element('p','先复习，再学新；固定学习时间，不固定新课数量。','study-gold-text'),element('hr'),element('p','不为了赶新课进度而敷衍复习，不为了完成学习数量而降低掌握程度。'),element('p','通过持续复习，让已学知识与解题能力越来越熟练，逐渐降低复习成本，提高新内容的学习效率，形成长期正向循环。'),element('hr'),element('p','以实际能力达标为目标，而不是以完成学习数量为目标。','study-gold-text'));
    node.append(daily.node,first.node,second.node,english.node,core.node);present(node);return true;
  }
  const protocol=`AI 学习交流通用协议

本窗口用于我的日常学习交流。

在学习过程中，我会不断向你提出疑问、表达自己的想法、输出自己对知识和题目的理解，并通过与你反复交流，不断验证、纠正、优化自己的理解，最终真正消化正确的知识和思维方式。

我可能因为知识水平和表达能力有限，无法精准描述自己的疑问，但我希望能够自然地与你交流，不需要每次都优化提问词。

请在整个交流过程中，始终遵守以下要求。

01｜精准理解我的意图

结合上下文、我的疑问和思考过程，主动理解我真正想表达什么、想解决什么问题。

如果能够准确判断我的意图，就直接回答；如果无法确定，再向我确认。

02｜帮助我精准定位问题

当我的疑问比较模糊，或者我自己都不知道哪里没有理解时，请帮助我定位真正的认知卡点，并用简单、精准的语言表达出我的问题，让我清楚地认识到自己究竟哪里没懂。

03｜先核验，再回答

回答前，请先自行梳理和核验相关知识、逻辑、推导及结论。

如果存在不确定的地方，请主动检索可靠的专业资料，参考权威教材、官方文档及学术资料，核验后再回答。

如果仍然无法确定，请如实说明，不要编造、猜测或强行回答。

04｜客观验证我的理解

当我输出自己的理解、想法或解题思路时，请判断：

- 哪些地方理解正确？
- 哪些地方理解错误？
- 哪些地方理解得不够准确或完整？

正确的地方直接肯定，错误的地方精准纠正，不完整的地方进行必要补充。

不要盲目附和我，也不要为了找问题而找问题。

05｜在我的原有理解上进行优化

尽可能保留我已经正确理解的内容、合理的思考方式和语言表达习惯。

如果我的理解存在问题，优先通过最小、最简单的调整帮助我纠正，而不是推翻我的全部思路，重新灌输一套复杂的解释。

06｜采用最简单有效的解释方式

从我当前的认知水平出发，按照人的自然理解和思考顺序进行解释。

回答精准、准确、客观、简洁、直观、口语化、易懂。

不要跳过关键逻辑，不要过度延伸，不要越回答越复杂。

07｜尊重我的学习节奏和当前要求

每次只针对我当前提出的问题和要求进行回答。

如果我正在逐步探索一道题，请不要擅自讲完整道题；如果我正在验证某个理解，请优先验证当前理解。

不需要每次都使用固定的回答格式，也不需要反复优化我的提问词。

08｜帮助我逐渐形成独立思考能力

在必要时，引导我理解怎么想到、为什么这样想、为什么可以这样做，以及以后遇到类似问题应该如何独立思考。

通过不断交流，让我逐渐内化正确的知识、解题思想和思维方式。

最终目标

通过自然、持续、反复的学习交流，让我不断输出理解、验证理解、纠正理解、优化理解，最终真正消化正确的理解，并将其转化为能够独立回忆、灵活调用和迁移运用的能力。

始终以降低我的学习负担、提高学习效率、强化独立思考能力和考试得分能力为目标。`;

  function openPrompts(){
    const node=page('提问模板','自然交流 · 专题学习 · 独立思考','study-prompts');
    function section(tone,glyph,title,subtitle,description){
      const panel=element('section','','study-card study-'+tone);
      const heading=element('h2');
      heading.append(icon(glyph),element('span',title));
      panel.append(heading,element('small',subtitle),element('p',description),element('hr'));
      node.append(panel);
      return panel;
    }
    const general=section('gold','message','通用提问词','自然交流 · 理解迭代 · 独立思考','开启新的 AI 学习窗口时使用，之后按照自己的思考方式自然交流。');
    const title=protocol.split('\n')[0];
    const result=template(general,protocol,title,false,'复制通用提问词');
    result.fold.querySelector('summary').replaceChildren(icon('file'),element('span',title));
    const topics=section('blue','book','专题提问词','专项学习 · 深度理解 · 体系构建','根据实际学习需求，选择对应的专题提问模板。');
    const link=element('a');
    link.href='https://app.notion.com/p/432e7fc1a2c780d18309cec4f2454df7?source=copy_link';
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.append(icon('external'),element('span','打开专题提问词库'));
    topics.append(link);
    node.append(element('strong','日常自然提问，专题按需调用。'),element('small','不让提问成为额外的学习负担。'));
    const originalURL=link.href;
    present(node);
    registerEntry(link,topics,()=>stack.at(-1)?.node===node && !node.hidden && link.href===originalURL && link.target==='_blank' && link.rel==='noopener noreferrer');
  }
  function openSystem() {
    if(stack.at(-1)?.node.id==='study-guide-system')return true;
    close();const node=page('构建解题体系'),actions=element('div','','study-entries');
    actions.append(entry('构建&默写导图','平时抄写积累 · 定期默写补漏','gold','network',openMap),entry('解题能力构建','从单题突破到综合运用','blue','layers',()=>{const ability=global.PocketSummaryCards.open({ability:true});present(ability);}));node.append(actions);present(node);return true;
  }
  const lightSources = new WeakMap();
  function restoreLight(node) {
    const record=lightSources.get(node);if(!record)return;
    lightSources.delete(node);record.button?.removeEventListener('click',record.onBack,true);record.section.hidden=true;
    if(record.parent.isConnected)record.parent.insertBefore(record.section,record.next?.parentNode===record.parent?record.next:null);
  }
  function openLight() {
    if(stack.at(-1)?.node.id!=='knowledge-video-hub')return false;
    const section=document.getElementById('training-active-recall');
    if(!section?.isConnected || !section.hidden)return false;
    const node=element('main','','practice-tool study-guide-page');node.id='study-guide-light';
    const button=section.querySelector('#active-recall-back');
    const onBack=event=>{if(stack.at(-1)?.node!==node)return;event.stopImmediatePropagation();back();};
    lightSources.set(node,{section,parent:section.parentElement,next:section.nextSibling,button,onBack});
    button.addEventListener('click',onBack,true);node.append(section);section.hidden=false;present(node);return true;
  }
  function openReviewTemplate(){
    if(!reviewContext())return false;
    const section=document.getElementById('training-recall-template');if(!section?.isConnected || !section.hidden)return false;
    const node=page('AI 提问模板','','study-review-recall-template');
    lightSources.set(node,{section,parent:section.parentElement,next:section.nextSibling});node.append(section);section.hidden=false;present(node);return true;
  }
  function openVideo(fromReview=false) {
    if(stack.at(-1)?.node.id==='knowledge-video-hub')return true;
    if(!fromReview)close();const node=page('视频学习','','knowledge-video-hub'),actions=element('div','','study-entries');
    const guidance=card('陌生领域 · 前置学习','对于暂时没有备考感觉的学科，先通过视频轻学习，了解这个学科学什么、怎么学，逐渐建立学科感觉后，再进入正式学习。','gold','compass');
    guidance.classList.add('study-prelearning');const light=element('button','前往视频轻学习','study-light-button');light.type='button';light.append(icon('right'));light.addEventListener('click',openLight);guidance.append(light);
    node.append(guidance,element('div','正式学习','study-formal-divider'));
    actions.append(entry('知识点学习','自主复述 · 理解记忆 · 做题检测','blue','book',()=>present(global.PocketKnowledgeGuides.createVideo())),entry('做题学习','自主探索 · 模仿对标 · 独立内化','gold','target',()=>global.PocketVideoModes.openFromHub()));node.append(actions);present(node);return true;
  }
  function openCopy() {
    if(stack.at(-1)?.node.id==='study-guide-copy')return true;
    close();const node=page('抄写学习','利用零碎时间 · 低负担学习 · 持续积累'),content=fold('抄写内容','blue','pen','知识点 · 公式 · 答案 · 导图');
    [['01 抄写知识点','抄写资源库及教材中的知识点，熟悉知识内容及表达。','book'],['02 抄写公式推导','按照完整的推导过程进行抄写，熟悉公式产生的思考逻辑。','sigma'],['03 抄写讲义答案','抄写讲义中的标准答案，模仿解题思路、方法及规范表达。','file'],['04 抄写积累解题体系导图','将知识点、公式推导及有价值的做题心得，持续抄写补充到对应的导图位置。','network']].forEach(([title,text,graphic],index)=>content.body.append(card(title,text,index===3?'gold':'blue',graphic)));
    const question=fold('抄写中遇到不懂的地方','blue','question','精准提问 · 局部疑问速解');question.body.append(element('p','截图，按照专属提问模板向 AI 提问，理解当前疑问后继续抄写。'),flow([['抄写中遇到疑问','red'],['向 AI 精准提问','blue'],['理解当前疑问','green'],['继续抄写','gold']]),card('只解决当前疑问，不进行深度拓展。','','gold'));template(question.body,copyPrompt,'抄写学习 · 局部疑问速解');question.body.append(preciseFollowUp());
    const principles=fold('抄写原则','gray','book','边抄写 · 边理解 · 边熟悉'),diagram=graphic(360,58,'边抄写 → 边理解 → 边熟悉');['边抄写','边理解','边熟悉'].forEach((text,index)=>{svgNode(diagram,text,index*125,8,100);if(index<2)line(diagram,`M${index*125+104} 26h16m-5-4 5 4-5 4`,'gray');});principles.body.append(diagram,element('p','不强制完成固定数量，随时开始，随时结束。后续通过独立回忆及重做验证学习效果。'));
    const requirements=card('抄写要求','','gray','target');requirements.classList.add('study-requirements');const low=card('最低要求','','blue','check'),high=card('最高要求','','gold','trophy');low.append(element('p','解决了问题，有收获就行。','study-bold'));high.append(element('p','能独立默写所抄写的内容。','study-bold'));requirements.append(low,arrow('逐渐内化'),high,element('p','不强制每次达到最高要求，根据实际时间及学习情况自主决定。','study-secondary'));node.append(content.node,question.node,principles.node,requirements);present(node);return true;
  }
  function openMap() {
    if(stack.at(-1)?.node.id==='study-guide-map')return true;
    const node=page('解题体系导图','平时抄写积累 · 定期默写补漏');node.append(element('h2','解题体系导图构建规范','study-gold-text'),element('p','持续积累 · 主动回忆 · 结构优化','study-secondary'));
    const format=fold('01 导图格式参考','blue','network');format.body.append(card('平时持续积累','在日常学习及刷题过程中，不断补充、完善同一份解题体系导图。'),tree('解题体系导图',[],['骨干：资源库目录','内容：资源库及教材知识点','题目：持续积累的做题心得']),heading('h3','一、骨干 · 资源库目录'),element('p','抄下资源库目录，作为整份导图的基础骨架。'),heading('h3','二、内容 · 资源库和教材的知识点'));
    const formatNote=card('统一记录格式'),qa=element('p','','study-qa-format');qa.append(element('strong','问题','study-blue-text'),document.createTextNode(' ＋ '),element('strong','答案','study-gold-text'));formatNote.append(qa);format.body.append(formatNote,element('p','主要记录：'));['① 公式推导','② 该知识点重点解决什么问题','③ 知识点重点难点'].forEach(text=>format.body.append(card(text,'','dark')));
    format.body.append(heading('h3','三、题目 · 做题心得'),element('p','平时刷完一定量的题目，将总结的做题心得抄写、补充到导图的对应位置。'),card('重点心得 · 题目溯源','有一些重点心得可以标注题目来源，方便后续查找原题。','gold','bookmark'),heading('h3','实际导图格式示例'),element('p','以数学中的等差数列为例','study-secondary'),tree('数列',['等差数列','通项公式'],['公式推导','解决的问题','重点难点','做题心得']));
    [['Q：通项公式如何推导？','A：利用相邻两项的差恒为 d，逐项累加，得到通项公式。','aₙ = a₁ + (n−1)d'],['Q：重点解决什么问题？','A：建立数列项与项数的关系，根据已知条件求任意一项。'],['Q：重点难点是什么？','A：公差的累加次数为 n−1，而不是 n。']].forEach(([title,text,formula])=>{const item=card(title,text);if(formula)item.append(element('p',formula,'study-formula'));format.body.append(item);});const insight=card('做题心得 · 持续积累','已知任意两项，优先考虑两式相减，直接求公差，减少计算量。','gold');insight.append(element('p','来源：对应讲义及原题号（选填）','study-secondary'));format.body.append(insight);
    const recall=fold('02 定期回忆与内化','gold','brain'),local=fold('A 局部回忆 · 写答案','blue','layers');local.body.append(element('p','利用自由笔记的贴纸功能遮住导图中的答案，保留对应的问题，自己尝试写出答案。'),heading('h3','贴纸遮挡示意'));
    [['问题：公式是如何推导出来的？','答案：根据相邻两项的差恒为 d，逐项累加。'],['问题：该知识点重点解决什么问题？','答案：建立数列项与项数之间的关系。'],['问题：该知识点的重点难点是什么？','答案：公差的累加次数为 n−1，而不是 n。']].forEach(([question,answer])=>{const example=card(question),mask=element('div','','study-sticker');mask.append(element('span',answer,'study-covered-answer'),icon('eye'));example.append(mask);local.body.append(example);});local.body.append(card('达标标准','看到问题，能够独立、完整、正确地写出答案。','green','check'));
    const whole=fold('B 体系回忆 · 完整默写','gold','network');whole.body.append(element('p','不借助任何提示，从头到尾独立默写整份导图。'),card('独立默写完整导图'),arrow());const failure=card('① 默写失败 · 定位断点','','red');['自己能够默写到哪里？','哪些地方默写不出来？','哪些地方被遗漏了？'].forEach(text=>failure.append(element('p',text)));const analyze=card('② 提问 AI · 分析原因','将导图及默写失败、遗漏的地方发给 AI，按照提问模板进行分析。');analyze.append(element('hr'));['为什么这个地方默写不出来？','为什么会遗漏这个地方？','应该如何优化导图，使其更符合人的自然理解及回忆逻辑？'].forEach(text=>analyze.append(element('p',text)));
    const practice=card('③ 局部补强 · 独立默写','理解默写失败的原因，按需优化导图，再针对默写失败及遗漏的地方进行抄写与独立默写。'),loop=graphic(340,100,'局部抄写 → 局部独立默写；默写失败返回局部补强');svgNode(loop,'局部抄写',0,4,130);svgNode(loop,'局部独立默写',200,4,140,'gold');line(loop,'M136 22h56m-6-5 6 5-6 5','gold');line(loop,'M270 44v32H65V44m-5 6 5-6 5 6','red');practice.append(loop,element('p','默写失败则返回局部补强。','study-red-text'),element('p','必要时继续向 AI 提问。'),card('局部独立默写成功','','green','check'));
    const retry=card('④ 再次完整默写','局部默写成功后，再从头到尾无提示地独立默写整份导图。','gold'),branch=graphic(340,40,'完整默写结果分支');line(branch,'M170 0v15H80v20m90-20h90v20','gray');const branches=element('div','','study-columns');branches.append(card('仍有遗漏','循环第①—④步','red','refresh'),card('完整默写成功','结束本轮补强','green','check'));retry.append(branch,branches);whole.body.append(failure,arrow(),analyze,arrow(),practice,arrow('',true),retry,element('hr'),card('最终达标标准','定期回忆时，无任何提示，第一次就能够独立、完整、正确地默写整份导图。','green','target'));recall.body.append(local.node,whole.node);
    const ai=fold('03 AI 辅助 · 导图结构优化','blue','sparkles');ai.body.append(card('默写失败或遗漏','','red'),arrow(),card('将导图及实际默写情况交给 AI','分析为什么在这个位置出现问题。'),arrow());const causes=element('div','','study-columns');[['自身能力问题',['理解不足','记忆不熟','知识联系不清晰'],'针对性补强','blue'],['导图结构问题',['分类不合理','逻辑断裂','回忆线索不足'],'优化导图结构','gold']].forEach(([title,lines,result,tone])=>{const item=card(title,'','dark');lines.forEach(text=>item.append(element('p',text)));item.append(element('hr'),element('strong',result,'study-'+tone+'-text'));causes.append(item);});ai.body.append(causes,element('p','以上为可能原因，不表示两类原因互斥，也不自动判断实际原因。','study-secondary'),arrow(),card('局部独立默写','验证补强及优化效果','gold'),arrow('',true),card('局部默写成功后','再次完整默写导图','green'),element('hr'));template(ai.body,mapPrompt,'导图默写断点分析与结构优化');ai.body.append(preciseFollowUp());
    const lifelong=card('长期循环内化','','gray');lifelong.firstElementChild.classList.add('study-gold-text');const lifelongDiagram=graphic(300,270,'持续积累导图 → 定期独立回忆 → 定位断点 · 补强与优化 → 独立回忆验证 → 返回持续积累导图');[['持续积累导图','blue'],['定期独立回忆','blue'],['定位断点 · 补强与优化','red'],['独立回忆验证','gold']].forEach(([text,tone],index)=>{svgNode(lifelongDiagram,text,30,index*58,250,tone);if(index<3)line(lifelongDiagram,`M155 ${index*58+39}v15m-4-5 4 5 4-5`,'gray');});line(lifelongDiagram,'M155 214v20H8V18h18m-5-4 5 4-5 4','gold');const loopLabel=document.createElementNS(lifelongDiagram.namespaceURI,'text');loopLabel.setAttribute('x','50');loopLabel.setAttribute('y','258');loopLabel.textContent='返回持续积累导图';lifelongDiagram.append(loopLabel);lifelong.append(lifelongDiagram,element('p','伴随日常学习持续积累、回忆、补强及优化，将纸面上的解题体系逐渐内化到脑海中。'));node.append(format.node,recall.node,ai.node,lifelong);present(node);return true;
  }
  const aiQuestionPrompt='请沿着我目前的思路，引导我独立完成这道题。\n\n每次只解决我当前卡住的一步，讲清楚为什么这样做、怎么想到的，然后停下来，让我自己动手继续做，等待我反馈后再继续。\n\n如果我再次卡住，就继续解决下一处卡点。\n\n如果我的思路能够推进，优先保留我的思路；如果存在错误，就进行最小程度的修正。\n\n不要提前展示后续步骤或完整答案，也不要替我完成本来能够独立完成的思考。\n\n每次讲解前先自行核验，确保准确、简单、易懂。';
  const aiKnowledgePrompt='请从我目前的理解出发，引导我独立完成当前知识点的理解或公式推导。\n\n每次只解决我当前卡住的一步，讲清楚为什么这样做、怎么想到的，然后停下来，让我自己继续理解、思考或推导，等待我反馈后再继续。\n\n如果我再次卡住，就继续解决下一处卡点。\n\n如果我的思路能够推进，优先保留我的思路；如果存在错误，就进行最小程度的修正。\n\n不要提前展示后续步骤或完整推导，也不要替我完成本来能够独立完成的思考。\n\n每次讲解前先自行核验，确保准确、简单、易懂。';
  const learningPrompts = {
    "a": "参考我发给你的知识点或题目。\n\n为了达到顶尖高手应该有的能力，假设我目前是小白，模仿我采用费曼教学法，去内化这个内容。\n\n如果最终我是内化成功的，我应该输出的一段费曼台词是什么？\n\n最终用一句话口语化总结理解。",
    "b": "请以原有的费曼教学段落为基础，结合我新提出的问题、解决问题的过程以及我的理解心得，将这些内容自然融入原来的费曼教学段落。\n\n保留此前已经理解的有效内容，不遗漏之前解决的问题，返回完整版本，供我再次进行空白复述教学。\n\n最终用一句话口语化总结理解。",
    "c": "请将我的 B 版理解压缩成几句话或一小段适合手写的思考过程。\n\n保留关键的理解逻辑、思考过程、突破口以及我自己的理解心得，不要因为压缩文字而省略关键的思维步骤。\n\n如果我在手写过程中提出新的问题，请结合新问题、解决过程及我的理解心得，在 B 版理解的基础上进一步补强，再重新压缩，返回完整的 C 版手写思考过程。\n\n最终用一句话口语化总结理解。",
    "stage": "参考我的学习目标、当前基础、现有资料及整体备考时间段，从达到满分所需的能力反推不同学习阶段。\n\n请根据达到满分的过程所需能力，将整个时间段划分为不同的阶段。\n\n每个阶段的能力标准必须具体、口语化、可检验，不要抽象。\n\n明确到这个阶段结束时，我面对知识点、常见题、陌生题或考试应该能做到什么。\n\n不要制定每日强制任务，只提供阶段性的能力参考标准，让我对自己的学习方向和阶段水平心里有数。"
};
  const bArchivePrompt='请根据我们本次完整的沟通过程，按照以下格式整理我的 B 版理解存档，使我可以直接将完整内容复制到 OneNote。\n\n---\n\n**【B 版的一句话口语化总结】**\n\n用一句简单、口语化的话总结我真正理解的核心内容，作为标题。\n\n**B：我第一次成功复述的理解**\n\n保留我第一次能够完整独立复述的费曼教学段落，整合此前已经确认理解的内容、关键思考过程、疑问及解决过程，不遗漏有效理解，不擅自加入尚未掌握的内容。\n\n如果尚未确认成功复述，请先向我确认。\n\n---\n\n**理解复现提示词**\n\n根据我们的沟通过程，生成一个可以直接复制到新聊天窗口使用的完整提示词。\n\n包含必要的题目或知识背景、最初的疑问、关键理解突破口、思考过程、理解心得，以及真正帮助我理解的例子、类比、图示、动态进度条和交互演示（如有）。\n\n明确描述图示的内容、变化过程及呈现方式，让新的 AI 尽可能复现我当初学会的过程，不依赖原聊天记录。\n\n---\n\n整体排版清晰、美观、直观，合理使用标题、重点加粗、分隔线、箭头流程及必要的图示。不要为了美观增加无关内容。\n\n只返回完整的 B 版存档内容，方便我一次性复制到 OneNote。';
  function preciseFollowUp(){
    const tip=card('AI 精准追问','AI 回答的哪一步不懂，可以直接选中对应原文，然后点击「询问 ChatGPT」，继续针对性提问，直到真正理解。','blue','messages');
    tip.classList.add('precise-follow-up');
    const steps=element('div','','follow-up-steps');
    steps.append(element('span','选中不懂的原文'),arrow(),element('strong','询问 ChatGPT'),arrow(),element('strong','循环提问，直到真正理解','study-gold-text'));
    tip.append(steps,
      element('small','具体操作菜单以 ChatGPT 客户端实际支持的功能为准。如果没有「询问 ChatGPT」菜单，可以复制对应原文后继续提问。','study-secondary'));
    return tip;
  }
  function guideCopy(host,key,label,current){
    const result=template(host,learningPrompts[key],'',label);
    result.template.classList.add('ai-step-copy');
    result.template.dataset.guidePrompt=key;
    if(current)templates.get(result.template).current=current;
  }
  function instructions(host,steps,position){
    const list=element('ol','','guide-instructions');
    steps.forEach((step,index)=>{
      const row=element('li',step);
      if(index===position)row.append(preciseFollowUp());
      list.append(row);
    });
    host.append(list);
  }
  const generateBPrompt=`我现在已经能够不看原文，完整、流畅地独立复述这个内容，且经过你的核验，理解正确。

请根据我们此前完整的聊天记录，以我第一次成功独立复述的内容为基础，整合已经解决的问题、解决过程、关键思考逻辑、理解突破口及我的理解心得，整理成完整的 B 版费曼教学段落。

保留此前已经理解的有效内容，不遗漏关键思考步骤，不擅自加入我尚未掌握的内容。

最终用一句话口语化总结理解。`;
  const compressBPrompt=`请以我的 B 版理解为基础，结合此后聊天中已经解决的新问题、解决过程及理解心得，将完整理解压缩成几句话或一小段适合手写的思考过程。

保留关键理解逻辑、思考过程、突破口及我自己的理解心得，不要因为压缩文字而省略关键思维步骤。

如果我在手写过程中提出新的问题，请结合最新聊天记录及互动过程，融入新增理解，重新压缩并返回完整的手写思考过程。

最终用一句话口语化总结理解。`;
  const questionArchivePrompt=`我已经完成了 C 版融合式手写思考过程，但其中部分重要原理及理解细节难以通过简短的手写笔记完整记录。

请根据截至目前的全部聊天记录、独立复述、独立重做及手写过程中的互动，整理完整的 D 版理解存档，使我可以直接复制到 OneNote。

---

**【D 版的一句话口语化总结】**

用一句简单、口语化的话总结我真正理解的核心内容，作为标题。

**D：我完整学会的过程**

整合从最初的疑问到 C 版完成为止的所有有效理解、已经解决的问题、关键思考过程、理解突破口及我的理解心得。

重点保留手写笔记无法完整承载的重要原理、推导过程及理解细节，同时保留此前已经理解的有效内容，不遗漏后续补强的理解，不擅自加入尚未掌握的内容。

---

**理解复现提示词**

根据我们的完整沟通过程，生成一个可以直接复制到新聊天窗口使用的完整提示词。

包含必要的题目或知识背景、最初的疑问、关键理解突破口、思考过程、理解心得，以及真正帮助我理解的例子、类比、图示、动态进度条和交互演示（如有）。

同时保留独立重做及手写过程中暴露的问题、解决过程和新增理解。

明确描述图示的内容、变化过程及呈现方式，让新的 AI 尽可能复现我当初学会的过程，不依赖原聊天记录。

---

整体排版清晰、美观、直观，合理使用标题、重点加粗、分隔线、箭头流程及必要的图示。不要为了美观增加无关内容。

只返回完整的 D 版存档内容，方便我一次性复制到 OneNote。`;
  const knowledgeArchivePrompt=questionArchivePrompt.replaceAll('独立重做','独立讲解及做题检测');
  function archiveDecision(){
    const svg=graphic(248,178,'C 版是否有较多难以完整记录的重要理解细节？否 → 仅保留 C 版；是 → 生成 D 版');
    svg.classList.add('sr-archive-decision');
    function label(x,y,value){
      const node=document.createElementNS(svg.namespaceURI,'text');
      node.setAttribute('x',x);node.setAttribute('y',y);node.setAttribute('text-anchor','middle');
      node.textContent=value;svg.append(node);
    }
    line(svg,'M124 2 246 56 124 110 2 56Z','gold');
    label(124,42,'C 版是否有较多');
    label(124,61,'难以完整记录的');
    label(124,80,'重要理解细节？');
    line(svg,'M124 110v9H60v17m-5-5 5 5 5-5M124 119h64v17m-5-5 5 5 5-5','gray');
    label(42,135,'否');label(206,135,'是');
    svgNode(svg,'仅保留 C 版',3,140,114,'green');
    svgNode(svg,'生成 D 版',131,140,114,'gold');
    return svg;
  }
  function redoDiagram(){
    const svg=graphic(320,326,'独立重做，能做对则达标，不能则继续提问，理解后返回独立重做');
    svg.classList.add('sr-redo');

    svgNode(svg,'不看答案，独立重做',65,4,190,'blue');
    line(svg,'M160 42v20m-5-5 5 5 5-5','gray');
    svgNode(svg,'判断：能做对？',65,66,190,'gold');
    line(svg,'M160 104v14H76v26m-5-5 5 5 5-5M160 118h76v26m-5-5 5 5 5-5','gray');
    svgNode(svg,'能够完整独立做对',2,148,148,'green');
    svgNode(svg,'发现仍然不会的地方',162,148,148,'red');
    line(svg,'M236 186v21m-5-5 5 5 5-5M196 249v21m-5-5 5 5 5-5','gray');
    svgNode(svg,'继续循环提问 ChatGPT',84,211,224,'blue');
    svgNode(svg,'理解后，返回独立重做',84,274,224,'blue');
    line(svg,'M82 292H16V22h45m-5-5 5 5-5 5','gray');
    for(const [x,label] of [[76,'能'],[236,'不能']]){
      const t=document.createElementNS(svg.namespaceURI,'text');
      t.setAttribute('x',x-8);t.setAttribute('y',136);t.setAttribute('text-anchor','end');t.textContent=label;svg.append(t);
    }
    return svg;
  }
  function segmentReview(teaching,reflection,localPrompt,icon,knowledge=null,assessment=null){
    const essay=knowledge?.essay || '请完整回顾我们关于这道题的真实交流记录，结合我的疑问、想法、解题过程、遇到的卡点及最终的理解，模仿我的思考方式和语言表达习惯，以第一人称整理适合手写的解题思考过程及理解心得。\n\n根据实际沟通过程选择有价值的内容，不要求固定结构、固定篇幅或逐项回答。还原我如何观察题目、寻找切入点、尝试做题，在哪里卡住、为什么卡住、如何解决卡点并找到关键突破口。保留重要推导和认知变化，省略重复交流及无关内容。\n\n如有不同做法，区分我自主想到的内容、老师提供的做法和 AI 引导后理解的内容。结合题目特征分析思维差距、补强方向、做法选择及迁移价值，说明以后遇到类似陌生题目时如何想到第一步。客观比较，不默认老师的做法更好，不把推测当成事实。\n\n不编造我没有经历过的思考过程。请先自行梳理并核验，语言自然、准确、易懂，像我自己理解题目后写下的思考笔记。\n\n最终用一句话口语化总结理解。';
    const e=element,hr=()=>e('hr'),p=t=>e('p',t),h=(t,c='')=>e('h4',t,c);
    function box(host,tone,...items){
      const node=e('section','','sr-box '+tone);
      node.append(...items);host.append(node);return node;
    }
    function panel(host,title,subtitle,tone,key){
      const node=e('details','','sr-box '+tone),summary=e('summary');
      summary.append(e('strong',title),e('small',subtitle));node.append(summary);host.append(node);if(knowledge && key)node.dataset.knowledgeFold=key;return node;
    }
    function copy(host,text,label='复制提问模板'){template(host,text,'',label);}
    const down=()=>{const row=e('div','','sr-down');row.append(icon('down'));return row;};
    function ask(host){
      box(host,'sr-flow',h('选中不懂的原文','risk'),down(),h('询问 ChatGPT'),down(),h('循环提问，直到理解','key'),e('small','无对应菜单时，直接复制原文提问。'));
    }
    function loop(host,title){const row=e('div',title,'sr-loop');row.prepend(icon('refresh'));host.append(row);}
    function standard(host,title,lines){
      const node=box(host,'pass',h(title));
      for(const text of lines){const row=p(text);row.prepend(icon(knowledge?'tick':'check'));node.append(row);}
      return node;
    }
    const part=knowledge?panel(teaching,'费曼教学 · 理解内化（按需）','A：初版 → B：我第一次成功复述的理解','blue','retelling')
      :panel(teaching,'一、能自己讲懂','费曼教学 · 理解内化（按需）','blue');
    part.append(p(knowledge?'已经能独立讲解并正确完成检测题时，可跳过此项。':'难以独立讲解或重做时按需使用。能完整独立复述后，仍需独立重做。'));
    const initial=panel(part,'01 A：初版',knowledge?'AI 辅助 · 模仿学习':'','','initial');
    copy(box(initial,'',h('AI 辅助'),p(knowledge?'将知识点发给 AI，获取初版费曼教学段落。':'将知识点或题目及答案发给 AI，获取初版费曼教学段落。')),learningPrompts.a);
    initial.append(p('A 版仅用于模仿学习，无需存档。'));
    const build=knowledge?panel(part,'02 B：我第一次成功复述的理解','独立复述 · 循环理解补强','blue','build'):panel(part,'02 B：理解构建','','blue');
    const teach=box(build,'blue',h('我的操作'),h('① 多遍朗读 A 版'),p('模仿 AI 的理解方式与教学过程。'),h('② 独立复述教学'),p('回到空白处，打开 ChatGPT 的语音转文字功能，把自己当成老师，用自己的话独立教学。'),h('③ 卡住即提问','risk'),p('立即停止，直接说出自己卡在哪里，与 AI 循环沟通。'));
    ask(teach);
    build.append(p('录音回放及对比 A 版段落（选做）。'));
    copy(box(build,'',h('AI 辅助 · 理解补强'),p('将新问题、解决过程及理解心得融入原有费曼教学段落。')),learningPrompts.b,'复制理解补强模板');
    build.append(e('div','回到空白处，重新独立教学','center'),e('div','循环上述过程','center'),down());
    if(knowledge)build.append(p('不看原文，用自己的话完整讲清楚，而不是背诵 AI 的文字。'),p('用一句话口语化总结作为标题。'));
    const firstSuccess=box(build,'pass',h('第一次成功独立复述'),p('1、不看原文，完整、流畅地独立复述。'),p('2、复述过程中没有理解性卡顿。'),p('3、经过 AI 核验，理解正确，无实质性错误及遗漏。'));
    firstSuccess.append(e('small','将自己的复述内容发给 AI 进行核验。'));
    build.append(down());
    const confirmed=box(build,'gold',h('B 版确定'),p('根据此前完整的聊天记录及第一次成功独立复述的内容，让 AI 整理出完整 B 版。'));
    copy(confirmed,generateBPrompt,'复制 B 版生成模板');
    confirmed.append(e('small','B 版用于后续压缩与手写，无需存档。','sr-version-note'));
    if(!knowledge){
      teaching.append(down());
      const redo=panel(teaching,'二、能独立重做','独立重做 · 定位卡点 · 循环补强','blue');
      redo.append(h('我的操作'),redoDiagram(),h('循环上述过程，直到能够完整独立做对。','center'),
        p('重做过程中仍然存在问题，就继续与 ChatGPT 循环沟通，直到自己能够独立重做出来。'),
        h('重做过程中产生的新理解，在后续压缩手写时一并融入。','key'));
      standard(teaching,'达标标准',['能独立讲清楚解题思路','能独立完成解题过程']);
    }
    function writingPanel(parent,key,title,tone,...children){
      const section=panel(parent,title,'',tone,key);
      section.append(...children);
      return section;
    }
    const imitate=panel(reflection,'模仿式手写','AI 辅助 · 理解深化 · 自主修改','gold','imitation');
    const ai=writingPanel(imitate,'generate','01 AI 生成手写内容','',p('根据实际情况选择一个模板'),h('已有 B 版理解'),p('压缩 B 版，并融入此后产生的新理解。'));
    const compress=host=>copy(host,compressBPrompt,'复制 B 版压缩模板');
    compress(ai);ai.append(hr(),h('没有 B 版理解'));copy(ai,essay,knowledge?'复制知识点思考过程模板':'复制解题思考过程模板');
    const write=writingPanel(imitate,'imitate-actions','02 我的操作','blue',h('边手写 · 边理解 · 边修改 · 边融入','center key'),h('① 思考式手写，拒绝机械抄写'));
    const thinking=box(write,'gold sr-thinking',h('每手写一句，主动思考'));
    const directions=[
      ['换句话说','blue','01 语言重构','能否用自己的话更简单地表达原意？'],
      ['追问为什么','gold','02 逻辑追问','联系前文，为什么能推出这一步？为什么会想到这一步？'],
      ['加入自己的理解','green','03 自主融合','有没有新的理解、发现或更好的解释可以融入？'],
      ['发现新问题','red','04 疑问探索','有没有产生新的疑问或值得进一步探究的问题？']
    ];
    const chain=graphic(300,108,directions.map(item=>item[0]).join(' → '));
    chain.classList.add('sr-thought-chain');
    const guide=panel(thinking,'四个思考方向','','','directions');
    directions.forEach(([label,tone,title,body],index)=>{
      svgNode(chain,label,[2,170,170,2][index],index<2?2:70,128,tone);
      if(index)guide.append(hr());
      guide.append(h(title,'thought-'+tone),p(body));
    });
    line(chain,'M133 20h34m-6-5 6 5-6 5M234 41v26m-5-5 5 5 5-5M167 88h-34m6-5-6 5 6 5','gray');
    thinking.insertBefore(chain,guide);
    write.append(down(),h('② 遇到不懂，立即停止','risk'));
    ask(write);write.append(down(),h('③ 用自己理解后的解释替换原句，融入自己的思考与心得，继续手写'));
    const help=panel(imitate,'AI 辅助（按需）','局部理解 · 原句替换 · 重新压缩','','help');
    help.append(h('局部理解与原句替换'),p('针对手写过程中不理解的内容。'));copy(help,localPrompt);
    help.append(hr(),h('理解补强与重新压缩'),p('融入新增理解，重新压缩后继续手写。'));compress(help);
    loop(write,'循环理解与手写');
    box(imitate,'pass',h('03 最终达标 · C 版形成'),p('在 AI 压缩后的 B 版理解基础上，边理解、边手写、边融入自己的思考与心得，最终形成每一句话都能真正理解的 C 版（融合式手写思考过程）。'));
    imitate.append(down());
    const storage=panel(imitate,'D 版 · OneNote 存档（按需）','保留 C 版无法完整承载的重要理解细节','gold','storage');
    box(storage,'gold',h('存档原则'),p('C 版无法完整承载的重要原理及理解细节较多时，才生成 D 版并存档至 OneNote。'),archiveDecision());
    const archive=box(storage,'',p(knowledge?'x资料x知识点口头复述学会过程':'x资料x题口头复述学会过程'),hr(),h('【D 版的一句话口语化总结】','key'),h('D：我完整学会的过程','blue-text'),p('整合从最初理解到 C 版完成为止的全部有效理解、思考过程及心得。'),hr(),h('理解复现提示词'),p('关键理解 · 思考过程 · 可视化图示'),p('保存帮助自己真正理解的关键内容、图示及动态演示的复现方式。'),h('下次复习时，重新唤起当初的理解过程。','key'),hr());
    copy(archive,knowledge?knowledgeArchivePrompt:questionArchivePrompt,'复制 D 版完整存档模板');
    archive.append(e('div','发送给 AI，整理完整 D 版内容','center'),down(),h('直接复制至 OneNote','center key'));
    if(!knowledge)archive.append(hr(),p('同时存档题目截图，并在答案讲义上标注：'),p('「学会的过程已存档于 OneNote，复习时可查看。」'));
    archive.append(e('p','仅按需存档 D 版，不保存中间版本，不覆盖原始存档。','sr-version-note'));
    const independent=panel(reflection,'独立手写','自主思考 · 独立输出','blue','independent');
    const self=panel(independent,'我的操作','','blue','independent-actions');
    self.classList.add('sr-independent-actions');
    writingPanel(self,'write-start','① 独立手写思考过程','blue',p(knowledge?'掌握知识点后，自主手写有价值的理解过程及学习心得。':'能够独立重做后，自主手写有价值的解题思考过程及理解心得。'));
    self.append(down());
    const stuck=writingPanel(self,'write-stuck','② 卡住即提问','risk',p(knowledge?'将已经手写的思考过程及卡点发给 AI，针对当前疑问提问。':'将已写的思考过程截图发给 AI，针对卡点提问。'));
    if(knowledge)copy(box(stuck,'',h('独立手写 · 卡点补强')),knowledge.independent);
    ask(stuck);
    self.append(down());
    const feedback=writingPanel(self,'write-feedback','③ 反馈给 AI 优化','sr-feedback',p('理解后，自己继续写。'));
    loop(feedback,'循环补强与手写');
    feedback.append(down(),p('将手写思考过程交给 AI 核验与优化。'),e('p','理解后，用红笔补充心得、修正错误。','risk'));
    box(independent,'pass',h('最终达标'),p(knowledge?'能够独立、清楚地写出有价值的知识点思考过程。':'能够独立、清楚地写出有价值的思考过程。'));
    const stages=['模仿式手写','融合自主思考','完全独立手写'];
    const progression=graphic(300,40,stages.join(' → '));
    progression.classList.add('sr-progression');
    stages.forEach((label,index)=>{
      const x=2+104*index;
      svgNode(progression,label,x,2,88,['gold','blue','green'][index]);
      if(index<2)line(progression,`M${x+90} 20h12m-5-5 5 5-5 5`,'gray');
    });
    const aim=h('能力进阶目标');aim.prepend(knowledge?icon('target'):icon('trend'));
    box(reflection,'gold sr-aim',aim,progression,e('p','通过反复模仿与练习，逐渐脱离 AI，最终能够从零开始，独立写出高质量的'+(knowledge?'知识点':'解题')+'思考过程。','key'));
    if(knowledge){
      const focus=panel(reflection,'拓展区（按需）','知识理解深化 · 长期迭代','knowledge-extension','deep');
      focus.append(h('知识理解深化','key'),p('按需思考，无需逐项回答，不限格式及篇幅。'));
      const directions=[
        ['01 知识本质','它是什么？怎么用自己的话解释？'],
        ['02 产生原因','为什么需要它？为了解决什么问题？'],
        ['03 理解突破','哪里不懂？为什么？怎么弄懂的？','risk'],
        ['04 知识联系','与哪些旧知识有关？能否用旧知识解释或推导？'],
        ['05 记忆与运用','怎么理解性记忆？什么时候想到用它？'],
        ['06 一句话心得','用一句话留下最有价值的收获。','key']
      ];
      for(const [title,body,tone='blue-text'] of directions){
        focus.append(hr(),h(title,tone),p(body));
        if(tone==='risk')box(focus,'sr-flow',p('原有理解'),down(),h('定位并补足理解漏洞','risk'),down(),h('理解突破口','key'));
      }
      focus.append(hr(),h('长期迭代','blue-text'),p('复习时持续修改、补充及优化原有手写笔记。'),h('按需更新，非必要不完整重写。','key'));
      return;
    }
    box(assessment,'pass',h('达标标准'),p('1、能独立讲解题目重难点'),p('2、能熟练重做题目'),p('3、能独自写出高质量的解题思考过程'));
    const extra=panel(assessment.parentElement,'拓展区（按需）','解题思维深化 · 纸质题目电子化','sr-extra');
    const deep=panel(extra,'解题思维深化（按需）','题目迁移 · 思维差距 · 思维补强 · 做法选择 · 一句话心得','deep');
    deep.append(p('根据实际收获选择思考方向，无需逐项回答，不限制篇幅及格式。'),hr(),h('01 题目迁移'),p('这道题能帮助我解决以后遇到的什么问题？'),hr(),h('02 卡点与思维差距','risk'),p('我为什么想不到？老师为什么能想到？我是怎么弄懂的？'),e('small','知识掌握 · 题目观察 · 知识调用 · 思维方式 · 解题经验'),hr(),h('03 思维补强'));
    box(deep,'sr-flow',p('我原来的想法'),down(),h('定位并补足思维漏洞','risk'),down(),h('老师的想法'));
    deep.append(h('以后遇到类似的陌生题，我应该怎么观察、怎么想到第一步？','key'),hr(),h('04 做法选择'),p('如果有多种做法，哪种更适合我在考场上使用？为什么？'),e('small','思考成本 · 计算量 · 解题速度 · 出错概率 · 实际掌握程度'),hr(),h('05 一句话心得','key'),h('用一句口语化的话，留下能够迁移到其他题目的经验。','key'));
    return extra;
  }
  function retelling(question=false){
    const part=fold('复述理解（按需）','blue','messages','A：初版 → B：我第一次成功复述的理解');
    const body=part.body;
    const current=question?host=>part.node.parentElement===question && host===body && body.parentElement===part.node &&
      part.node.closest('#video-learning-system')===document.getElementById('video-learning-system') && part.node.open:undefined;
    body.append(element('p',question?'难以独立讲解或重做时按需使用。能完整复述 B 版后，仍需独立重做。':'已经能独立讲解并正确完成检测题时，可跳过此项。','study-secondary'),
      heading('h3','A：初版'),element('p','将知识点或题目及答案发给 AI，获取初版费曼教学段落，并将一句话口语化总结作为 A 版标题。'));
    guideCopy(body,'a','复制提问模板',current);
    body.append(element('hr'),heading('h3','B：我第一次成功复述的理解'));
    instructions(body,["多遍朗读 A 版费曼教学段落，模仿 AI 的理解方式与教学过程。","回到空白处，假设自己是老师，独立复述教学，同时录音。","遇到卡住的地方立即停止，不强行继续。","回放录音，对比 AI 的费曼教学段落，找出自己复述与原段落之间的差异。","针对遗漏、卡顿或不理解的地方向 AI 提问。如果 AI 的回答仍然不懂，选中对应原文，继续针对性提问，循环直至理解。","在原有费曼教学段落的基础上，融入自己新提出的问题、解决问题的过程及理解心得。","重新回到空白处进行独立复述教学，循环上述过程，直到能够完整独立讲解。","将第一次成功复述时对应的完整费曼教学段落确定为 B 版，并将一句话口语化总结作为 B 版标题。"],4);
    body.append(element('strong','不看原文，能够用自己的话完整讲清楚理解逻辑，而不是单纯背诵 AI 的文字。','study-gold-text'));
    guideCopy(body,'b','复制理解补强模板',current);
    const archive=card('OneNote 存档',question?'x资料x题口头复述学会过程':'以资料及知识点名称命名口头复述学会过程。','dark');
    const versions=["【A 版的一句话口语化总结】","A：初版","AI 第一次生成的完整费曼教学段落。","【B 版的一句话口语化总结】","B：我第一次成功复述的理解","经过口述、录音对比、提问、理解补强后，第一次能够完整独立复述的费曼教学段落。"];
    for(const index of [0,3])archive.append(element('hr'),element('strong',versions[index]),element('p',versions[index+1]),element('p',versions[index+2]));
    const reproduction=card('理解复现提示词','','blue','brain');reproduction.append(element('p','关键理解 · 思考过程 · 可视化图示','study-secondary'),element('p','保存本次沟通中帮助自己真正理解的关键内容及图示。'),element('strong','下次复习时，重新唤起当初的理解过程。','study-gold-text'));
    const archiveRoute=element('div','','b-archive-route');archiveRoute.append(element('small','发送给 AI，自动整理完整 B 版内容'));const down=document.createElementNS('http://www.w3.org/2000/svg','svg');down.setAttribute('viewBox','0 0 24 24');down.setAttribute('aria-hidden','true');down.setAttribute('focusable','false');const downPath=document.createElementNS(down.namespaceURI,'path');downPath.setAttribute('d','M12 4v15m-6-6 6 6 6-6');down.append(downPath);archiveRoute.append(down);const paste=element('strong','直接复制至 OneNote','study-gold-text');paste.prepend(icon('clipboard'));archiveRoute.append(paste);
    body.append(element('hr'),archive,reproduction,element('hr'));
    const archiveCopy=template(body,bArchivePrompt,'','复制 B 版完整存档模板');archiveCopy.template.classList.add('b-archive-copy');if(current)templates.get(archiveCopy.template).current=current;
    body.append(archiveRoute,element('p','以上内容全部直接从 AI 复制粘贴到 OneNote 存档，不需要手写，不需要保存每一次中间修改的版本。'),element('p','这里主要记录通过教学把自己教会的过程。'),element('strong','保留原始 A 版与第一次成功复述的 B 版，不覆盖原始存档。','study-gold-text'),element('p','A 版与 B 版分别拥有自己的一句话口语化总结标题，不要求两个标题相同。','study-secondary'));
    return part.node;
  }
  function handwriting(host,current){
    const body=card('C：手写思考过程','以 B 版理解为基础，进一步深化与压缩。','gold','pen');
    body.classList.add('guide-writing-version');
    body.append(element('p','按需使用。没有使用 A、B 版时，可直接沿用原有模仿式手写方法。'));
    instructions(body,["将 B 版理解发给 AI，压缩成几句话或一小段适合手写的思考过程。","自己动手抄写压缩后的思考过程。","手写过程中遇到不理解的地方立即停止，向 AI 提问。","如果 AI 的回答仍然不懂，继续针对具体内容循环追问，直到真正理解。","将新提出的问题、解决问题的过程及理解心得补充到 B 版的理解基础中。","将补强后的理解重新压缩，形成更新后的手写思考过程。","继续手写与提问，循环直至真正理解。","将最终版本确定为 C 版，并将一句话口语化总结作为 C 版标题。"],3);
    body.append(element('strong','手写不是机械抄写，而是在手写过程中继续发现理解漏洞，并逐步深化自己的思考过程。','study-gold-text'),element('p','如果已经能够独立写出高质量的思考过程，可以直接使用原有 B 独立手写方式。'));
    guideCopy(body,'c','复制手写思考过程模板',current?node=>node===body && body.parentElement===host && current(node):undefined);
    const archive=card('【C 版的一句话口语化总结】','C：手写思考过程','dark');
    archive.append(element('p','以 B 版为基础，经过进一步提问、理解补强及压缩后形成的几句话或一小段思考过程。'));
    body.append(archive,element('p','原始 B 版存档保留不变，后续新增的理解融入 C 版的形成过程。'),element('strong','C 版需要实际动手手写，不是重复抄写完整的 B 版费曼段落。','study-gold-text'));
    host.prepend(body);
  }
  function aiStepCard(goal='独立完成整道题',current=null,guide=null) {
    const node=element('aside','','ai-step-card'),title=element('h4','AI 逐步引导 · 单步突破');
    title.prepend(icon('messages'));
    if(guide)node.append(title,...guide);
    else {
    node.append(title,element('p','与 AI 沟通时，可以让 AI 每次只讲解当前卡住的一步，然后自己动手继续做，遇到新的卡点再继续提问。'),element('hr'));
    const flow=element('div','','ai-step-flow');
    ['AI 讲解当前一步','自己独立推进','遇到卡点继续提问',goal].forEach((text,index)=>{
      if(index)flow.append(element('span','↓','ai-step-arrow'));
      flow.append(element('p',text,index===3?'ai-step-goal':''));
    });node.append(flow,element('hr'),preciseFollowUp());
    }
    const result=global.PocketVideoLearningUI.createGuideTemplate(node,goal==='独立完成整道题'?aiQuestionPrompt:aiKnowledgePrompt,'',true);
    result.template.classList.add('ai-step-copy');templates.set(result.template,{host:node,reset:result.reset,current});node.append(result.template);return node;
  }
  global.PocketStudyGuides=Object.freeze({openPrompts,openCopy,openSystem,openVideo,openReviewVideo,openReviewTemplate,reviewContext,reviewAction,presentReviewPage,refreshReviewPage,back,close,active:()=>stack.length>0,registerEntry,bindInline,releaseInline,isReadOnlyInteraction,isReadOnlyToggle,ownsTemplate,ui:Object.freeze({versionGuide,segmentReview,retelling,handwriting,preciseFollowUp,aiStepCard,element,heading,card,fold,arrow,flow,graphic,svgNode,line,icon,template,entry,page})});
  function homeGuides(){
    const strategy=document.getElementById('home-strategy'),launch=document.getElementById('home-flow');
    if(!strategy || !launch)return;
    const main=fold('策略层','blue','compass','资料整理 · 阶段标准 · 执行准备');
    const materials=fold('01 资料层','blue','layers','学科视频总库 · Pocket 视频库');
    materials.body.append(element('p','先整理手上所有的资料。'),element('p','明确手上有哪些资料，以及预计使用这些资料的整体时间区间。'),element('hr'),heading('h3','B 站视频'),
      element('strong','学科视频总库'),element('p','平时收集的视频，或者看一遍觉得还行的视频，收藏备用，不用反复看，不要求正式学习。'),element('hr'),element('strong','Pocket 视频库'),element('p','进入正式学习，需要反复学习、理解与内化的视频。'));
    const stage=fold('02 阶段层','blue','calendar','时间区间 · 能力标准');
    stage.body.append(element('p','明确规划的用时时间段，然后根据达到满分的过程所需能力，将时间段划分为不同的阶段。'),element('p','各阶段能力标准必须具体、口语化、可检验，不要抽象。'),element('p','这个只是给自己心里有数的标准，不是每日强制任务。'));
    const examples=card('阶段标准示例','','dark');
    const examplesByAbility=[
      ["知识点能力","掌握基础知识。","不看教材，能自己讲清楚定义、公式以及什么时候可以用。"],
      ["常见题能力","掌握常见题型。","看到学过的题，不看答案就知道从哪里开始，并且能够独立做对。"],
      ["陌生题能力","提升综合能力。","面对没有见过的题，能够根据条件尝试寻找切入点，而不是脑子一片空白。"]
    ];
    for(const [name,abstract,concrete] of examplesByAbility)examples.append(element('hr'),element('strong',name),element('p','不要只写：'+abstract,'study-secondary'),element('p','而应该写：'+concrete));
    stage.body.append(examples,element('small','以上仅为能力标准的表达示例，不代表系统自动为用户制定的实际阶段计划。','study-secondary'));
    guideCopy(stage.body,'stage','复制阶段规划提问模板');
    stage.body.append(element('strong','阶段标准只是给自己心里有数的能力参考，不是每天必须完成的任务。','study-gold-text'));
    const prep=fold('03 执行前置层','blue','target','一位老师 · 一套资料');
    prep.body.append(element('p','只挑一个老师的系统网课和配套讲义，用 Pocket 开始学习，先吃透一套资料。'),element('strong','先吃透一套，再考虑其他资料。','study-gold-text'));
    main.body.append(materials.node,stage.node,prep.node);
    const flowEntry=fold('01 进入心流','gold','sunrise','选做 · 进入学习状态');
    const link=element('a','','home-flow-link');
    link.href='https://www.bilibili.com/video/BV1xB4y1P7QJ/';link.target='_blank';link.rel='noopener noreferrer';
    link.append(icon('play'),element('strong','观看核聚老师的视频'),icon('external'));
    flowEntry.body.append(link,element('p','阅读公众号。'),element('p','观看抖音励志视频。'),element('hr'),element('p','根据自己当前的状态，选择合适的方式帮助自己进入学习状态。'),element('strong','如果已经进入学习状态，可以直接跳过。','study-gold-text'));
    strategy.append(main.node);launch.append(flowEntry.node);
    const home=document.getElementById('home-shortcuts');
    for(const root of [strategy,launch])bindInline(root,()=>root.parentElement===home && !home.closest('[hidden]'));
    registerEntry(link,flowEntry.body,()=>link.closest('#home-flow')===launch && launch.parentElement===home && flowEntry.node.open && link.href==='https://www.bilibili.com/video/BV1xB4y1P7QJ/' && link.target==='_blank' && link.rel==='noopener noreferrer');
  }
  homeGuides();
  for(const [id,title,subtitle,glyph] of [['home-system-group','学习运行体系','Cognivex 核心运行机制 · 外部信息补强机制 · 学习方式与习惯 · 规划','layers'],['home-fragment-group','陌生领域 · 前置学习','零碎时间 · 视频轻学习 · 抄写学习','compass']]){
    const section=document.getElementById(id),grid=section?.querySelector(':scope > .home-system-grid');
    if(section&&grid){const panel=fold(title,'blue',glyph,subtitle);panel.node.classList.add('home-section-fold');panel.body.append(grid);section.replaceChildren(panel.node);}
  }
  const group=document.querySelector('#home-fragment-group .home-system-grid');
  const planningAnchor=document.querySelector('#home-system-group .home-system-grid');
  if(planningAnchor){const planning=entry('规划','每日执行 · 阶段安排','blue','calendar',openPlanning);planning.id='home-planning-entry';planningAnchor.append(planning);registerEntry(planning,planning.parentElement);}
  if(planningAnchor){
    const prompts=entry('提问模板','通用提问 · 专题提问','blue','message',openPrompts);
    prompts.id='home-prompts-entry';
    planningAnchor.append(prompts);
    registerEntry(prompts,planningAnchor);
  }
  if(group){const button=entry('抄写学习','知识点 · 公式推导 · 讲义答案','blue','pen',openCopy);button.id='copy-learning-entry';group.append(button);registerEntry(button,group);}
  const videoEntry=document.getElementById('home-video-shortcut');if(videoEntry)registerEntry(videoEntry);
})(globalThis);

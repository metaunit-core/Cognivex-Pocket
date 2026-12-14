/* pocket-build */
globalThis.PocketBuild?.register("js/relearning.js", "2026.12.06-archive-diag.1-ac18e8fc2937", "4b7c88bc551def42574bc108b8dea671025baf95a7e11ad05519feb4a39d69bb");
(function (global) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const stamp = material => JSON.stringify(material.groups.map(group => [group.id ?? null, group.start ?? null, group.end ?? null, group.questionRange ?? null, group.questionsInactive === true]));
  let api, page, message, outputView = '', viewKey = '';
  let selectionDialog, selectionBusy = false, resumingCreated = false;
  function selectionSnapshot(state, selected) {
    return ordered(state,selected).map(source=>{
      const material=global.PocketGrouping.reviewMaterial(source,global.PocketGrouping.reviewId(source));
      const rows=material.groups.filter(group=>group.questionsInactive!==true).flatMap(group=>global.PocketGrouping.sourceRows(material,group));
      if(!rows.length || new Set(rows.map(row=>row.number)).size!==rows.length)throw Error('待确认资料题目为空或重复，请重新选择。');
      return {materialId:source.id,subject:source.subject,rows:rows.sort((left,right)=>left.number-right.number)};
    });
  }
  function selectionRecord(state) {
    const record=state.pendingRelearningSelection;
    if(record===undefined)return null;
    if(!record || record.version!==1 || typeof record.id!=='string' || !record.id || typeof record.boundBatchId!=='string' || !record.boundBatchId ||
      !Array.isArray(record.boundTasks) || !record.boundTasks.length || new Set(record.boundTasks.map(task=>task?.taskId)).size!==record.boundTasks.length ||
      record.boundTasks.some(task=>!task || typeof task.taskId!=='string' || !task.taskId || typeof task.materialId!=='string' || !task.materialId) ||
      !Array.isArray(record.selection) || !record.selection.length || new Set(record.selection.map(item=>item?.materialId)).size!==record.selection.length ||
      record.selection.some(item=>!item || typeof item.materialId!=='string' || typeof item.subject!=='string' || !Array.isArray(item.rows) || !item.rows.length ||
        new Set(item.rows.map(row=>row?.number)).size!==item.rows.length || item.rows.some(row=>!row || !Number.isSafeInteger(row.number) || row.number<0 || !Number.isSafeInteger(row.originalNumber) || row.originalNumber<0 ||
          ['title','sourceId','originGroupId'].some(key=>typeof row[key]!=='string' || !row[key]))) ||
      record.createdBatchId!==undefined && (typeof record.createdBatchId!=='string' || !record.createdBatchId) ||
      record.selectedReview!==undefined && typeof record.selectedReview!=='boolean')throw Error('待确认重学记录格式异常，原记录已保留，请先导出核对。');
    return record;
  }
  function boundStatus(state,record=selectionRecord(state)) {
    if(!record)return 'none';
    if(record.createdBatchId){
      const batch=state.relearning;
      if(batch?.id!==record.createdBatchId || batch.cancelledAt!=null || JSON.stringify(batch.queue?.map(item=>[item.materialId,item.taskId]))!==JSON.stringify(record.selection.map(item=>[item.materialId,record.createdBatchId+':'+item.materialId])))throw Error('已创建的新重学任务身份不一致，待确认记录已保留。');
      if(pending(state))current(state);
      else if(batch.phase!=='complete' || !Number.isFinite(batch.completedAt))throw Error('已创建的新任务状态异常，待确认记录已保留。');
      return 'created';
    }
    const batch=state.relearning;
    if(!batch || batch.id!==record.boundBatchId || batch.cancelledAt!=null || JSON.stringify(batch.queue?.map(({taskId,materialId})=>({taskId,materialId})))!==JSON.stringify(record.boundTasks))throw Error('原重学批次已变化或被结束，待确认内容已保留，未启动新任务。');
    if(pending(state)){current(state);return 'waiting';}
    if(batch.phase!=='complete' || !Number.isFinite(batch.completedAt) || record.boundTasks.some(task=>!state.materials.find(material=>material.id===task.materialId)?.relearningHistory?.some(history=>history.taskId===task.taskId && history.batchId===record.boundBatchId && history.completedAt===batch.completedAt)))throw Error('原重学任务尚无完整结算证据，未启动新任务。');
    return 'ready';
  }
  function validateSelection(state,selection) {
    const actual=selectionSnapshot(state,selection.map(item=>item.materialId));
    if(JSON.stringify(actual)!==JSON.stringify(selection))throw Error('待确认资料的题目、来源或原题号已变化，原记录已保留，请重新核对选择。');
    return actual;
  }
  function stageSelection(state,selection,expectedRecord,expectedBatch,selectedReview=false) {
    const previous=selectionRecord(state);
    if(JSON.stringify(previous)!==JSON.stringify(expectedRecord) || JSON.stringify(state.relearning)!==expectedBatch)throw Error('重学任务或待确认内容已变化，请重新打开后选择。');
    validateSelection(state,selection);
    if(previous)boundStatus(state,previous);
    else {if(!pending(state))throw Error('原重学任务已变化，请重新选择。');current(state);}
    if(previous?.createdBatchId)throw Error('新任务已经创建，请先继续该任务，未替换待确认记录。');
    if(previous && JSON.stringify(previous.selection)===JSON.stringify(selection))return;
    state.pendingRelearningSelection={version:1,id:global.crypto.randomUUID(),boundBatchId:state.relearning.id,
      boundTasks:state.relearning.queue.map(({taskId,materialId})=>({taskId,materialId})),selection:clone(selection),...(selectedReview?{selectedReview:true}:{})};
  }
  function beginSelection(state,id) {
    const record=selectionRecord(state);
    if(!record || record.id!==id)throw Error('待确认内容已变化，未创建任务。');
    const status=boundStatus(state,record);
    if(status==='created')return record.createdBatchId;
    if(status!=='ready')throw Error('请先完成原有重学任务。');
    validateSelection(state,record.selection);
    if(!start(state,record.selection.map(item=>item.materialId),Date.now(),record.id))throw Error('新重学任务未创建，待确认内容已保留。');
    record.createdBatchId=state.relearning.id;
    if(record.selectedReview)global.PocketReviewAdmission?.trackEntry(state,'selected');
    return record.createdBatchId;
  }
  function clearSelection(state,id,created=false) {
    const record=selectionRecord(state);
    if(!record || record.id!==id)throw Error('待确认内容已变化，原记录未清理。');
    const status=boundStatus(state,record);
    if(status!==(created?'created':'ready'))throw Error('任务状态未满足确认条件，待确认记录已保留。');
    delete state.pendingRelearningSelection;
  }
  function count(material) {
    if (material.relearningCount === undefined) return 0;
    if (!Number.isSafeInteger(material.relearningCount) || material.relearningCount < 0) throw Error('重学次数格式异常，请先导出 JSON 核查。');
    return material.relearningCount;
  }
  function pending(state) { return !!(state.relearning && state.relearning.completedAt === null && state.relearning.cancelledAt == null); }
  function ordered(state, selected) {
    const ids = new Set(selected);
    if (!ids.size || ids.size !== selected.length || new Set(state.materials.map(m => m.id)).size !== state.materials.length || [...ids].some(id => !state.materials.some(m => m.id === id))) throw Error('请重新选择有效且 ID 唯一的资料。');
    // Formal append order is authoritative: createdAt may be the earlier draft time.
    const order = [...(state.dailyReverseReview?.saveOrder || [])];
    state.materials.forEach(material => { if (!order.includes(material.id)) order.push(material.id); });
    return state.materials.filter(m => ids.has(m.id)).sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id));
  }
  function makeMaterial(source) {
    if (!source.groups.length || !source.groups.some(group => group.questionsInactive !== true)) throw Error('所选资料没有可重学的有效 Group。');
    const ids=source.groups.map(group=>group.id).filter(Boolean);
    if(new Set(ids).size!==ids.length)throw Error('所选资料的 Group ID 重复，未开始重学。');
    const groups = source.groups.map(group => ({
      ...(group.id ? { id:group.id } : {}), start:group.start, end:group.end,
      ...(group.questionRange !== undefined ? {questionRange:group.questionRange} : {}),
      ...(group.questionsInactive === true ? {questionsInactive:true} : {}),
      ...(group.questionSources !== undefined ? {questionSources:clone(group.questionSources)} : {}),
      videoCompleted:false, outputCompleted:false, executionCompleted:false,
      latestAccuracyPercent:null, latestAccuracyRatio:null, latestDurationMinutes:null, runs:[]
    }));
    return {id:source.id,subject:source.subject,title:source.title,questionRange:source.questionRange,groups,
      status:'learning',completedAt:null,addedToReviewAt:null,totalGroups:groups.length};
  }
  function activate(batch, at) {
    const item = batch.queue[batch.index];
    const material = batch.engine.materials.find(m=>m.id===item.materialId);
    item.startedAt = at;
    const first = material.groups.findIndex(group=>group.questionsInactive!==true);
    if (batch.version === 3) {
      batch.engine.currentSession={materialId:material.id,currentStep:'output',mode:'review'};
      batch.engine.activeSessionType='learning';
      global.PocketExecutor.startRun(batch.engine,{groupIndex:first,mode:'review'});
      batch.phase='learning';
      return;
    }
    batch.engine.currentSession={materialId:material.id,currentStep:'output',mode:'new'};
    batch.engine.activeSessionType='learning';
    batch.engine.review.generation=(batch.engine.review.generation||0)+1;
    global.PocketExecutor.startRun(batch.engine,{groupIndex:first,mode:'new',schedulerState:{phase:'new',newGroupIndex:first,reviewGroupIndex:first}});
    batch.phase='learning';
  }
  function start(state, selected, at = Date.now(), selectionId) {
    if (pending(state)) return false; // Resume the saved batch; never silently replace it.
    const waiting=selectionRecord(state);
    if(waiting && (waiting.id!==selectionId || boundStatus(state,waiting)!=='ready'))throw Error('请先处理已有待确认的重学内容，原记录已保留。');
    const sources = ordered(state, selected);
    sources.forEach(count);
    const id = global.crypto.randomUUID();
    const materials=sources.map(source => makeMaterial(global.PocketGrouping.reviewMaterial(source, global.PocketGrouping.reviewId(source))));
    state.relearning = {version:3,id,startedAt:at,completedAt:null,index:0,queue:sources.map(material => ({
      taskId:id+':'+material.id,materialId:material.id,sourceStamp:stamp(material),
      ...(global.PocketGrouping.reviewId(material) ? {sourceReviewLayoutId:global.PocketGrouping.reviewId(material)} : {}),startedAt:null,learningCompletedAt:null
    })),engine:{version:1,isolatedRelearning:true,relearningScheduleVersion:3,review:{lastReviewedAt:null,policyVersion:2,generation:0,roundHistory:[]},
      dailyReverseReview:{version:1,saveOrder:sources.map(m=>m.id),history:[]},materials,currentSession:null}};
    activate(state.relearning, at);
    return true;
  }
  function current(state) {
    if (!pending(state)) return null;
    const batch = state.relearning;
    if (!batch.engine || !['learning','reverse'].includes(batch.phase)) throw Error('重学断点异常，请先导出 JSON 核查。');
    const reverse=batch.phase==='reverse';
    if(reverse && batch.engine.materialReviewSession?.currentStep==='queueBlocked')throw Error(batch.engine.materialReviewSession.blockedReason || '重学倒序复习断点异常，原进度已保留。');
    const active = global.PocketExecutor.getCurrentGroup(batch.engine,reverse ? 'materialReviewSession' : 'currentSession');
    const item=batch.queue.find(item=>item.materialId===active.session.materialId);
    if (!item || !active.run) throw Error('重学断点异常，请先导出 JSON 核查。');
    const sources = state.materials.filter(m => m.id === item.materialId);
    if (sources.length !== 1) throw Error('重学资料已不存在或 ID 不唯一。');
    if (stamp(sources[0]) !== item.sourceStamp) throw Error('重学资料的分组或有效题号已变化；旧进度仍保留，可结束本次重学后重新选择。');
    if (item.sourceReviewLayoutId && global.PocketGrouping.reviewId(sources[0]) !== item.sourceReviewLayoutId) throw Error('复习分组版本已变化，原重学进度已保留。');
    return {...active,batch,item,source:sources[0],sessionType:reverse ? 'material-review' : 'learning'};
  }
  function checkpoint(state) {
    const active = current(state);
    if (!active) return null;
    const {batch,item,session,sessionType} = active;
    return {batchId:batch.id,taskId:item.taskId,materialId:item.materialId,currentGroupIndex:session.currentGroupIndex,
      currentRunIndex:session.currentRunIndex,currentStep:session.currentStep,mode:session.mode,sessionType,roundId:session.roundId||null};
  }
  function matches(state, expected) { return JSON.stringify(checkpoint(state)) === JSON.stringify(expected); }
  function transition(state, action, expected, at = Date.now()) {
    if (!pending(state) || !matches(state, expected)) return false;
    const {batch,item,session,sessionType} = current(state), engine=batch.engine;
    global.PocketExecutor.transition(engine, action, {...session,sessionType});
    if (batch.version === 3) {
      if (session.currentStep !== 'groupComplete') return true;
      const {material,run}=global.PocketExecutor.getCurrentGroup(engine);
      if (!run.outputCompleted || (!run.videoCompleted && !run.videoSkipped) || !Number.isFinite(run.completedAt)) throw Error('本组复习尚未真正完成，未推进重学。');
      const following=material.groups.findIndex((group,index)=>index>session.currentGroupIndex && group.questionsInactive!==true);
      if (following>=0) global.PocketExecutor.startRun(engine,{groupIndex:following,mode:'review'});
      else {
        item.learningCompletedAt=at;
        if (batch.index+1<batch.queue.length) {batch.index++;activate(batch,at);}
        else settle(state,at);
      }
      return true;
    }
    if (batch.phase==='learning' && session.currentStep === 'materialComplete') {
      if (!global.PocketScheduler.isMaterialComplete(engine)) throw Error('重学尚未完整完成，未计次。');
      item.learningCompletedAt=at;
      if (batch.version === 2 && batch.index+1<batch.queue.length) {batch.index++;activate(batch,at);return true;}
      if (batch.version === 2 && batch.queue.length === 1) {delete engine.review.requiredAfterLearning;settle(state,at);return true;}
      global.PocketMaterialReview.open(engine);
      if (!engine.materialReviewSession || engine.activeSessionType!=='material-review') throw Error('资料间倒序复习未启动，未解锁下一份。');
      batch.phase='reverse';
    } else if(batch.phase==='reverse') {
      if(session.currentStep==='materialCompletePending')global.PocketMaterialReview.advanceQueue(engine);
      if(session.currentStep==='queueComplete') {
        if(!session.roundRecorded)throw Error('资料间倒序复习尚未真实完成，未计次。');
        global.PocketMaterialReview.returnToLearning(engine);
        if(batch.index+1<batch.queue.length){batch.index++;activate(batch,at);}
        else settle(state,at);
      }
    }
    return true;
  }
  function settle(state, at) {
    const batch=state.relearning,engine=batch.engine;
    if(batch.completedAt!==null)return;
    const rounds=batch.version === 3 ? 0 : batch.version === 2 ? (batch.queue.length > 1 ? 1 : 0) : batch.queue.length;
    if (batch.version === 3 && engine.materials.some(material=>material.groups.filter(group=>group.questionsInactive!==true).some(group=>{
      const run=group.runs[0];
      return group.runs.length!==1 || run.mode!=='review' || !run.outputCompleted || (!run.videoCompleted && !run.videoSkipped) || !Number.isFinite(run.completedAt);
    }))) throw Error('本轮正序重学尚未全部完成，未计次。');
    if(batch.queue.some(item=>item.learningCompletedAt===null) || engine.review.requiredAfterLearning ||
      engine.review.roundHistory.length!==rounds || (rounds > 0 && engine.materialReviewSession?.currentStep!=='queueComplete'))throw Error('本轮学习或倒序复习未全部完成，未计次。');
    for(const item of batch.queue){
      const source=state.materials.find(m=>m.id===item.materialId);
      if(!source || stamp(source)!==item.sourceStamp)throw Error('资料范围已变化，本轮尚未结算。');
      if(item.sourceReviewLayoutId && global.PocketGrouping.reviewId(source)!==item.sourceReviewLayoutId)throw Error('复习分组版本已变化，本轮尚未结算。');
      const history=source.relearningHistory ||= [];
      if(!Array.isArray(history))throw Error('重学历史格式异常，未计次。');
      if(!history.some(record=>record.taskId===item.taskId)){
        const value=count(source)+1;if(!Number.isSafeInteger(value))throw Error('重学次数超出有效范围。');
        source.relearningCount=value;
        history.push({taskId:item.taskId,batchId:batch.id,startedAt:item.startedAt,completedAt:at,
          groups:clone(engine.materials.find(m=>m.id===item.materialId).groups)});
      }
    }
    batch.reviewRounds=clone(engine.review.roundHistory);batch.completedAt=at;batch.phase='complete';delete batch.engine;
    global.PocketReviewAdmission.recordRelearning(state,at);
  }
  function metrics(state, expected, field, value, ratio) {
    if (!pending(state) || !matches(state, expected)) throw Error('重学任务已变化，请重新打开当前 Group。');
    const {group,run} = current(state);
    group[field] = value;
    if (field === 'latestAccuracyPercent') { group.latestAccuracyRatio = ratio; run.accuracyRatio = ratio; run.accuracyPercent = value; }
    else run.durationMinutes = value;
  }
  function cancel(state, at = Date.now()) {
    if (!pending(state)) return;
    state.relearning.cancelledAt = at;
    (state.relearningArchives ||= []).push(clone(state.relearning));
  }
  function removeMaterials(state, ids, at = Date.now()) {
    const batch = state.relearning;
    if (!batch || !batch.queue.some(item => ids.has(item.materialId))) return;
    if(pending(state)){
      cancel(state,at);
      batch.cancelReason='本轮选中资料已删除，未完成重学不计次。';
      delete batch.engine;
    }
    batch.queue = batch.queue.filter(item => !ids.has(item.materialId));
    batch.index=Math.min(batch.index,batch.queue.length);
  }
  const el = (tag, text = '', className = '') => { const node = document.createElement(tag); if (text) node.textContent = text; if (className) node.className = className; return node; };
  function button(text, action, className = 'secondary') { const node = el('button',text,className); node.type='button'; node.addEventListener('click',action); return node; }
  function selectionList(selection, progress) {
    const list=el('div','','relearning-selection-list');
    selection.forEach(item=>{
      const entry=el('section'),sources=new Map();
      item.rows.forEach(row=>{
        const key=JSON.stringify([row.sourceId,row.title]);
        if(!sources.has(key))sources.set(key,{title:row.title,numbers:[]});
        sources.get(key).numbers.push(row.originalNumber);
      });
      sources.forEach(source=>{
        const numbers=[...new Set(source.numbers)].sort((left,right)=>left-right),ranges=[];
        numbers.forEach(number=>{const last=ranges.at(-1);if(last && last[1]+1===number)last[1]=number;else ranges.push([number,number]);});
        entry.append(el('strong',item.subject+' · '+source.title),el('p','第'+ranges.map(([first,last])=>first===last?first:first+'—'+last).join('、')+'题'));
      });
      if(progress)entry.append(el('small',progress(item)));
      list.append(entry);
    });
    return list;
  }
  function unfinishedSelection(state) {
    const batch=state.relearning;current(state);
    const materials=batch.engine.materials.filter(material=>{
      const item=batch.queue.find(task=>task.materialId===material.id);
      return batch.phase==='reverse' || item?.learningCompletedAt==null;
    });
    return materials.map(material=>({materialId:material.id,subject:material.subject,
      rows:material.groups.filter(group=>group.questionsInactive!==true).flatMap(group=>global.PocketGrouping.sourceRows(material,group))}));
  }
  function dismissSelection() {
    if(!selectionDialog)return;
    selectionDialog.close();selectionDialog.remove();selectionDialog=null;
  }
  function selectionWindow(title,text,content,actions) {
    if(selectionDialog?.open)return false;
    const dialog=el('dialog','','relearning-selection-dialog'),status=el('p','','field-error'),buttons=el('div','','relearning-selection-actions');
    dialog.setAttribute('aria-labelledby','relearning-selection-title');
    const heading=el('h2',title);heading.id='relearning-selection-title';status.setAttribute('role','status');
    actions.forEach(([label,action])=>buttons.append(button(label,()=>{
      if(selectionBusy)return;
      selectionBusy=true;[...buttons.children].forEach(node=>node.disabled=true);
      try{action();}catch(error){status.textContent='未完成：'+error.message;}
      finally{selectionBusy=false;[...buttons.children].forEach(node=>node.disabled=false);}
    })));
    dialog.append(heading,el('p',text),content,status,buttons);
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(!selectionBusy)dismissSelection();});
    dialog.addEventListener('close',()=>{if(selectionDialog===dialog)selectionDialog=null;dialog.remove();});
    document.body.append(dialog);selectionDialog=dialog;dialog.showModal();return true;
  }
  function verifySaved() {
    const stored=global.PocketEnvironment.requireStorage().getItem('cognivex-pocket-state');
    if(stored===null || JSON.stringify(JSON.parse(stored))!==JSON.stringify(api.get()))throw Error('本机读回与应用状态不一致，待确认记录及原任务已保留，请刷新核对。');
  }
  function offerSelection() {
    const state=api.get(),record=selectionRecord(state);
    if(!record || resumingCreated)return;
    const store=global.PocketEnvironment.requireStorage();
    if(store.getItem('pocket-device-sync-journal-v1') || store.getItem('pocket-relearning-repair-journal-v1'))return;
    const status=boundStatus(state,record);
    if(!['ready','created'].includes(status))return;
    const content=el('section');content.append(el('h3','新重学内容'),selectionList(record.selection));
    selectionWindow('原有重学任务已完成','是否继续重学之前新选择的内容？',content,[
      ['取消',()=>{
        if(status==='created')throw Error('新重学任务已创建，不能当作未开始的选择取消；请点击重学继续原任务。');
        api.save(next=>clearSelection(next,record.id));verifySaved();dismissSelection();document.getElementById('pocket-home-button').click();
      }],
      ['重学',()=>{
        api.save(next=>beginSelection(next,record.id));verifySaved();
        resumingCreated=true;
        try{open();api.save(next=>clearSelection(next,record.id,true));verifySaved();dismissSelection();}
        finally{resumingCreated=false;}
      }]
    ]);
  }
  function request(selected,{onContinue=()=>{},selectedReview=false}={}) {
    if(!api || selectionDialog?.open)return false;
    const state=api.get(),record=selectionRecord(state),selection=selectionSnapshot(state,selected),batchText=JSON.stringify(state.relearning);
    if(record?.createdBatchId){onContinue();open();offerSelection();return true;}
    if(!record && !pending(state)){
      api.save(next=>{start(next,selected);if(selectedReview)global.PocketReviewAdmission?.trackEntry(next,'selected');});
      onContinue();open();return true;
    }
    if(record)boundStatus(state,record);else current(state);
    const resume=()=>{onContinue();dismissSelection();open();offerSelection();};
    if(record){
      const content=el('section');content.append(el('h3','原有待确认内容'),selectionList(record.selection),el('hr'),el('h3','本次新选择内容'),selectionList(selection));
      return selectionWindow('已有待确认的重学内容','替换不影响正在进行的旧任务及原有学习数据。'+(pending(state)?'接下来仍将从原断点继续旧任务。':'原任务已完成，接下来确认待重学内容。'),content,[
        ['继续旧内容',()=>{if(JSON.stringify(selectionRecord(api.get()))!==JSON.stringify(record) || JSON.stringify(api.get().relearning)!==batchText)throw Error('重学状态已变化，请重新选择。');resume();}],
        ['替换为新内容',()=>{api.save(next=>stageSelection(next,selection,record,batchText,selectedReview));verifySaved();resume();}]
      ]);
    }
    const content=el('section'),active=current(state);
    content.append(el('h3','未完成的重学内容'),selectionList(unfinishedSelection(state),item=>{
      const material=state.relearning.engine.materials.find(source=>source.id===item.materialId);
      if(item.materialId!==active.material.id)return '尚未完成';
      return (state.relearning.phase==='reverse'?'资料间倒序复习 · ':'')+'当前进度：第'+(active.session.currentGroupIndex+1)+'/'+material.groups.length+'组（按分组记录进度）';
    }));
    return selectionWindow('存在未完成的重学任务','请先完成之前的重学内容，本次新选择的内容将在旧任务完成后等待确认。',content,[
      ['取消',dismissSelection],['重学',()=>{api.save(next=>stageSelection(next,selection,null,batchText,selectedReview));verifySaved();resume();}]
    ]);
  }
  function save(change) {
    let persisted=false;
    try { api.save(change); persisted=true; message.textContent=''; render(); return true; }
    catch(error) { message.textContent=(persisted ? '重学已保存，页面更新失败，请刷新：' : '重学保存失败，进度未推进：')+error.message; return false; }
  }
  function links(source, kind) {
    const area = el('section','','video-link-area');
    area.append(el('h4',kind === 'video' ? '视频入口' : '输出资料'));
    (source[kind+'Links'] || []).forEach(link => {
      if (!global.PocketExternalLinks.canNavigate(link.url)) return;
      const anchor = el('a',link.title || (kind === 'video' ? '视频' : '输出'),'video-link-button');
      anchor.href=global.PocketExternalLinks.normalizeUri(link.url);anchor.target='_blank';anchor.rel='noopener noreferrer';area.append(anchor);
    });
    return area;
  }
  function render() {
    const state = api.get();
    page.replaceChildren();
    page.append(button('← 返回',() => global.PocketNavigation.back(),'practice-back'),el('h1','选做重学'));
    message = el('p','','field-error'); message.setAttribute('role','status'); page.append(message);
    if (!pending(state)) {
      page.append(el('h2',state.relearning?.completedAt !== null && state.relearning?.completedAt !== undefined ? '本次重学任务已完成' : '当前没有进行中的重学任务'));
      if (state.relearning?.completedAt != null && global.PocketReviewAdmission.root(state).relearning?.some(record =>
        record.batchId === state.relearning.id && record.day === global.PocketDailyReverse.day(Date.now()))) {
        page.append(el('p','本轮重学已完成，今日新增资料已解锁。'));
      }
      page.append(button('回到主页',() => document.getElementById('pocket-home-button').click()));
      try{offerSelection();}catch(error){message.textContent=error.message;}
      return;
    }
    let active;
    try { active = current(state); }
    catch(error) { message.textContent=error.message; }
    const end = button('结束本次重学（未完成不计次）',() => {
      if (global.confirm('结束本次重学？本轮尚未完成，所有选中资料均不计次；原学习和复习进度不变。')) save(next => cancel(next));
    });
    if (!active) { page.append(end); return; }
    const {batch,session,group,source} = active;
    const expected = checkpoint(state);
    const identities = global.PocketGrouping.learningIdentity(active.material,group);
    page.append(el('p',`本轮资料 ${batch.index+1}/${batch.queue.length} · ${source.subject} · ${identities.map(item=>item.title).join(' / ') || source.title}`,'material-title'),
      el('p',`${batch.phase==='reverse' ? '资料间倒序复习' : session.mode === 'review' ? '组间复习' : '分组学习'}｜第${session.currentGroupIndex+1}/${active.material.groups.length}组`,'assignment-title'),
      el('p',`题目：${identities.map(item=>(identities.length>1 ? item.title+'：' : '')+item.range).join('；')}`,'question-range'));
    const metricArea = el('div');
    global.PocketReviewUI.metrics(metricArea,{values:group,status:message,idPrefix:'relearning-',save:(field,value,ratio)=>{
      api.save(next=>metrics(next,expected,field,value,ratio));
    }});
    page.append(metricArea);
    const task = el('section','','current-task');
    const act = action => save(next => transition(next,action,expected));
    if (session.currentStep === 'groupComplete') {
      task.append(el('h3','本组本轮完成'),button('继续',()=>act('continue'),''));
    } else {
      const key=JSON.stringify(expected);
      if (key !== viewKey) {viewKey=key;outputView='';}
      global.PocketReviewUI.output(task,{reviewGuidance:true,guidanceKey:'relearning:'+JSON.stringify(expected),view:outputView,onView:name=>{
        outputView=name;global.PocketNavigation.remember({page:'relearning',outputPage:name});
      },video:container=>{
        container.append(el('span','VIDEO','step-badge'));global.PocketReviewUI.videoIntroduction(container,{materialId:source.id,groupKey:group.id || JSON.stringify([session.currentGroupIndex,group.start,group.end])});
        global.PocketReviewUI.videoFurtherStages(container);container.append(links(source,'video'));
      },outputLinks:()=>links(source,'output'),videoLinks:()=>links(source,'video'),complete:()=>button('输出达标 → 下一步',()=>act('outputDone'),'')});
    }
    page.append(task,el('p','重学进度和成绩独立保存，不改变原学习记录。','data-management-help'),end);
    try{offerSelection();}catch(error){message.textContent=error.message;}
    global.PocketNavigation.remember({page:'relearning',outputPage:outputView});
  }
  function open(saved = {}) {
    if (!api) return false;
    if (!page) {page=el('main','','practice-tool');page.id='relearning';document.body.append(page);}
    global.PocketNavigation.hideTools();document.getElementById('pocket-main').hidden=true;page.hidden=false;
    viewKey='';
    try{const savedCheckpoint=checkpoint(api.get());if(savedCheckpoint)viewKey=JSON.stringify(savedCheckpoint);}catch(_){/* Render reports the preserved, blocked checkpoint. */}
    outputView=saved.outputPage || '';
    render();global.PocketNavigation.remember({page:'relearning',outputPage:outputView});return true;
  }
  global.PocketRelearning = Object.freeze({count,pending,ordered,start,current,checkpoint,transition,metrics,cancel,removeMaterials,open,
    request,selectionRecord,selectionSnapshot,boundStatus,stageSelection,beginSelection,clearSelection,
    resumeSelection(){if(page && !page.hidden){try{offerSelection();}catch(error){message.textContent=error.message;}}},attach:value=>{api=value;}});
  global.PocketNavigation?.register('relearning',open);
})(globalThis);

/* pocket-build */
globalThis.PocketBuild?.register("js/grouping.js", "2026.12.06-archive-diag.1-3895c0d48597", "dad828fef369a199123e70d96546a45d33bc1e3ec4893abc76b322756885839f");
(function (global) {
  'use strict';

  function calculateGroups(range, size) {
    const match = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(range);
    if (!match) return { groups: [], error: '请输入题号范围，例如 1-30。' };
    const start = Number(match[1]);
    const end = Number(match[2]);
    const count = Number(size);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) {
      return { groups: [], error: '起始题号必须小于或等于结束题号。' };
    }
    if (!/^\s*\d+\s*$/.test(String(size)) || !Number.isSafeInteger(count) || count <= 0) {
      return { groups: [], error: '每组题数必须为大于 0 的整数。' };
    }
    const groups = [];
    let current = start;
    while (current <= end) {
      const groupEnd = current + Math.min(count - 1, end - current);
      groups.push({ start: current, end: groupEnd });
      if (groupEnd === end) break;
      current = groupEnd + 1;
    }
    return { groups, error: '' };
  }

  function intervalsOf(range) {
    const parts = String(range).split(/[,，]/).map(value => value.trim());
    if (!parts.length || parts.some(value => !value)) throw Error('请输入新增题号，例如 16-20, 23, 25-30。');
    return parts.map(value => {
      const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(value);
      if (!match) throw Error('新增题号格式不正确，例如 16-20, 23, 25-30。');
      const start = Number(match[1]), end = Number(match[2] || match[1]);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end) throw Error('新增题号范围不正确。');
      return { start, end };
    });
  }
  function previewAppend(material, range, size) {
    const intervals = intervalsOf(range);
    const old = (material.groups || []).filter(group => group.questionsInactive !== true).flatMap(group => typeof group.questionRange === 'string' ? intervalsOf(group.questionRange) : [group]);
    const overlap = (a, b) => a.start <= b.end && b.start <= a.end;
    intervals.forEach((interval, index) => {
      if (old.some(group => overlap(interval, group))) throw Error('新增题号与原有分组重复，请检查题号。');
      if (intervals.slice(0, index).some(previous => overlap(interval, previous))) throw Error('新增题号内部存在重复，请检查题号。');
    });
    const count = Number(size);
    if (!/^\s*\d+\s*$/.test(String(size)) || !Number.isSafeInteger(count) || count <= 0) throw Error('每组题数必须为大于 0 的整数。');
    if (intervals.reduce((total, interval) => total + Math.ceil((interval.end - interval.start + 1) / count), 0) > 10000) throw Error('一次追加分组过多，请分批追加。');
    return intervals.flatMap(interval => calculateGroups(`${interval.start}-${interval.end}`, size).groups);
  }
  function assertAppendAvailable(state, id) {
    const material = state.materials.find(item => item.id === id);
    if (!material || material.status !== 'completed' || !material.groups.length) throw Error('请先完成这份资料当前的学习任务，再追加分组。');
    if (state.currentSession && !['materialComplete', 'complete'].includes(state.currentSession.currentStep)) throw Error('请先完成当前学习任务，再追加分组，原学习断点已保留。');
    if (state.materialReviewSession && state.materialReviewSession.currentStep !== 'queueComplete') throw Error('请先完成当前资料间倒序复习，再追加分组，原复习队列已保留。');
    const daily = global.PocketDailyReverse, round = state.dailyReverseReview?.round;
    if (round && daily && round.day === daily.day() && !daily.complete(round, daily.day())) throw Error('请先完成当前每日正序复习，再追加分组，原复习进度已保留。');
    return material;
  }
  function previewCompleted(range, size) {
    const count = Number(size);
    if (!/^\s*\d+\s*$/.test(String(size)) || !Number.isSafeInteger(count) || count <= 0) throw Error('每组题数必须为大于 0 的整数。');
    // Reuse the existing discontinuous-range parser, validation and order without changing append/new-learning grouping.
    const numbers = previewAppend({ groups: [] }, range, 1).map(group => group.start);
    const groups = [];
    for (let offset = 0; offset < numbers.length; offset += count) {
      const members = numbers.slice(offset, offset + count), parts = [];
      for (let index = 0; index < members.length;) {
        const start = members[index]; let end = start; index++;
        while (index < members.length && members[index] === end + 1) end = members[index++];
        parts.push(start === end ? String(start) : `${start}-${end}`);
      }
      const group = { start: Math.min(...members), end: Math.max(...members) };
      if (parts.length > 1) group.questionRange = parts.join(', ');
      groups.push(group);
    }
    return groups;
  }
  function appendToMaterial(state, id, range, size, source) {
    const material = assertAppendAvailable(state, id);
    const additions = previewAppendSources(material, range, size, source), first = material.groups.length;
    if (source) snapshotLegacySources(material);
    const ids = new Set(state.materials.flatMap(item => item.groups.map(group => group.id)));
    const groups = additions.map(group => {
      let id;
      do { id = global.crypto.randomUUID(); } while (ids.has(id));
      ids.add(id);
      if (group.questionSources) group.questionSources = group.questionSources.map(record => ({...record,originGroupId:id}));
      return { ...group, id, appended: true, addedToReviewAt: null, videoCompleted: false,
        outputCompleted: false, executionCompleted: false, runs: [] };
    });
    // updateState applies this to a clone and persists the complete result atomically.
    material.groups.push(...groups);
    material.questionRange = [material.questionRange, String(range).trim()].filter(Boolean).join(', ');
    material.totalGroups = material.groups.length;
    material.hasAppendedGroups = true;
    material.status = 'learning';
    if (state.currentSession) {
      state.completedLearningSessions = state.completedLearningSessions || [];
      state.completedLearningSessions.push(state.currentSession);
    }
    state.currentSession = { materialId: id, title: material.title, createdAt: Date.now(), currentStep: 'output', mode: 'new' };
    state.activeSessionType = 'learning';
    state.review.generation = (state.review.generation || 0) + 1;
    global.PocketExecutor.startRun(state, { groupIndex: first, mode: 'new',
      schedulerState: { phase: 'new', newGroupIndex: first, reviewGroupIndex: 0 } });
  }
  function questionNumbers(group) {
    if (group.questionsInactive === true) return [];
    const ranges = typeof group.questionRange === 'string' ? intervalsOf(group.questionRange.replace(/、/g, ',')) : intervalsOf(`${group.start}-${group.end}`);
    if (ranges.reduce((total, item) => total + item.end - item.start + 1, 0) > 10000) throw Error('题目数量过多，无法安全预览。');
    return ranges.flatMap(item => Array.from({length:item.end-item.start+1}, (_, index) => item.start+index));
  }
  function materialNumbers(material) {
    const ids = material.groups.map(group => group.id).filter(Boolean);
    if (new Set(ids).size !== ids.length) throw Error('原 Group ID 重复，请先核查，未修改数据。');
    const numbers = material.groups.flatMap(questionNumbers);
    if (!numbers.length || numbers.length > 10000 || new Set(numbers).size !== numbers.length) throw Error('有效题号为空、重复或数量过多，请先核查原分组；未修改数据。');
    return numbers;
  }
  function originId(material, group) {
    return group.id || 'legacy:' + JSON.stringify([material.groups.indexOf(group),group.start ?? null,group.end ?? null]);
  }
  function originAliases(material, group) {
    return new Set([group.id,'legacy:' + JSON.stringify([material.groups.indexOf(group),group.start ?? null,group.end ?? null])].filter(Boolean));
  }
  function validateSources(group) {
    const records = group.questionSources;
    if (records === undefined) return;
    if (!Array.isArray(records) || !records.length || records.length > 10000 || records.some(record=>!record || typeof record!=='object')) throw Error('题目来源映射格式异常，原数据保留。');
    const sorted = records.slice().sort((left,right) => left.start-right.start);
    sorted.forEach((record,index) => {
      if (!record || !Number.isSafeInteger(record.start) || !Number.isSafeInteger(record.end) || record.start < 0 || record.end < record.start ||
          !Number.isSafeInteger(record.originalStart) || record.originalStart < 0 || !Number.isSafeInteger(record.originalStart+record.end-record.start) ||
          typeof record.title !== 'string' || !record.title.trim() || typeof record.originGroupId !== 'string' || !record.originGroupId ||
          record.sourceId !== undefined && (typeof record.sourceId !== 'string' || !record.sourceId) ||
          index > 0 && sorted[index-1].end >= record.start) throw Error('题目来源区间、名称或原题号不完整，未修改数据。');
    });
    if (questionNumbers(group).some(number => !records.some(record => number >= record.start && number <= record.end))) throw Error('题目来源映射缺失，未修改数据。');
  }
  function sourceRows(material, group, numbers = questionNumbers(group)) {
    validateSources(group);
    return numbers.map(number => {
      const record = group.questionSources?.find(record => number >= record.start && number <= record.end);
      if (group.questionSources && !record) throw Error('历史题目的来源映射缺失，原记录保留。');
      return {number,title:record?.title ?? material.title,originalNumber:record ? record.originalStart+number-record.start : number,
        sourceId:record?.sourceId ?? (record ? record.originGroupId : 'material:'+material.id),
        originGroupId:record?.originGroupId ?? originId(material,group)};
    });
  }
  function compressSources(rows) {
    const records = [];
    for (const row of rows) {
      const last = records.at(-1);
      if (last && last.end+1 === row.number && last.title === row.title && last.sourceId === row.sourceId && last.originGroupId === row.originGroupId && last.originalStart+row.number-last.start === row.originalNumber) last.end = row.number;
      else records.push({start:row.number,end:row.number,title:row.title,originalStart:row.originalNumber,originGroupId:row.originGroupId,...(row.sourceId ? {sourceId:row.sourceId} : {})});
    }
    return records;
  }
  function previewAppendSources(material, range, size, source) {
    const groups = previewAppend(material,range,size);
    if (!source) return groups;
    if (typeof source.title !== 'string' || !source.title.trim()) throw Error('请填写新资料名称。');
    const count = groups.reduce((total,group) => total+group.end-group.start+1,0);
    if (count > 10000) throw Error('一次来源映射最多支持10000题，请分批追加。');
    const original = String(source.originalRange || '').trim();
    const mapped = original ? previewAppend({groups:[]},original,1).map(group=>group.start) : groups.flatMap(questionNumbers);
    if (mapped.length !== count) throw Error('原资料题号数量必须与本次追加题目数量一致。');
    let index = 0;
    return groups.map(group => ({...group,questionSources:compressSources(questionNumbers(group).map(number => ({number,title:source.title.trim(),originalNumber:mapped[index++],originGroupId:'preview',...(source.sourceId ? {sourceId:source.sourceId} : {})})))}));
  }
  function actualAppend(material, actualRange, size, title, sourceId) {
    const actual = previewAppend({groups:[]},actualRange,1).map(group=>group.start);
    if (!actual.length || actual.length > 10000) throw Error('请填写有效的原资料题号，单次最多10000题。');
    const maximum = Math.max(0,...material.groups.flatMap(group=>[group.start,group.end,...(group.questionSources || []).map(record=>record.end)]));
    const intervals = intervalsOf(actualRange);
    if (!Number.isSafeInteger(maximum+actual.length+intervals.length-1)) throw Error('题号容量不足，未追加。');
    if (sourceId) {
      const existing = material.groups.flatMap(group=>sourceRows(material,group)).filter(row=>row.sourceId===sourceId);
      if (existing.some(row=>actual.includes(row.originalNumber))) throw Error('该资料来源中已存在所填题号，未追加。');
    }
    let cursor=maximum+1;
    const range=intervals.map(interval=>{
      const start=cursor,end=start+interval.end-interval.start;cursor=end+2;return `${start}-${end}`;
    }).join(', ');
    return {range,source:{title,originalRange:actualRange,...(sourceId ? {sourceId} : {})},size};
  }
  function appendActual(state,id,actualRange,size,title,sourceId) {
    const material = assertAppendAvailable(state,id), options = actualAppend(material,actualRange,size,title,sourceId);
    options.source.sourceId ||= global.crypto.randomUUID();
    appendToMaterial(state,id,options.range,size,options.source);
  }
  function learningIdentity(material,group,numbers) {
    const rows = sourceRows(material,group,numbers), sections = [];
    for (const row of rows) {
      let section = sections.find(item=>item.sourceId===row.sourceId && item.title===row.title);
      if (!section) {section={sourceId:row.sourceId,title:row.title,numbers:[]};sections.push(section);}
      section.numbers.push(row.originalNumber);
    }
    return sections.map(section=>({...section,range:section.numbers.reduce((parts,number,index,array)=>{
      if (index && number===array[index-1]+1) parts[parts.length-1].end=number;
      else parts.push({start:number,end:number});return parts;
    },[]).map(part=>part.start===part.end ? String(part.start) : part.start+'-'+part.end).join(', ')}));
  }
  function currentSourceRows(material, numbers) {
    const rows = new Map();
    for (const group of material.groups) for (const row of sourceRows(material,group)) {
      if (rows.has(row.number)) throw Error('题目原始分组关联不唯一，未修改来源。');
      rows.set(row.number,row);
    }
    return numbers.map(number => {if (!rows.has(number)) throw Error('题目原始分组关联缺失，未修改来源。');return rows.get(number);});
  }
  function snapshotLegacySources(material) {
    for (const layout of material.reviewGrouping?.layouts || []) for (const group of layout.groups) {
      if (group.questionSources !== undefined) { validateSources(group); continue; }
      const rows = questionNumbers(group).map(number => {
        const matches = material.groups.filter(original => {
          const started = original.runs?.find(run=>Number.isFinite(run.startedAt))?.startedAt;
          if (original.appended && Number.isFinite(started) && started > layout.createdAt) return false;
          const history = (original.questionRemovalHistory || []).find(item=>item.at > layout.createdAt);
          const historical = history ? {...original,questionRange:history.range,questionsInactive:false} : original;
          return questionNumbers(historical).includes(number);
        });
        if (matches.length !== 1) throw Error('旧复习分组的题目来源无法唯一核验，原记录保留，未追加。');
        return sourceRows(material,matches[0],[number])[0];
      });
      if (rows.length) group.questionSources = compressSources(rows);
    }
  }
  function sourceLines(material, group, numbers) {
    if (group.questionSources === undefined) return [];
    return learningIdentity(material,group,numbers).map(section=>`${section.title} · 题目：${section.range}`);
  }
  function displayRange(material,group,numbers) {
    return learningIdentity(material,group,numbers).map(section=>(group.questionSources ? section.title+'：' : '')+section.range).join('；') || '当前无有效题目';
  }
  function displaySavedRange(material,group,range) {
    if (!group.questionSources) return range;
    return displayRange(material,group,questionNumbers({...group,questionsInactive:false,questionRange:range}));
  }
  function displayNotes(material,group,notes) {
    if (!group.questionSources || typeof notes!=='string') return notes;
    return notes.split('\n').map(line=>/^第[\d\s、,，-]+题$/.test(line) ? displaySavedRange(material,group,line.slice(1,-1).replace(/[、，]/g,',')) : line).join('\n');
  }
  function resolveActual(material,sourceId,range) {
    const requested = previewAppend({groups:[]},range,1).map(group=>group.start);
    const rows = material.groups.flatMap(group=>sourceRows(material,group)).filter(row=>row.sourceId===sourceId);
    return requested.map(number=>{
      const matches = rows.filter(row=>row.originalNumber===number);
      if (matches.length!==1) throw Error(matches.length ? '资料来源及原题号映射有歧义，未执行。' : '该资料来源不存在所填题号，未执行。');
      return matches[0].number;
    });
  }
  function questionIdentity(material,question) {
    if (!material) return null;
    const group = material.groups.find((group,index)=>question.groupKey === 'id:'+group.id || question.groupKey === 'legacy:'+JSON.stringify([index,group.start ?? null,group.end ?? null]));
    return group ? sourceRows(material,group,[question.number])[0] : null;
  }
  function validateSourceState(state) {
    for (const material of state.materials || []) {
      const origins = new Set(material.groups.flatMap(group=>[...originAliases(material,group)]));
      const validateSnapshot = group => {
        validateSources(group);
        if (!state.isolatedRelearning && group.questionSources?.some(record=>!origins.has(record.originGroupId))) throw Error('题目来源的原始 Group 关联缺失，原数据保留。');
      };
      for (const group of material.groups || []) {
        validateSnapshot(group);
        if (!state.isolatedRelearning && group.questionSources?.some(record=>!originAliases(material,group).has(record.originGroupId))) throw Error('题目来源与原始 Group 不一致，原数据保留。');
      }
      const seen = new Map();
      for (const group of material.groups || []) for (const row of sourceRows(material,group)) {
        const key = JSON.stringify([row.sourceId,row.originalNumber]);
        if (seen.has(key)) throw Error('同一资料来源的原题号映射重复，未修改数据。');
        seen.set(key,row.number);
      }
      for (const layout of material.reviewGrouping?.layouts || []) for (const group of layout.groups || []) validateSnapshot(group);
      for (const history of material.relearningHistory || []) for (const group of history.groups || []) validateSnapshot(group);
    }
    if (state.relearning?.engine) validateSourceState(state.relearning.engine);
  }
  function reviewLayouts(material) {
    const data = material?.reviewGrouping;
    if (data === undefined) return [];
    if (!data || data.version !== 1 || !Array.isArray(data.layouts) || !data.layouts.length ||
        data.layouts.filter(layout => layout?.id === data.activeId).length !== 1) throw Error('复习分组版本格式异常，未修改原数据。');
    const ids = new Set(), allGroupIds = new Set((material.groups || []).map(group => group.id).filter(Boolean));
    for (const layout of data.layouts) {
      if (!layout || typeof layout.id !== 'string' || !layout.id || ids.has(layout.id) || !Number.isFinite(layout.createdAt) ||
          !Number.isSafeInteger(layout.groupSize) || layout.groupSize <= 0 || !Array.isArray(layout.groups) || !layout.groups.length) throw Error('复习分组版本不完整，请先核查备份。');
      ids.add(layout.id);
      const groupIds = new Set();
      const numbers = layout.groups.flatMap(group => {
        if (!group || typeof group.id !== 'string' || !group.id || groupIds.has(group.id) || allGroupIds.has(group.id) || !Array.isArray(group.runs)) throw Error('复习 Group 标识或执行记录异常。');
        groupIds.add(group.id); allGroupIds.add(group.id); return questionNumbers(group);
      });
      if (new Set(numbers).size !== numbers.length) throw Error('复习分组存在重复题号，未修改数据。');
    }
    return data.layouts;
  }
  function reviewId(material) { reviewLayouts(material); return material?.reviewGrouping?.activeId || null; }
  function reviewMaterial(material, layoutId = null) {
    if (!material || !layoutId) return material;
    const layout = reviewLayouts(material).find(item => item.id === layoutId);
    if (!layout) throw Error('复习分组版本缺失，原任务已保留。');
    const effective = new Set(materialNumbers(material)), covered = new Set();
    const origins = new Map(material.groups.flatMap(group=>questionNumbers(group).map(number=>[number,originAliases(material,group)])));
    const groups = layout.groups.map(group => {
      validateSources(group);
      const original = questionNumbers(group), numbers = original.filter(number => effective.has(number) &&
        (!group.questionSources || group.questionSources.some(record=>number>=record.start && number<=record.end && origins.get(number)?.has(record.originGroupId))));
      numbers.forEach(number => covered.add(number));
      const range = numbers.join(', ');
      return new Proxy(group, {get(target, key) {
        if (key === 'questionRange') return range;
        if (key === 'questionsInactive') return numbers.length === 0;
        if (key === 'questionRemovalHistory' && numbers.length !== original.length) return [...(target.questionRemovalHistory || []),{range:original.join(', ')}];
        if (key === 'latestAccuracyQuestionRange') return target.latestAccuracyQuestionRange || original.join(', ');
        if (key === 'latestDurationQuestionRange') return target.latestDurationQuestionRange || original.join(', ');
        return Reflect.get(target, key);
      }});
    });
    material.groups.forEach(group => {
      const numbers = questionNumbers(group).filter(number => !covered.has(number));
      if (!numbers.length) return;
      numbers.forEach(number => covered.add(number));
      groups.push(new Proxy(group, {get(target, key) {
        if (key === 'questionRange') return numbers.join(', ');
        return Reflect.get(target, key);
      }}));
    });
    return new Proxy(material, {get(target, key) {
      if (key === 'groups') return groups;
      if (key === 'totalGroups') return groups.length;
      return Reflect.get(target, key);
    }});
  }
  function previewRegroup(material, size) {
    return previewCompleted(materialNumbers(material).join(', '), size);
  }
  function previewRegroupSources(material, size) {
    const groups = previewRegroup(material,size);
    if (!material.groups.some(original=>original.questionSources!==undefined)) return groups;
    const rows = new Map(currentSourceRows(material,materialNumbers(material)).map(row=>[row.number,row]));
    return groups.map(group=>({...group,questionSources:compressSources(questionNumbers(group).map(number=>rows.get(number)))}));
  }
  function assertRegroupAvailable(state, id) {
    const material = state.materials.find(item => item.id === id);
    if (!material || state.materials.filter(item => item.id === id).length !== 1 || material.status !== 'completed') throw Error('请先完成这份资料的学习，再修改今后的复习分组。');
    const session = state.currentSession;
    if (session && !['materialComplete','complete'].includes(session.currentStep)) throw Error('当前主学习任务尚未完成，原学习断点已保留。');
    if (session?.materialId === id && !global.PocketScheduler.isMaterialComplete(state)) throw Error('当前资料尚无完整学习完成证据，未修改分组。');
    if (state.materialReviewSession && state.materialReviewSession.currentStep !== 'queueComplete') throw Error('请先完成当前资料间复习，原复习队列已保留。');
    if (state.review.requiredAfterLearning) throw Error('请先完成新学资料要求的资料间复习，原任务已保留。');
    const round = state.dailyReverseReview?.round;
    if (round && !Number.isFinite(round.completedAt)) throw Error('请先完成当前每日正序复习，原进度已保留。');
    const batch = state.relearning;
    if (batch && batch.completedAt === null && batch.cancelledAt == null && batch.queue?.some(item => item.materialId === id)) throw Error('这份资料正在重学，请先完成或结束本轮重学；原重学进度已保留。');
    materialNumbers(material);
    reviewLayouts(material);
    return material;
  }
  function regroup(state, id, size, expected, at = Date.now()) {
    const material = assertRegroupAvailable(state, id);
    if (expected !== JSON.stringify(material)) throw Error('资料已变化，请重新打开分组预览，未修改数据。');
    const previousKey = global.PocketMaterialReview.collectionKey(state);
    const groups = previewRegroupSources(material, size).map(group => ({...group,id:global.crypto.randomUUID(),
      videoCompleted:false,outputCompleted:false,executionCompleted:false,runs:[]}));
    const layout = {id:global.crypto.randomUUID(),createdAt:at,groupSize:Number(size),groups};
    material.reviewGrouping = {version:1,activeId:layout.id,layouts:[...(material.reviewGrouping?.layouts || []),layout]};
    if (state.review.unlock?.collectionKey === previousKey) state.review.unlock.collectionKey = global.PocketMaterialReview.collectionKey(state);
  }
  global.PocketGrouping = Object.freeze({ calculateGroups, previewAppend, previewCompleted, assertAppendAvailable, appendToMaterial,
    questionNumbers, materialNumbers, reviewLayouts, reviewId, reviewMaterial, previewRegroup, assertRegroupAvailable, regroup,
    previewAppendSources, previewRegroupSources, sourceRows, sourceLines, learningIdentity, displayRange, displaySavedRange, displayNotes, questionIdentity, resolveActual, actualAppend, appendActual, validateSources, validateSourceState });
})(globalThis);

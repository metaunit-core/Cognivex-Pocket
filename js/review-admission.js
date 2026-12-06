/* pocket-build */
globalThis.PocketBuild?.register("js/review-admission.js", "2026.12.06-archive-diag.1-28afe25d2fd8", "140bfdce674fbc0257a066f4205a2f042959c65979e6a985af87d83778157473");
(function (global) {
  'use strict';
  const day = at => global.PocketDailyReverse.day(at);
  function entryStats(value) {
    if(value===undefined)return {focusClicks:0,selectedBatchIds:[],dailyRoundIds:[],pendingSelected:null,pendingDaily:null};
    if(!value || !Number.isSafeInteger(value.focusClicks) || value.focusClicks<0 ||
      !['selectedBatchIds','dailyRoundIds'].every(key=>Array.isArray(value[key])&&value[key].every(id=>typeof id==='string')&&new Set(value[key]).size===value[key].length) ||
      !['pendingSelected','pendingDaily'].every(key=>value[key]===null||typeof value[key]==='string'))throw Error('复习入口次数记录异常，原数据已保留。');
    return value;
  }
  function root(state) {
    const value = state.reviewAdmission;
    if (value === undefined) return { version: 1, daily: [], focus: [], lastClicked: null };
    if (!value || value.version !== 1 || !Array.isArray(value.daily) || !Array.isArray(value.focus) ||
        [...value.daily, ...value.focus].some(record => !record || typeof record.day !== 'string' || !Number.isFinite(record.completedAt)) ||
        (value.relearning !== undefined && (!Array.isArray(value.relearning) || value.relearning.some(record => !record || typeof record.day !== 'string' || !Number.isFinite(record.completedAt) || typeof record.batchId !== 'string'))) ||
        (value.focusClickedDays !== undefined && (!Array.isArray(value.focusClickedDays) || value.focusClickedDays.some(value => typeof value !== 'string'))) ||
        (value.lastClicked !== null && (!value.lastClicked || !['daily', 'focus'].includes(value.lastClicked.system) || !Number.isFinite(value.lastClicked.at)))) {
      throw Error('今日复习准入记录异常，请先导出 JSON 保留数据并核查。');
    }
    entryStats(value.entryStats);return value;
  }
  function edit(state) {
    const value = JSON.parse(JSON.stringify(root(state))); state.reviewAdmission = value; return value;
  }
  function entryCounts(state) {
    const value=entryStats(root(state).entryStats);
    return {selected:value.selectedBatchIds.length,daily:value.dailyRoundIds.length,focus:value.focusClicks};
  }
  function entrySuffix(state,system) {
    const count=entryCounts(state)[system];return count ? `（${count}次）` : '';
  }
  function trackEntry(state,system) {
    const id=system==='selected'?state.relearning?.id:system==='daily'?state.dailyReverseReview?.round?.id:null;
    if(typeof id!=='string')return;
    const data=edit(state);data.entryStats=entryStats(data.entryStats);
    data.entryStats[system==='selected'?'pendingSelected':'pendingDaily']=id;
  }
  function countFocusClick(state) {
    const data=edit(state);data.entryStats=entryStats(data.entryStats);
    if(!Number.isSafeInteger(data.entryStats.focusClicks+1))throw Error('复习入口次数超出有效范围。');
    data.entryStats.focusClicks++;
  }
  function completeEntry(data,system,id) {
    if(!data.entryStats)return;
    const value=entryStats(data.entryStats),pending=system==='selected'?'pendingSelected':'pendingDaily',ids=system==='selected'?value.selectedBatchIds:value.dailyRoundIds;
    if(value[pending]!==id)return;
    if(!ids.includes(id))ids.push(id);
    value[pending]=null;
  }
  function markClicked(state, system, at = Date.now()) {
    if (!['daily', 'focus'].includes(system)) throw Error('复习系统入口无效。');
    const data = edit(state);
    data.lastClicked = { system, at };
    if (system === 'focus') {
      const days = data.focusClickedDays || [];
      if (!days.includes(day(at))) data.focusClickedDays = [...days, day(at)];
    }
  }
  function shouldAnimateFocus(state, at = Date.now()) {
    return needsReview(state, at);
  }
  function recordDaily(state, at = Date.now()) {
    const round = state.dailyReverseReview?.round;
    if (!global.PocketDailyReverse.complete(round, day(at))) return;
    const data = edit(state);
    completeEntry(data,'daily',round.id);
    if (!data.daily.some(record => record.day === round.day)) data.daily.push({ day: round.day, completedAt: round.completedAt, roundId: round.id });
  }
  function recordFocus(state, groupId, runId, at = Date.now()) {
    const focus = global.PocketFocusReview;
    const data = focus.root(state), group = focus.findGroup(state, groupId), run = group?.runs.find(item => item.id === runId);
    if (run?.progressVersion === 1 && (run.completedCount !== run.members?.length || run.questionIndex !== run.members?.length ||
        run.questionProgress?.length !== run.members?.length || run.questionProgress.some(item => (!item.outputCompleted &&
          !(['removed', 'inactive'].includes(item.resolution) && item.processedAt === item.completedAt)) || !Number.isFinite(item.completedAt)))) return;
    if (!run || !run.outputCompleted || (!run.videoCompleted && !run.videoSkipped) || !Number.isFinite(run.startedAt) ||
        run.completedAt !== at || run.completedAt < run.startedAt || !run.members?.length ||
        !run.members.some(member => (run.progressVersion !== 1 || run.questionProgress.some(record => record.questionId === member.id && record.outputCompleted)) &&
          data.questions.find(question => question.id === member.id)?.status === 'active' && focus.locate(state, member))) return;
    const value = edit(state), today = day(at);
    if (!value.focus.some(record => record.day === today)) value.focus.push({ day: today, completedAt: at, groupId, runId });
  }
  function recordRelearning(state, at = Date.now()) {
    const batch = state.relearning;
    if (!batch || batch.completedAt !== at || batch.phase !== 'complete' || !batch.queue.length ||
        batch.queue.some(item => !state.materials.some(material => material.id === item.materialId &&
          Number.isSafeInteger(material.relearningCount) && material.relearningCount > 0 &&
          material.relearningHistory?.some(record => record.taskId === item.taskId && record.batchId === batch.id && record.completedAt === at)))) return;
    if(root(state).entryStats?.pendingSelected===batch.id)completeEntry(edit(state),'selected',batch.id);
    if (status(state, at).unlocked) return;
    const data = edit(state);
    (data.relearning ||= []).push({ day: day(at), completedAt: at, batchId: batch.id });
  }
  function status(state, at = Date.now()) {
    const data = root(state), today = day(at), daily = global.PocketDailyReverse;
    const legacy = [state.dailyReverseReview?.round, ...(state.dailyReverseReview?.history || [])].find(round => daily.complete(round, today));
    const dailyRecord = data.daily.find(record => record.day === today), focusRecord = data.focus.find(record => record.day === today);
    const dailyAt = dailyRecord?.completedAt ?? legacy?.completedAt ?? null, focusAt = focusRecord?.completedAt ?? null;
    const relearningAt = data.relearning?.find(record => record.day === today)?.completedAt ?? null;
    return { day: today, lastClicked: data.lastClicked, dailyCompleted: dailyAt !== null, dailyCompletedAt: dailyAt,
      focusCompleted: focusAt !== null, focusCompletedAt: focusAt, relearningCompleted: relearningAt !== null,
      unlocked: dailyAt !== null || focusAt !== null || relearningAt !== null };
  }
  function needsReview(state, at = Date.now()) {
    return global.PocketDailyReverse.needsReview(state, at) && !status(state, at).unlocked;
  }
  const names = { daily: '每日正序复习', focus: '重点复习系统' };
  function lines(state, at = Date.now()) {
    const current = status(state, at), completed = [];
    if (current.dailyCompleted) completed.push(names.daily);
    if (current.focusCompleted) completed.push(names.focus);
    return ['最近点击：' + (names[current.lastClicked?.system] || '暂无记录'),
      '今日完成：' + (completed.join('、') || '未完成'), '今日新增资料：' + (current.unlocked ? '已解锁' : '待复习')];
  }
  global.PocketReviewAdmission = Object.freeze({ root, markClicked, shouldAnimateFocus, recordDaily, recordFocus, recordRelearning, status, needsReview, lines,entryCounts,entrySuffix,trackEntry,countFocusClick });
})(globalThis);

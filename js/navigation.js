/* pocket-build */
globalThis.PocketBuild?.register("js/navigation.js", "2026.12.06-archive-diag.1-c6e95c1b9ae8", "5e7c7562a84d7dcfb305bef596074174cec861cdb2fc998cf08bbdba71b9c55e");
(function () {
  'use strict';
  const pocketLocalStore = globalThis.PocketEnvironment.requireStorage();
  const KEY = 'pocket-last-view-v1';
  const HISTORY_KEY = 'pocket-view-history-v1';
  const pages = new Set(['home','learning','listening','output-sop','summary-cards','independent-practice','training','practice','learned-content','new-material-locked','daily-review','device-principles','storage-cleanup-guide','focus-review','quick-material','learning-question-removal','relearning','video-learning','output-video-assistance','video-learning-modes']);
  let initial = {page:'learning'}, context = null, pocket = {page:'learning'};
  try {
    const saved = JSON.parse(pocketLocalStore.getItem(KEY) || 'null');
    if (saved && pages.has(saved.page)) initial = saved;
  } catch (_) {}
  const handlers = {};
  let last = initial, restoring = false, booting = true, goingBack = false, history = [];
  try {
    const saved = JSON.parse(pocketLocalStore.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) history = saved.filter(view => view && pages.has(view.page)).slice(-40);
  } catch (_) {}
  const signature = view => JSON.stringify([view.page,view.view,view.model,view.level,view.stage,view.method,
    view.outputPage || '',view.draftPage || '',view.subject,view.localDate,view.context,view.sourceContext,view.focusGroup,view.questionList === true,view.videoId,view.learningMode]);
  function saveHistory() {
    try {globalThis.PocketCloudSignal?.ensureReady(); pocketLocalStore.setItem(HISTORY_KEY,JSON.stringify(history)); globalThis.PocketCloudSignal?.saved(HISTORY_KEY);} catch (_) {}
    const back = document.getElementById('pocket-back-button'); if (back) back.disabled = !history.length;
  }
  function remember(view) {
    const base = ['home','learning','listening','learned-content','new-material-locked','daily-review','relearning','focus-review'].includes(view.page);
    const next = {...view,context,...(!base ? {underlying:pocket} : {})};
    if (!booting && !restoring && !goingBack && signature(last) !== signature(next)) {
      history.push(last); history = history.slice(-40); saveHistory();
    }
    last = next;
    if (['home','learning','listening','learned-content','new-material-locked','daily-review','relearning','focus-review'].includes(next.page)) pocket = next;
    if (!restoring && !booting) {
      try { globalThis.PocketCloudSignal?.ensureReady(); pocketLocalStore.setItem(KEY,JSON.stringify(next)); globalThis.PocketCloudSignal?.saved(KEY); } catch (_) {}
    }
  }
  function hideTools() {
    ['practice-tool','training-sop','output-sop','video-learning-view','summary-cards','independent-practice','device-principles','storage-cleanup-guide','focus-review','quick-material','learning-question-removal','relearning','video-learning-system','output-video-assistance','video-learning-modes'].forEach(id => {
      const node = document.getElementById(id); if (node) node.hidden = true;
    });
    const main = document.getElementById('pocket-main'); if (main) main.hidden = false;
  }
  function restore() {
    restoring = true;
    try {
      closeTemporary();
      hideTools(); handlers.home?.({page:'home'});
      window.scrollTo?.(0,0);
    } finally {
      restoring = false; booting = false;
    }
  }
  window.PocketNavigation = {
    resetLocalTest() {
      globalThis.PocketLocalTestTools.assertAllowed();
      history = []; context = null; initial = last = pocket = { page: 'home' };
      booting = false; restoring = false; goingBack = false;
    },
    remember, restore, hideTools, checkpoint, back: goBack,
    resumeLearning(view) {
      restoring = true;
      try {
        hideTools();
        if (view.underlying) handlers[view.underlying.page]?.(view.underlying);
        if (!handlers[view.page] || handlers[view.page](view) === false) handlers.home?.({page:'home'});
      } catch (_) {
        hideTools(); handlers.home?.({page:'home'});
      } finally { restoring = false; }
      try { pocketLocalStore.setItem(KEY, JSON.stringify(last)); } catch (_) {}
    },
    refresh(beforeRender) {
      const current = last;
      restoring = true;
      try { beforeRender?.(); handlers[current.page]?.(current); } finally { restoring = false; }
    },
    current:()=>last,
    taskView:()=>[last,...history.slice().reverse(),initial].find(view=>
      view && (view.page==='learning' && (!view.context?.step || view.context.step==='output') ||
      view.page==='daily-review' || view.page==='relearning' || view.page==='focus-review' && view.focusGroup)),
    navigate(view) {
      const handler=handlers[view.page];if(!handler)return false;
      checkpoint();const previous=last;restoring=true;
      try{hideTools();handler(view);}finally{restoring=false;}
      history.push(previous);history=history.slice(-40);saveHistory();remember(last);return true;
    },
    read: () => ({page:'home'}),
    pocket: () => pocket,
    setContext: value => {context=value;},
    register: (page,handler) => {handlers[page]=handler;}
  };
  const home = document.getElementById('pocket-home-button');
  function closeTemporary() {
    document.activeElement?.blur?.();
    document.querySelectorAll('#pocket-settings, #pocket-settings details').forEach(node => { node.open = false; });
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  }
  let returningHome = false;
  home?.addEventListener('click', async () => {
    if (returningHome) return;
    returningHome = true;
    try {
      document.activeElement?.blur?.();
      await new Promise(resolve => window.setTimeout(resolve,0));
      if (globalThis.PocketDeviceSyncUI?.hasUnsubmitted()) {
        window.alert('存在尚未提交的输入，请先在原页面保存。当前输入及学习数据均已保留。');
        return;
      }
      closeTemporary();
      hideTools(); handlers.home?.({page:'home'}); window.scrollTo?.(0,0);
      if (globalThis.PocketEnvironment.mode === 'cloud-sync') globalThis.PocketLearningContinuation?.foreground();
    } finally { returningHome = false; }
  });
  const back = document.getElementById('pocket-back-button');
  back?.addEventListener('click',goBack);
  function goBack() {
    const fromFocusReview = last.page === 'focus-review';
    let previous = history.pop();
    if (previous?.page === 'learning' && previous.context && JSON.stringify(previous.context) !== JSON.stringify(context)) {
      if (previous.context.step === 'basic' && context?.step === 'grouping' && previous.context.materialId === context.materialId) {
        previous = {...previous,draftPage:'basic'};
      } else previous = {...previous,sourceContext:previous.sourceContext || previous.context};
    }
    if (!previous) {saveHistory();return;}
    goingBack = true;
    try {
      hideTools();
      if (previous.underlying && ['home','learning','listening','learned-content','new-material-locked','daily-review','relearning','focus-review'].includes(previous.underlying.page)) handlers[previous.underlying.page]?.(previous.underlying);
      handlers[previous.page]?.(previous);
      if (fromFocusReview) (previous.openDetails || []).forEach(id => { const node = document.getElementById(id); if (node?.tagName === 'DETAILS') node.open = true; });
      window.scrollTo?.(0,previous.scrollY || 0);
    } finally {goingBack = false;saveHistory();}
  }
  document.addEventListener?.('DOMContentLoaded',restore,{once:true});
  function checkpoint() {
    if (booting || restoring || last.page === 'home') return;
    const openDetails = Array.from(document.querySelectorAll?.('details[id]') || []).filter(node => node.open).map(node => node.id);
    remember({...last,scrollY:window.scrollY || 0,openDetails});
  }
  window.addEventListener?.('pagehide',checkpoint);
  document.addEventListener?.('toggle',checkpoint,true);
  document.addEventListener?.('visibilitychange', () => {if (document.hidden) checkpoint();});
})();

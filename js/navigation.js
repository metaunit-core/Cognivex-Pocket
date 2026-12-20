/* pocket-build */
globalThis.PocketBuild?.register("js/navigation.js", "2026.12.06-archive-diag.1-226abf448583", "4820800e01c69b1ae97cf9df4aa7683ceaf80d3e166482901509ae8af0e2ab5b");
(function () {
  'use strict';
  const pocketLocalStore = globalThis.PocketEnvironment.requireStorage();
  const KEY = 'pocket-last-view-v1';
  const HISTORY_KEY = 'pocket-view-history-v1';
  const SCENE_KEY = 'pocket-local-scene-v1';
  const pages = new Set(['home','learning','listening','output-sop','summary-cards','independent-practice','training','practice','learned-content','new-material-locked','daily-review','device-principles','storage-cleanup-guide','focus-review','quick-material','learning-question-removal','relearning','video-learning','output-video-assistance','video-learning-modes']);
  let initial = {page:'learning'}, context = null, pocket = {page:'learning'};
  try {
    const saved = JSON.parse(pocketLocalStore.getItem(KEY) || 'null');
    if (saved && pages.has(saved.page)) initial = saved;
  } catch (_) {}
  const handlers = {};
  let last = initial, restoring = false, booting = true, goingBack = false, history = [];
  let sceneEpoch = 0, sceneTask = Promise.resolve(), sceneRendering = false;
  const restoredDetails = new WeakSet();
  try {
    const saved = JSON.parse(pocketLocalStore.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(saved)) history = saved.filter(view => view && pages.has(view.page)).slice(-40);
  } catch (_) {}
  const signature = view => JSON.stringify([view.page,view.view,view.model,view.level,view.stage,view.method,
    view.outputPage || '',view.draftPage || '',view.subject,view.localDate,view.context,view.sourceContext,view.focusGroup,view.questionList === true,view.videoId,view.learningMode]);
  const sceneSignature = view => JSON.stringify([signature(view),view.underlying ? signature(view.underlying) : null]);
  function scenePosition(view, state = JSON.parse(pocketLocalStore.getItem('cognivex-pocket-state') || 'null')) {
    if (!state || !Array.isArray(state.materials)) return null;
    return globalThis.PocketLearningContinuation?.localScene(view,state) || null;
  }
  function updateScene() {
    if (booting || restoring) return sceneTask;
    const token = ++sceneEpoch;
    sceneTask = Promise.resolve().then(async () => {
      if (token !== sceneEpoch) return;
      const view = last, stored = pocketLocalStore.getItem(KEY);
      if (!stored || sceneSignature(JSON.parse(stored)) !== sceneSignature(view)) return;
      const position = scenePosition(view);
      const memory = globalThis.PocketLearningMemoryEvidence?.snapshot?.();
      if (!memory) return;
      if (JSON.stringify(scenePosition(view,memory)?.anchor) !== JSON.stringify(position?.anchor)) return;
      if (!position) { pocketLocalStore.removeItem(SCENE_KEY); return; }
      const scope = JSON.stringify(position.anchor);
      const [routeHash,scopeHash] = await Promise.all([globalThis.PocketCloudBackup.sha(sceneSignature(view)),globalThis.PocketCloudBackup.sha(scope)]);
      if (token !== sceneEpoch || stored !== pocketLocalStore.getItem(KEY) || JSON.stringify(scenePosition(last)?.anchor) !== scope) return;
      pocketLocalStore.setItem(SCENE_KEY,JSON.stringify({version:1,routeHash,scopeHash}));
    }).catch(() => {});
    return sceneTask;
  }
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
      void updateScene();
    }
  }
  function hideTools() {
    globalThis.PocketStudyGuides?.close();
    ['practice-tool','training-sop','output-sop','video-learning-view','summary-cards','independent-practice','device-principles','storage-cleanup-guide','focus-review','quick-material','learning-question-removal','relearning','video-learning-system','output-video-assistance','video-learning-modes'].forEach(id => {
      const node = document.getElementById(id); if (node) node.hidden = true;
    });
    const main = document.getElementById('pocket-main'); if (main) main.hidden = false;
  }
  async function restore() {
    let stored = null, evidence = null;
    try { stored = pocketLocalStore.getItem(KEY); evidence = pocketLocalStore.getItem(SCENE_KEY); } catch (_) {}
    const token = ++sceneEpoch;
    restoring = true;
    try {
      closeTemporary();
      hideTools(); handlers.home?.({page:'home'});
      window.scrollTo?.(0,0);
    } finally {
      restoring = false; booting = false;
    }
    try {
      const record = JSON.parse(evidence || 'null'), view = JSON.parse(stored || 'null');
      if (record?.version !== 1 || !view || view.page === 'home' || !handlers[view.page]) return;
      globalThis.PocketDeviceSync?.recoveryReady();
      globalThis.PocketCloudSignal?.ensureReady();
      const position = scenePosition(view);
      if (!position) return;
      const scope = JSON.stringify(position.anchor);
      const [routeHash,scopeHash] = await Promise.all([globalThis.PocketCloudBackup.sha(sceneSignature(view)),globalThis.PocketCloudBackup.sha(scope)]);
      if (token !== sceneEpoch || stored !== pocketLocalStore.getItem(KEY) || evidence !== pocketLocalStore.getItem(SCENE_KEY) ||
          record.routeHash !== routeHash || record.scopeHash !== scopeHash || JSON.stringify(scenePosition(view)?.anchor) !== scope ||
          globalThis.PocketDeviceSyncUI?.hasUnsubmitted?.()) return;
      globalThis.PocketDeviceSync?.recoveryReady();
      globalThis.PocketCloudSignal?.ensureReady();
      restoring = sceneRendering = true;
      hideTools();
      if (position.view.underlying) handlers[position.view.underlying.page]?.(position.view.underlying);
      if (handlers[position.view.page]?.(position.view) === false) throw Error('学习现场已失效。');
      for (const id of view.openDetails || []) {
        const node = document.getElementById(id);
        if (node?.tagName === 'DETAILS' && !node.open && !node.closest('#pocket-settings, dialog')) { restoredDetails.add(node); node.open = true; }
      }
      document.activeElement?.blur?.();
      window.scrollTo?.(0,Number.isFinite(view.scrollY) && view.scrollY >= 0 ? view.scrollY : 0);
    } catch (_) { restoring = true; hideTools(); handlers.home?.({page:'home'}); }
    finally { sceneRendering = false; restoring = false; }
  }
  window.PocketNavigation = {
    resetLocalTest() {
      globalThis.PocketLocalTestTools.assertAllowed();
      history = []; context = null; initial = last = pocket = { page: 'home' };
      booting = false; restoring = false; goingBack = false;
    },
    remember, restore, hideTools, checkpoint, back: goBack, updateScene,
    sceneReady: () => sceneTask,
    isRestoringScene: () => sceneRendering,
    finishSession() {
      const homeView = JSON.stringify({page:'home'});
      pocketLocalStore.setItem(KEY,homeView);
      if (pocketLocalStore.getItem(KEY) !== homeView) throw Error('无法保存安全退出后的主页状态。');
      sceneEpoch++;
      restoring = true;
      try { hideTools(); handlers.home?.({page:'home'}); } finally { restoring = false; }
    },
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
      void updateScene();
    },
    refresh(beforeRender) {
      const current = last;
      restoring = true;
      try { beforeRender?.(); handlers[current.page]?.(current); } finally { restoring = false; }
      void updateScene();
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
    if (globalThis.PocketStudyGuides?.back()) return;
    if (globalThis.PocketVideoModes?.backToHub?.()) return;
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
    if (globalThis.PocketStudyGuides?.active()) return;
    if (booting || restoring || last.page === 'home') return;
    const openDetails = Array.from(document.querySelectorAll?.('details[id]') || []).filter(node => node.open && !node.closest('#pocket-settings, dialog')).map(node => node.id);
    remember({...last,scrollY:window.scrollY || 0,openDetails});
  }
  window.addEventListener?.('pagehide',checkpoint);
  document.addEventListener?.('toggle',event => {
    if (globalThis.PocketStudyGuides?.isReadOnlyToggle(event)) return;
    if (restoredDetails.has(event.target)) {restoredDetails.delete(event.target);return;}
    if (!event.target?.closest?.('#pocket-settings, dialog')) checkpoint();
  },true);
  document.addEventListener?.('visibilitychange', () => {if (document.hidden) checkpoint();});
})();

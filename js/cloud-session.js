/* pocket-build */
globalThis.PocketBuild?.register("js/cloud-session.js", "2026.12.06-archive-diag.1-8f65f191a990", "5c6df846af96c530f02a5ed70c691297eb02afc7faa6163bdd52dba704415590");
(function (global) {
  'use strict';
  const core = ['cognivex-pocket-state', 'pocket-training-sop-model-v1', 'pocket-listening-start-v1'];
  const positionKey = 'pocket-learning-continuation-v1';
  const store = global.PocketEnvironment.requireStorage();
  const local = () => global.PocketEnvironment.mode !== 'cloud-sync';
  const read = key => JSON.parse(store.getItem(key) || 'null');
  const base = () => read('pocket-device-sync-v1');
  const localText = () => JSON.stringify(core.map(key => [key, store.getItem(key)]));
  const same = (left, right) => ['generation', 'revision', 'snapshotId'].every(key => left?.[key] === right?.[key]);
  let state = {kind:'unknown', reason:'正在核验云端账号…'}, checkedAt = 0, checkedBase = '', remote = null;
  let pending = null, epoch = 0, unsubscribe = null, restoreDepth = 0, replayDepth = 0, exited = false, busy = false;
  let dialog, message, primary, secondary, exitButton, heading, footer;
  const inputEpoch = new WeakMap();
  let versionTask = null, versionEpoch = 0, scheduled = null;
  const transient = error => ['unavailable','deadline-exceeded','network-request-failed','auth/network-request-failed','CLOUD_VERSION_TIMEOUT'].includes(error?.code);
  function invalidateVersion() { versionEpoch++; versionTask = null; global.PocketDeviceStatus?.invalidateVersion(); }
  function readVersion({uid, generation, scope, read: fetchVersion, current}) {
    const key = JSON.stringify([uid,generation,scope,global.PocketEnvironment.mode]);
    if (versionTask?.key === key) return versionTask.promise;
    if (versionTask) invalidateVersion();
    const token = versionEpoch;
    const ensure = () => { if (token !== versionEpoch || local() || !current()) throw Error('云端核验会话已变化，旧结果已忽略。'); };
    const promise = (async () => {
      for (let attempt = 0; ; attempt++) {
        let timer;
        try {
          ensure();
          const result = await Promise.race([Promise.resolve().then(fetchVersion), new Promise((_, reject) => {
            timer = setTimeout(() => reject(Object.assign(Error('云端版本核验超时，请重新核验。'),{code:'CLOUD_VERSION_TIMEOUT'})),12000);
          })]);
          ensure(); return result;
        } catch (error) {
          clearTimeout(timer);
          ensure();
          if (!transient(error) || attempt >= 2) throw error;
          await new Promise(resolve => setTimeout(resolve,500 * 2 ** attempt));
          ensure();
        } finally { clearTimeout(timer); }
      }
    })();
    const task = {key,promise}; versionTask = task;
    const release = () => setTimeout(() => { if (versionTask === task) versionTask = null; },0);
    promise.then(release,release);
    return promise;
  }
  const safe = '#pocket-settings, #cloud-archive-actions, #cloud-session-dialog, #controlled-cloud-confirm, #pocket-home-button, #pocket-exit-button, #cloud-account-retry, .review-question-template, .basic-review-fold-toggle, .question-failure-toggle, .question-reflection-toggle, #video-learning-system .question-inner-toggle, #video-learning-system .question-advanced > summary';
  function publish(kind, reason) {
    state = {kind, reason};
    global.PocketDeviceSyncUI?.sessionState?.(state);
    if (dialog?.open && !exited && heading.textContent !== '请先保存至云端') present();
  }
  function valid() {
    const receipt = read('pocket-current-receive-finish-v1');
    const recovery = read('pocket-controlled-cloud-recovery-v1');
    return !exited && state.kind === 'ready' && !store.getItem('pocket-device-sync-journal-v1') && !store.getItem('pocket-relearning-repair-journal-v1') && !(receipt && receipt.value?.phase !== 'complete') && !(recovery && recovery.value?.phase !== 'complete') && checkedAt > 0 && performance.now() - checkedAt < 5000 && checkedBase === store.getItem('pocket-device-sync-v1') && global.navigator.onLine !== false;
  }
  function assertWrite(key) {
    if (local() || restoreDepth || ![...core, positionKey].includes(key)) return;
    if (valid()) return;
    void check();
    show();
    throw Object.assign(Error('学习写入已暂停：' + (exited ? '已安全退出，请先继续学习。' : state.reason) + ' 原有数据和输入均保留。'), {code:'CLOUD_SESSION_LOCKED'});
  }
  function invalidate(reason = '云端状态待核验') {
    invalidateVersion();
    epoch++; checkedAt = 0; pending = null; remote = null;
    unsubscribe?.(); unsubscribe = null;
    publish('unknown', reason);
  }
  async function check() {
    if (local()) { publish('local', '本地数据模式，不参与同步。'); return state; }
    if (pending) return pending;
    const token = epoch;
    const task = (async () => {
      let timer;
      try {
        const account = global.PocketDeviceCloud?.accountStatus?.();
        if (!account || account.state === 'loading') throw Error('正在核验云端账号，请稍后重试。');
        if (account.state !== 'signed-in') throw Error(account.reason || '请先登录云端账号。');
        const setup = global.PocketDeviceCloud?.dataStatus?.();
        if (setup?.state !== 'ready') throw Error(setup?.reason || '学习数据安全核验尚未完成，请重新核验。');
        const previous = store.getItem('pocket-device-sync-v1'), meta = base();
        if (!meta?.uid || typeof meta.base !== 'string') throw Error('本机同步基准或账号绑定不完整，原数据保留。');
        publish('checking', '正在核验云端版本…');
        const result = await Promise.race([global.PocketDeviceCloud.learningHead(), new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('云端版本核验超时，请重新核验。')), 40000);
        })]);
        if (token !== epoch) return state;
        if (store.getItem('pocket-device-sync-v1') !== previous) throw Error('核验期间同步基准变化，请重新核验。');
        const {head, generation, uid} = result;
        if (uid !== meta.uid || head?.uid !== uid || generation?.uid !== uid || generation.protocolVersion !== 3 || generation.rulesVerified !== true ||
            head.generation !== meta.generation || generation.generation !== meta.generation || generation.lastRevision !== head.revision ||
            !Number.isSafeInteger(head.revision) || head.revision < meta.revision || !/^[a-f0-9]{64}$/.test(head.dataHash || '') ||
            head.revision === meta.revision && head.snapshotId !== meta.snapshotId || typeof head.snapshotId !== 'string') throw Error('云端版本、账号或绑定周期异常，已停止学习写入。');
        remote = head; checkedBase = previous; checkedAt = performance.now();
        const changed = !same(head, meta), positionChanged = await global.PocketLearningContinuation?.archivePending?.(uid);
        const localChanged = localText() !== meta.base || positionChanged;
        if (token !== epoch) return state;
        if (store.getItem('pocket-device-sync-v1') !== previous) throw Error('核验期间同步基准变化，请重新核验。');
        const receipt = read('pocket-current-receive-finish-v1');
        if (store.getItem('pocket-device-sync-journal-v1') || store.getItem('pocket-relearning-repair-journal-v1') || receipt && receipt.value?.phase !== 'complete') publish('protected', '存在未完成事务，请使用原从云端接续或事务证据导出入口处理。');
        else if (meta.conflict || changed && localChanged) publish('conflict', '双方存在不同的新进度或既有冲突，已暂停学习写入；请使用现有冲突诊断和安全备份。');
        else {
          const checkedDevices = await global.PocketDeviceStatus?.check(result);
          if (token !== epoch) return state;
          if (store.getItem('pocket-device-sync-v1') !== previous) throw Error('核验期间同步基准变化，请重新核验。');
          const devices = global.PocketDeviceStatus?.state?.() || checkedDevices;
          if (devices?.peerConflict) publish('conflict', devices.reason);
          else if (devices?.blocked) publish('peer-dirty', devices.reason);
          else if (changed) publish('newer', '云端存在更新的学习进度。请先从云端接续。');
          else publish('ready', '云端版本已核验');
        }
        if (!unsubscribe) unsubscribe = global.PocketDeviceCloud.watchLearningHead(head => {
          if (token !== epoch || local()) return;
          if (!same(head, remote) || head?.dataHash !== remote?.dataHash) {
            invalidateVersion(); epoch++; pending = null; unsubscribe?.(); unsubscribe = null;
            checkedAt = 0; publish('unknown', '检测到云端版本变化，正在重新核验。'); foreground();
          }
        }, error => { if (token === epoch) { invalidate('云端监听中断：' + error.message + '，请重新核验。'); } });
      } catch (error) { if (token === epoch) { checkedAt = 0; publish('unknown', error.message); } }
      finally { clearTimeout(timer); }
      return state;
    })();
    pending = task;
    try { return await task; } finally { if (pending === task) pending = null; }
  }
  function createDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog'); dialog.id = 'cloud-session-dialog'; dialog.className = 'cloud-session-dialog';
    dialog.innerHTML = '<h2></h2><p class="cloud-session-message"></p><p class="cloud-session-error" role="status"></p><button type="button" data-session="primary"></button><button type="button" data-session="secondary"></button><p class="cloud-session-footer"></p>';
    document.body.append(dialog);
    heading = dialog.querySelector('h2'); message = dialog.querySelector('.cloud-session-message'); footer = dialog.querySelector('.cloud-session-footer');
    primary = dialog.querySelector('[data-session="primary"]'); secondary = dialog.querySelector('[data-session="secondary"]');
    dialog.addEventListener('cancel', event => { if (busy || exited) event.preventDefault(); });
    secondary.addEventListener('click', () => { if (!busy) dialog.close(); });
    primary.addEventListener('click', async () => {
      if (busy) return;
      busy = true; primary.disabled = secondary.disabled = true;
      const mode = primary.dataset.mode;
      dialog.querySelector('.cloud-session-error').textContent = '';
      try {
        if (mode === 'continue') {
          exited = false; dialog.close(); invalidate(); await check(); if (!valid()) show();
        } else if (mode === 'retry') {
          const account = global.PocketDeviceCloud?.accountStatus?.(), setup = global.PocketDeviceCloud?.dataStatus?.();
          if (account?.state !== 'signed-in' || setup?.state !== 'ready') await global.PocketDeviceCloud?.retryAccount();
          await check(); present();
        } else {
          dialog.close();
          const success = await global.PocketDeviceSyncUI.archiveAction(mode === 'save' ? 'save' : 'load');
          checkedAt = 0; await check();
          if (success && mode === 'save') await finishExit();
          else if (!success || !valid()) show();
        }
      } catch (error) { show(); dialog.querySelector('.cloud-session-error').textContent = error.message; }
      finally { busy = false; primary.disabled = secondary.disabled = false; }
    });
  }
  function present() {
    createDialog();
    heading.textContent = state.kind === 'newer' ? '请先从云端接续' : '学习数据安全保护';
    message.textContent = state.kind === 'newer' ? '云端存在更新的学习进度。\n\n请先从云端拉取最新学习数据，否则可能造成数据冲突，影响正常学习。' : state.reason;
    primary.textContent = ['newer','protected'].includes(state.kind) ? '立即从云端接续' : '重新核验';
    primary.dataset.mode = ['newer','protected'].includes(state.kind) ? 'load' : 'retry';
    secondary.textContent = '返回当前页面'; secondary.hidden = false;
    footer.textContent = '成功接续后，系统自动解除锁定。未提交输入及原数据保留；可返回主页进入设置中的数据保护功能。';
  }
  function show() {
    if (local() || !document.body) return;
    if (exited) return;
    present(); if (!dialog.open) dialog.showModal();
  }
  async function finishExit() {
    if (global.PocketDeviceSyncUI?.hasUnsubmitted()) throw Error('存在尚未提交的输入，请返回原页面保存；输入已保留。');
    await check();
    if (!local() && !valid()) { show(); return; }
    const meta = base(), changed = !local() && (localText() !== meta.base || await global.PocketLearningContinuation?.archivePending?.(meta.uid));
    createDialog();
    if (changed) {
      heading.textContent = '请先保存至云端';
      message.textContent = '当前学习进度尚未保存至云端。请先保存最新学习数据，避免切换设备时产生数据冲突。';
      primary.textContent = '保存至云端'; primary.dataset.mode = 'save'; secondary.hidden = false; secondary.textContent = '取消退出，继续学习';
      footer.textContent = '保存成功后，方可安全退出。';
    } else {
      global.PocketNavigation?.finishSession?.();
      exited = true; heading.textContent = '已安全退出';
      message.textContent = local() ? '本机学习数据保留。现在可以安全关闭系统。' : '最新学习进度已保存至云端\n\n下次打开Pocket，即可接续学习。\n\n现在可以安全关闭系统。';
      primary.textContent = '继续学习'; primary.dataset.mode = 'continue'; secondary.hidden = true; footer.textContent = '';
    }
    if (!dialog.open) dialog.showModal();
  }
  async function exit() {
    if (busy) return;
    try {
      if (global.PocketDeviceSyncUI?.hasUnsubmitted()) throw Error('存在尚未提交的输入，请先在原页面保存。当前输入及学习数据均已保留。');
      await check();
      if (!local() && !valid()) { show(); return; }
      await global.PocketLearningContinuation?.capture?.({savedInput:true});
      await finishExit();
    } catch (error) { show(); if (dialog) dialog.querySelector('.cloud-session-error').textContent = error.message; }
  }
  function intercept(event) {
    if (local() || replayDepth || event.target.closest?.(safe)) return;
    const target = event.type === 'submit' ? event.target : event.target.closest?.('button, a, summary, input, textarea, select, [contenteditable="true"]');
    if (!target) return;
    if (state.kind === 'peer-dirty' && event.type === 'click' && target.matches?.('#learned-material-details, .video-link-edit, summary')) return;
    if (event.type === 'click' || event.type === 'submit') {
      event.preventDefault(); event.stopImmediatePropagation();
      if (busy || exited) return;
      busy = true;
      const navigationOnly = event.type === 'click' && (target.tagName === 'SUMMARY' ||
        ['practice-readiness-button','external-information-entry','active-recall-entry','learning-tips','learning-habits-back','active-recall-back'].includes(target.id) ||
        target.matches?.('.habits-fold-toggle, .video-boundary-toggle'));
      void (navigationOnly && valid() ? Promise.resolve(state) : check()).then(() => {
        if (!valid()) { show(); return; }
        replayDepth++;
        try {
          if (!target.isConnected) return;
          if (event.type === 'submit') target.requestSubmit(event.submitter || undefined);
          else { target.click(); if (['INPUT','TEXTAREA','SELECT'].includes(target.tagName)) target.focus(); }
        } finally { replayDepth--; }
        setTimeout(() => { void global.PocketLearningContinuation?.capture?.().catch(() => {}); }, 0);
      }).finally(() => { busy = false; });
    } else if (!valid()) {
      event.stopImmediatePropagation();
      if (event.type === 'beforeinput') { void check(); return; }
      global.PocketDeviceSyncUI?.preserveInput?.(target);
      const token = (inputEpoch.get(target) || 0) + 1, value = JSON.stringify([target.value,target.checked,target.textContent]);
      inputEpoch.set(target, token);
      void check().then(() => {
        if (!valid()) { show(); return; }
        if (!target.isConnected || inputEpoch.get(target) !== token || JSON.stringify([target.value,target.checked,target.textContent]) !== value) return;
        replayDepth++;
        try { target.dispatchEvent(new Event(event.type,{bubbles:true,cancelable:true})); } finally { replayDepth--; }
      });
    }
  }
  for (const name of ['click','submit','beforeinput','input','change']) document.addEventListener(name, intercept, true);
  const foreground = () => {
    if (local()) return;
    checkedAt = 0;
    if (scheduled !== null) return;
    scheduled = setTimeout(() => {
      scheduled = null;
      if (local()) return;
      global.PocketDeviceCloud?.requestSync?.(0);
      global.PocketDeviceStatus?.schedule();
      void check();
    },0);
  };
  global.addEventListener('pageshow', foreground);
  global.addEventListener('online', foreground);
  global.addEventListener('offline', () => { invalidate(); if (!local()) publish('unknown', '网络不可用，请联网后重新核验。'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) foreground(); });
  document.addEventListener('DOMContentLoaded', () => {
    exitButton = document.createElement('button'); exitButton.id = 'pocket-exit-button'; exitButton.type = 'button'; exitButton.textContent = '⇥ 退出';
    document.getElementById('pocket-home-button')?.after(exitButton); exitButton.addEventListener('click', exit);
    document.getElementById('pocket-home-button')?.addEventListener('click', foreground);
    foreground();
  });
  global.PocketCloudSession = Object.freeze({check, invalidate, readVersion, invalidateVersion, schedule:foreground, assertWrite, state:() => ({...state,exited}),
    restore(work) { restoreDepth++; try { return work(); } finally { restoreDepth--; } },
    authChanged() { invalidate(); },
    ready() { void check(); },
    show, exit});
})(globalThis);

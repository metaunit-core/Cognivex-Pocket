/* pocket-build */
globalThis.PocketBuild?.register("js/device-sync-ui.js", "2026.12.06-archive-diag.1-f5c486b7e110", "972f22da8f4fc84b505451cfce5fe26b63c27113a4e9f29461aa19df50881ef7");
(function (global) {
  'use strict';
  const get = id => document.getElementById(id);
  const env = global.PocketEnvironment;
  const pending = new Set();
  const baselines = new WeakMap();
  const inputValue = node => JSON.stringify([node.value, node.checked]);
  const editable = node => node && (['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName) || node.isContentEditable);
  const snapshot = () => global.PocketDeviceSync.KEYS.map(key => env.requireStorage().getItem(key)).join('\u0000');
  const homeStatus = document.createElement('p');
  homeStatus.id = 'device-sync-status'; homeStatus.className = 'device-sync-status';
  homeStatus.setAttribute('role', 'status'); homeStatus.setAttribute('aria-live', 'polite');
  document.querySelector('.home-brand-header')?.after(homeStatus);
  const archive = document.createElement('section');
  archive.id = 'cloud-archive-actions'; archive.hidden = true;
  archive.innerHTML = '<p id="cloud-archive-time"></p><div class="cloud-archive-grid"><button type="button" data-action="save"><strong>保存至云端</strong><span>上传本机完整状态</span></button><button type="button" data-action="load"><strong>从云端接续</strong><span>恢复最新完整状态</span></button></div><p id="cloud-archive-result" role="status" aria-live="polite"></p>';
  homeStatus.after(archive);
  const archiveHint = document.createElement('p');archiveHint.id='cloud-archive-reminder';archiveHint.setAttribute('role','status');
  archive.append(archiveHint);
  let deviceView = null;
  const statusIcons = {
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
    download: '<path d="M7 17H6a4 4 0 0 1-1-8 7 7 0 0 1 13-1 5 5 0 0 1 0 10h-1M12 11v10m-3-3 3 3 3-3"/>',
    warning: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3v1"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
    tablet: '<rect x="3" y="2" width="18" height="20" rx="2"/><path d="M10 18h4"/>',
    shield: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6l8-4Z"/><path d="m8 12 3 3 5-6"/>'
  };
  function statusPresentation(value) {
    if (value?.kind === 'A') return {tone:'green',icon:'check'};
    if (value?.kind === 'B') return {tone:'red',icon:'upload'};
    if (value?.kind === 'C' || value?.kind === 'newer') return {tone:'gold',icon:'download'};
    if (value?.kind === 'D' || value?.kind === 'peer-dirty') return {tone:'red',icon:value.reason?.startsWith('平板存在') ? 'tablet' : value.reason?.startsWith('手机存在') ? 'phone' : 'warning'};
    if (value?.kind === 'E' || value?.kind === 'conflict' || value?.kind === 'protected' || value?.kind === 'F' && value.reason !== '同步安全状态待核验') return {tone:'red',icon:'warning'};
    return {tone:/失败|冲突|损坏|完整性异常|绑定周期异常|版本、账号或绑定周期异常/.test(value?.reason || '') ? 'red' : 'gray',icon:'shield'};
  }
  function decorateStatus(node, presentation) {
    const text = node.textContent;
    node.classList.remove('sync-status-card','sync-status-red','sync-status-gold','sync-status-green','sync-status-gray');
    if (!text || !presentation) { node.textContent = text; return; }
    node.classList.add('sync-status-card','sync-status-' + presentation.tone);
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true');
    icon.innerHTML = statusIcons[presentation.icon];
    const content = document.createElement('span'); content.className = 'sync-status-copy';
    const split = text === '本机与云端已核验一致；其他设备最新状态待核验' ? text.indexOf('；') + 1 : /^(手机|平板|其他设备)存在未上传的学习进度，/.test(text) ? text.indexOf('，') + 1 : 0;
    const primary = document.createElement('strong'); primary.textContent = split ? text.slice(0,split) : text; content.append(primary);
    if (split) {
      const secondary = document.createElement('span'); secondary.className = 'sync-status-detail';
      if (presentation.tone === 'green') secondary.classList.add('sync-status-muted');
      secondary.textContent = text.slice(split); content.append(secondary);
    }
    node.replaceChildren(icon,content);
  }
  function decorateHomeStatus() {
    let presentation = null;
    if (env.mode === 'cloud-sync') {
      const text = homeStatus.textContent;
      if (accountState === 'error' || dataState === 'error') presentation = {tone:'red',icon:'warning'};
      else if (session && text === session.reason && !['ready','local'].includes(session.kind)) presentation = statusPresentation(session);
      else if (/正在|尚未核验|状态待核验|同步尚未初始化/.test(text)) presentation = {tone:'gray',icon:'shield'};
      else if (/冲突|失败|操作未完成/.test(text)) presentation = {tone:'red',icon:'warning'};
      else if (/云端.*成功|保存至云端成功|云端数据已同步/.test(text)) presentation = {tone:'green',icon:'check'};
    }
    decorateStatus(homeStatus,presentation);
  }
  function showArchiveResult(text, tone) {
    const node = get('cloud-archive-result'); node.textContent = text;
    decorateStatus(node,{tone,icon:tone === 'green' ? 'check' : tone === 'red' ? 'warning' : 'shield'});
  }
  function archiveReminders(reminder = {unknown:true}) {
    const save=archive.querySelector('[data-action="save"]'),load=archive.querySelector('[data-action="load"]');
    const loadNeeded = reminder.load || session?.kind === 'newer';
    for(const [button,active] of [[save,reminder.save],[load,loadNeeded]]) {
      button.classList.toggle('cloud-archive-attention',!!active);
      button.classList.toggle('daily-review-attention',!!active);
    }
    save.querySelector('span').textContent=reminder.save?'有新进度尚未上传':'上传本机完整状态';
    load.querySelector('span').textContent=loadNeeded?'发现更新的云端存档':'恢复最新完整状态';
    archiveHint.textContent=[reminder.save?'离开本设备前，请保存最新学习进度':'',reminder.load?'开始学习前，请接续最新云端进度':'',
      reminder.conflict?'双方状态需核对，保留现有冲突保护，请勿覆盖':'',reminder.unknown?'云端状态待核验':''].filter(Boolean).join('；');
    if (deviceView && !reminder.conflict && !reminder.unknown) archiveHint.textContent = deviceView.reason;
    decorateStatus(archiveHint,deviceView && !reminder.conflict && !reminder.unknown ? statusPresentation(deviceView) : {tone:reminder.conflict || reminder.save ? 'red' : reminder.unknown ? 'gray' : reminder.load ? 'gold' : 'gray',icon:reminder.conflict ? 'warning' : reminder.save ? 'upload' : reminder.load && !reminder.unknown ? 'download' : 'shield'});
  }
  let archiveBusy = false, session = null;
  function confirmCloudRecovery() {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.id = 'controlled-cloud-confirm';
      dialog.className = 'controlled-cloud-confirm';
      dialog.innerHTML = '<h2>以云端学习进度为准？</h2><p>云端存档已通过完整性核验。</p><p>本机尚未上传的学习进度将被替换，原有数据及学习位置会先完整备份并核验。</p><div class="cloud-archive-grid"><button type="button" class="secondary" data-choice="cancel">取消</button><button type="button" data-choice="receive">从云端接续</button></div>';
      if (['E','F'].includes(global.PocketDeviceStatus?.state()?.kind)) {
        dialog.querySelector('h2').textContent = '使用最新云端进度？';
        const status = global.PocketDeviceStatus.state(), time = value=>value ? new Date(value).toLocaleString() : '未知';
        dialog.querySelectorAll('p')[0].textContent = '本地未上传进度：' + time(status.modifiedAt) + '；云端保存时间：' + time(status.cloudSavedAt) + '（实际学习修改时间未知）。';
        dialog.querySelectorAll('p')[1].textContent = '接续后将使用云端学习进度，本机尚未上传的进度会先生成安全副本。';
      }
      let settled = false;
      const finish = confirmed => { if (settled) return; settled = true; dialog.close(); dialog.remove(); resolve(confirmed); };
      dialog.addEventListener('click', event => { const button = event.target.closest('[data-choice]'); if (button) finish(button.dataset.choice === 'receive'); });
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
      dialog.addEventListener('close', () => finish(false));
      document.body.append(dialog); dialog.showModal();
    });
  }
  let accountState = env.mode === 'cloud-sync' ? 'loading' : 'local', accountReason = '';
  let dataState = 'idle', dataStage = '', dataReason = '', syncStatus = '手动云端存档模式';
  const accountRetry = document.createElement('button');
  accountRetry.id = 'cloud-account-retry';
  accountRetry.type = 'button'; accountRetry.className = 'secondary'; accountRetry.textContent = '重新核验云端账号'; accountRetry.hidden = true;
  homeStatus.after(accountRetry);
  accountRetry.addEventListener('click', () => accountState === 'signed-in' && dataState === 'ready' ? global.PocketCloudSession?.check() : global.PocketDeviceCloud?.retryAccount());
  function accountControls() {
    archive.querySelectorAll('button').forEach(node => { node.disabled = archiveBusy || accountState !== 'signed-in' || dataState !== 'ready'; });
    if (session && !['ready','local'].includes(session.kind)) archive.querySelector('[data-action="save"]').disabled = true;
    accountRetry.hidden = accountState !== 'error' && dataState !== 'error' && session?.kind !== 'unknown';
    accountRetry.textContent = accountState === 'signed-in' ? dataState === 'ready' ? '重新核验云端状态' : '重新核验学习数据' : '重新核验云端账号';
    if (env.mode === 'cloud-sync' && accountState !== 'signed-in') homeStatus.textContent = accountState === 'loading' ? '正在核验云端账号…' : accountState === 'signed-out' ? '尚未登录云端账号，请主动打开设置登录。' : accountReason || '云端账号核验失败，请重新核验。';
    else if (env.mode === 'cloud-sync') homeStatus.textContent = dataState === 'error' ? '云端账号已连接；' + dataReason : dataState === 'loading' || dataState === 'idle' ? '云端账号已连接；正在核验学习数据' + (dataStage ? '：' + dataStage : '…') : '云端账号已连接；' + syncStatus;
    if (env.mode === 'cloud-sync' && accountState === 'signed-in' && dataState === 'ready' && session && !['ready','local'].includes(session.kind)) homeStatus.textContent = session.reason;
    archiveHint.hidden = archiveHint.textContent === homeStatus.textContent;
    decorateHomeStatus();
  }
  function archiveVisibility() {
    const hidden = env.mode !== 'cloud-sync';
    if (archive.hidden !== hidden) archive.hidden = hidden;
  }
  new MutationObserver(archiveVisibility).observe(document.getElementById('pocket-main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  archive.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (button) void archiveAction(button.dataset.action);
  });
  async function archiveAction(action) {
    if (archiveBusy) return false;
    const button = archive.querySelector('[data-action="' + action + '"]');
    if (!button) return false;
    let success = false;
    archiveBusy = true;
    const buttons = archive.querySelectorAll('button'); buttons.forEach(node => { node.disabled = true; });
    showArchiveResult(button.dataset.action === 'save' ? '正在保存完整学习状态并读回校验…' : '正在获取并校验完整学习状态…','gray');
    try {
      await global.PocketDeviceCloud.archive(button.dataset.action);
      success = true;
      showArchiveResult(button.dataset.action === 'save' ? '保存成功，完整学习存档已读回校验。' : '接续成功，已恢复最新完整学习状态。','green');
    } catch (error) {
      showArchiveResult('未完成：' + error.message + ' 原有学习数据已保留，可在排除原因后重试。','red');
      if (button.dataset.action === 'load') {
        try {
          const plan = await global.PocketDeviceCloud.acceptedCloudRecovery();
          if (await confirmCloudRecovery()) {
            await global.PocketDeviceCloud.acceptedCloudRecovery(plan);
            success = true;
            showArchiveResult('云端学习进度接续成功。','green');
          } else {
            await global.PocketDeviceCloud.acceptedCloudRecovery({...plan,cancel:true});
            showArchiveResult('已取消，原有学习数据及保护记录保持不变。','gray');
          }
        } catch (recovery) { showArchiveResult('未完成：' + recovery.message + ' 原数据及保护记录已保留。','red'); }
      }
    }
    finally { archiveBusy = false; accountControls(); archiveVisibility(); updateArchiveTime(); global.PocketCloudSession?.invalidate(); await global.PocketCloudSession?.check(); }
    if(success && action==='load')global.PocketRelearning?.resumeSelection();
    return success;
  }
  function updateArchiveTime() {
    try {
      const meta = JSON.parse(env.requireStorage().getItem(global.PocketDeviceSync.META) || 'null');
      const stamp = meta?.lastCloudSaveAt;
      get('cloud-archive-time').textContent = '最近成功保存至云端：' + (stamp ? new Date(stamp).toLocaleString() : '本机暂无已核验的保存时间');
    } catch (_) { get('cloud-archive-time').textContent = '最近成功保存时间暂不可读取'; }
  }
  function render(view) {
    syncStatus = view.status;
    global.PocketConflictHandoff?.refresh();
    archiveVisibility(); updateArchiveTime();
    archiveReminders(view.archiveReminder);
    homeStatus.textContent = env.mode === 'local-only' ? '本地数据模式，不参与同步。' : view.status;
    homeStatus.title = view.reason || '';
    accountControls();
    if(view.conflictReport)get('device-sync-report').textContent='同步冲突自动只读核对（不含学习正文）：\n'+JSON.stringify(view.conflictReport,null,2)+'\n双方完整数据及共同基线已保全。真实学习差异未自动合并。';
    get('device-running-mode').value = env.mode;
    get('device-running-mode').disabled = env.isTest;
    get('device-mode-save').disabled = env.isTest;
    get('device-sync-inspect').disabled = env.mode !== 'cloud-sync';
    get('device-sync-cloud-export').disabled = env.mode !== 'cloud-sync';
    global.PocketSyncWizard?.refresh();
  }
  function trackInput(event) {
    if (!editable(event.target) || event.target.closest?.('#device-sync-settings, #firebase-account')) return;
    if (event.target.type === 'checkbox' && event.target.closest?.('#materials-dialog')) return;
    const before = snapshot();
    global.setTimeout(() => {
      if (before !== snapshot()) { baselines.set(event.target, inputValue(event.target)); pending.delete(event.target); }
      else if (baselines.get(event.target) === inputValue(event.target)) pending.delete(event.target);
      else pending.add(event.target);
    }, 0);
  }
  document.addEventListener('focusin', event => { if (editable(event.target) && !pending.has(event.target)) baselines.set(event.target, inputValue(event.target)); }, true);
  document.addEventListener('input', trackInput, true);
  document.addEventListener('change', trackInput, true);
  document.addEventListener('submit', event => {
    const before = snapshot();
    global.setTimeout(() => {
      if (before !== snapshot()) for (const node of pending) if (event.target.contains(node)) pending.delete(node);
    }, 0);
  }, true);
  get('device-mode-save').addEventListener('click', async () => {
    const mode = get('device-running-mode').value;
    if (mode === 'cloud-sync' && !global.confirm('允许本机连接现有 Firebase 账号与备份功能？生产自动同步仍保持锁定；切换不会迁移或覆盖学习数据。')) { render({ status: homeStatus.textContent }); return; }
    get('device-mode-save').disabled = true;
    try { await global.PocketDeviceCloud.setMode(mode); render({ status: mode === 'cloud-sync' ? '云端同步尚未初始化' : '本地数据模式，不参与同步。' }); }
    catch (error) { get('device-sync-report').textContent = error.message; render({ status: '同步失败，等待重试。' }); }
  });
  get('device-sync-inspect').addEventListener('click', async () => {
    get('device-sync-inspect').disabled = true;
    try {
      const report = await global.PocketDeviceCloud.inspect();
      const counts = value => `资料 ${value.materials} · Group ${value.groups} · Run ${value.runs}`;
      get('device-sync-report').textContent = `本机：${counts(report.counts.local)}\n云端：${counts(report.counts.remote)}\n学习数据：${report.localText === report.remoteText ? '一致' : '不同，禁止自动覆盖'}\n差异字段（包含历史及学习断点）：${report.differences.changedFields.join('、') || '无'}\n本机独有资料 ID：${report.differences.onlyLocal.join('、') || '无'}\n云端独有资料 ID：${report.differences.onlyCloud.join('、') || '无'}\n云端版本：${report.remote.head.revision}\n生产自动同步仍锁定。请分别导出手机、平板和云端备份，核对历史、学习断点及权威版本；本次检查没有初始化同步。`;
      get('device-sync-report').textContent += '\n设备状态（只读）：' + JSON.stringify(global.PocketDeviceStatus?.diagnostics() || {state:'unavailable'});
    } catch (error) { get('device-sync-report').textContent = '检查未完成：' + error.message; }
    finally { get('device-sync-inspect').disabled = env.mode !== 'cloud-sync'; }
  });
  get('device-sync-cloud-export').addEventListener('click', async () => {
    get('device-sync-cloud-export').disabled = true;
    try {
      const report = await global.PocketDeviceCloud.inspect();
      const blob = new Blob([JSON.stringify(report.remote.snapshot.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), anchor = document.createElement('a');
      anchor.href = url; anchor.download = `Pocket-cloud-revision-${report.remote.head.revision}.json`;
      document.body.append(anchor); anchor.click(); anchor.remove();
      global.setTimeout(() => URL.revokeObjectURL(url), 60000);
      get('device-sync-report').textContent = `已生成云端版本 ${report.remote.head.revision} 的校验副本，请确认文件实际下载并离机保存。本机学习数据未被恢复或覆盖；自动同步仍锁定。`;
    } catch (error) { get('device-sync-report').textContent = '云端导出未完成：' + error.message; }
    finally { get('device-sync-cloud-export').disabled = env.mode !== 'cloud-sync'; }
  });
  get('sync-safety-export').addEventListener('click', async () => {
    const button = get('sync-safety-export'); button.disabled = true;
    try {
      const reference = global.PocketDeviceSync.safetyReference();
      let copy;
      if (typeof reference === 'string') copy = JSON.parse(env.requireStorage().getItem(reference) || 'null');
      else copy = reference ? await global.PocketSyncVault.read(reference) : await global.PocketSyncVault.latest();
      const source = get('sync-safety-source').value, backup = copy?.[source];
      const report = await global.PocketLearningBackup.verify(JSON.stringify(backup));
      if (!report.valid) throw Error('安全副本中的完整 JSON 校验失败。');
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'}));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `Pocket-sync-safety-${source}.json`;
      document.body.append(anchor); anchor.click(); anchor.remove();
      global.setTimeout(() => URL.revokeObjectURL(url), 60000);
      get('device-sync-report').textContent = '已生成校验通过的同步安全副本，请确认文件实际下载并离机保存。没有恢复、上传或修改学习数据。';
    } catch (error) { get('device-sync-report').textContent = '安全副本导出停止：' + error.message; }
    finally { button.disabled = false; }
  });
  let candidateEpoch = 0;
  get('sync-ipad-candidate-file').addEventListener('change', () => {
    candidateEpoch++;
    get('sync-ipad-candidate-result').textContent = '候选文件已改变，请重新只读检查。';
  });
  get('sync-ipad-candidate-check').addEventListener('click', async () => {
    const token = ++candidateEpoch, button = get('sync-ipad-candidate-check');
    button.disabled = true;
    try {
      const file = get('sync-ipad-candidate-file').files?.[0];
      if (!file) throw Error('请先选择 iPad 最新完整 JSON。');
      const report = await global.PocketSyncBootstrap.inspectIPad(await file.text());
      if (token !== candidateEpoch) return;
      get('sync-ipad-candidate-result').textContent = `iPad 候选校验通过：资料 ${report.summary.materials} · Group ${report.summary.groups} · Run ${report.summary.runs}\n候选校验值：${report.checksum}\n未导入、未上传、未初始化。请保留离机备份；正式执行前再核对手机及云端独有记录。`;
    } catch (error) { if (token === candidateEpoch) get('sync-ipad-candidate-result').textContent = '检查停止：' + error.message; }
    finally { button.disabled = false; }
  });
  let preflightEpoch = 0;
  for (const role of ['ipad', 'phone', 'cloud']) get('sync-backup-' + role).addEventListener('change', () => {
    preflightEpoch++;
    get('sync-preflight-result').textContent = '备份选择已改变，请重新只读校验。未导入或覆盖任何数据。';
  });
  get('sync-preflight-check').addEventListener('click', async () => {
    const token = ++preflightEpoch;
    get('sync-preflight-check').disabled = true;
    try {
      const backups = {};
      for (const role of ['ipad', 'phone', 'cloud']) {
        const file = get('sync-backup-' + role).files?.[0];
        if (!file) throw Error('请分别选择 iPad、手机和云端三个来源备份。');
        backups[role] = await file.text();
      }
      const plan = await global.PocketSyncPreflight.prepare(backups);
      if (token !== preflightEpoch) return;
      const names = { ipad: 'iPad（优先候选，不自动选定）', phone: '手机', cloud: 'Firebase' };
      const lines = [];
      for (const role of ['ipad', 'phone', 'cloud']) {
        const source = plan.sources[role], counts = source.summary;
        lines.push(`${names[role]}：校验及隔离重建通过`, `资料 ${counts.materials} · 分组 ${counts.groups} · Run ${counts.runs}`,
          `复习轮次 ${counts.reviewRounds} · 资料复习历史 ${counts.materialReviewHistory} · 每日复习历史 ${counts.dailyReviewHistory} · 已归档复习 ${counts.archivedReviewSessions}`,
          `重点题目 ${counts.focusQuestions} · 重点分组 ${counts.focusGroups} · 视频记录 ${counts.videoRecords}`,
          `当前学习及复习断点：${JSON.stringify(counts.checkpoint, null, 2)}`, '');
      }
      for (const role of ['phone', 'cloud']) {
        const diff = plan.comparisons[role];
        lines.push(`${names[role]} 与 iPad：${diff.sameLearningData ? '同步范围完全一致' : '存在差异，必须保留双方'}`,
          `iPad 独有资料 ID：${diff.onlyInIPad.join('、') || '无'}`,
          `对方独有资料 ID：${diff.onlyInOther.join('、') || '无'}`,
          `内容不同的同 ID 资料：${diff.changedMaterials.join('、') || '无'}`,
          `差异字段：${diff.changedRootFields.join('、') || '无'}；训练模型：${diff.trainingModelChanged ? '不同' : '相同'}`, '');
      }
      lines.push('此检查未执行导入、迁移、恢复、上传或初始化。文件重建校验不替代隔离设备实测恢复；完成实测并由你确认权威版本、手机完整接收校验后，才能开放双向同步。');
      get('sync-preflight-result').textContent = lines.join('\n');
    } catch (error) {
      if (token === preflightEpoch) get('sync-preflight-result').textContent = '检查停止：' + error.message + ' 原始文件及本机数据均未修改，正式同步保持关闭。';
    } finally { get('sync-preflight-check').disabled = false; }
  });
  function hasUnsubmitted() {
    for (const node of pending) if (!node.isConnected) pending.delete(node);
    return pending.size > 0;
  }
  global.PocketDeviceSyncUI = Object.freeze({ render, hasUnsubmitted, archiveAction,
    deviceState(value) {
      deviceView = value;
      archiveHint.textContent = value.reason;
      decorateStatus(archiveHint,statusPresentation(value));
      archiveHint.hidden = archiveHint.textContent === homeStatus.textContent;
    },
    preserveInput(node) { if (editable(node)) pending.add(node); },
    sessionState(value) {
      session = value; accountControls();
      if (value.kind === 'newer') {
        const load = archive.querySelector('[data-action="load"]'); load.classList.add('cloud-archive-attention','daily-review-attention');
      }
      if (accountState === 'signed-in' && !['ready','local'].includes(value.kind)) homeStatus.textContent = value.reason;
      decorateHomeStatus();
    },
    setAccountState(state, reason = '') { accountState = state; accountReason = reason; accountControls(); },
    setDataState(state, stage = '', reason = '') { dataState = state; dataStage = stage; dataReason = reason; accountControls(); },
    inputDiagnostics() {
      const describe = node => ({tag:node.tagName,id:node.id || null,type:node.type || null});
      return {pending:[...pending].filter(node=>node.isConnected).map(describe),
        focused:editable(document.activeElement) ? describe(document.activeElement) : null};
    },
    hasInput() { return hasUnsubmitted() || editable(document.activeElement); } });
  render({ status: env.mode === 'cloud-sync' ? '云端同步尚未初始化' : '本地数据模式，不参与同步。' });
  const initialAccount = global.PocketDeviceCloud?.accountStatus?.();
  if (initialAccount) { accountState = initialAccount.state; accountReason = initialAccount.reason; accountControls(); }
  const initialData = global.PocketDeviceCloud?.dataStatus?.();
  if (initialData) { dataState = initialData.state; dataStage = initialData.stage; dataReason = initialData.reason; accountControls(); }
})(globalThis);

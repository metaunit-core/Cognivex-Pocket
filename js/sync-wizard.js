/* pocket-build */
globalThis.PocketBuild?.register("js/sync-wizard.js", "2026.12.06-archive-diag.1-8f5e71f75e2c", "88724d9e67a67e494f8f02292f9e307201f90202a2caad205211383974674680");
(function (global) {
  'use strict';
  const get = id => document.getElementById(id);
  const result = get('sync-wizard-result');
  let busy = false, reviewed = null, receipt = null, epoch = 0;
  const role = () => get('sync-wizard-role').value;
  const account = () => global.PocketDeviceCloud?.identity?.()?.uid || null;
  const permitted = (action = role() === 'ipad' ? 'upload' : 'receive') => global.PocketSyncBootstrap?.permits?.(action, role()) === true;
  function refresh() {
    const allowed = permitted();
    get('sync-wizard-account').textContent = '当前 Firebase UID：' + (account() || '未登录') + '；正式操作前须核对两台设备为同一 UID。';
    get('sync-wizard-transfer').textContent = (role() === 'ipad' ? 'iPad 上传确认版本' : '手机接收并校验') + (allowed ? '' : '（尚未开放）');
    get('sync-wizard-enable').textContent = '核对完成，开启本机双向同步' + (permitted('enable') ? '' : '（尚未开放）');
    for (const [id, action] of [['sync-wizard-transfer', role() === 'ipad' ? 'upload' : 'receive'], ['sync-wizard-enable', 'enable'], ['sync-wizard-recheck', 'recheck']]) get(id).disabled = busy || !permitted(action) || (action !== 'enable' && !reviewed) || !account();
    const reasons = [];
    if (busy) reasons.push('正在处理当前操作，请等待完成');
    if (global.PocketEnvironment.mode !== 'cloud-sync') reasons.push('本机为独立本地模式，不连接 Firebase；电脑请保持此模式');
    else if (!permitted('enable')) {
      if (!global.PocketSyncBootstrap || !global.PocketDeviceSync) reasons.push('同步程序组件尚未就绪，请正常刷新原页面，不要清除数据');
      else if (!global.PocketSyncBootstrap.PRODUCTION_ENABLED || !global.PocketDeviceSync.PRODUCTION_ENABLED) reasons.push('同步开启开关未开放，或缓存中的程序组件版本不一致');
      else reasons.push('当前设备没有开启同步的操作权限');
    }
    if (!account()) reasons.push(global.PocketDeviceCloud ? 'Firebase 账号尚未就绪；登录恢复完成后会自动更新，若登录失效请使用原账号登录' : 'Firebase 账号组件正在加载，尚未取得登录状态');
    const enableStatus = get('sync-wizard-enable-status');
    if (enableStatus) enableStatus.textContent = reasons.length ? '暂不能开启：' + reasons.join('；') + '。' : '账号和程序已就绪。无需重新选择 JSON、勾选旧初始化选项或执行离线检查；点击后自动核对本机交接记录、实时云端版本和三个核心学习数据键，全部通过才开启。';
    get('sync-wizard-review').disabled = busy;
  }
  function invalidate() {
    epoch++; reviewed = null; receipt = null;
    result.textContent = '文件或确认选项已改变，请重新检查。未上传、未接收、未开启同步。';
    refresh();
  }
  for (const id of ['sync-wizard-role', 'sync-wizard-copies', 'sync-wizard-reviewed', 'sync-wizard-receipt', 'sync-backup-ipad', 'sync-backup-phone', 'sync-backup-cloud']) get(id).addEventListener('change', invalidate);
  async function review() {
    if (!get('sync-wizard-copies').checked || !get('sync-wizard-reviewed').checked) throw Error('请确认 iPad 与旧云端备份已保留，并明确确认不迁移手机原数据。');
    const backups = {};
    backups.policy = 'ipad-authority-v1';
    for (const source of ['ipad', 'cloud']) {
      const file = get('sync-backup-' + source).files?.[0];
      if (!file) throw Error('请选择已核验的 iPad 完整备份和云端副本，不需要手机备份。');
      backups[source] = await file.text();
    }
    const plan = await global.PocketSyncPreflight.prepare(backups);
    const evidence = { confirmed: true, authority: 'ipad', differencesReviewed: true, restoreTestConfirmed: true, offDeviceCopiesConfirmed: true,
      discardPhoneConfirmed: true, reviewedSourceChecksums: { cloud: plan.sources.cloud.checksum } };
    const authority = await global.PocketSyncPreflight.review(plan, evidence);
    return { backups, evidence, summary: authority.summary };
  }
  async function action(work) {
    if (busy) return;
    const token = epoch;
    busy = true; refresh();
    try { await work(token); }
    catch (error) { if (token === epoch) result.textContent = '已停止：' + error.message + ' 原副本和保护状态保留，请勿重复上传或清除保护标记。' + (error.activationReport ? '\n\n自动只读核对（仅字段路径、摘要及状态，不包含学习正文）：\n' + JSON.stringify(error.activationReport, null, 2) : ''); }
    finally { busy = false; refresh(); }
  }
  get('sync-wizard-review').addEventListener('click', () => action(async token => {
    const preview = await review();
    if (token !== epoch) return;
    reviewed = preview;
    result.textContent = `离线条件检查通过：资料 ${preview.summary.materials} · Group ${preview.summary.groups} · Run ${preview.summary.runs}。尚未核对实时云端或登录 UID；未上传、未接收、未启用同步。`;
  }));
  async function transfer(mode, token, manualConfirmed = false) {
    if (!permitted(mode)) throw Error('此操作保持关闭；本地模式不能连接正式数据。');
    if (!reviewed) throw Error('请先完成离线条件检查。');
    const current = await review();
    current.evidence.completedResetHandoffConfirmed = mode === 'upload' && manualConfirmed;
    current.evidence.phoneProtectionHandoffConfirmed = mode === 'receive' && manualConfirmed;
    if (token !== epoch) return;
    const response = await global.PocketDeviceCloud.bootstrap(mode, { ...current, role: role(), expectedUid: account() });
    if (token !== epoch) return;
    if (response?.backup) receipt = response.backup;
    if (response?.handoffPending) {
      result.textContent = 'revision 4 已完整读回核验；历史保护仍保留。若继续交接，请再次点击 iPad 上传确认版本并明确确认（只完成本机交接，不重复上传）。';
      return;
    }
    result.textContent = mode === 'recheck' ? '只读核查确认上传结果，未再次上传。自动同步保持关闭。' : role() === 'ipad' ? 'revision 4 上传已完整读回验证。请停止操作，等待下一阶段授权；自动同步保持关闭。' : (response?.protectionBound ? '手机历史保护已完成安全交接及本机绑定，原标记保留。' : '') + '手机接收及一致性校验通过：资料 ' + current.summary.materials + ' · Group ' + current.summary.groups + ' · Run ' + current.summary.runs + '；三个核心学习数据键与已验收 iPad 备份一致。原手机数据已自动保全；自动同步保持关闭，请停止操作并反馈结果。';
  }
  get('sync-wizard-transfer').addEventListener('click', () => action(async token => {
    if (!permitted()) throw Error('正式初始化保持关闭。');
    if (!global.confirm(role() === 'ipad' ? '确认以已验收的 iPad 数据受控上传？若存在已完成的历史清空保护，将先完整保全原标记、旧控制记录及本机数据，仅在 revision 4 完整读回成功后完成交接及绑定；原标记保留，不清空、不恢复学习数据，不开启自动同步。若 revision 4 已核验，本次只完成交接，不重复上传。' : '确认仅接收已核验的 iPad revision 4？将自动诊断手机保护状态，完整保全旧数据、控制记录及原标记；只允许已完成的历史清空或 JSON 恢复进行本次接收交接，未完成或异常事务仍拦截。原标记保留，不上传手机数据，不修改云端，不开启自动同步。')) return;
    await transfer(role() === 'ipad' ? 'upload' : 'receive', token, true);
  }));
  get('sync-wizard-recheck').addEventListener('click', () => action(token => transfer('recheck', token)));
  get('sync-wizard-enable').addEventListener('click', () => action(async token => {
    if (!permitted('enable')) throw Error('正式同步仍关闭。');
    if (token !== epoch) return;
    if (!global.confirm(role() === 'phone' ? '确认开启本机双向同步？如仅存在接收后新增的重学任务差异，同意放弃该任务：程序将自动保全并校验完整安全副本，仅将 relearning 恢复为已核验的 iPad 权威 revision 4 状态，三个核心键完整一致后才开启。其他差异一律停止，不重新接收、不修改云端。电脑不得参与。' : '确认手机完整接收校验已完成，并开启本机双向同步？电脑不得参与。')) return;
    const response = await global.PocketDeviceCloud.bootstrap('enable', { role: role(), expectedUid: account(), evidence: { confirmed: true, phoneReceivedConfirmed: true, discardRelearningConfirmed: role() === 'phone' } });
    if (token === epoch) result.textContent = (response?.relearningRepaired ? '手机新增重学任务已保全，仅 relearning 已安全修复，三个核心键原文及 SHA-256 与权威 revision 4 完全一致。' : '') + '本机同步基线已通过检查，后续状态请查看首页实际同步提示。';
  }));
  global.PocketSyncWizard = Object.freeze({ refresh });
  global.addEventListener?.('pageshow', refresh);
  document.addEventListener?.('visibilitychange', () => { if (!document.hidden) refresh(); });
  get('sync-initialization-wizard')?.addEventListener('toggle', refresh);
  refresh();
})(globalThis);

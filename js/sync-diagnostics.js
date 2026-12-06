/* pocket-build */
globalThis.PocketBuild?.register("js/sync-diagnostics.js", "2026.12.06-archive-diag.1-13b077937742", "f80d41d9273366e3e39bc311e583ec641faa1f70bb2b82182ae67df58811b30e");
(function (global) {
  'use strict';
  const markerKeys = ['pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-device-sync-journal-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1', 'pocket-sync-bootstrap-v1', 'pocket-reset-handoff-v1', 'pocket-device-sync-v1'];
  const timeFields = ['createdAt', 'startedAt', 'updatedAt', 'completedAt', 'checkedAt', 'lastSuccessAt', 'restoreVerifiedAt', 'committedAt', 'at'];
  function marker(key, content, entries) {
    if (content === null) return { key, present: false };
    let value;
    try { value = JSON.parse(content); } catch (_) { return { key, present: true, classification: '标记不是有效 JSON，必须保留并人工核查', times: {} }; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { key, present: true, classification: '标记结构异常，必须保留并人工核查', times: {} };
    let classification = '未完成或待处理的保护状态，不能自动解除';
    if (key === 'pocket-offline-restore-pause-v1' && value.status === 'complete') classification = entries['pocket-cloud-restore-journal-v1'] !== null ? '恢复暂停标记为 complete，但仍有恢复日志，需核查未完成事务' : '历史 JSON 恢复流程已结束，仍保留备份暂停；complete 本身不能证明恢复成功';
    if (key === 'pocket-local-reset-v1' && value.status === 'complete') classification = '本机清空流程标记已结束，仍待重新绑定；不属于可自动放行的历史恢复';
    if (key === 'pocket-sync-bootstrap-v1') classification = value.phase === 'received' ? '手机受控接收已核验，历史标记原文保留；未开启自动同步，禁止重复接收' : value.phase === 'uploaded' ? '已有上传并读回的本机记录，禁止重复初始化；仍需核对实际云端' : '已有初始化事务记录，必须核查原事务，不重复初始化';
    if (key === 'pocket-device-sync-v1') classification = '已有同步基线记录，不能再次首次初始化';
    if (key === 'pocket-reset-handoff-v1') classification = global.PocketCloudBackup.resetHandoffComplete() ? '历史保护已完成受控交接，原标记仍原文保留；禁止重复初始化' : '保护交接尚未完整确认，保持保护，不自动继续';
    const times = {};
    for (const field of timeFields) {
      const at = value[field];
      if (typeof at === 'number' && Number.isFinite(at) && at > 0 && Number.isFinite(new Date(at).getTime())) times[field] = new Date(at).toISOString();
      else if (typeof at === 'string' && at.length <= 64 && Number.isFinite(Date.parse(at))) times[field] = at;
    }
    const record = { key, present: true, classification, times };
    for (const field of ['status', 'phase', 'kind']) if (typeof value[field] === 'string' && value[field].length <= 80) record[field] = value[field];
    if (Number.isSafeInteger(value.expected?.revision)) record.expectedRevision = value.expected.revision;
    if (Number.isSafeInteger(value.uploadedHead?.revision)) record.uploadedRevision = value.uploadedHead.revision;
    return record;
  }
  async function inspect(text, readRemote, role = 'ipad') {
    const store = global.PocketEnvironment.requireStorage();
    const keys = global.PocketLearningBackup.KEYS.map(entry => entry.key);
    const capture = () => ({ entries: keys.map(key => ({ key, content: store.getItem(key) })), markers: Object.fromEntries(markerKeys.map(key => [key, store.getItem(key)])), control: store.getItem('pocket-cloud-control-v1') });
    const before = capture();
    const report = { readOnly: true, markers: markerKeys.map(key => marker(key, before.markers[key], before.markers)), canContinue: false, reasons: [] };
    try {
      const control = JSON.parse(before.control || 'null');
      if (control !== null && (typeof control !== 'object' || Array.isArray(control) || control.version !== 1)) throw Error('invalid control');
      report.backupRecord = control ? Object.fromEntries(['revision', 'generation', 'snapshotId', 'hash', 'lastSuccessAt', 'restoreVerifiedAt', 'bound', 'dirty', 'pause'].filter(key => ['string', 'number', 'boolean'].includes(typeof control[key])).map(key => [key, control[key]])) : null;
      if (control?.pause && role !== 'phone') report.reasons.push('原备份控制记录仍有暂停原因，保持保护');
    } catch (_) { report.reasons.push('原备份控制记录无法解析，保持暂停'); }
    const sha = global.PocketCloudBackup.sha;
    const fullHash = entries => sha(JSON.stringify(entries.map(entry => [entry.key, entry.content])));
    report.localFullHash = await fullHash(before.entries);
    try {
      const authority = await global.PocketSyncPreflight.examine(text);
      report.authorityFileVerified = await sha(text) === global.PocketSyncBootstrap.reference.authorityFileHash;
      report.authorityFullHash = await fullHash(authority.backup.entries);
      const backup = await global.PocketLearningBackup.createFromEntries(before.entries);
      const checked = await global.PocketLearningBackup.verify(JSON.stringify(backup));
      report.localValid = checked.valid;
      report.localIssues = checked.issues;
      report.counts = { materials: checked.materials, groups: checked.groups, runs: checked.runs };
      report.keyMatches = keys.map(key => ({ key, exact: before.entries.find(entry => entry.key === key).content === authority.backup.entries.find(entry => entry.key === key).content }));
      report.learningExact = global.PocketSyncPreflight.scope(backup) === global.PocketSyncPreflight.scope(authority.backup);
      report.effectiveKeysExact = report.keyMatches.filter(entry => !['pocket-last-view-v1', 'pocket-view-history-v1'].includes(entry.key)).every(entry => entry.exact);
      report.allFiveKeysExact = report.localFullHash === report.authorityFullHash;
      if (!report.authorityFileVerified) report.reasons.push('所选文件不是此前验收的 iPad JSON');
      if (role !== 'phone' && (!report.localValid || !report.learningExact)) report.reasons.push('本机学习数据无效或与已验收 JSON 不完全一致，禁止覆盖');
      if (role !== 'phone' && !report.effectiveKeysExact) report.reasons.push('非导航备份键存在原文差异，必须保留并核查');
      try {
        if (typeof readRemote !== 'function') throw Error('尚未读取云端');
        const remote = await readRemote();
        const expected = global.PocketSyncBootstrap.reference.head;
        report.cloud = { head: Object.fromEntries(['generation', 'snapshotId', 'dataHash', 'revision'].map(key => [key, remote.head[key]])), verified: remote.snapshot.report.valid === true };
        report.cloud.baselineExact = report.cloud.verified && Object.keys(expected).every(key => remote.head[key] === expected[key]) && remote.generation.generation === expected.generation && remote.generation.lastRevision === expected.revision;
        if (role === 'phone') {
          report.phoneReception = global.PocketSyncBootstrap.inspectPhoneProtection(remote.uid);
          for (const record of report.phoneReception.records) {
            const item = report.markers.find(entry => entry.key === record.key);
            if (item) item.classification = record.historical ? '同一原生判定：已完成历史保护，可在明确确认、完整保全及 revision 4 校验后交接' : '同一原生判定拒绝：' + record.reasons.join('；');
          }
          report.phoneReception.remoteAuthorityExact = report.cloud.verified && remote.head.uid === remote.uid && remote.head.generation === expected.generation && remote.head.revision === 4 && remote.generation.protocolVersion === 3 && remote.generation.rulesVerified === true && remote.generation.lastRevision === 4 && keys.filter(key => !['pocket-last-view-v1', 'pocket-view-history-v1'].includes(key)).every(key => remote.snapshot.backup.entries.find(entry => entry.key === key)?.content === authority.backup.entries.find(entry => entry.key === key)?.content);
          const receivedHead = global.PocketSyncBootstrap.reference.receivedHead;
          if (receivedHead && !Object.keys(receivedHead).every(key => remote.head[key] === receivedHead[key])) report.phoneReception.remoteAuthorityExact = false;
          report.reasons.push(...report.phoneReception.blocking);
          if (!report.phoneReception.remoteAuthorityExact) report.reasons.push('云端不是与已验收 iPad 三个核心键完全一致的 revision 4，禁止接收');
        } else if (!report.cloud.baselineExact) report.reasons.push('云端不是已核验的 revision 3 基线，不允许重新初始化');
      } catch (error) { report.cloudError = error.message; report.reasons.push('云端只读检查未完成'); }
    } catch (error) { report.localError = error.message; report.reasons.push('权威文件或本机数据校验未完成'); }
    report.stable = JSON.stringify(before) === JSON.stringify(capture());
    if (!report.stable) report.reasons.push('诊断期间本机数据或保护标记发生变化，请停止并重新诊断');
    if (role !== 'phone' && report.markers.some(entry => entry.present)) report.reasons.push('仍有保护标记或事务记录，必须保留，不能继续首次初始化');
    if (global.PocketDeviceSyncUI?.hasInput?.() !== false) report.reasons.push('仍有未提交输入，或无法确认输入状态');
    report.canContinue = report.reasons.length === 0;
    return report;
  }
  function format(report) {
    const lines = ['只读诊断：未清除标记、未解除写锁、未修改学习数据、未上传或恢复。', '本机五键内容 SHA-256：' + report.localFullHash];
    if (report.authorityFullHash) lines.push('已验收 JSON 五键内容 SHA-256：' + report.authorityFullHash);
    lines.push('已验收文件指纹：' + (report.authorityFileVerified ? '一致' : '未确认'), '学习主状态及训练模型原文：' + (report.learningExact ? '完全一致' : '不一致或未完成检查'), '完整五键原文：' + (report.allFiveKeysExact ? '完全一致' : '不一致或未完成检查（页面位置/导航历史也参与五键摘要）'));
    if (report.counts) lines.push(`本机：资料 ${report.counts.materials} · Group ${report.counts.groups} · Run ${report.counts.runs}`);
    for (const entry of report.keyMatches || []) lines.push(entry.key + '：' + (entry.exact ? '原文一致' : '原文不同'));
    lines.push('', '实际保护标记及事务记录：');
    for (const entry of report.markers.filter(entry => entry.present)) lines.push(entry.key + '：' + (entry.status || entry.phase || entry.kind || '无状态字段'), entry.classification, '可用时间：' + (Object.keys(entry.times || {}).length ? JSON.stringify(entry.times) : '原标记未记录，无法推断产生时间'), ...(entry.expectedRevision !== undefined ? ['事务预期 revision：' + entry.expectedRevision] : []), ...(entry.uploadedRevision !== undefined ? ['已记录上传 revision：' + entry.uploadedRevision] : []));
    if (!report.markers.some(entry => entry.present)) lines.push('未发现上述保护标记或事务记录');
    lines.push('', '旧备份控制记录（不是本次上传成功证明）：', report.backupRecord ? JSON.stringify(report.backupRecord, null, 2) : '没有可用记录');
    if (report.cloud) lines.push('', '云端完整校验：' + (report.cloud.verified ? '通过' : '未通过'), JSON.stringify(report.cloud.head, null, 2), ...(report.phoneReception ? [] : ['原 revision 3 基线：' + (report.cloud.baselineExact ? '一致' : '不一致')]));
    for (const error of [report.localError, report.cloudError, ...(report.localIssues || [])].filter(Boolean)) lines.push('检查提示：' + error);
    if (report.phoneReception) lines.push('', '手机接收程序版本：' + report.phoneReception.version, '手机受控接收诊断：旧手机数据不与 iPad 比较或合并；接收前自动保全原始副本。', '云端 revision 4 三个核心键：' + (report.phoneReception.remoteAuthorityExact ? '与已验收 iPad 完全一致' : '未通过'), ...report.phoneReception.records.map(entry => entry.key + '：' + entry.status + '；UID：' + entry.uidState + '；' + (entry.historical ? '可供本次明确确认后的接收交接，原标记保留' : entry.reasons.join('；'))));
    lines.push('', '数据与标记稳定：' + (report.stable ? '是' : '否'), '安全继续初始化条件：' + (report.canContinue ? '只读预检满足；仍须原操作入口全部检查及手动确认' : '不满足，保持暂停'), ...report.reasons);
    return lines.join('\n');
  }
  global.PocketSyncDiagnostics = Object.freeze({ inspect, format });
  const button = global.document?.getElementById('sync-wizard-diagnose');
  button?.addEventListener('click', async () => {
    const result = global.document.getElementById('sync-wizard-diagnostics');
    button.disabled = true;
    try {
      const file = global.document.getElementById('sync-backup-ipad').files?.[0];
      if (!file) throw Error('请在 iPad 完整 JSON 备份处选择此前已验收的文件；无需手机或云端文件。');
      result.textContent = format(await inspect(await file.text(), () => global.PocketDeviceCloud.inspectInitializationCloud(), global.document.getElementById('sync-wizard-role')?.value));
    } catch (error) { result.textContent = '只读诊断未完成：' + error.message + ' 未修改任何保护标记或学习数据。'; }
    finally { button.disabled = false; }
  });
})(globalThis);

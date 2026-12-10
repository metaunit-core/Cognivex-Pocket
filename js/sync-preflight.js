/* pocket-build */
globalThis.PocketBuild?.register("js/sync-preflight.js", "2026.12.06-archive-diag.1-3895c0d48597", "5dc5c2d837fcb1177e4430cf11712d3f53d6201e456edaf03bef0766f30784b8");
(function (global) {
  'use strict';
  const roles = Object.freeze(['ipad', 'phone', 'cloud']);
  const sharedKeys = ['cognivex-pocket-state', 'pocket-training-sop-model-v1'];
  const plans = new WeakSet();
  const serialized = value => JSON.stringify(value);
  const scope = backup => serialized(sharedKeys.map(key => [key, backup.entries.find(entry => entry.key === key)?.content ?? null]));
  async function examine(value) {
    const backup = typeof value === 'string' ? JSON.parse(value) : JSON.parse(serialized(value));
    const api = global.PocketLearningBackup;
    const report = await api.verify(serialized(backup));
    if (!report.valid || backup.backupVersion !== 2 || backup.rawState === null) throw Error('必须提供完整、校验通过的 v2 学习备份，不接受空白或不兼容备份。');
    const state = JSON.parse(backup.rawState);
    const roundTrip = await api.createFromEntries(backup.entries.map(({ key, content }) => ({ key, content })));
    const restored = await api.verify(serialized(roundTrip));
    if (!restored.valid || serialized(roundTrip.entries) !== serialized(backup.entries) || roundTrip.rawState !== backup.rawState) throw Error('隔离重建校验失败，不能确认备份可恢复。');
    return { backup, state, hash: await global.PocketCloudBackup.sha(scope(backup)), checksum: backup.checksum.value,
      summary: { materials: report.materials, groups: report.groups, runs: report.runs,
        reviewRounds: (state.review.roundHistory || []).length,
        archivedReviewSessions: (state.review.archivedSessions || []).length,
        materialReviewHistory: state.materials.reduce((total, material) => total + (material.materialReviewHistory || []).length, 0),
        dailyReviewHistory: (state.dailyReverseReview?.history || []).length,
        focusQuestions: (state.focusReview?.questions || []).length,
        focusGroups: (state.focusReview?.groups || []).length,
        videoRecords: (state.videoLearning?.records || []).length,
        checkpoint: JSON.parse(serialized({ currentSession: state.currentSession,
          materialReviewSession: state.materialReviewSession ?? null,
          dailyRound: state.dailyReverseReview?.round ?? null,
          focusSession: state.focusReview?.session ?? null,
          videoGuidance: state.videoLearning?.guidance ?? null })) } };
  }
  function difference(reference, candidate) {
    const byId = new Map(reference.state.materials.map(material => [material.id, material]));
    const other = new Map(candidate.state.materials.map(material => [material.id, material]));
    return { sameLearningData: reference.hash === candidate.hash,
      onlyInIPad: [...byId.keys()].filter(id => !other.has(id)),
      onlyInOther: [...other.keys()].filter(id => !byId.has(id)),
      changedMaterials: [...byId.keys()].filter(id => other.has(id) && serialized(byId.get(id)) !== serialized(other.get(id))),
      changedRootFields: [...new Set([...Object.keys(reference.state), ...Object.keys(candidate.state)])]
        .filter(key => serialized(reference.state[key]) !== serialized(candidate.state[key])),
      trainingModelChanged: reference.backup.entries.find(entry => entry.key === sharedKeys[1]).content !== candidate.backup.entries.find(entry => entry.key === sharedKeys[1]).content };
  }
  function freeze(value) {
    if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
  }
  async function prepare(backups) {
    const ipadOnly = backups?.policy === 'ipad-authority-v1';
    if (!backups || (ipadOnly ? ['ipad', 'cloud'] : roles).some(role => !backups[role])) throw Error('请分别选择 iPad、手机、Firebase 三个来源的独立完整备份。');
    const sources = {};
    for (const role of (ipadOnly ? ['ipad', 'cloud'] : roles)) sources[role] = await examine(backups[role]);
    const plan = freeze({ version: 1, ipadOnly, sources, comparisons: { phone: ipadOnly ? null : difference(sources.ipad, sources.phone), cloud: difference(sources.ipad, sources.cloud) } });
    plans.add(plan);
    return plan;
  }
  function requireReview(plan, evidence) {
    if (!plans.has(plan)) throw Error('首次检查结果无效，请重新校验三个来源备份。');
    if (evidence?.confirmed !== true || !roles.includes(evidence.authority)) throw Error('必须由用户明确选择并确认权威数据；iPad 仅为优先候选，不自动决定。');
    if (plan.ipadOnly && (evidence.authority !== 'ipad' || evidence.discardPhoneConfirmed !== true)) throw Error('必须明确确认仅以 iPad 为权威，不迁移手机原数据；自动安全副本仍保留。');
    if (evidence.differencesReviewed !== true || evidence.restoreTestConfirmed !== true) throw Error('必须先核对三个来源的全部差异并确认隔离恢复验证，禁止跳过备份保护。');
  }
  async function review(plan, evidence) {
    requireReview(plan, evidence);
    const authority = plan.sources[evidence.authority];
    if (!authority.summary.materials) throw Error('权威候选没有学习资料，禁止使用空数据初始化正式同步。');
    const learningSummary = source => global.PocketCloudBackup.summary({rawState:source.backup.rawState,entries:source.backup.entries.filter(entry=>sharedKeys.includes(entry.key))});
    for (const role of (plan.ipadOnly ? ['ipad', 'cloud'] : roles)) {
      const source = plan.sources[role];
      const issues = global.PocketCloudBackup.losses(learningSummary(source), learningSummary(authority));
      for (const field of ['dailyReviewHistory', 'focusQuestions', 'focusGroups']) if (authority.summary[field] < source.summary[field]) issues.push(field + ' 记录减少');
      if (issues.length) throw Error('权威候选仍缺少 ' + role + ' 来源的记录，请先保留并人工核对处理，不允许初始化：' + issues.join('；'));
    }
    return authority;
  }
  async function approve(plan, evidence) {
    requireReview(plan, evidence);
    if (evidence.phoneReceptionConfirmed !== true || !evidence.phoneReceivedBackup) throw Error('手机尚未确认完整接收并校验，禁止开启双向自动同步。');
    const received = await examine(evidence.phoneReceivedBackup);
    const authority = await review(plan, evidence);
    if (received.hash !== authority.hash) throw Error('手机接收副本与权威数据不一致，保留原始数据并停止初始化。');
    return freeze({ version: 1, policy: plan.ipadOnly ? 'ipad-authority-v1' : 'three-source-v1', authority: evidence.authority, authorityHash: authority.hash,
      sourceChecksums: Object.fromEntries(Object.keys(plan.sources).map(role => [role, plan.sources[role].checksum])),
      phoneReceivedChecksum: received.checksum, phoneVerified: true });
  }
  global.PocketSyncPreflight = Object.freeze({ prepare, approve, review, examine, scope });
})(globalThis);

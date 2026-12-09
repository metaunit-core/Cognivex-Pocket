/* pocket-build */
globalThis.PocketBuild?.register("js/sync-bootstrap.js", "2026.12.06-archive-diag.1-5af153238b8c", "287b28edc59608a37e1279145d35a76a939b11c76620acfefb721a5e1280d3eb");
(function (global) {
  'use strict';
  const PRODUCTION_ENABLED = true;
  const UPLOAD_ENABLED = true;
  const RECEIVE_ENABLED = true;
  const PHONE_HANDOFF_VERSION = 'phone-reset-null-uid-v3';
  const JOURNAL = 'pocket-sync-bootstrap-v1';
  const KEYS = ['cognivex-pocket-state', 'pocket-training-sop-model-v1'];
  const LEARNING_KEYS = ['cognivex-pocket-state', 'pocket-listening-start-v1', 'pocket-training-sop-model-v1'];
  const PROTECTION_KEYS = ['pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-device-sync-journal-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1', 'pocket-reset-handoff-v1'];
  const learning = backup => JSON.stringify(backup.entries.filter(entry => LEARNING_KEYS.includes(entry.key)).map(entry => [entry.key, entry.content]));
  const INITIAL_HEAD = Object.freeze({ generation: 'c23393e2-e582-4183-ac3f-baf9eecbd183', revision: 3, snapshotId: '9f0eaae6-ed08-4e0b-a6ec-2b7e19908eda', dataHash: 'd7669defc47f0a76faeafc87f5b8f2612edf7715b377e687ee3745949e7b0b48' });
  const AUTHORITY_FILE_HASH = 'd96f5731e0d7073e4273e7453c0e03280ddb8dc1c81b566981bf54166cd076a9';
  const VERIFIED_RECEIVE_HEAD = Object.freeze({ generation: INITIAL_HEAD.generation, revision: 4, snapshotId: '76662146-8611-4a66-999c-4ee84418ec5f', dataHash: '280400c6f4458352b499fd166421194631b997c8186a1916edf26682a21d5124' });
  const store = global.PocketEnvironment.requireStorage();
  const scope = backup => global.PocketSyncPreflight.scope(backup);
  const equalHead = (left, right) => !!left && !!right && ['uid', 'generation', 'revision', 'snapshotId', 'dataHash'].every(key => left[key] === right[key]);
  const raw = () => LEARNING_KEYS.map(key => ({ key, content: store.getItem(key) }));
  function put(entries) { entries.forEach(({ key, content }) => content === null ? store.removeItem(key) : store.setItem(key, content)); }
  function phoneProtection(uid) {
    if (typeof global.PocketCloudBackup.historicalProtection !== 'function') throw Error('手机接收程序组件版本不一致，请普通刷新原网页；不要清除数据。');
    const markers = Object.fromEntries(PROTECTION_KEYS.map(key => [key, store.getItem(key)]));
    const originalControl = store.getItem('pocket-cloud-control-v1');
    const records = [], blocking = [];
    for (const [key, content] of Object.entries(markers)) {
      if (content === null) continue;
      const record = global.PocketCloudBackup.historicalProtection(key, content, uid);
      records.push(record);
      if (!record.historical) blocking.push(key + '：' + record.reasons.join('；'));
    }
    if (records.length) {
      let control;
      try { control = JSON.parse(originalControl); } catch (_) {}
      if (!control || control.version !== 1 || Array.isArray(control) || (control.owner !== undefined && control.owner !== null && control.owner !== uid) || control.bound !== false || control.dirty !== true || typeof control.pause !== 'string' || !control.pause) blocking.push('pocket-cloud-control-v1：需要合法的未绑定、待同步及暂停记录，且账号不得冲突');
    }
    for (const key of [JOURNAL, 'pocket-device-sync-v1']) if (store.getItem(key)) blocking.push(key + '：已有事务或同步基线，禁止重复接收或初始化');
    return { markers, originalControl, records, blocking };
  }
  function readJournal() {
    const value = JSON.parse(store.getItem(JOURNAL) || 'null');
    if (value && (value.version !== 1 || !['prepared', 'uploading', 'verified', 'uploaded', 'applying', 'received', 'uncertain'].includes(value.phase) || typeof value.uid !== 'string' || value.safety?.kind !== 'indexeddb')) throw Error('初始化日志异常，请保留原始数据及安全副本，禁止自动继续。');
    return value;
  }
  function persist(value) {
    const text = JSON.stringify(value);
    store.setItem(JOURNAL, text);
    if (store.getItem(JOURNAL) !== text) throw Error('初始化日志保存失败，停止操作。');
  }
  function recoveryReady() {
    const journal = readJournal();
    if (journal?.phase === 'applying') throw Error('手机首次接收中断，已保留原始副本，请先导出并人工处理，禁止自动覆盖。');
  }
  async function inspectIPad(text) {
    const source = await global.PocketSyncPreflight.examine(text);
    if (!source.summary.materials) throw Error('iPad 候选为空，不能作为首次初始化来源。');
    return { checksum: source.checksum, authorityHash: source.hash, summary: source.summary };
  }
  function create(options) {
    const allowed = options.activationAllowed === true;
    const initialHead = options.initialHead || INITIAL_HEAD;
    const receiveHead = options.receivedHead || (options.initialHead ? null : VERIFIED_RECEIVE_HEAD);
    const vault = options.vault || global.PocketSyncVault;
    const transport = options.transport;
    const exclusive = options.exclusive || global.PocketDataDeletion?.exclusive;
    const hasInput = options.hasInput || (() => true);
    let busy = false;
    let handoffSession = null;
    let phoneSession = null;
    function checkPhoneSession() {
      if (!phoneSession) return;
      if (PROTECTION_KEYS.some(key => store.getItem(key) !== phoneSession.markers[key]) || store.getItem('pocket-cloud-control-v1') !== phoneSession.originalControl || JSON.stringify(raw()) !== (phoneSession.applied ? phoneSession.target : phoneSession.original)) throw Error('手机交接期间保护标记、控制记录或学习数据变化，保持保护。');
    }
    function guardPhoneBinding() {
      if (!allowed || !phoneSession?.applied || hasInput() || store.getItem('pocket-device-sync-v1')) throw Error('手机接收绑定条件变化，保持保护。');
      global.PocketEnvironment.assertFirebaseAllowed();
      global.PocketDataDeletion?.ensureReady();
      const journal = readJournal();
      if (journal?.phase !== 'applying' || journal.uid !== options.uid || !journal.phoneProtectionHandoff?.length) throw Error('手机接收绑定事务不一致，保持保护。');
      checkPhoneSession();
    }
    function handoffProof(authority, evidence, preserved) {
      const originalMarker = store.getItem('pocket-local-reset-v1'), originalControl = store.getItem('pocket-cloud-control-v1');
      if (!originalMarker) return null;
      const marker = JSON.parse(originalMarker), control = JSON.parse(originalControl || 'null');
      if (evidence.completedResetHandoffConfirmed !== true || marker?.version !== 1 || marker.status !== 'complete' || (marker.uid && marker.uid !== options.uid) || control?.version !== 1 || control.bound !== false || control.dirty !== true || typeof control.pause !== 'string' || !control.pause || (control.owner && control.owner !== options.uid) || store.getItem('pocket-reset-handoff-v1')) throw Error('仅允许明确确认且已完成的历史清空保护交接，其他状态保持暂停。');
      if (preserved && (preserved.originalMarker !== originalMarker || preserved.originalControl !== originalControl)) throw Error('原保护标记或旧备份控制记录已变化，保持暂停。');
      return { originalMarker, originalControl, learning: learning(authority.backup) };
    }
    async function resumeHandoff() {
      const operation = readJournal();
      if (!operation?.historicalReset) return;
      if (operation.phase === 'uploaded' && global.PocketCloudBackup.resetHandoffComplete()) return;
      const preserved = await vault.read(operation.safety);
      const { authority } = await review(preserved.backups, preserved.evidence);
      handoffSession = handoffProof(authority, preserved.evidence, preserved.handoff);
    }
    function guard() {
      if (!allowed) throw Error('正式初始化保持关闭，本轮仅允许离线准备及隔离测试。');
      global.PocketEnvironment.assertFirebaseAllowed();
      global.PocketCloudSignal?.ensureReady();
      recoveryReady();
      if (!options.uid || hasInput()) throw Error('账号未确认或仍有未提交输入，停止初始化。');
      if (store.getItem('pocket-device-sync-v1')) throw Error('本机已有同步基线，请使用原有冲突处理，不允许重复首次初始化。');
      checkPhoneSession();
      if (handoffSession && (store.getItem('pocket-local-reset-v1') !== handoffSession.originalMarker || store.getItem('pocket-cloud-control-v1') !== handoffSession.originalControl || JSON.stringify(LEARNING_KEYS.map(key => [key, store.getItem(key)])) !== handoffSession.learning)) throw Error('历史交接期间保护记录或学习数据变化，保持暂停。');
      for (const key of PROTECTION_KEYS) if (store.getItem(key) && !(phoneSession && phoneSession.markers[key] !== null && ['pocket-local-reset-v1', 'pocket-offline-restore-pause-v1'].includes(key)) && !(key === 'pocket-local-reset-v1' && handoffSession) && !(['pocket-local-reset-v1', 'pocket-reset-handoff-v1'].includes(key) && global.PocketCloudBackup.resetHandoffComplete())) throw Error('本机已有恢复或重置保护状态，保持暂停：' + key);
    }
    async function locked(work) {
      guard();
      if (busy || !exclusive || !vault || !transport) throw Error('初始化正在执行或安全组件未就绪。');
      busy = true;
      try { return await exclusive(work); } finally { busy = false; }
    }
    async function remote() {
      const value = await transport.inspectSync(); guard();
      if (value.uid !== options.uid || value.head.uid !== options.uid) throw Error('Firebase UID 不一致，停止初始化。');
      return value;
    }
    async function review(backups, evidence) {
      if (options.uploadOnly === true && backups?.policy !== 'ipad-authority-v1') throw Error('手动上传必须使用已验收的 iPad 唯一权威方案。');
      if (evidence?.authority !== 'ipad' || evidence.offDeviceCopiesConfirmed !== true) throw Error('必须明确确认 iPad 候选并保全离机副本。');
      const plan = await global.PocketSyncPreflight.prepare(backups);
      if (plan.ipadOnly && await global.PocketCloudBackup.sha(typeof backups.ipad === 'string' ? backups.ipad : JSON.stringify(backups.ipad)) !== (options.authorityFileHash || AUTHORITY_FILE_HASH)) throw Error('iPad 文件不是此前已验收的权威备份，停止初始化，不改写本机。');
      const authority = await global.PocketSyncPreflight.review(plan, evidence);
      for (const role of (plan.ipadOnly ? ['cloud'] : ['phone', 'cloud'])) if (!plan.comparisons[role].sameLearningData && evidence.reviewedSourceChecksums?.[role] !== plan.sources[role].checksum) throw Error('尚未逐来源确认最新差异及保全副本：' + role);
      return { plan, authority };
    }
    async function prepareUpload(backups, evidence) {
      if (backups?.policy === 'ipad-authority-v1' && store.getItem('pocket-local-reset-v1') && !readJournal()) {
        const { authority } = await review(backups, evidence);
        handoffSession = handoffProof(authority, evidence);
      }
      return locked(async () => {
        if (readJournal()) throw Error('已有初始化记录，请检查原操作，不创建第二次初始化。');
        const { plan, authority } = await review(backups, evidence);
        const local = await global.PocketLearningBackup.create(), cloud = await remote();
        if (plan.ipadOnly && !Object.keys(initialHead).every(key => cloud.head[key] === initialHead[key])) throw Error('云端不是已核验的 revision 3，停止初始化。');
        if (handoffSession && (cloud.generation.protocolVersion !== 3 || cloud.generation.rulesVerified !== true)) throw Error('历史保护交接需要已核验的协议 3 基线。');
        if (scope(local) !== scope(authority.backup)) throw Error('iPad 当前数据已变化，请重新导出最新候选。');
        if (plan.ipadOnly && learning(local) !== learning(authority.backup)) throw Error('三个学习数据键原文不一致，保持暂停；导航键不参与此判断。');
        if (scope(cloud.snapshot.backup) !== scope(plan.sources.cloud.backup)) throw Error('云端备份已变化，请重新保全并审核差异。');
        const safety = await vault.save({ version: 1, local, remote: cloud.snapshot.backup, backups, evidence, ...(handoffSession ? { handoff: handoffSession } : {}) });
        await vault.read(safety); guard();
        const latest = await remote();
        const stableLocal = await global.PocketLearningBackup.create();
        if (!equalHead(latest.head, cloud.head) || scope(stableLocal) !== scope(local) || (plan.ipadOnly && learning(stableLocal) !== learning(local))) throw Error('保存安全副本期间数据变化，未上传。');
        const operation = { version: 1, phase: 'prepared', uid: options.uid, expected: cloud.head, authorityHash: authority.hash, safety, historicalReset: !!handoffSession };
        persist(operation);
        return operation;
      });
    }
    async function upload() {
      await resumeHandoff();
      return locked(async () => {
        const operation = readJournal();
        if (operation?.phase !== 'prepared' || operation.uid !== options.uid) throw Error('请先重新检查并准备上传；中断记录不会自动重试写入。');
        const preserved = await vault.read(operation.safety);
        const { authority } = await review(preserved.backups, preserved.evidence);
        const contentScope = preserved.backups.policy === 'ipad-authority-v1' ? learning : scope;
        const cloud = await remote();
        if (!equalHead(cloud.head, operation.expected) || contentScope(await global.PocketLearningBackup.create()) !== contentScope(authority.backup)) throw Error('本机或云端版本变化，停止上传。');
        const backup = await global.PocketLearningBackup.createFromEntries(cloud.snapshot.backup.entries.map(({ key, content }) => ({ key, content: (preserved.backups.policy === 'ipad-authority-v1' ? LEARNING_KEYS : KEYS).includes(key) ? authority.backup.entries.find(entry => entry.key === key).content : content })));
        guard();
        if (contentScope(await global.PocketLearningBackup.create()) !== contentScope(authority.backup)) throw Error('准备上传期间 iPad 已有新修改，停止上传。');
        operation.phase = 'uploading'; persist(operation);
        try {
          await transport.commitSync(backup, operation.expected, false); guard();
          const confirmed = await remote();
          if (contentScope(confirmed.snapshot.backup) !== contentScope(authority.backup) || confirmed.head.revision !== operation.expected.revision + 1 || confirmed.head.generation !== operation.expected.generation) throw Error('上传结果未能确认，禁止自动再次写入。');
          if (contentScope(await global.PocketLearningBackup.create()) !== contentScope(authority.backup)) throw Error('上传期间本机学习数据已变化，保留实际本机数据并停止。');
          if (operation.historicalReset) {
            if (learning(confirmed.snapshot.backup) !== handoffSession.learning) throw Error('云端三个学习数据键读回不一致，保持保护。');
            operation.phase = 'verified'; operation.uploadedHead = confirmed.head; persist(operation);
            await transport.completeResetHandoff(handoffSession, confirmed.head, operation.safety, guard);
            handoffSession = null;
          }
          operation.phase = 'uploaded'; operation.uploadedHead = confirmed.head; persist(operation);
          return { head: confirmed.head, authorityHash: operation.authorityHash };
        } catch (error) {
          operation.phase = 'uncertain'; persist(operation);
          throw Error('上传已停止；结果可能已提交，请只读核查，不自动回写旧云端：' + error.message);
        }
      });
    }
    async function receive(backups, evidence, expectedHead) {
      if (options.uploadOnly === true && options.receiveAllowed !== true) throw Error('本阶段仅开放 iPad 手动上传，手机接收保持关闭。');
      if (busy) throw Error('初始化正在执行，禁止重复接收。');
      const protection = phoneProtection(options.uid);
      if (protection.blocking.length) throw Error('手机保护诊断[' + PHONE_HANDOFF_VERSION + ']：' + protection.blocking.join('；'));
      if (protection.records.length) {
        if (options.receiveAllowed !== true || evidence?.phoneProtectionHandoffConfirmed !== true || backups?.policy !== 'ipad-authority-v1') throw Error('手机保护诊断：' + protection.records.map(record => record.key + '（' + record.status + '）').join('；') + '。需要明确确认仅交接已完成历史保护，原标记保留。');
        const { authority } = await review(backups, evidence);
        phoneSession = { ...protection, original: JSON.stringify(raw()), target: JSON.stringify(LEARNING_KEYS.map(key => ({ key, content: authority.backup.entries.find(entry => entry.key === key).content }))), applied: false };
      }
      try { return await locked(async () => {
        if (readJournal()) throw Error('本机已有初始化记录，停止重复接收。');
        if (!options.applyMemory) throw Error('缺少内存刷新接口，禁止接收。');
        const { plan, authority } = await review(backups, evidence);
        const local = await global.PocketLearningBackup.create(), cloud = await remote();
        if (options.receiveAllowed === true && !plan.ipadOnly) throw Error('手机受控接收必须使用已验收的 iPad 唯一权威方案。');
        if (plan.ipadOnly && (cloud.head.generation !== initialHead.generation || cloud.head.revision !== initialHead.revision + 1)) throw Error('手机只能接收已核验初始化的 revision 4。');
        if (plan.ipadOnly && receiveHead && !Object.keys(receiveHead).every(key => cloud.head[key] === receiveHead[key])) throw Error('云端不是已确认的 revision 4 快照，停止接收。');
        if (plan.ipadOnly && (cloud.generation.protocolVersion !== 3 || cloud.generation.rulesVerified !== true || learning(cloud.snapshot.backup) !== learning(authority.backup))) throw Error('云端协议或三个核心学习数据键与权威备份不一致，停止接收。');
        if (!equalHead(cloud.head, expectedHead) || scope(cloud.snapshot.backup) !== scope(authority.backup)) throw Error('云端并非确认的 iPad 版本，停止接收。');
        if (!plan.ipadOnly && scope(local) !== scope(plan.sources.phone.backup)) throw Error('手机新增修改尚未保全，请重新备份。');
        const original = raw(), safety = await vault.save({ version: 1, local, remote: cloud.snapshot.backup, backups, evidence, original, ...(phoneSession ? { phoneHandoff: protection } : {}) });
        const preserved = await vault.read(safety);
        if (phoneSession && (JSON.stringify(preserved.phoneHandoff) !== JSON.stringify(protection) || learning(preserved.local) !== learning(local))) throw Error('手机保护及原始数据安全副本读回不一致，停止接收。');
        guard();
        const latest = await remote();
        if (!equalHead(latest.head, cloud.head) || JSON.stringify(raw()) !== JSON.stringify(original)) throw Error('保全期间手机或云端变化，停止接收。');
        const operation = { version: 1, phase: 'applying', uid: options.uid, safety, authorityHash: authority.hash, uploadedHead: cloud.head, ...(phoneSession ? { phoneProtectionHandoff: protection.records.map(record => record.key) } : {}) };
        persist(operation);
        try {
          put(authority.backup.entries.filter(entry => LEARNING_KEYS.includes(entry.key)));
          if (phoneSession) phoneSession.applied = true;
          if (global.CustomEvent) global.dispatchEvent?.(new global.CustomEvent('pocket-sync-applied'));
          options.applyMemory(JSON.parse(authority.backup.rawState));
          const received = await global.PocketLearningBackup.create();
          const approval = await global.PocketSyncPreflight.approve(plan, { ...evidence, phoneReceptionConfirmed: true, phoneReceivedBackup: received });
          const confirmed = await transport.inspectSync();
          checkPhoneSession();
          if (!equalHead(confirmed.head, cloud.head) || learning(received) !== learning(authority.backup) || hasInput() || JSON.stringify(raw()) !== JSON.stringify(LEARNING_KEYS.map(key => ({ key, content: authority.backup.entries.find(entry => entry.key === key).content })))) throw Error('接收校验期间出现新输入或数据变化，停止初始化。');
          if (phoneSession) {
            if (!transport.completeResetHandoff) throw Error('原生安全绑定接口未就绪，回退并保持保护。');
            await transport.completeResetHandoff({ kind: 'phone-receive-v1', originalMarker: phoneSession.markers['pocket-local-reset-v1'], originalMarkers: phoneSession.markers, originalControl: phoneSession.originalControl, learning: learning(authority.backup) }, cloud.head, safety, guardPhoneBinding);
          }
          operation.phase = 'received'; operation.phoneChecksum = received.checksum.value; persist(operation);
          if (phoneSession && !global.PocketCloudBackup.resetHandoffComplete()) throw Error('接收绑定凭据未能完整读回，保持保护。');
          return { backup: received, approval, head: cloud.head, protectionBound: !!phoneSession };
        } catch (error) {
          try {
            if (phoneSession && store.getItem('pocket-cloud-control-v1') !== phoneSession.originalControl) {
              if (phoneSession.originalControl === null) store.removeItem('pocket-cloud-control-v1'); else store.setItem('pocket-cloud-control-v1', phoneSession.originalControl);
              if (store.getItem('pocket-cloud-control-v1') !== phoneSession.originalControl) throw Error('原控制记录未能回退');
            }
            put(original);
            if (phoneSession) phoneSession.applied = false;
            if (global.CustomEvent) global.dispatchEvent?.(new global.CustomEvent('pocket-sync-applied'));
            options.applyMemory(JSON.parse(original[0].content));
            if (JSON.stringify(raw()) !== JSON.stringify(original)) throw Error('原始数据读回不一致');
            operation.phase = 'uncertain'; persist(operation);
          } catch (_) { throw Error('接收中断，禁止继续写入。请保留初始化日志和安全副本，人工恢复。'); }
          throw Error('接收未完成，已回退本机原始学习数据；未开启同步：' + error.message);
        }
      }); } finally { phoneSession = null; }
    }
    async function verifyUpload() {
      await resumeHandoff();
      return locked(async () => {
        const operation = readJournal();
        if (!operation?.expected || !['uploading', 'uncertain', 'verified', 'uploaded'].includes(operation.phase) || operation.uid !== options.uid) throw Error('没有可只读核查的上传记录。');
        const preserved = await vault.read(operation.safety);
        const { authority } = await review(preserved.backups, preserved.evidence);
        const cloud = await remote();
        const contentScope = preserved.backups.policy === 'ipad-authority-v1' ? learning : scope;
        if (contentScope(cloud.snapshot.backup) !== contentScope(authority.backup) || cloud.head.revision !== operation.expected.revision + 1 || cloud.head.generation !== operation.expected.generation) throw Error('云端结果不能确认，继续暂停，不回写旧版本。');
        if (contentScope(await global.PocketLearningBackup.create()) !== contentScope(authority.backup)) throw Error('本机学习数据已变化，保留本机并停止核验。');
        if (operation.historicalReset && learning(cloud.snapshot.backup) !== learning(authority.backup)) throw Error('三个学习数据键读回不一致，保持保护。');
        const pending = operation.historicalReset && !global.PocketCloudBackup.resetHandoffComplete();
        operation.phase = pending ? 'verified' : 'uploaded'; operation.uploadedHead = cloud.head; persist(operation);
        return { head: cloud.head, authorityHash: operation.authorityHash, handoffPending: !!pending };
      });
    }
    async function completeHandoff() {
      await resumeHandoff();
      return locked(async () => {
        const operation = readJournal();
        if (!operation?.historicalReset || operation.phase !== 'verified') throw Error('尚未完整读回核验，不能交接保护。');
        const current = await remote();
        if (!equalHead(current.head, operation.uploadedHead) || learning(current.snapshot.backup) !== handoffSession.learning) throw Error('交接前云端变化，保持保护。');
        await transport.completeResetHandoff(handoffSession, current.head, operation.safety, guard);
        handoffSession = null;
        operation.phase = 'uploaded'; persist(operation);
        return { head: current.head, authorityHash: operation.authorityHash };
      });
    }
    return Object.freeze({ prepareUpload, upload, verifyUpload, completeHandoff, receive, status: readJournal });
  }
  function permits(action, role) {
    if (global.PocketEnvironment.mode !== 'cloud-sync') return false;
    if (UPLOAD_ENABLED && role === 'ipad' && ['upload', 'recheck'].includes(action)) return true;
    if (RECEIVE_ENABLED && role === 'phone' && action === 'receive') return true;
    return PRODUCTION_ENABLED && global.PocketDeviceSync?.PRODUCTION_ENABLED === true && ['ipad', 'phone'].includes(role) && action === 'enable';
  }
  global.PocketSyncBootstrap = Object.freeze({ PRODUCTION_ENABLED, UPLOAD_ENABLED, RECEIVE_ENABLED, PHONE_HANDOFF_VERSION, permits, reference: Object.freeze({ head: INITIAL_HEAD, receivedHead: VERIFIED_RECEIVE_HEAD, authorityFileHash: AUTHORITY_FILE_HASH }), JOURNAL, inspectPhoneProtection: uid => { const value = phoneProtection(uid); return { version: PHONE_HANDOFF_VERSION, records: value.records, blocking: value.blocking }; }, inspectIPad, recoveryReady, create });
})(globalThis);

/* pocket-build */
globalThis.PocketBuild?.register("js/transaction-evidence.js", "2026.12.06-archive-diag.1-c0d6ab764613", "abc5498061df75cdc93be2814e51dce7730b60bedbfb5c9d446f9314f3bc1cd2");
(function (global) {
  'use strict';
  const JOURNALS = ['pocket-relearning-repair-journal-v1', 'pocket-device-sync-journal-v1'];
  const RECOVERY = 'pocket-controlled-cloud-recovery-v1';
  const PROTECTIONS = global.PocketDeviceSync?.RECOVERY_BLOCKERS || ['pocket-relearning-repair-journal-v1', 'pocket-local-reset-v1',
    'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1',
    'pocket-device-clear-journal-v1', 'pocket-sync-bootstrap-v1', 'pocket-conflict-handoff-20261204-v1'];
  const RECORDS = [...JOURNALS, 'pocket-device-sync-v1', 'pocket-cloud-control-v1', 'pocket-local-reset-v1', 'pocket-offline-restore-pause-v1',
    'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1',
    'pocket-sync-bootstrap-v1', 'pocket-reset-handoff-v1', 'pocket-conflict-handoff-20261204-v1', 'pocket-data-epoch-v1',
    'pocket-learning-continuation-v1', 'pocket-learning-continuation-control-v1', 'pocket-sync-vault-latest-v1', 'pocket-sync-deletion-v1',
    'pocket-controlled-cloud-recovery-v1', 'pocket-current-receive-finish-v1'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const sha = async text => Array.from(new Uint8Array(await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), byte => byte.toString(16).padStart(2, '0')).join('');
  const reason = error => {
    const known = { DatabaseReadTimeout: '既有数据库读取超时', DatabaseUpgradeForbidden: '打开请求需要创建或升级，已中止，未执行升级', DatabaseReadFailed: '数据库读取失败', DatabaseReadBlocked: '数据库打开被阻塞', ReadOnlyTransactionFailed: '只读事务未完成', AccountChangedDuringEvidenceRead: '读取期间账号或运行模式变化', AccountNotReady: '未登录或账号尚未就绪，未自动登录', IndependentLocalMode: '独立本地模式，未连接 Firebase', EvidenceReaderUnavailable: '当前运行版本尚无只读云端证据接口，未连接或核验云端', MemoryReaderUnavailable: '应用内存只读接口尚未就绪，未虚构内存状态' };
    const type = ['AbortError', 'SecurityError', 'NotFoundError', 'InvalidStateError', 'VersionError', 'SyntaxError', 'TypeError'].includes(error?.name) ? error.name : 'ReadError';
    return (known[error?.message] || type) + '；未修改原数据。';
  };
  function pending(storage = global.PocketEnvironment.requireStorage()) {
    try {
      if ([...PROTECTIONS, ...JOURNALS, 'pocket-reset-handoff-v1'].some(key => storage.getItem(key) !== null)) return true;
      const finish = storage.getItem('pocket-current-receive-finish-v1');
      if (finish !== null && JSON.parse(finish)?.value?.phase !== 'complete') return true;
      if (JSON.parse(storage.getItem('pocket-cloud-control-v1') || 'null')?.pause || JSON.parse(storage.getItem('pocket-device-sync-v1') || 'null')?.conflict === true) return true;
      const raw = storage.getItem(RECOVERY);
      return raw !== null && JSON.parse(raw)?.value?.phase !== 'complete';
    } catch (_) { return true; }
  }
  async function readExisting(reference, indexedDB, name) {
    if (reference?.version !== 1 || reference.kind !== 'indexeddb' || !/^sync-[a-f0-9-]{36}$/.test(reference.id || '') || !/^[a-f0-9]{64}$/.test(reference.checksum || '')) return { status: 'failed', reason: '安全副本引用格式异常，未打开数据库。' };
    if (!indexedDB || typeof indexedDB.databases !== 'function') return { status: 'unverified', reason: '无法只读确认数据库是否存在，未尝试打开或创建数据库。' };
    let database;
    try {
      const existing = (await indexedDB.databases()).find(value => value.name === name);
      if (!existing) return { status: 'absent', reason: '安全副本数据库不存在；未创建。' };
      database = await new Promise((resolve, reject) => {
        let finished = false;
        const request = indexedDB.open(name);
        const timer = global.setTimeout(() => { finished = true; reject(Error('DatabaseReadTimeout')); }, 10000);
        const fail = error => { if (finished) return; finished = true; global.clearTimeout(timer); reject(error); };
        request.onupgradeneeded = () => { request.transaction.abort(); fail(Error('DatabaseUpgradeForbidden')); };
        request.onerror = () => fail(request.error || Error('DatabaseReadFailed'));
        request.onblocked = () => fail(Error('DatabaseReadBlocked'));
        request.onsuccess = () => { if (finished) { request.result.close(); return; } finished = true; global.clearTimeout(timer); resolve(request.result); };
      });
      if (!database.objectStoreNames.contains('copies')) return { status: 'absent', reason: '既有数据库中没有安全副本表；未创建或升级。' };
      database.onversionchange = () => database.close();
      const record = await new Promise((resolve, reject) => {
        const operation = database.transaction('copies', 'readonly'), request = operation.objectStore('copies').get(reference.id);
        const timer = global.setTimeout(() => reject(Error('DatabaseReadTimeout')), 10000);
        operation.oncomplete = () => { global.clearTimeout(timer); resolve(request.result); };
        operation.onabort = operation.onerror = () => { global.clearTimeout(timer); reject(operation.error || request.error || Error('ReadOnlyTransactionFailed')); };
      });
      if (!record) return { status: 'absent', reason: '日志指向的安全副本记录不存在。' };
      const verification = { referenceMatches: record.id === reference.id && record.version === 1 && record.checksum === reference.checksum,
        checksumValid: typeof record.text === 'string' && await sha(record.text) === reference.checksum };
      return { status: verification.referenceMatches && verification.checksumValid ? 'verified' : 'failed', record, verification,
        reason: verification.referenceMatches && verification.checksumValid ? null : '实际读回的安全副本摘要或引用不一致。' };
    } catch (error) { return { status: 'failed', reason: reason(error) }; }
    finally { database?.close(); }
  }
  async function collect(options = {}) {
    const storage = options.storage || global.PocketEnvironment.requireStorage();
    const memory = options.memory || (() => { if (!global.PocketLearningMemoryEvidence) throw Error('MemoryReaderUnavailable'); return global.PocketLearningMemoryEvidence.snapshot(); });
    const identity = options.identity || (() => global.PocketDeviceCloud?.identity() || null);
    const remote = options.readRemote || (settings => {
      if (typeof global.PocketDeviceCloud?.readTransactionCloud !== 'function') throw Object.assign(Error('EvidenceReaderUnavailable'), { code: 'EVIDENCE_READER_UNAVAILABLE' });
      return global.PocketDeviceCloud.readTransactionCloud(settings);
    });
    const capturedAt = new Date().toISOString();
    const capture = () => {
      const errors = [];
      const read = key => { try { return { key, content: storage.getItem(key) }; } catch (error) { errors.push({ key, reason: reason(error) }); return { key, content: null }; } };
      return { entries: global.PocketLearningBackup.KEYS.map(({ key }) => read(key)), records: RECORDS.map(read), errors };
    };
    const memoryCapture = () => { try { return { status: 'read', value: clone(memory()), page: clone(global.PocketNavigation?.current() || null) }; } catch (error) { return { status: 'unverified', reason: reason(error) }; } };
    const account = () => { try { const value = identity(); return { status: 'read', uid: typeof value?.uid === 'string' ? value.uid : null }; } catch (error) { return { status: 'unverified', reason: reason(error) }; } };
    const before = capture(), initialMemory = memoryCapture(), initialIdentity = account();
    const evidence = { format: 'pocket-sync-transaction-evidence', version: 1, capturedAt, readOnly: true, recoveryAuthorized: false,
      statusLegend: { verified: '实际读回并通过所述校验', failed: '读取或校验失败', absent: '数据不存在', unverified: '尚未核验或无法核验', read: '已读取，未宣称语义校验通过', checked: '已完成所述比较' },
      transactionOutcome: 'not-determined', build: clone(global.PocketBuild?.view() || { state: 'unverified' }),
      local: { entries: before.entries, records: before.records, readErrors: before.errors }, memory: { before: initialMemory }, account: { before: initialIdentity },
      transactions: [], cloud: { status: 'unverified' }, stability: {} };
    try {
      evidence.local.backup = await global.PocketLearningBackup.createFromEntries(before.entries);
      evidence.local.validation = await global.PocketLearningBackup.verify(JSON.stringify(evidence.local.backup));
      evidence.local.status = !before.errors.length && evidence.local.validation.valid ? 'verified' : 'failed';
    } catch (error) { evidence.local.status = 'failed'; evidence.local.reason = reason(error); }
    evidence.protections = [];
    for (const {key,content} of before.records.filter(entry => [...PROTECTIONS,'pocket-reset-handoff-v1','pocket-current-receive-finish-v1'].includes(entry.key) && entry.content !== null)) {
      const item = {key,raw:content,status:'unverified',meaning:'仅保全原文及关联副本，不据此判断历史事务完成或允许解除保护',safety:[]};
      evidence.protections.push(item);
      try {
        const record = JSON.parse(content);
        item.parsed = record;
        for (const reference of [record.safety,record.rescue,record.backup,record.value?.backup].filter(Boolean)) {
          const result = await readExisting(reference, options.indexedDB || global.indexedDB, options.databaseName || (global.PocketEnvironment.prefix + 'pocket-sync-safety-v1'));
          if (result.status === 'verified') {
            const archive = JSON.parse(result.record.text);
            result.nativeBackups = {};
            for (const field of ['local','remote']) {
              result.nativeBackups[field] = archive[field] ? await global.PocketLearningBackup.verify(JSON.stringify(archive[field])) : {valid:false,reason:'副本未包含该完整学习存档'};
            }
          }
          item.safety.push({reference,result});
        }
      } catch (error) { item.status = 'failed'; item.reason = reason(error); }
    }
    const core = backup => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key, backup.entries.find(entry => entry.key === key)?.content ?? null]));
    for (const key of [...JOURNALS,RECOVERY]) {
      const raw = before.records.find(entry => entry.key === key).content;
      if (raw === null) { evidence.transactions.push({ key, status: 'absent' }); continue; }
      const transaction = { key, raw, status: 'unverified', safety: { status: 'unverified' } }; evidence.transactions.push(transaction);
      try {
        const journal = JSON.parse(raw);
        transaction.journal = journal;
        const controlled = key === RECOVERY;
        const valueRecord = controlled ? journal.value : journal;
        transaction.accountMatches = typeof valueRecord?.uid === 'string' && initialIdentity.uid ? valueRecord.uid === initialIdentity.uid : 'unverified';
        if (controlled && (valueRecord?.version !== 1 || journal.checksum !== await sha(JSON.stringify(valueRecord)))) throw Error('InvalidStateError');
        if (!controlled && journal?.version !== 2) { transaction.reason = '历史或其他格式日志已原文保全；没有可核验的 v2 IndexedDB 引用，未据此判断事务完成。'; continue; }
        transaction.safety = await readExisting(controlled ? valueRecord.backup : journal.rescue, options.indexedDB || global.indexedDB, options.databaseName || (global.PocketEnvironment.prefix + 'pocket-sync-safety-v1'));
        if (transaction.safety.status !== 'verified') continue;
        const value = JSON.parse(transaction.safety.record.text);
        if (controlled && (value.recovery?.id !== valueRecord.id || JSON.stringify(value.recovery.target) !== JSON.stringify(valueRecord.target))) throw Error('InvalidStateError');
        transaction.safety.backups = {};
        for (const field of ['local', 'remote']) {
          if (!value[field]) { transaction.safety.backups[field] = { status: 'absent' }; continue; }
          try { const checked = await global.PocketLearningBackup.verify(JSON.stringify(value[field])); transaction.safety.backups[field] = { status: checked.valid ? 'verified' : 'failed', validation: checked }; }
          catch (error) { transaction.safety.backups[field] = { status: 'failed', reason: reason(error) }; }
        }
        transaction.status = Object.values(transaction.safety.backups).every(value => value.status === 'verified') ? 'verified' : 'failed';
        if (evidence.local.backup && value.local && value.remote && transaction.status === 'verified') {
          const current = core(evidence.local.backup), meta = JSON.parse(before.records.find(entry => entry.key === 'pocket-device-sync-v1').content || 'null');
          transaction.comparisons = { currentEqualsOriginalCore: current === core(value.local), currentEqualsTargetCore: current === core(value.remote),
            bindingBaselineEqualsTargetCore: meta?.base === core(value.remote), currentConflictFlag: meta?.conflict ?? null,
            note: '仅为原文比较，不能据此单独判定事务完成或授权清理。' };
        }
      } catch (error) { transaction.status = 'failed'; transaction.reason = reason(error); }
    }
    try {
      const value = await remote({ metadataOnly: false });
      evidence.cloud = { status: 'unverified', uid: value.uid, head: clone(value.head), generation: clone(value.generation), snapshot: clone(value.snapshot) };
      const checked = await global.PocketLearningBackup.verify(JSON.stringify(value.snapshot.backup));
      const dataHash = await sha(JSON.stringify(value.snapshot.backup.entries.map(entry => [entry.key, entry.content])));
      const matched = value.uid === initialIdentity.uid && value.head.uid === value.uid && value.head.dataHash === dataHash && value.head.dataHash === value.snapshot.manifest.dataHash &&
        value.head.revision === value.snapshot.manifest.revision && value.head.generation === value.generation.generation && value.head.generation === value.snapshot.manifest.generation && value.generation.lastRevision === value.head.revision;
      evidence.cloud.validation = { nativeBackup: checked, nativeSnapshot: value.snapshot.report?.valid === true, headMatches: matched, dataHashValid: dataHash === value.head.dataHash,
        protocolVerified: value.generation.protocolVersion === 3 && value.generation.rulesVerified === true };
      evidence.cloud.status = checked.valid && evidence.cloud.validation.nativeSnapshot && matched && evidence.cloud.validation.protocolVerified ? 'verified' : 'failed';
    } catch (error) { evidence.cloud = { status: ['EVIDENCE_NOT_LOGGED_IN', 'EVIDENCE_LOCAL_ONLY', 'EVIDENCE_READER_UNAVAILABLE'].includes(error.code) ? 'unverified' : 'failed', reason: reason(error), reasonCode: error.code || null }; }
    try {
      const latest = await remote({ metadataOnly: true });
      evidence.cloud.after = { status: 'read', uid: latest.uid, head: clone(latest.head), generation: clone(latest.generation) };
      evidence.stability.cloud = evidence.cloud.status === 'verified' ? { status: 'checked', changed: JSON.stringify([latest.uid, latest.head, latest.generation]) !== JSON.stringify([evidence.cloud.uid, evidence.cloud.head, evidence.cloud.generation]) } : { status: 'unverified', reason: '前一次完整云端快照未通过核验，不能宣称版本稳定。' };
    } catch (error) { evidence.stability.cloud = { status: 'unverified', reason: reason(error) }; }
    const after = capture(), finalMemory = memoryCapture(), finalIdentity = account();
    const changes = (left, right) => left.filter(entry => right.find(value => value.key === entry.key)?.content !== entry.content).map(entry => entry.key);
    const changedKeys = [...changes(before.entries, after.entries), ...changes(before.records, after.records)];
    evidence.stability.local = { status: before.errors.length || after.errors.length ? 'unverified' : 'checked', changed: changedKeys.length > 0, changedKeys, afterReadErrors: after.errors };
    if (changedKeys.length) evidence.local.after = after;
    evidence.memory.after = finalMemory;
    const persisted = before.entries[0].content;
    try {
      evidence.memory.comparison = { status: initialMemory.status === 'read' && finalMemory.status === 'read' ? 'checked' : 'unverified',
        beforeEqualsPersisted: initialMemory.status === 'read' && JSON.stringify(initialMemory.value) === JSON.stringify(JSON.parse(persisted)),
        afterEqualsPersisted: finalMemory.status === 'read' && JSON.stringify(finalMemory.value) === JSON.stringify(JSON.parse(after.entries[0].content)),
        changedDuringExport: JSON.stringify(initialMemory) !== JSON.stringify(finalMemory) };
    } catch (error) { evidence.memory.comparison = { status: 'failed', reason: reason(error) }; }
    evidence.account.after = finalIdentity;
    evidence.stability.account = { status: initialIdentity.status === 'read' && finalIdentity.status === 'read' ? 'checked' : 'unverified', changed: JSON.stringify(initialIdentity) !== JSON.stringify(finalIdentity) };
    const present = evidence.transactions.filter(value => value.status !== 'absent');
    evidence.collectionComplete = evidence.protections.length === 0 && evidence.build.state === 'verified' && evidence.local.status === 'verified' && present.length > 0 && present.every(value => value.status === 'verified') &&
      evidence.memory.comparison.status === 'checked' && !evidence.memory.comparison.changedDuringExport && evidence.cloud.status === 'verified' &&
      evidence.stability.local.status === 'checked' && !evidence.stability.local.changed && evidence.stability.cloud.status === 'checked' && !evidence.stability.cloud.changed &&
      evidence.stability.account.status === 'checked' && !evidence.stability.account.changed;
    evidence.finishedAt = new Date().toISOString();
    evidence.checksum = { algorithm: 'SHA-256', value: await sha(JSON.stringify(evidence)) };
    return evidence;
  }
  global.PocketTransactionEvidence = Object.freeze({ collect, pending, readExisting, RECORDS, JOURNALS, PROTECTIONS });
  const button = global.document?.getElementById('export-sync-transaction-evidence');
  if (!button) return;
  const status = global.document.getElementById('sync-transaction-evidence-status');
  const refresh = () => { button.hidden = false; };
  global.document.getElementById('device-sync-settings')?.addEventListener('toggle', refresh);
  global.addEventListener?.('storage', refresh); global.addEventListener?.('pageshow', refresh);
  refresh();
  button.addEventListener('click', async () => {
    status.hidden = false;
    try {
      const storage = global.PocketEnvironment.requireStorage();
      if (!pending(storage)) {
        status.textContent = '未检测到相关未完成同步事务日志';
        return;
      }
    } catch (error) {
      status.textContent = '无法读取本机事务日志：' + (error?.name || '未知错误') + '；未修改任何数据或保护记录。';
      return;
    }
    button.disabled = true; status.hidden = false; status.textContent = '正在只读采集事务证据，不执行恢复或清理…';
    try {
      const evidence = await collect();
      const url = global.URL.createObjectURL(new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' }));
      const anchor = global.document.createElement('a'); anchor.href = url; anchor.download = 'Pocket-sync-transaction-evidence-' + evidence.capturedAt.replace(/[:.]/g, '-') + '.json';
      button.after(anchor); anchor.click(); anchor.remove(); global.setTimeout(() => global.URL.revokeObjectURL(url), 60000);
      status.textContent = evidence.collectionComplete ? '已生成事务证据文件，采集核验完整；尚未判定事务完成，也未恢复或清理。文件包含私人学习数据，请自行妥善保存。' : '已导出取得的证据，但有缺失、失败、未核验或期间变化，不能视为完整可恢复证据。原数据和保护记录未修改。';
    } catch (_) { status.textContent = '证据导出未完成；未执行恢复、清理或上传，请保留原数据。'; }
    finally { button.disabled = false; refresh(); }
  });
})(globalThis);

/* pocket-build */
globalThis.PocketBuild?.register("js/device-sync.js", "2026.12.06-archive-diag.1-8f65f191a990", "391c6ed86ce157594f08974f7e78f17a5642e84a732cdd60ea33bf5a70dca5a5");
(function (global) {
  'use strict';
  const STORE = global.PocketEnvironment.requireStorage();
  const META = 'pocket-device-sync-v1', JOURNAL = 'pocket-device-sync-journal-v1';
  const REPAIR_JOURNAL = 'pocket-relearning-repair-journal-v1';
  const RECOVERY = 'pocket-controlled-cloud-recovery-v1';
  const RESET = 'pocket-local-reset-v1';
  const RECOVERY_BLOCKERS = Object.freeze([REPAIR_JOURNAL, RESET, 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1',
    'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1', 'pocket-sync-bootstrap-v1',
    'pocket-conflict-handoff-20261204-v1']);
  const RECOVERY_RECORDS = [META, JOURNAL, REPAIR_JOURNAL, 'pocket-learning-continuation-v1', 'pocket-learning-continuation-control-v1',
    'pocket-local-scene-v1', 'pocket-cloud-control-v1', 'pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1',
    'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1', 'pocket-sync-bootstrap-v1',
    'pocket-reset-handoff-v1', 'pocket-conflict-handoff-20261204-v1', 'pocket-data-epoch-v1', 'pocket-sync-deletion-v1',
    'pocket-current-receive-finish-v1', RECOVERY];
  const KEYS = Object.freeze(['cognivex-pocket-state', 'pocket-training-sop-model-v1', 'pocket-listening-start-v1']);
  const PRODUCTION_ENABLED = true;
  const deletions = new WeakSet();
  let recoveryError = '';
  let recoveryReadDepth = 0;
  const recoveryRead = work => { recoveryReadDepth++; try { return work(); } finally { recoveryReadDepth--; } };
  const entries = () => KEYS.map(key => ({ key, content: STORE.getItem(key) }));
  const project = backup => backup.entries.filter(entry => KEYS.includes(entry.key)).map(({ key, content }) => ({ key, content }));
  const text = values => JSON.stringify(KEYS.map(key => [key, values.find(entry => entry.key === key)?.content ?? null]));
  const write = values => {
    const apply = () => values.forEach(({ key, content }) => content === null ? STORE.removeItem(key) : STORE.setItem(key, content));
    if (global.PocketCloudSession) global.PocketCloudSession.restore(apply); else apply();
  };
  function changedPaths(left, right, path = '$', result = []) {
    if (result.length >= 40 || left === right) return result;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) { result.push(path); return result; }
    if (Array.isArray(left) && left.length !== right.length) result.push(path + '.length');
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      if (result.length >= 40) break;
      const next = (path + '[' + JSON.stringify(key) + ']').slice(0, 240);
      if (!Object.hasOwn(left, key) || !Object.hasOwn(right, key)) result.push(next);
      else changedPaths(left[key], right[key], next, result);
    }
    return result;
  }
  async function activationKeys(local, remote, authority) {
    return Promise.all(KEYS.map(async key => {
      const values = [local, remote, authority].map(backup => backup.entries.find(entry => entry.key === key)?.content ?? null);
      const hashes = await Promise.all(values.map(content => global.PocketCloudBackup.sha(JSON.stringify([key, content]))));
      const fields = (left, right) => {
        if (left === right) return [];
        try { const paths = changedPaths(JSON.parse(left), JSON.parse(right)); return paths.length ? paths : ['原文序列化不同，结构值相同；仍停止，不自动改写']; }
        catch (_) { return ['原文不同，至少一方不是可解析 JSON']; }
      };
      return { key, localEqualsCloud: values[0] === values[1], localEqualsAuthority: values[0] === values[2], cloudEqualsAuthority: values[1] === values[2],
        hashes: { local: hashes[0], cloud: hashes[1], authority: hashes[2] },
        localCloudFields: fields(values[0], values[1]), localAuthorityFields: fields(values[0], values[2]) };
    }));
  }
  function activationFailure(message, reasons, report) {
    return Object.assign(Error(message + '\n具体条件：' + reasons.join('；')), { activationReport: report });
  }
  function relearningEvidence(local, remote) {
    const localState = JSON.parse(local.rawState), remoteState = JSON.parse(remote.rawState);
    const summarize = state => {
      const batch = state.relearning;
      if (!batch || typeof batch !== 'object') return { present: false };
      const list = value => Array.isArray(value) ? value : [];
      const runs = list(batch.engine?.materials).flatMap(material => list(material?.groups).flatMap(group => list(group?.runs))).filter(run => run && typeof run === 'object');
      return { present: true, version: batch.version, phase: batch.phase, startedAt: batch.startedAt, completedAt: batch.completedAt,
        cancelledAt: batch.cancelledAt ?? null, index: batch.index, queueLength: batch.queue?.length,
        completedItems: list(batch.queue).filter(item => Number.isFinite(item?.learningCompletedAt)).length,
        enginePresent: !!batch.engine, engineRuns: runs.length, completedRuns: runs.filter(run => Number.isFinite(run.completedAt)).length,
        outputCompletedRuns: runs.filter(run => run.outputCompleted === true).length,
        metricRuns: runs.filter(run => Number.isFinite(run.accuracyPercent) || Number.isFinite(run.durationMinutes)).length };
    };
    return { local: summarize(localState), cloud: summarize(remoteState),
      batchIdChanged: localState.relearning?.id !== remoteState.relearning?.id,
      otherRootFieldsChanged: [...new Set([...Object.keys(localState), ...Object.keys(remoteState)])].filter(key => key !== 'relearning' && JSON.stringify(localState[key]) !== JSON.stringify(remoteState[key])),
      note: '新建重学任务会改变这些字段；仅凭字段或尚未完成 Run 不能判断为误操作。保留本机任务，禁止自动回写或忽略差异。' };
  }
  function inspectRecovery() {
    try {
      const controlled = JSON.parse(STORE.getItem(RECOVERY) || 'null');
      if (controlled && controlled.value?.phase !== 'complete') recoveryError = '受控云端恢复尚未完成，请从云端接续重新核验；原数据及安全归档保留。';
      const finish = JSON.parse(STORE.getItem('pocket-current-receive-finish-v1') || 'null');
      if (finish && finish.value?.phase !== 'complete') recoveryError = '本次受控事务收尾尚未完成，原数据及副本保留，请从原接续入口重新核验。';
      const raw = STORE.getItem(REPAIR_JOURNAL) || STORE.getItem(JOURNAL);
      if (!raw) return;
      const value = JSON.parse(raw);
      const legacy = value.version === 1 && Array.isArray(value.original) && [2, KEYS.length].includes(value.original.length) && value.original.every((entry, index) => entry.key === KEYS[index] && (entry.content === null || typeof entry.content === 'string'));
      const indexed = value.version === 2 && value.rescue?.kind === 'indexeddb' && /^sync-[a-f0-9-]{36}$/.test(value.rescue.id || '') && /^[a-f0-9]{64}$/.test(value.rescue.checksum || '');
      if (!legacy && !indexed) throw Error('同步恢复日志异常。');
      recoveryError = '检测到未完成同步日志，原始本机数据和回退副本均已保留，已暂停写入；请先独立导出并人工处理，不会在启动或升级时自动回写。';
    } catch (error) { recoveryError = '同步恢复未完成，原副本保留：' + error.message; }
  }
  inspectRecovery();
  function create(options) {
    const transport = options.transport, adapter = options.adapter;
    const enabled = options.activationAllowed === true;
    const manualOnly = options.manualOnly === true;
    const online = options.online || (() => global.navigator?.onLine !== false);
    const applyMemory = options.applyMemory;
    const hasInput = options.hasInput || (() => true);
    const vault = options.vault || global.PocketSyncVault;
    const setTimer = options.setTimeout || global.setTimeout.bind(global), clearTimer = options.clearTimeout || global.clearTimeout.bind(global);
    let user = null, epoch = 0, unsubscribe = null, timer = null, running = null, rerun = false, disposed = false;
    let scheduledAt = 0;
    let activeReceiveJournal = null;
    let controlledReceive = null, recoveryPlan = null, controlledReset = null;
    let archiveHead = null, archiveChecked = false, archiveChecking = null, archiveCheckedAt = 0;
    let archiveReminder = {save:false,load:false,unknown:true,conflict:false};
    let state = { status: '云端同步尚未初始化', reason: '' };
    const readMeta = () => {
      const raw = STORE.getItem(META);
      if (!raw) return null;
      const value = JSON.parse(raw);
      const receipt = value.approval;
      if (value.version !== 2 || receipt?.phoneVerified !== true || !['ipad', 'phone', 'cloud'].includes(receipt.authority) ||
          !/^[a-f0-9]{64}$/.test(receipt.authorityHash || '') || !/^[a-f0-9]{64}$/.test(receipt.phoneReceivedChecksum || '') ||
          (receipt.policy === 'ipad-authority-v1' && receipt.authority !== 'ipad') ||
          (receipt.policy === 'ipad-authority-v1' ? ['ipad', 'cloud'] : ['ipad', 'phone', 'cloud']).some(role => !/^[a-f0-9]{64}$/.test(receipt.sourceChecksums?.[role] || '')) ||
          typeof value.base !== 'string' || typeof value.uid !== 'string' || !Number.isSafeInteger(value.revision) || value.revision < 1 || typeof value.snapshotId !== 'string' || typeof value.generation !== 'string') throw Error('同步尚未通过 iPad、手机及云端安全初始化，原始数据已保留。');
      return value;
    };
    const publish = (status, reason = '') => { state = { status, reason }; options.onChange?.(view()); };
    const view = () => {
      try { const meta=readMeta();return { ...state, archiveReminder, conflictReport: user && meta?.uid===user.uid ? meta.conflictReport || null : null, initialized: !!user && meta?.uid === user.uid, productionLocked: !enabled }; }
      catch (error) { return { status: '同步失败，等待重试。', reason: error.message, initialized: false, productionLocked: !enabled }; }
    };
    async function refreshArchiveReminder() {
      if (!manualOnly || disposed) return;
      const token=epoch,uid=user?.uid;
      try {
        const positionChanged=await global.PocketLearningContinuation?.archivePending?.(uid) || false;
        if (token!==epoch || disposed) return;
        const meta=readMeta();
        if (!uid || meta?.uid!==uid) throw Error('账号或同步基线尚未就绪');
        const localChanged=text(entries())!==meta.base;
        const changed=!!archiveHead && (archiveHead.generation!==meta.generation || archiveHead.revision!==meta.revision || archiveHead.snapshotId!==meta.snapshotId);
        archiveReminder={save:localChanged || positionChanged,load:changed,
          unknown:!archiveChecked || !online(),conflict:meta.conflict===true || changed && (localChanged || positionChanged),reason:''};
      } catch (error) {
        if(token!==epoch || disposed)return;
        archiveReminder={...archiveReminder,unknown:true,reason:error.message};
      }
      options.onChange?.(view());
    }
    async function checkArchiveReminder(force = false) {
      if (!manualOnly || !user || !enabled || disposed || global.PocketEnvironment.mode==='local-only') return;
      if (archiveChecking) return archiveChecking;
      const token=epoch,uid=user.uid;
      const task=async()=>{
        try {
          guard(token,uid);
          if (!online()) throw Error('网络不可用');
          if (!archiveChecked || options.readVersion && force || Date.now()-archiveCheckedAt>=(force ? 1000 : 10000)) {
            let timeout;
            const head=await Promise.race([options.readVersion ? options.readVersion().then(result=>result.head) : adapter.head(uid),new Promise((_,reject)=>{
              timeout=setTimer(()=>reject(Error('存档提醒版本核验超时，原数据保留，请重试。')),40000);
            })]).finally(()=>clearTimer(timeout));guard(token,uid);
            const meta=readMeta();
            if (!head || head.uid!==uid || !Number.isSafeInteger(head.revision) || head.revision<1 || typeof head.snapshotId!=='string' || !/^[a-f0-9]{64}$/.test(head.dataHash || '') || head.generation!==meta?.generation || head.revision<meta.revision || head.revision===meta.revision && head.snapshotId!==meta.snapshotId) throw Error('云端版本或绑定周期待核验');
            if (archiveHead?.snapshotId===head.snapshotId && archiveHead.dataHash && archiveHead.dataHash!==head.dataHash) throw Error('同一云端快照摘要变化，等待完整核验');
            archiveHead=head;archiveChecked=true;archiveCheckedAt=Date.now();
          }
        } catch (error) { if(token===epoch){archiveChecked=false;archiveReminder={...archiveReminder,unknown:true,reason:error.message};} }
        if(token===epoch)await refreshArchiveReminder();
      };
      archiveChecking=task();
      try {await archiveChecking;} finally {archiveChecking=null;}
    }
    function guard(token, uid) {
      global.PocketEnvironment.assertFirebaseAllowed();
      global.PocketDeviceStatus?.assertSync();
      if (controlledReceive) recoveryRead(() => global.PocketCloudSignal?.ensureReady());
      else global.PocketCloudSignal?.ensureReady();
      if (disposed || epoch !== token || user?.uid !== uid) throw Error('同步会话已取消。');
      if (recoveryError && !controlledReceive) throw Error(recoveryError);
      const handedOff = global.PocketCloudBackup.resetHandoffComplete(activeReceiveJournal);
      const receipt = JSON.parse(STORE.getItem('pocket-reset-handoff-v1') || 'null');
      for (const key of ['pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1']) {
        if (!STORE.getItem(key)) continue;
        if (key === RESET && controlledReceive && controlledReset?.marker === STORE.getItem(key)) continue;
        if (handedOff && receipt?.uid === uid && (key === 'pocket-local-reset-v1' || key === 'pocket-offline-restore-pause-v1' && receipt.kind === 'phone-receive-v1')) continue;
        throw Error('本机存在恢复或重置保护状态，请先处理，未同步。标记：' + key + '；历史交接凭据未通过原生校验或不适用于该标记。');
      }
    }
    function remember(remote, base, approval = readMeta()?.approval, rescueKey = readMeta()?.rescueKey) {
      if (!approval?.phoneVerified) throw Error('缺少手机完整接收校验，禁止建立同步基线。');
      STORE.setItem(META, JSON.stringify({ version: 2, approval, rescueKey, uid: user.uid, generation: remote.head.generation,
        revision: remote.head.revision, snapshotId: remote.head.snapshotId, base, conflict: false,
        lastCloudSaveAt: readMeta()?.uid === user.uid ? readMeta()?.lastCloudSaveAt || null : null }));
      archiveHead=remote.head;archiveChecked=true;archiveCheckedAt=Date.now();
    }
    async function rescue(remote, original, meta, conflictReport = null) {
      const local = await global.PocketLearningBackup.create();
      if (!vault) throw Error('同步安全副本库未就绪，未覆盖学习数据。');
      const continuation = global.PocketLearningContinuation;
      return vault.save({ version: 1, local, remote: remote.snapshot.backup, original, meta, conflictReport,
        continuation: continuation ? [continuation.KEY, continuation.CONTROL].map(key => ({ key, content: STORE.getItem(key) })) : null });
    }
    async function conflictEvidence(remote, meta) {
      const baseline = JSON.parse(meta.base), local = entries();
      if (!Array.isArray(baseline) || baseline.length !== KEYS.length || baseline.some((entry,index) => !Array.isArray(entry) || entry[0] !== KEYS[index] || !(entry[1] === null || typeof entry[1] === 'string'))) throw Error('共同同步基线格式异常，保留双方数据，不自动处理。');
      const report = { version:1, baseline:{generation:meta.generation,revision:meta.revision,snapshotId:meta.snapshotId},
        cloud:{generation:remote.head.generation,revision:remote.head.revision,snapshotId:remote.head.snapshotId,dataHash:remote.head.dataHash},
        localChanged:text(local)!==meta.base, cloudChanged:text(project(remote.snapshot.backup))!==meta.base, keys:[] };
      const paths = (left,right) => {
        if(left===right)return [];
        try {return changedPaths(JSON.parse(left),JSON.parse(right));} catch (_) {return ['原文不同或无法解析'];}
      };
      for (const key of KEYS) {
        const before = baseline.find(entry=>entry[0]===key)[1], here=local.find(entry=>entry.key===key).content,
          there=remote.snapshot.backup.entries.find(entry=>entry.key===key)?.content ?? null;
        report.keys.push({key,localChanged:here!==before,cloudChanged:there!==before,
          localPaths:paths(before,here),cloudPaths:paths(before,there),pathsLimited:true,
          hashes:{baseline:await global.PocketCloudBackup.sha(JSON.stringify([key,before])),local:await global.PocketCloudBackup.sha(JSON.stringify([key,here])),cloud:await global.PocketCloudBackup.sha(JSON.stringify([key,there]))}});
      }
      const parse = raw => {try {return JSON.parse(raw);}catch(_){return null;}};
      const baseState=parse(baseline[0][1]), localState=parse(local[0].content), cloudState=parse(remote.snapshot.backup.rawState);
      const ids=state=>Array.isArray(state?.materials)?state.materials.map(material=>material.id):[];
      const baseIds=ids(baseState);
      report.materials={addedLocal:ids(localState).filter(id=>!baseIds.includes(id)),addedCloud:ids(cloudState).filter(id=>!baseIds.includes(id)),
        removedLocal:baseIds.filter(id=>!ids(localState).includes(id)),removedCloud:baseIds.filter(id=>!ids(cloudState).includes(id))};
      const roots=state=>[...new Set([...Object.keys(baseState||{}),...Object.keys(state||{})])].filter(key=>JSON.stringify(baseState?.[key])!==JSON.stringify(state?.[key]));
      report.localRootFields=roots(localState);report.cloudRootFields=roots(cloudState);
      report.sharedRootFields=report.localRootFields.filter(key=>report.cloudRootFields.includes(key));
      report.note='仅原文摘要、ID及相对共同基线的字段路径；路径最多40项，不能据此自动合并或丢弃任何学习记录。';
      return report;
    }
    async function conflict(remote, reason, token, uid) {
      const meta = readMeta();
      const original=entries(), previous=STORE.getItem(META), report=await conflictEvidence(remote,meta); guard(token,uid);
      if(text(entries())!==text(original) || STORE.getItem(META)!==previous){request(0);return;}
      const rescueKey = await rescue(remote, original, previous, report); guard(token, uid);
      if(text(entries())!==text(original) || STORE.getItem(META)!==previous){request(0);return;}
      STORE.setItem(META, JSON.stringify({ ...meta, conflict: true, rescueKey, conflictReport:report }));
      publish('同步冲突，等待处理。', reason);
    }
    async function inspect() {
      if (!user) throw Error('请先在云端模式登录账号。');
      const token = epoch, uid = user.uid;
      guard(token, uid);
      const local = await global.PocketLearningBackup.create();
      const localReport = await global.PocketLearningBackup.verify(JSON.stringify(local));
      if (!localReport.valid) throw Error('本地学习数据校验失败。');
      const remote = await transport.inspectSync(); guard(token, uid);
      if (remote.generation.protocolVersion !== 3 || remote.generation.rulesVerified !== true) throw Error('云端版本保护协议未通过验证，未应用或上传数据。');
      const localState = JSON.parse(local.rawState), cloudState = JSON.parse(remote.snapshot.backup.rawState);
      const changedFields = [...new Set([...Object.keys(localState), ...Object.keys(cloudState)])].filter(key => JSON.stringify(localState[key]) !== JSON.stringify(cloudState[key]));
      const localIds = localState.materials.map(material => material.id), cloudIds = cloudState.materials.map(material => material.id);
      return { uid, token, local, remote, localText: text(project(local)), remoteText: text(project(remote.snapshot.backup)),
        differences: { changedFields, onlyLocal: localIds.filter(id => !cloudIds.includes(id)), onlyCloud: cloudIds.filter(id => !localIds.includes(id)) },
        counts: { local: global.PocketCloudBackup.summary(local).counts, remote: remote.snapshot.summary.counts } };
    }
    async function initialize(preview, evidence) {
      if (!enabled) throw Error('生产自动同步尚未开放；本轮只能检查与备份，不会初始化正式同步。');
      if (hasInput()) throw Error('请先完成或保留当前输入，再初始化同步。');
      if (!evidence?.confirmed || !evidence.backups?.ipad || (!evidence.backups?.phone && evidence.backups?.policy !== 'ipad-authority-v1') || !evidence.backups?.cloud) throw Error('需要手机、平板、云端三份备份及明确确认。');
      const plan = await global.PocketSyncPreflight.prepare(evidence.backups);
      const approval = await global.PocketSyncPreflight.approve(plan, evidence);
      const current = await inspect();
      if (current.uid !== preview.uid || current.token !== preview.token || current.localText !== preview.localText || current.remoteText !== preview.remoteText || current.remote.head.snapshotId !== preview.remote.head.snapshotId) throw Error('确认期间数据变化，请重新检查。');
      if (current.localText !== current.remoteText) throw Error('本机与云端不同，请先使用原有备份预览明确选择权威数据，禁止自动覆盖。');
      if (await global.PocketCloudBackup.sha(global.PocketSyncPreflight.scope(current.local)) !== approval.authorityHash) throw Error('当前设备或云端不是用户确认的权威数据，禁止初始化。');
      const rescueKey = await rescue(current.remote, entries(), STORE.getItem(META)); guard(current.token, current.uid);
      const latestHead = await adapter.head(current.uid); guard(current.token, current.uid);
      if (text(entries()) !== current.localText || latestHead?.snapshotId !== current.remote.head.snapshotId || latestHead?.revision !== current.remote.head.revision || latestHead?.generation !== current.remote.head.generation) throw Error('保存回退副本期间数据变化，停止初始化，请重新备份比较。');
      remember(current.remote, current.localText, approval, rescueKey);
      publish('云端数据已同步。');
      request(0);
    }
    async function inspectActivation(role, consent = {}) {
      if (!['ipad', 'phone'].includes(role)) throw Error('请选择本次操作设备。');
      const operationText = STORE.getItem('pocket-sync-bootstrap-v1');
      const operation = JSON.parse(operationText || 'null');
      const phase = role === 'ipad' ? 'uploaded' : 'received';
      const receiptIssues = [];
      if (operation?.version !== 1) receiptIssues.push('version 不是 1 或记录不存在');
      if (operation?.phase !== phase) receiptIssues.push('phase 不符合当前设备，需要 ' + phase);
      if (operation?.uid !== user?.uid) receiptIssues.push('uid 与当前登录账号不一致');
      if (!operation?.safety) receiptIssues.push('缺少安全副本索引');
      if (receiptIssues.length) throw Error('缺少本机已完成的受控上传或接收记录，未开启同步：' + receiptIssues.join('；'));
      if (readMeta()) throw Error('本机已有同步基线，请使用首页实际同步状态，不重复开启。');
      const preserved = await vault.read(operation.safety);
      const plan = await global.PocketSyncPreflight.prepare(preserved.backups);
      const authority = await global.PocketSyncPreflight.review(plan, preserved.evidence);
      const current = await inspect();
      const expected = global.PocketSyncBootstrap.reference.receivedHead;
      const headFields = ['generation', 'revision', 'snapshotId', 'dataHash'];
      const pinnedDifferences = expected ? headFields.filter(key => current.remote.head[key] !== expected[key]) : ['缺少已核验云端基线'];
      const receiptDifferences = ['uid', ...headFields].filter(key => operation.uploadedHead?.[key] !== current.remote.head[key]);
      const coreKeys = await activationKeys(current.local, current.remote.snapshot.backup, authority.backup);
      const report = { stage: '自动同步开启前只读核对', role, coreKeys,
        relearning: relearningEvidence(current.local, current.remote.snapshot.backup),
        cloud: { revision: current.remote.head.revision, generation: current.remote.head.generation, snapshotId: current.remote.head.snapshotId, dataHash: current.remote.head.dataHash,
          protocolVersion: current.remote.generation.protocolVersion, rulesVerified: current.remote.generation.rulesVerified, pinnedDifferences, receiptDifferences },
        handoff: { phase: operation.phase, uidMatches: operation.uid === current.uid, safetyVerified: true, authorityHashMatches: operation.authorityHash === authority.hash,
          operationUnchanged: STORE.getItem('pocket-sync-bootstrap-v1') === operationText, historicalProtectionComplete: global.PocketCloudBackup.resetHandoffComplete() },
        counts: { ...current.counts, authority: global.PocketCloudBackup.summary(authority.backup).counts },
        hashScopes: { entryHashes: '原生单键 SHA-256，比较三个学习键的完整原文', authorityHash: '历史协议的学习主状态及训练模型摘要', dataHash: '完整云端快照摘要，包含云端导航键；不拿本机导航变化判断学习变化' },
        navigation: { excluded: true, changedKeys: ['pocket-last-view-v1', 'pocket-view-history-v1'].filter(key => current.local.entries.find(entry => entry.key === key)?.content !== current.remote.snapshot.backup.entries.find(entry => entry.key === key)?.content) } };
      try {
        const control = JSON.parse(STORE.getItem('pocket-cloud-control-v1') || 'null');
        report.binding = control ? { ownerMatches: control.owner === current.uid, bound: control.bound === true, dirty: control.dirty, paused: !!control.pause,
          revision: control.revision, generationMatches: control.generation === current.remote.head.generation, snapshotMatches: control.snapshotId === current.remote.head.snapshotId,
          hashMatches: control.hash === current.remote.head.dataHash, note: 'dirty 或导航差异不单独作为学习数据变化；历史保护仍由原生 guard 校验' } : { present: false };
      } catch (_) { report.binding = { parseFailed: true }; }
      if (pinnedDifferences.length || receiptDifferences.length) throw activationFailure('实时云端与已核验 revision 4 交接记录不一致，停止开启。', [...pinnedDifferences.map(key => '云端基线.' + key), ...receiptDifferences.map(key => '交接凭据.uploadedHead.' + key)], report);
      const reasons = coreKeys.flatMap(entry => [...(!entry.localEqualsCloud ? [entry.key + '：本机与云端原文不同'] : []), ...(!entry.localEqualsAuthority ? [entry.key + '：本机与权威副本原文不同'] : [])]);
      if (!report.handoff.authorityHashMatches) reasons.push('交接凭据.authorityHash 与已验收副本摘要不同');
      if (!report.handoff.operationUnchanged) reasons.push('pocket-sync-bootstrap-v1 在检查期间变化');
      let relearningRepair = null;
      if (reasons.length && role === 'phone' && consent?.discardRelearningConfirmed === true &&
          report.handoff.authorityHashMatches && report.handoff.operationUnchanged && coreKeys.every(entry => entry.cloudEqualsAuthority) &&
          coreKeys.slice(1).every(entry => entry.localEqualsCloud && entry.localEqualsAuthority)) {
        const candidate = JSON.parse(current.local.rawState), cloudState = JSON.parse(current.remote.snapshot.backup.rawState);
        if (JSON.stringify(candidate) === current.local.rawState && Object.hasOwn(candidate, 'relearning') && Object.hasOwn(cloudState, 'relearning') &&
            JSON.stringify(candidate.relearning) !== JSON.stringify(cloudState.relearning)) {
          candidate.relearning = cloudState.relearning;
          const raw = JSON.stringify(candidate);
          if (raw === current.remote.snapshot.backup.rawState) relearningRepair = { raw };
        }
      }
      if (reasons.length && !relearningRepair) throw activationFailure('学习数据或交接记录已变化，保留双方数据，不自动覆盖。', reasons, report);
      const approval = await global.PocketSyncPreflight.approve(plan, { ...preserved.evidence, phoneReceptionConfirmed: true, phoneReceivedBackup: current.remote.snapshot.backup });
      return { ...current, role, operationText, approval, relearningRepair };
    }
    async function activate(preview, confirmation) {
      if (!enabled || confirmation?.confirmed !== true || confirmation?.phoneReceivedConfirmed !== true) throw Error('自动同步尚未开放或未明确确认手机已完整接收。');
      if (hasInput()) throw Error('本机仍有未提交输入，请先完成输入。');
      const current = await inspectActivation(preview.role, confirmation);
      const previewChanges = ['token', 'uid', 'localText', 'operationText'].filter(key => current[key] !== preview[key]);
      if (previewChanges.length) throw Error('确认期间本机状态变化，未开启同步：' + previewChanges.join('、'));
      let rescueKey;
      if (current.relearningRepair) {
        const protectionKeys = ['pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-reset-handoff-v1', 'pocket-cloud-control-v1', 'pocket-sync-bootstrap-v1'];
        const copy = { version: 1, kind: 'phone-relearning-repair-v1', local: current.local, remote: current.remote.snapshot.backup,
          original: project(current.local), protection: protectionKeys.map(key => ({ key, content: STORE.getItem(key) })), operationText: current.operationText };
        rescueKey = await vault.save(copy);
        const readback = await vault.read(rescueKey);
        if (JSON.stringify(readback) !== JSON.stringify(copy) || !(await global.PocketLearningBackup.verify(JSON.stringify(readback.local))).valid) throw Error('重学修复安全副本读回校验失败，未修改本机数据。');
      } else rescueKey = await rescue(current.remote, entries(), STORE.getItem(META));
      const isolate = options.exclusive || global.PocketDataDeletion?.exclusive;
      if (!isolate) throw Error('缺少本机安全隔离接口。');
      await isolate(async () => {
        guard(current.token, current.uid);
        const latest = await adapter.head(current.uid); guard(current.token, current.uid);
        const changes = [];
        if (hasInput()) changes.push('存在未提交输入');
        if (readMeta()) changes.push('已出现同步基线，禁止重复开启');
        for (const entry of entries()) if (entry.content !== current.local.entries.find(value => value.key === entry.key)?.content) changes.push(entry.key + ' 在安全副本保存期间变化');
        if (STORE.getItem('pocket-sync-bootstrap-v1') !== current.operationText) changes.push('交接记录在安全副本保存期间变化');
        for (const key of ['uid', 'generation', 'revision', 'snapshotId', 'dataHash']) if (latest?.[key] !== current.remote.head[key]) changes.push('实时云端.' + key + ' 在开启期间变化');
        if (changes.length) throw Error('开启期间数据或云端版本变化，未开启同步：' + changes.join('；'));
        let repaired = false, writtenMeta = null;
        const journal = JSON.stringify({ version: 2, rescue: rescueKey, uid: current.uid, scope: 'relearning' });
        try {
          let verified = current;
          if (current.relearningRepair) {
            if (!applyMemory) throw Error('缺少应用内存更新接口，未修改本机数据。');
            STORE.setItem(REPAIR_JOURNAL, journal);
            if (STORE.getItem(REPAIR_JOURNAL) !== journal) throw Error('重学修复日志读回失败，未修改本机数据。');
            STORE.setItem(KEYS[0], current.relearningRepair.raw); repaired = true;
            if (STORE.getItem(KEYS[0]) !== current.relearningRepair.raw) throw Error('重学模块写入读回失败。');
            applyMemory(JSON.parse(current.relearningRepair.raw));
            verified = await inspectActivation(current.role);
            if (hasInput() || text(entries()) !== verified.localText || verified.operationText !== current.operationText || verified.token !== current.token || verified.uid !== current.uid) throw Error('重学修复核验期间本机状态变化。');
            const head = await adapter.head(current.uid); guard(current.token, current.uid);
            if (['uid', 'generation', 'revision', 'snapshotId', 'dataHash'].some(key => head?.[key] !== current.remote.head[key]) || text(entries()) !== verified.localText || STORE.getItem('pocket-sync-bootstrap-v1') !== current.operationText) throw Error('重学修复核验期间云端或本机版本变化。');
          }
          remember(verified.remote, verified.localText, verified.approval, rescueKey);
          writtenMeta = STORE.getItem(META);
          if (readMeta()?.base !== verified.localText) throw Error('同步基线读回失败，保持暂停。');
          if (current.relearningRepair) {
            STORE.removeItem(REPAIR_JOURNAL);
            if (STORE.getItem(REPAIR_JOURNAL) !== null) throw Error('重学修复事务结束读回失败，停止开启。');
          }
        } catch (error) {
          if (current.relearningRepair) {
            try {
              if (writtenMeta !== null && STORE.getItem(META) === writtenMeta) STORE.removeItem(META);
              if (STORE.getItem(META) !== null) throw Error('同步基线回退未确认，保留修复日志及安全副本。');
              if (repaired) {
                if (STORE.getItem(KEYS[0]) !== current.relearningRepair.raw) throw Error('本机出现新的学习修改，保留当前状态及完整安全副本，不覆盖。');
                STORE.setItem(KEYS[0], current.local.rawState);
                if (STORE.getItem(KEYS[0]) !== current.local.rawState) throw Error('原始状态回退读回失败。');
                applyMemory(JSON.parse(current.local.rawState));
              }
              if (STORE.getItem(REPAIR_JOURNAL) === journal) STORE.removeItem(REPAIR_JOURNAL);
              if (STORE.getItem(REPAIR_JOURNAL) !== null) throw Error('修复日志仍存在，保持暂停。');
            } catch (rollback) { recoveryError = '重学修复回退未完成，安全副本及日志已保留：' + rollback.message; }
          }
          if (current.relearningRepair && recoveryError) throw Object.assign(Error(error.message + ' ' + recoveryError), { activationReport: error.activationReport });
          throw error;
        }
      });
      publish('云端数据已同步。'); request(0);
      return { initialized: true, role: current.role, revision: current.remote.head.revision, counts: current.counts.local, relearningRepaired: !!current.relearningRepair };
    }
    async function receive(remote, meta, token, uid, position, acceptedLocal = null, controlled = null) {
      const original = entries(), previous = STORE.getItem(META);
      const continuation = global.PocketLearningContinuation;
      const originalView = continuation ? JSON.parse(JSON.stringify(global.PocketNavigation.current())) : null;
      const originalContinuation = continuation ? [continuation.KEY,continuation.CONTROL].map(key=>({key,content:STORE.getItem(key)})) : [];
      const rescueKey = controlled ? controlled.backup : await rescue(remote, original, previous); guard(token, uid);
      const preserved = await vault.read(rescueKey); guard(token, uid);
      if (!(await global.PocketLearningBackup.verify(JSON.stringify(preserved.local))).valid || text(project(preserved.local)) !== text(original) || preserved.meta !== previous) throw Error('接续前安全副本读回校验失败，未覆盖学习数据。');
      const currentHead = await adapter.head(uid); guard(token, uid);
      if (['uid','snapshotId','revision','generation','dataHash'].some(key => currentHead?.[key] !== remote.head[key])) throw Error('下载期间远端版本变化，稍后重新检查。');
      const isolate = options.exclusive || global.PocketDataDeletion?.exclusive;
      if (!isolate || !applyMemory) throw Error('缺少安全隔离或内存更新接口，未应用远端数据。');
      await isolate(async () => {
        guard(token, uid);
        if (hasInput() || global.PocketLearningContinuation?.canReceive() === false || text(entries()) !== (acceptedLocal ?? meta.base) || STORE.getItem(META) !== previous || originalContinuation.some(entry=>STORE.getItem(entry.key)!==entry.content)) {
          const reasons = [], current = entries(), rawMeta = STORE.getItem(META);
          if (hasInput()) reasons.push('输入保护：'+JSON.stringify(global.PocketDeviceSyncUI?.inputDiagnostics?.() || {active:true}));
          if (continuation?.canReceive() === false) reasons.push('页面保护：'+JSON.stringify(continuation.receiveDiagnostics?.() || {blocked:true}));
          if (text(current) !== meta.base) {
            let baseline = [];
            try { baseline = JSON.parse(meta.base); } catch (_) {}
            reasons.push('学习原文与同步基线不同：'+current.filter(entry=>baseline.find(item=>item[0]===entry.key)?.[1]!==entry.content).map(entry=>entry.key).join('、'));
          }
          if (rawMeta !== previous) {
            try {
              const before = JSON.parse(previous), after = JSON.parse(rawMeta);
              const fields = [...new Set([...Object.keys(before || {}),...Object.keys(after || {})])].filter(key=>JSON.stringify(before?.[key])!==JSON.stringify(after?.[key]));
              reasons.push('绑定元数据在核验期间变化：'+META+'；字段：'+(fields.join('、') || '原文格式'));
            } catch (_) { reasons.push('绑定元数据在核验期间变化：'+META+'；记录不可解析'); }
          }
          const changedPosition = originalContinuation.filter(entry=>STORE.getItem(entry.key)!==entry.content);
          if (changedPosition.length) reasons.push('学习位置在核验期间变化：'+changedPosition.map(entry=>entry.key).join('、'));
          throw Error('本机存在输入、新修改或正在学习，稍后重试。具体条件：'+reasons.join('；')+'。云端快照已核验，本地恢复尚未开始；未覆盖学习数据。');
        }
        const journal = JSON.stringify({ version: 2, rescue: rescueKey, uid });
        if (controlled) await controlled.start(journal);
        STORE.setItem(JOURNAL, journal);
        if (STORE.getItem(JOURNAL) !== journal) throw Error('同步恢复日志写入失败。');
        activeReceiveJournal = journal;
        const incoming = project(remote.snapshot.backup);
        try {
          if (!controlled || text(entries()) !== text(incoming)) write(incoming);
          if (text(entries()) !== text(incoming)) throw Error('应用远端后的本机读回校验失败。');
          if (controlled) await controlled.stage('core-written');
          if (global.CustomEvent) global.dispatchEvent?.(new global.CustomEvent('pocket-sync-applied'));
          const restoreMemory = () => applyMemory(JSON.parse(incoming.find(entry => entry.key === KEYS[0]).content), {deferNavigation:!!continuation});
          if (controlled) recoveryRead(restoreMemory); else restoreMemory();
          if (controlled) await controlled.memory();
          if (continuation) {
            const restorePosition = () => controlled && !position?.envelope
              ? continuation.renderLocal(position?.legacyView || {page:'home'}) : continuation.renderIncoming(position, remote, uid);
            if (controlled) recoveryRead(restorePosition); else restorePosition();
          }
          if (controlled) await controlled.position(position);
          if (text(entries()) !== text(incoming)) throw Error('接收后的页面恢复改变了学习数据，已停止并回退。');
          const restored = await global.PocketLearningBackup.create();
          const verified = await global.PocketLearningBackup.verify(JSON.stringify(restored));
          const [finalHead, finalCycle] = await Promise.all([adapter.head(uid), acceptedLocal === null ? null : adapter.generation(uid)]); guard(token, uid);
          if (!verified.valid || text(project(restored)) !== text(incoming) || text(entries()) !== text(incoming) || STORE.getItem(META) !== previous ||
              hasInput() || continuation?.canReceive() === false || finalCycle && (finalCycle.generation !== remote.head.generation || finalCycle.lastRevision !== remote.head.revision || finalCycle.protocolVersion !== 3 || finalCycle.rulesVerified !== true) ||
              ['uid','snapshotId','revision','generation','dataHash'].some(key => finalHead?.[key] !== remote.head[key])) throw Error('接续读回期间本机或云端变化，停止完成交接。');
          remember(remote, text(incoming), meta.approval, rescueKey);
          if (readMeta()?.base !== text(incoming) || readMeta()?.conflict !== false) throw Error('接续绑定读回失败。');
          if(position?.retirePositionId) continuation.acknowledge({stale:position.retirePositionId},remote.head,remote.head,uid);
          if (controlled) await controlled.complete(journal);
          STORE.removeItem(JOURNAL);
          if (STORE.getItem(JOURNAL) !== null) throw Error('接续日志完成交接读回失败。');
          if (controlled) await controlled.finalize();
        } catch (error) {
          if (controlled) {
            recoveryError = '受控云端恢复未完成，保留当前数据、事务及安全归档；请重新核验。';
            try { if (STORE.getItem(JOURNAL) === null) STORE.setItem(JOURNAL,journal); } catch (_) {}
            throw error;
          }
          if (hasInput() || continuation?.canReceive() === false || text(entries()) !== text(incoming) || STORE.getItem(META) !== previous && readMeta()?.rescueKey?.id !== rescueKey.id) {
            recoveryError = '接续期间出现新的学习或绑定修改，未回退覆盖；原安全副本及事务日志保留。';
            throw Error(recoveryError + ' ' + error.message);
          }
          try { write(original); write(originalContinuation); if (previous === null) STORE.removeItem(META); else STORE.setItem(META, previous); if (global.CustomEvent) global.dispatchEvent?.(new global.CustomEvent('pocket-sync-applied')); applyMemory(JSON.parse(original[0].content), {deferNavigation:!!continuation}); if (continuation) continuation.renderLocal(originalView); STORE.removeItem(JOURNAL); }
          catch (rollback) { recoveryError = '同步回滚未完成，请保留日志并重新打开：' + rollback.message; }
          throw error;
        } finally { activeReceiveJournal = null; }
      });
    }
    async function acceptedCloudRecovery(authorization = null) {
      if (!manualOnly || running || !user || !enabled || disposed || !online()) throw Error('请先在云端模式登录，联网后重试；未修改学习数据。');
      if (authorization?.cancel === true) {
        if (authorization.id === recoveryPlan?.id) recoveryPlan = null;
        return {cancelled:true};
      }
      global.PocketDeviceStatus?.assertSync('load',{controlled:true});
      const work = async () => {
        const token = epoch, uid = user.uid;
        const continuation = global.PocketLearningContinuation;
        const sha = value => global.PocketCloudBackup.sha(value);
        let protectedSnapshot = null;
        let resetProof = null, resetEvidence = null, completedResetBootstrap = null, conflictProof = null, conflictEvidence = null;
        const previousRecovery = JSON.parse(STORE.getItem(RECOVERY) || 'null');
        if (previousRecovery?.value?.resetProof) {
          if (previousRecovery.checksum !== await sha(JSON.stringify(previousRecovery.value)) || previousRecovery.value.uid !== uid) throw Error('历史重置恢复凭据无法核验，请导出事务证据。');
          const archived = await vault.read(previousRecovery.value.backup);
          if (archived.recovery?.id !== previousRecovery.value.id || JSON.stringify(archived.recovery.resetProof) !== JSON.stringify(previousRecovery.value.resetProof) ||
              !(await global.PocketLearningBackup.verify(JSON.stringify(archived.local))).valid || !(await global.PocketLearningBackup.verify(JSON.stringify(archived.remote))).valid) throw Error('历史重置恢复归档无法核验，请导出事务证据。');
          if (previousRecovery.value.phase === 'complete' && STORE.getItem(RESET) === null && STORE.getItem('pocket-sync-bootstrap-v1') === previousRecovery.value.resetProof.bootstrap &&
              STORE.getItem('pocket-reset-handoff-v1') === previousRecovery.value.resetProof.handoff) {
            completedResetBootstrap = previousRecovery.value.resetProof.bootstrap;
            resetEvidence = archived.recovery.resetEvidence;
          }
        }
        const resetRaw = STORE.getItem(RESET);
        if (resetRaw !== null) {
          const marker = JSON.parse(resetRaw), handoffRaw = STORE.getItem('pocket-reset-handoff-v1'), bootstrapRaw = STORE.getItem('pocket-sync-bootstrap-v1');
          const handoff = JSON.parse(handoffRaw || 'null'), bootstrap = JSON.parse(bootstrapRaw || 'null'), binding = readMeta();
          if (marker?.version !== 1 || marker.status !== 'complete' || marker.failed !== undefined && marker.failed !== false ||
              marker.phase !== undefined && marker.phase !== 'complete' || marker.uid !== uid ||
              handoff?.version !== 1 || handoff.status !== 'complete' || handoff.uid !== uid || handoff.originalMarker !== resetRaw ||
              bootstrap?.version !== 1 || bootstrap.uid !== uid || !['uploaded','received'].includes(bootstrap.phase) ||
              handoff.head?.uid !== uid || !binding || binding.uid !== uid || binding.generation !== handoff.head.generation || binding.revision < handoff.head.revision ||
              JSON.stringify(bootstrap.uploadedHead) !== JSON.stringify(handoff.head) ||
              handoff.safety?.id !== bootstrap.safety?.id || handoff.safety?.checksum !== bootstrap.safety?.checksum) {
            throw Error('历史重置保护缺少可靠的完成、账号或交接凭据；请导出事务证据。');
          }
          const safety = await vault.read(handoff.safety);
          const valid = await Promise.all(['local','remote'].map(async field => safety[field] && (await global.PocketLearningBackup.verify(JSON.stringify(safety[field]))).valid));
          if (!valid.every(Boolean) || safety.handoff?.originalMarker !== resetRaw) throw Error('历史重置安全副本或原始保护对应关系无法核验；请导出事务证据。');
          const baseline = JSON.parse(binding.base);
          if (!Array.isArray(baseline) || baseline.length !== KEYS.length || baseline.some((entry,index)=>!Array.isArray(entry) || entry[0] !== KEYS[index] || !(entry[1] === null || typeof entry[1] === 'string'))) throw Error('当前同步基线格式异常，保持保护。');
          if (![text(project(safety.local)),text(project(safety.remote))].includes(binding.base)) {
            const authority = await global.PocketSyncPreflight.examine(safety.backups?.ipad);
            const oldCloud = await global.PocketSyncPreflight.examine(safety.backups?.cloud);
            const historical = await global.PocketLearningBackup.createFromEntries(safety.remote.entries.map(entry=>({key:entry.key,
              content:KEYS.includes(entry.key) ? authority.backup.entries.find(item=>item.key===entry.key).content : entry.content})));
            if (bootstrap.historicalReset !== true || bootstrap.phase !== 'uploaded' || safety.evidence?.completedResetHandoffConfirmed !== true ||
                bootstrap.expected?.uid !== uid || bootstrap.expected.generation !== binding.generation || bootstrap.expected.revision + 1 !== handoff.head.revision ||
                authority.hash !== bootstrap.authorityHash ||
                await sha(JSON.stringify(safety.remote.entries.map(entry=>[entry.key,entry.content]))) !== bootstrap.expected.dataHash ||
                await sha(JSON.stringify(oldCloud.backup.entries.map(entry=>[entry.key,entry.content]))) !== bootstrap.expected.dataHash ||
                await sha(JSON.stringify(historical.entries.map(entry=>[entry.key,entry.content]))) !== handoff.head.dataHash ||
                text(JSON.parse(safety.handoff.learning).map(([key,content])=>({key,content}))) !== text(project(authority.backup))) throw Error('历史重置目标及完成证据无法对应，保持保护。');
          }
          const controlRaw = STORE.getItem('pocket-cloud-control-v1'), control = JSON.parse(controlRaw || 'null');
          if (control?.version !== 1 || control.owner !== uid || control.generation !== binding.generation || control.bound !== true || control.pause) throw Error('历史重置绑定或暂停状态无法安全对应；请导出事务证据。');
          resetProof = {marker:resetRaw,handoff:handoffRaw,bootstrap:bootstrapRaw,control:controlRaw,safety:handoff.safety};
          resetEvidence = safety;
        }
        const conflictRaw = STORE.getItem('pocket-conflict-handoff-20261204-v1');
        if (conflictRaw !== null) {
          const operation = JSON.parse(conflictRaw), binding = readMeta();
          if (operation?.version !== 1 || operation.kind !== 'offline-conflict-20261204' || operation.phase !== 'done' || !['ipad','phone'].includes(operation.role) ||
              operation.uid !== uid || operation.head?.uid !== uid || operation.head.generation !== binding?.generation ||
              !Number.isSafeInteger(operation.head.revision) || operation.head.revision < 1 || operation.head.revision > binding.revision ||
              !Number.isFinite(operation.completedAt) || operation.completedAt <= 0) throw Error('历史冲突交接尚未完成或身份不符，保持保护。');
          const copy = await vault.read(operation.safety);
          const reference = global.PocketConflictHandoff?.reference;
          if (copy.kind !== operation.kind || copy.uid !== uid || copy.role !== operation.role ||
              !(await global.PocketLearningBackup.verify(JSON.stringify(copy.local))).valid || !(await global.PocketLearningBackup.verify(JSON.stringify(copy.remote))).valid ||
              text(project(copy.local)) !== copy.originalText || await sha(copy.originalText) !== reference?.[operation.role] ||
              JSON.parse(copy.originalMeta)?.uid !== uid || JSON.parse(copy.originalMeta)?.generation !== binding.generation) throw Error('历史冲突来源副本无法核验，保持保护。');
          let targetCopy = null, targetRead = 'absent';
          if (operation.targetReference) {
            try { targetCopy = await vault.read(operation.targetReference); targetRead = 'read'; }
            catch (_) { targetRead = 'unverified'; }
          }
          const targetBackup = targetCopy?.target || copy.upload;
          if (targetCopy && (targetCopy.kind !== operation.kind+'-target' || targetCopy.uid !== uid || targetCopy.role !== operation.role) ||
              !targetBackup || !(await global.PocketLearningBackup.verify(JSON.stringify(targetBackup))).valid ||
              await sha(text(project(targetBackup))) !== reference?.candidate ||
              await sha(JSON.stringify(targetBackup.entries.map(entry=>[entry.key,entry.content]))) !== operation.head.dataHash ||
              copy.upload && await sha(JSON.stringify(copy.upload.entries.map(entry=>[entry.key,entry.content]))) !== operation.head.dataHash) throw Error('历史冲突完整目标及完成凭据无法对应，保持保护。');
          conflictProof = {raw:conflictRaw,safety:operation.safety,targetReference:operation.targetReference || null,targetRead,
            targetEvidence:targetCopy ? 'target-reference' : 'verified-upload',head:operation.head};
          conflictEvidence = {copy,targetCopy};
        }
        const records = () => RECOVERY_RECORDS.map(key => [key, STORE.getItem(key)]);
        const locations = () => JSON.stringify(['pocket-last-view-v1','pocket-view-history-v1','pocket-learning-continuation-v1','pocket-learning-continuation-control-v1'].map(key=>[key,STORE.getItem(key)]));
        const snapshot = (ignoreScene = false) => JSON.stringify([global.PocketEnvironment.mode, entries(), records().filter(([key])=>!ignoreScene || key !== 'pocket-local-scene-v1'),
          global.PocketLearningBackup.KEYS.filter(entry => !KEYS.includes(entry.key)).map(entry => [entry.key,STORE.getItem(entry.key)])]);
        const active = () => {
          global.PocketEnvironment.assertFirebaseAllowed();
          recoveryRead(() => global.PocketCloudSignal?.ensureReady());
          global.PocketBuild?.ensureCurrent();
          if (disposed || epoch !== token || user?.uid !== uid || global.PocketEnvironment.mode !== 'cloud-sync' || !online()) throw Error('恢复账号、运行模式或网络已变化。');
          if (hasInput() || continuation?.canReceive() === false) throw Error('仍有未提交输入或页面占用，请安全回到主页后重试。');
          if (protectedSnapshot?.some(([key,value])=>STORE.getItem(key)!==value)) throw Error('恢复期间其他保护记录变化，已停止。');
          if (resetProof && (STORE.getItem(RESET) !== resetProof.marker || STORE.getItem('pocket-reset-handoff-v1') !== resetProof.handoff ||
              STORE.getItem('pocket-sync-bootstrap-v1') !== resetProof.bootstrap || STORE.getItem('pocket-cloud-control-v1') !== resetProof.control)) throw Error('历史重置交接证据已变化，请重新核验。');
          for (const key of RECOVERY_BLOCKERS) {
            if (key === 'pocket-conflict-handoff-20261204-v1' && conflictProof && STORE.getItem(key) === conflictProof.raw) continue;
            if (resetProof && (key === RESET || key === 'pocket-sync-bootstrap-v1')) continue;
            if (key === 'pocket-sync-bootstrap-v1' && completedResetBootstrap !== null && STORE.getItem(key) === completedResetBootstrap) continue;
            if (STORE.getItem(key)) throw Error('其他事务或恢复保护尚未完成：'+key+'；请导出事务证据。');
          }
          const finish = JSON.parse(STORE.getItem('pocket-current-receive-finish-v1') || 'null');
          if (finish && finish.value?.phase !== 'complete') throw Error('历史事务收尾未完成，请先保留证据，未创建新事务。');
        };
        const target = head => Object.fromEntries(['uid','generation','revision','snapshotId','dataHash'].map(key => [key,head?.[key]]));
        const cloudCheck = async expected => {
          active();
          const [head, cycle] = await Promise.all([adapter.head(uid),adapter.generation(uid)]);
          active();
          if (JSON.stringify(target(head)) !== JSON.stringify(expected) || cycle?.uid !== uid || cycle.generation !== expected.generation ||
            cycle.lastRevision !== expected.revision || cycle.protocolVersion !== 3 || cycle.rulesVerified !== true) throw Error('云端目标、generation或账号已变化，请重新核验并确认。');
        };
        active();
        const originalSnapshot = snapshot(), meta = readMeta(), localText = text(entries());
        if (!meta || meta.uid !== uid) throw Error('缺少有效的原账号同步绑定，不能自动重新绑定。');
        const remote = await transport.inspectSync({fresh:true,cache:false});
        const boundTarget = target(remote.head);
        await cloudCheck(boundTarget);
        const backupAPI = global.PocketLearningBackup;
        if (!(await backupAPI.verify(JSON.stringify(remote.snapshot.backup))).valid || remote.snapshot.report?.valid !== true ||
          await sha(JSON.stringify(remote.snapshot.backup.entries.map(entry => [entry.key,entry.content]))) !== boundTarget.dataHash ||
          boundTarget.generation !== meta.generation || boundTarget.revision < meta.revision ||
          boundTarget.revision === meta.revision && boundTarget.snapshotId !== meta.snapshotId) throw Error('云端完整性或版本关系异常，未提供恢复确认。');
        const local = await backupAPI.create();
        if (!(await backupAPI.verify(JSON.stringify(local))).valid) throw Error('当前本机完整存档校验失败，请先导出证据。');
        const priorControl = JSON.parse(STORE.getItem(RECOVERY) || 'null');
        if (priorControl) {
          if (priorControl.checksum !== await sha(JSON.stringify(priorControl.value)) || priorControl.value?.version !== 1) throw Error('本机恢复控制凭据损坏，保留保护，请导出证据。');
          if (priorControl.value.phase !== 'complete') {
            if (JSON.stringify(priorControl.value.target) !== JSON.stringify(boundTarget)) throw Error('未完成恢复的目标已变化，请先导出事务证据。');
            if (priorControl.value.positionHash !== await sha(locations())) throw Error('中断后的学习位置已变化，保留保护，请导出证据。');
            const archive = await vault.read(priorControl.value.backup);
            if (archive.recovery?.id !== priorControl.value.id || !(await backupAPI.verify(JSON.stringify(archive.local))).valid) throw Error('未完成恢复的安全归档不符。');
            if (![text(project(archive.local)),text(project(archive.remote))].includes(localText)) throw Error('中断恢复存在部分核心写入或后续新修改，停止并保留证据。');
            if (archive.meta !== STORE.getItem(META) && (meta.base !== text(project(archive.remote)) || meta.snapshotId !== boundTarget.snapshotId)) throw Error('中断恢复基线出现未知变化。');
          }
        }
        const oldJournal = STORE.getItem(JOURNAL);
        if (oldJournal) {
          const journal = JSON.parse(oldJournal);
          if (journal.version !== 2 || journal.uid !== uid) throw Error('旧事务格式或账号无法安全交接，请导出事务证据。');
          const old = await vault.read(journal.rescue);
          if (!(await backupAPI.verify(JSON.stringify(old.local))).valid || !(await backupAPI.verify(JSON.stringify(old.remote))).valid ||
            ![text(project(old.local)),text(project(old.remote))].includes(localText)) throw Error('旧事务副本异常或核心数据处于部分写入／未知状态，请导出事务证据。');
          const locationKeys = ['pocket-last-view-v1','pocket-view-history-v1'];
          const knownLocations = [old.local,old.remote].some(backup => locationKeys.every(key =>
            STORE.getItem(key) === (backup.entries.find(entry=>entry.key===key)?.content ?? null)));
          if (!knownLocations && (!priorControl || priorControl.value.phase === 'complete')) throw Error('旧事务页面位置处于未知或部分交接状态，请导出事务证据，未覆盖。');
          const oldMeta = JSON.parse(old.meta);
          if (oldMeta?.uid !== uid || oldMeta.generation !== meta.generation || old.meta !== STORE.getItem(META) &&
            (meta.base !== text(project(old.remote)) || meta.snapshotId !== remote.head.snapshotId)) throw Error('旧事务基线状态无法证明，未交接。');
          if (priorControl?.value.phase !== 'complete' && priorControl && text(project(local)) !== text(project(old.local)) && text(project(local)) !== text(project(old.remote))) throw Error('中断状态无法证明。');
        }
        const position = continuation ? await continuation.plan(localText,remote,meta) : null;
        if (position?.invalid) throw Error('云端学习位置无效，未提供恢复确认。');
        if (continuation && position && !position.envelope) {
          const rawView = remote.snapshot.backup.entries.find(entry=>entry.key === 'pocket-last-view-v1')?.content;
          const view = rawView === null || rawView === undefined ? {page:'home'} : JSON.parse(rawView);
          const resolved = view?.page === 'home' ? {view:{page:'home'}} : continuation.localScene(view,JSON.parse(remote.snapshot.backup.rawState));
          if (!resolved?.view) throw Error('旧格式云端学习位置无法验证，未提供恢复确认。');
          position.legacyView = resolved.view;
        }
        if (!authorization && !resetProof && !meta.conflict && localText === meta.base && !oldJournal && (!priorControl || priorControl.value.phase === 'complete') && !position?.pending) throw Error('无需受控覆盖，请重试原有云端接续。');
        active();
        if (snapshot() !== originalSnapshot) throw Error('核验期间本机数据或保护状态变化，请重新核验。');
        if (!authorization) {
          const id = global.crypto.randomUUID();
          recoveryPlan = {id,uid,token,mode:global.PocketEnvironment.mode,target:boundTarget,snapshot:originalSnapshot};
          return {id,revision:boundTarget.revision};
        }
        const plan = recoveryPlan; recoveryPlan = null;
        if (!plan || authorization.id !== plan.id || plan.uid !== uid || plan.token !== token || plan.mode !== global.PocketEnvironment.mode ||
          plan.snapshot !== originalSnapshot || JSON.stringify(plan.target) !== JSON.stringify(boundTarget)) throw Error('恢复计划已失效，请重新核验并确认。');
        protectedSnapshot = records().filter(([key])=>![META,JOURNAL,RECOVERY,continuation?.KEY,continuation?.CONTROL,'pocket-local-scene-v1'].includes(key));
        const recordedResetProof = resetProof || (completedResetBootstrap !== null ? previousRecovery.value.resetProof : null);
        let previousRescue = null;
        if (meta.rescueKey) {
          try {
            const value = await vault.read(meta.rescueKey);
            const validation = await Promise.all(['local','remote'].map(async field=>value[field] ? global.PocketLearningBackup.verify(JSON.stringify(value[field])) : {valid:false}));
            previousRescue = {reference:meta.rescueKey,status:validation.every(item=>item.valid) ? 'verified' : 'unverified',value,validation,alternative:'current-complete-native-backup'};
          }
          catch (_) { previousRescue = {reference:meta.rescueKey,status:'unverified',alternative:'current-complete-native-backup'}; }
        }
        const archive = {version:1,local,remote:remote.snapshot.backup,original:entries(),meta:STORE.getItem(META),
          continuation:continuation ? [continuation.KEY,continuation.CONTROL].map(key=>({key,content:STORE.getItem(key)})) : null,
          recovery:{id:plan.id,target:boundTarget,records:records(),originalSnapshotHash:await sha(originalSnapshot),previousRescue,
            ...(conflictProof ? {conflictProof,conflictEvidence} : {}),...(recordedResetProof ? {resetProof:recordedResetProof,resetEvidence} : {})}};
        const backup = await vault.save(archive), readback = await vault.read(backup);
        if (JSON.stringify(readback) !== JSON.stringify(archive) || !(await backupAPI.verify(JSON.stringify(readback.local))).valid || text(project(readback.local)) !== localText) throw Error('完整安全归档读回或原生校验失败，未覆盖。');
        active(); await cloudCheck(boundTarget);
        if (snapshot() !== originalSnapshot) throw Error('安全归档期间本机数据或保护变化，未覆盖。');
        let receipt = {version:1,id:plan.id,uid,target:boundTarget,backup,phase:'prepared',createdAt:Date.now(),...(conflictProof ? {conflictProof} : {}),...(recordedResetProof ? {resetProof:recordedResetProof} : {})};
        let currentStage = 'prepared';
        const stage = async phase => {
          currentStage = phase;
          active();
          const before = snapshot(true), value = {...receipt,phase,updatedAt:Date.now(),positionHash:await sha(locations())}, checksum = await sha(JSON.stringify(value));
          if (snapshot(true) !== before) throw Error('恢复阶段记录期间本机状态变化。');
          const raw = JSON.stringify({value,checksum}); STORE.setItem(RECOVERY,raw);
          if (STORE.getItem(RECOVERY) !== raw) throw Error('恢复阶段凭据读回失败。');
          receipt = value;
        };
        await stage('prepared');
        const expectedRecords = records();
        controlledReceive = plan.id;
        controlledReset = resetProof;
        try {
          await receive(remote,meta,token,uid,position && {...position,conflict:false,stale:null,alreadyPublished:false,retirePositionId:position.pending?.id},localText,{
            backup,stage,
            async start() {
              active(); await cloudCheck(boundTarget);
              if (text(entries()) !== localText || expectedRecords.some(([key,value])=>STORE.getItem(key)!==value)) throw Error('进入独占恢复前状态变化。');
              if (oldJournal) {
                if (STORE.getItem(JOURNAL) !== oldJournal) throw Error('旧事务日志已变化。');
                await stage('old-archived'); STORE.removeItem(JOURNAL);
                if (STORE.getItem(JOURNAL) !== null) throw Error('旧事务归档交接失败。');
              }
              await stage('applying');
            },
            async memory() {
              const memory = options.memory ? options.memory() : global.PocketLearningMemoryEvidence?.snapshot();
              if (!memory || JSON.stringify(memory) !== JSON.stringify(JSON.parse(STORE.getItem(KEYS[0])))) throw Error('应用内存与持久化数据不一致。');
              await stage('memory-applied');
            },
            async position(result) {
              const actual = global.PocketNavigation?.current();
              const expected = result?.envelope?.position.view || result?.legacyView;
              if (expected) {
                const state = JSON.parse(STORE.getItem(KEYS[0]));
                const scene = view => view?.page === 'home' ? {view:{page:'home'},anchor:{kind:'home'}} : continuation?.localScene?.(view,state);
                const targetScene = scene(expected), actualScene = scene(actual);
                const normalize = value => {
                  if (Array.isArray(value)) return value.map(normalize);
                  if (!value || typeof value !== 'object') return value;
                  return Object.fromEntries(Object.keys(value).sort().filter(key=>!(key === 'outputPage' && value[key] === '')).map(key=>[key,normalize(value[key])]));
                };
                const equal = (left,right) => JSON.stringify(normalize(left)) === JSON.stringify(normalize(right));
                if (!targetScene?.anchor || !actualScene?.anchor || !equal(targetScene,actualScene)) throw Error('目标学习位置或任务身份恢复失败。');
                if (result.envelope) {
                  const anchor = result.envelope.position?.anchor;
                  if (!anchor || typeof anchor !== 'object' || Array.isArray(anchor)) throw Error('目标学习任务 anchor 缺失或异常。');
                  const expectedAnchor = {...anchor};
                  if (expectedAnchor.kind === 'video-guidance' && expectedAnchor.task === null && (!expected.underlying || expected.underlying.page === 'home')) delete expectedAnchor.task;
                  if (!equal(targetScene.anchor,expectedAnchor)) throw Error('目标学习任务 anchor 无法可靠核验。');
                }
                const task = targetScene.anchor.task || (targetScene.anchor.materialId ? targetScene.anchor : null);
                if (task?.materialId && [actual?.context,...(actual?.underlying?.context ? [actual.underlying.context] : [])].some(context=>
                  ['type','materialId','step','group','run'].some(key=>task[key] !== undefined && !equal(context?.[key],task[key])))) throw Error('实际页面任务身份与目标不一致。');
              } else if (continuation) throw Error('缺少可核验的目标学习位置。');
              await stage('position-applied');
            },
            async complete() {
              await cloudCheck(boundTarget);
              if (text(entries()) !== text(project(remote.snapshot.backup)) || readMeta()?.base !== text(entries()) || readMeta()?.snapshotId !== boundTarget.snapshotId) throw Error('恢复最终数据或基线核验失败。');
              await stage('verified');
            },
            async finalize() {
              await cloudCheck(boundTarget);
              await stage('complete');
              recoveryError = '';
              global.PocketSyncMemory?.acceptVerifiedRead(STORE.getItem(KEYS[0]));
              const finalMemory = options.memory ? options.memory() : global.PocketLearningMemoryEvidence?.snapshot();
              if (!finalMemory || JSON.stringify(finalMemory) !== JSON.stringify(JSON.parse(STORE.getItem(KEYS[0])))) throw Error('完成交接后的内存核验失败。');
              if (resetProof) {
                active();
                STORE.removeItem(RESET);
                if (STORE.getItem(RESET) !== null) throw Error('历史重置保护交接读回失败。');
              }
            }
          });
          publish('云端学习进度接续成功。');
          return {revision:boundTarget.revision,recovered:true};
        } catch (error) {
          if (resetProof && STORE.getItem(RESET) === null) { try { STORE.setItem(RESET,resetProof.marker); } catch (_) {} }
          receipt = {...receipt,failedStage:currentStage};
          recoveryError = '受控云端恢复停止于「'+currentStage+'」，安全归档及保护保留：'+error.message;
          try {
            if (STORE.getItem(JOURNAL) === null) STORE.setItem(JOURNAL,JSON.stringify({version:2,rescue:backup,uid}));
          } catch (_) {}
          try { await stage('interrupted'); } catch (_) {}
          throw Error(recoveryError);
        } finally { controlledReceive = null; controlledReset = null; }
      };
      running = Promise.resolve().then(() => global.PocketLearningContinuation?.manual ? global.PocketLearningContinuation.manual(work) : work()).finally(() => { running = null; });
      return running;
    }
    async function reconcile(action = null) {
      if (!user || !enabled || disposed) return;
      const token = epoch, uid = user.uid;
      try {
        guard(token, uid);
        const meta = readMeta();
        if (!meta || meta.uid !== uid) { if (action) throw Error('当前账号没有有效的既有同步绑定，未修改学习数据。'); publish('云端同步尚未初始化', '请先备份并检查两台设备和云端数据。'); return; }
        if (!online()) { if (action) throw Error('网络不可用，请联网后重试。'); publish('离线学习，联网后自动同步。'); return; }
        publish('正在同步学习数据……');
        const remote = await transport.inspectSync(); guard(token, uid);
        if (remote.generation.protocolVersion !== 3 || remote.generation.rulesVerified !== true) throw Error('云端版本保护协议未通过验证，未应用或上传数据。');
        if (remote.head.generation !== meta.generation || remote.head.revision < meta.revision) { await conflict(remote, '云端备份周期变化，禁止自动重新绑定。', token, uid); if (action) throw Error('云端备份周期或版本异常，已保全双方数据，未继续。'); return; }
        const localText = text(entries()), remoteText = text(project(remote.snapshot.backup));
        if (remote.head.revision === meta.revision && remote.head.snapshotId !== meta.snapshotId) { await conflict(remote, '相同版本出现不同快照，停止同步。', token, uid); if (action) throw Error('相同版本出现不同快照，已停止。'); return; }
        const continuation = global.PocketLearningContinuation;
        const position = continuation ? await continuation.plan(localText, remote, meta) : null; guard(token, uid);
        if (text(entries()) !== localText) { if (action) throw Error('核验期间本机学习数据发生变化，未执行存档，请重试。'); request(0); return; }
        const remoteChanged = remote.head.snapshotId !== meta.snapshotId || remote.head.revision !== meta.revision;
        if (action) {
          if (meta.conflict) { await conflict(remote, '已有冲突尚未处理，双方完整副本已保全；未上传或覆盖。', token, uid); throw Error('存在未解决的学习数据冲突，双方数据已保全，不能用手动存档绕过。'); }
          if (action === 'save' && remoteChanged) { if (localText !== meta.base) await conflict(remote, '云端已有更新版本且本机也有修改，双方已保全，未上传。', token, uid); throw Error('云端版本已更新，请先从云端接续；若本机也有修改，保留双方后再处理。'); }
          if (action === 'load' && localText !== meta.base && localText !== remoteText) {
            if (remoteChanged) await conflict(remote, '本机有尚未上传的学习修改且云端也已变化，未用云端覆盖。', token, uid);
            else await rescue(remote, entries(), STORE.getItem(META));
            throw Error('本机有尚未上传的学习修改，已保全双方，请先保存；若云端也已变化，需要处理冲突。');
          }
          if (hasInput()) throw Error('存在未保存的输入，请在原页面保存后重试。');
          if (action === 'load') {
            if (localText !== meta.base) throw Error('本机有尚未确认的修改，未覆盖。');
            await receive(remote, meta, token, uid, { ...position, conflict: false, retirePositionId: position?.pending?.id });
            guard(token, uid);
            const receivedMeta = readMeta(), savedAt = remote.head.updatedAt?.toMillis?.() || Date.parse(remote.snapshot.backup.exportedAt);
            if (Number.isFinite(savedAt)) STORE.setItem(META, JSON.stringify({...receivedMeta, lastCloudSaveAt: savedAt}));
            publish('云端接续成功。'); return;
          }
          if (position?.conflict) throw Error('学习位置的云端基线已变化，未覆盖，请先接续。');
          const original = entries(), previous = STORE.getItem(META);
          const rescueKey = await rescue(remote, original, previous); guard(token, uid);
          if (text(entries()) !== localText || STORE.getItem(META) !== previous || hasInput()) throw Error('备份期间本机内容变化，未上传，请重试。');
          const raw = entries();
          const backup = await global.PocketLearningBackup.createFromEntries(global.PocketLearningBackup.KEYS.map(({key}) => ({key, content: KEYS.includes(key) ? raw.find(entry => entry.key === key).content : key === continuation?.SLOT && position?.outgoing ? position.outgoing : remote.snapshot.backup.entries.find(entry => entry.key === key)?.content ?? null})));
          guard(token, uid);
          const check = () => { guard(token, uid); if (text(entries()) !== localText || STORE.getItem(META) !== previous || hasInput()) throw Error('保存期间本机发生修改，保留数据，请重试。'); };
          check();
          const evidence = JSON.parse(STORE.getItem('pocket-sync-deletion-v1') || 'null');
          const committed = await transport.commitSync(backup, remote.head, evidence?.before === meta.base && evidence?.after === localText, check);
          check();
          const verified = await transport.inspectSync(); check();
          if (verified.head.snapshotId !== committed.id || text(project(verified.snapshot.backup)) !== localText || JSON.stringify(verified.snapshot.backup.entries) !== JSON.stringify(backup.entries)) throw Error('上传结果未能完整确认，原数据及安全副本保留，请重新核查。');
          remember(verified, localText, meta.approval, rescueKey);
          const savedMeta = readMeta(); STORE.setItem(META, JSON.stringify({...savedMeta, lastCloudSaveAt: verified.head.updatedAt?.toMillis?.() || Date.now()}));
          if (position) continuation.acknowledge(position, remote.head, verified.head, uid);
          publish('保存至云端成功。'); return;
        }
        const positionOnly = !!position?.conflict && !!position.pending && localText===meta.base && remoteChanged && remote.head.revision>meta.revision;
        if(positionOnly){
          if(hasInput() || continuation.canReceive()===false){publish('正在同步学习数据……','只有尚未发布的本机页面位置；正在使用时保留原位置，稍后安全接续。');request(2000);return;}
          await receive(remote,meta,token,uid,{...position,conflict:false,retirePositionId:position.pending.id});guard(token,uid);
          publish('云端数据已同步。');return;
        }
        if(meta.conflict){
          const current=await conflictEvidence(remote,meta);guard(token,uid);
          if(JSON.stringify(current)!==JSON.stringify(meta.conflictReport))await conflict(remote,'双方修改已保留；已自动重新核对共同基线，未合并或覆盖学习数据。',token,uid);
          else publish('同步冲突，等待处理。');
          return;
        }
        if (position?.conflict) { await conflict(remote, '两台设备均有尚未同步的学习位置，双方完整状态及位置副本已保全。', token, uid); return; }
        if (localText === remoteText && !position?.dirty) {
          remember(remote, localText);
          continuation?.accept(position, remote, uid);
          publish('云端数据已同步。'); return;
        }
        if (remoteChanged && localText !== meta.base) { await conflict(remote, '两台设备均有修改，双方完整副本已保存。', token, uid); return; }
        if (remoteChanged) {
          if (hasInput() || continuation?.canReceive() === false) { publish('正在同步学习数据……', '本机存在输入或正在学习，已暂缓应用远端版本。'); request(2000); return; }
          await receive(remote, meta, token, uid, position); guard(token, uid);
          publish('云端数据已同步。'); return;
        }
        const raw = entries();
        const backupEntries = global.PocketLearningBackup.KEYS.map(({ key }) => ({ key, content: KEYS.includes(key) ? raw.find(entry => entry.key === key).content :
          key === continuation?.SLOT && position?.outgoing ? position.outgoing : remote.snapshot.backup.entries.find(entry => entry.key === key)?.content ?? null }));
        const backup = await global.PocketLearningBackup.createFromEntries(backupEntries); guard(token, uid);
        if (text(entries()) !== localText) { request(0); return; }
        const evidence = JSON.parse(STORE.getItem('pocket-sync-deletion-v1') || 'null');
        const authorized = evidence?.before === meta.base && evidence?.after === localText;
        const committed = await transport.commitSync(backup, remote.head, authorized); guard(token, uid);
        const committedHead = { ...remote.head, revision: committed.manifest.revision, snapshotId: committed.id };
        remember({ head: committedHead }, localText);
        if (position) continuation.acknowledge(position, remote.head, committedHead, uid);
        if (text(entries()) !== localText) { request(0); return; }
        publish('云端数据已同步。');
      } catch (error) {
        if (action) { if (token === epoch && !disposed) publish('云端存档操作未完成', error.message); throw error; }
        if (token !== epoch || disposed) return;
        if (error.conflict) {
          try { const remote = await transport.inspectSync(); guard(token, uid); await conflict(remote, error.message, token, uid); }
          catch (_) { publish('同步失败，等待重试。', error.message); request(60000); }
        } else { publish(online() ? '同步失败，等待重试。' : '离线学习，联网后自动同步。', error.message); request(60000); }
      }
    }
    function run() {
      if (running) { rerun = true; return running; }
      running = reconcile().finally(() => { running = null; if (rerun) { rerun = false; request(0); } });
      return running;
    }
    function request(delay = 250) {
      if (manualOnly) { void checkArchiveReminder(delay===0); return; }
      if (!user || disposed || !enabled) return;
      const due = Date.now() + delay;
      if (timer !== null && scheduledAt <= due) return;
      clearTimer(timer); scheduledAt = due;
      if (delay <= 1000 && global.PocketLearningContinuation?.hasPending(user.uid)) publish(online() ? '正在同步学习数据……' : '离线学习，联网后自动同步。');
      timer = setTimer(() => { timer = null; scheduledAt = 0; return run(); }, delay);
    }
    async function setUser(next) {
      epoch++; clearTimer(timer); timer = null; scheduledAt = 0; unsubscribe?.(); unsubscribe = null; user = null;
      archiveHead=null;archiveChecked=false;archiveCheckedAt=0;archiveReminder={save:false,load:false,unknown:true,conflict:false};
      const token = epoch;
      if (running) await running;
      if (archiveChecking) await archiveChecking;
      if (disposed || token !== epoch) return;
      user = next;
      if (!next) { publish('云端同步尚未初始化', '请登录同一账号。'); return; }
      if (!enabled) { publish('云端同步尚未初始化', '生产自动同步启用锁定；可先检查和导出备份。'); return; }
      if (manualOnly) { const meta = readMeta(); publish(meta?.conflict ? '已有学习数据冲突，双方数据保留。' : '手动云端存档模式', '学习内容仍立即保存在本机；切换设备前请保存至云端。'); await checkArchiveReminder(); return; }
      unsubscribe = adapter.watchHead(next.uid, () => { if (epoch === token && user?.uid === next.uid) request(0); }, error => { if (epoch !== token) return; publish('同步失败，等待重试。', error.message); request(60000); });
      request(0);
    }
    const saved = global.PocketCloudSignal.subscribe(() => {
      if (manualOnly) { publish('本机学习内容已保存', '尚未确认保存至云端，请点击保存至云端。'); void refreshArchiveReminder(); return; }
      if (user && enabled && !disposed) {
        try {
          const meta = readMeta();
          if(meta?.uid===user.uid && meta.conflict){publish('同步冲突，等待处理。','本机新修改继续保存在本地；返回前台或云端版本变化时自动重新只读核对，不上传或覆盖。');return;}
          if (meta?.uid === user.uid && !meta.conflict && text(entries()) !== meta.base) publish(online() ? '正在同步学习数据……' : '离线学习，联网后自动同步。');
        } catch (error) { publish('同步失败，等待重试。', error.message); }
      }
      request();
    });
    async function archive(action) {
      global.PocketDeviceStatus?.assertSync(action);
      if (action === 'load') {
        const meta = readMeta(), receipt = JSON.parse(STORE.getItem(RECOVERY) || 'null');
        if (STORE.getItem(JOURNAL) || receipt && receipt.value?.phase !== 'complete' || meta?.conflict || meta && text(entries()) !== meta.base) {
          throw Error(meta?.conflict ? '存在未解决的学习数据冲突，需先核验受控云端恢复条件。' : '本机有尚未上传的学习修改或未完成事务，需先核验受控云端恢复条件。');
        }
      }
      if (action === 'load' && global.PocketCurrentReceiveFinish?.pending()) {
        if (!manualOnly || running || !user || !enabled || disposed || !online()) throw Error('账号、网络或存档操作未就绪，未执行事务收尾。');
        const token = epoch, uid = user.uid;
        const work = () => global.PocketCurrentReceiveFinish.run({ uid, vault,
          active: () => !disposed && token === epoch && user?.uid === uid,
          readRemote: () => transport.inspectSync({fresh:true,cache:false}),
          readHead: () => adapter.head(uid), readGeneration: () => adapter.generation(uid),
          bind: (remote, base, reference) => remember(remote, base, readMeta()?.approval, reference),
          release: () => { recoveryError = ''; },
          protect: () => { recoveryError = '本次受控事务收尾未完成，数据及副本保留，请从原接续入口重新核验。'; },
          applyMemory });
        running = Promise.resolve().then(() => global.PocketLearningContinuation.manual(work)).then(async result => {
          await checkArchiveReminder(true); publish('云端接续成功，原事务已安全完成。'); return result;
        }).finally(() => { running = null; });
        return running;
      }
      if (global.PocketConflictHandoff?.pending()) throw Error('本次一次性交接尚未完成，请在原交接入口重试；日常存档未覆盖任何数据。');
      if (!['save','load'].includes(action) || !user || !enabled || disposed) throw Error('请先在云端模式登录原账号；本机数据未修改。');
      if (running) throw Error('云端存档操作正在执行，请等待完成。');
      const work = async () => { if (action === 'save') await global.PocketLearningContinuation?.capture({savedInput:true}); return reconcile(action); };
      running = Promise.resolve().then(() => global.PocketLearningContinuation?.manual ? global.PocketLearningContinuation.manual(work) : work()).catch(error=>{archiveChecked=false;throw error;}).finally(async () => { running = null; await checkArchiveReminder(); });
      return running;
    }
    const handoffController = global.PocketConflictHandoff?.create({transport,adapter,vault,readMeta,guard,online,hasInput,applyMemory,publish,project,
      identity:()=>({uid:user?.uid,token:epoch}),exclusive:options.exclusive || global.PocketDataDeletion?.exclusive});
    async function handoff(action,payload) {
      if (!handoffController || running) throw Error('一次性交接尚未就绪或有操作正在执行。');
      const work=()=>handoffController.execute(action,payload);
      running=Promise.resolve().then(()=>global.PocketLearningContinuation?.manual ? global.PocketLearningContinuation.manual(work) : work()).finally(()=>{running=null;});
      return running;
    }
    return Object.freeze({ view, inspect, initialize, inspectActivation, activate, setUser, archive, acceptedCloudRecovery, handoff, retry: manualOnly ? () => archive('load') : run, request,
      async dispose() { disposed = true; epoch++; user = null; clearTimer(timer); unsubscribe?.(); saved(); if (running) await running; } });
  }
  function savedDeletion(state, before) {
    if (!deletions.has(state)) return;
    deletions.delete(state);
    try {
      const prior = entries().map(entry => entry.key === KEYS[0] ? { ...entry, content: before } : entry);
      STORE.setItem('pocket-sync-deletion-v1', JSON.stringify({ before: text(prior), after: text(entries()) }));
    } catch (_) {}
  }
  global.PocketDeviceSync = Object.freeze({ create, KEYS, META, JOURNAL, REPAIR_JOURNAL, RECOVERY, RECOVERY_BLOCKERS, PRODUCTION_ENABLED, recoveryReady() {
    global.PocketSyncBootstrap?.recoveryReady(); global.PocketConflictHandoff?.recoveryReady();
    const receipt = JSON.parse(STORE.getItem(RECOVERY) || 'null');
    if (!recoveryReadDepth && (recoveryError || receipt && receipt.value?.phase !== 'complete')) throw Error(recoveryError || '受控云端恢复尚未完成，学习写入保持保护。');
  },
    safetyReference() { const journal = JSON.parse(STORE.getItem(REPAIR_JOURNAL) || STORE.getItem(JOURNAL) || 'null'); return journal?.version === 2 ? journal.rescue : JSON.parse(STORE.getItem(META) || 'null')?.rescueKey || null; },
    invalidate() { const raw = STORE.getItem(META); if (raw) STORE.setItem(META, JSON.stringify({ ...JSON.parse(raw), conflict: true })); },
    authorizeDeletion: state => deletions.add(state), savedDeletion });
})(globalThis);

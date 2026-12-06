/* pocket-build */
globalThis.PocketBuild?.register("js/transaction-finish.js", "2026.12.06-archive-diag.1-2a56e762dadf", "ba3bd4ac133fb6d22c585f328592eb110bb8bd260a79bae158f6b7cfb8b3b714");
(function (global) {
  'use strict';
  const store = global.PocketEnvironment.requireStorage();
  const RECEIPT = 'pocket-current-receive-finish-v1';
  const JOURNAL = 'pocket-device-sync-journal-v1', META = 'pocket-device-sync-v1';
  const PENDING = 'pocket-learning-continuation-v1', CONTROL = 'pocket-learning-continuation-control-v1';
  const protectedKeys = ['pocket-relearning-repair-journal-v1', 'pocket-cloud-control-v1', 'pocket-local-reset-v1', 'pocket-offline-restore-pause-v1', 'pocket-fresh-start-v1', 'pocket-cloud-new-start-v1', 'pocket-cloud-restore-journal-v1', 'pocket-device-clear-journal-v1', 'pocket-sync-bootstrap-v1', 'pocket-reset-handoff-v1', 'pocket-conflict-handoff-20261204-v1', 'pocket-data-epoch-v1', 'pocket-sync-deletion-v1'];
  const pinned = Object.freeze({
    uid: 'beadec41e7a33a09acb12b28e472f23af200b95baa0280af08c7d9dd9776520b',
    journal: '69ce14e770c79d418b906668e5f217b3534a3641b9ce8dbf56ee36b17fbd3285',
    core: 'ae8aa7a2c0537a58e0291b77bec1f1e081ca183f49b1cc5199955e02c67a2ada',
    protection: '438ab1551b67c14ef8162dbe80c17a491b32578390cc055b02f589b8fcd9bd39',
    meta: '3b2d77e72a5eb1a40ef1dbfbc4c3f24bafb470d8ce0df2b76314b8414dbbd59d',
    pending: 'aedfba5b720169b827277abf8aebec35266c093fe2960044e7f80091aa76ae9a',
    control: '8799f9be2eb51632976189fde3005328b08becd06de6df8cc605058013acfb64'
  });
  const head = Object.freeze({ revision:14, generation:'c23393e2-e582-4183-ac3f-baf9eecbd183', snapshotId:'9e8ffbe8-564a-47a4-b9eb-b2bb8b821199', dataHash:'b08d8f2bdbc0a9aeebb78d0929657c3bb6fd6711fbcc4dc66cb8b13875542eed' });
  const sha = value => global.PocketCloudBackup.sha(value);
  const core = () => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key,store.getItem(key)]));
  const read = key => JSON.parse(store.getItem(key) || 'null');
  const fail = message => { throw Error(message); };
  function pending() { return store.getItem(JOURNAL) !== null || store.getItem(RECEIPT) !== null && read(RECEIPT)?.value?.phase !== 'complete'; }
  async function run(options) {
    let stage = '执行条件', receipt = null, journal = null, remote = null, originalMeta = null, targetMeta = null;
    const assertActive = () => {
      global.PocketEnvironment.assertFirebaseAllowed();
      if (!options.active() || global.navigator?.onLine === false) fail('账号或网络已变化');
      if (global.PocketDeviceSyncUI?.hasInput() !== false || global.PocketLearningContinuation.canReceive() === false) fail('仍有输入或正在使用的页面，请安全回到主页后重试');
    };
    const matchesHead = value => value?.uid === options.uid && Object.entries(head).every(([key,expected]) => value[key] === expected);
    async function cloudCheck() {
      assertActive();
      const [latest, generation] = await Promise.all([options.readHead(),options.readGeneration()]);
      assertActive();
      if (!matchesHead(latest) || generation?.uid !== options.uid || generation.generation !== head.generation || generation.lastRevision !== 14 || generation.protocolVersion !== 3 || generation.rulesVerified !== true) fail('实时云端版本、账号或generation不同于已验收事务');
    }
    const snapshot = () => JSON.stringify([...global.PocketDeviceSync.KEYS,...protectedKeys,JOURNAL,META,PENDING,CONTROL].map(key=>[key,store.getItem(key)]));
    async function localCheck() {
      assertActive();
      const before = snapshot(), localCore = core(), rawJournal = store.getItem(JOURNAL), rawMeta = store.getItem(META), rawPending = store.getItem(PENDING);
      const hashes = await Promise.all([sha(options.uid),sha(localCore),sha(JSON.stringify(protectedKeys.map(key=>[key,store.getItem(key)]))),sha(store.getItem(CONTROL) || '')]);
      if (hashes[0] !== pinned.uid || hashes[1] !== pinned.core || hashes[2] !== pinned.protection || hashes[3] !== pinned.control) fail('本机核心、保护记录、账号或学习位置已不同于已验收证据');
      if (rawJournal !== journal && !(receipt && rawJournal === null)) fail('原事务日志发生变化');
      if (rawMeta !== originalMeta && rawMeta !== targetMeta) fail('本机同步基准或冲突记录发生变化');
      if (await sha(rawPending || '') !== pinned.pending && !(receipt && rawPending === null)) fail('待发布学习位置发生变化');
      if (snapshot() !== before) fail('校验期间本机出现新修改');
      assertActive();
    }
    async function saveReceipt(phase) {
      const before = snapshot();
      const value = {...receipt,phase,updatedAt:Date.now()}, serialized = JSON.stringify({value,checksum:await sha(JSON.stringify(value))});
      assertActive();
      if (snapshot() !== before) fail('收尾凭据校验期间出现新修改');
      store.setItem(RECEIPT,serialized);
      if (store.getItem(RECEIPT) !== serialized) fail('收尾凭据读回失败');
      receipt = value;
    }
    try {
      assertActive(); global.PocketBuild?.ensureCurrent();
      stage = '原事务及基准';
      const saved = read(RECEIPT);
      if (saved) {
        if (saved.checksum !== await sha(JSON.stringify(saved.value)) || saved.value?.version !== 1 || !['prepared','verified','complete'].includes(saved.value.phase) || !Number.isFinite(saved.value.createdAt) || saved.value.updatedAt < saved.value.createdAt) fail('收尾凭据异常');
        receipt = saved.value; journal = receipt.journal;
      } else journal = store.getItem(JOURNAL);
      if (typeof journal !== 'string' || await sha(journal) !== pinned.journal) fail('不是本次已验收事务');
      const parsed = JSON.parse(journal);
      if (parsed.uid !== options.uid || parsed.version !== 2) fail('事务账号不一致');
      if (receipt && (receipt.id !== 'receive-finish-'+parsed.rescue.id || receipt.coreHash !== pinned.core || JSON.stringify(receipt.originalReference) !== JSON.stringify(parsed.rescue) || Object.entries(head).some(([key,value])=>receipt.target?.[key]!==value))) fail('收尾凭据与原事务目标不匹配');
      stage = '原始安全副本';
      const old = await options.vault.read(parsed.rescue);
      originalMeta = old.meta;
      if (await sha(originalMeta || '') !== pinned.meta || !(await global.PocketLearningBackup.verify(JSON.stringify(old.local))).valid || !(await global.PocketLearningBackup.verify(JSON.stringify(old.remote))).valid) fail('原始副本或基准校验失败');
      const oldMeta = JSON.parse(originalMeta);
      if (oldMeta.uid !== options.uid || oldMeta.conflict !== true || oldMeta.revision !== 13 || oldMeta.approval?.phoneVerified !== true) fail('原绑定或历史交接凭据不符');
      stage = '实时完整云端快照';
      remote = await options.readRemote();
      if (!matchesHead(remote.head) || !(await global.PocketLearningBackup.verify(JSON.stringify(remote.snapshot.backup))).valid || await sha(JSON.stringify(remote.snapshot.backup.entries.map(entry=>[entry.key,entry.content]))) !== head.dataHash || JSON.stringify(old.remote.entries) !== JSON.stringify(remote.snapshot.backup.entries)) fail('完整云端快照不同于原事务目标');
      await cloudCheck();
      if (receipt) {
        const archive = await options.vault.read(receipt.backup);
        if (archive.kind !== 'current-receive-finish-v1' || archive.evidence.transactions.find(item=>item.key===JOURNAL)?.raw !== journal || archive.evidence.local.records.find(item=>item.key===META)?.content !== originalMeta) fail('收尾安全归档不完整');
      }
      targetMeta = receipt ? JSON.stringify({version:2,approval:oldMeta.approval,rescueKey:receipt.backup,uid:options.uid,generation:head.generation,revision:14,snapshotId:head.snapshotId,base:core(),conflict:false,lastCloudSaveAt:oldMeta.lastCloudSaveAt || null}) : null;
      await localCheck();
      const position = await global.PocketLearningContinuation.plan(core(),remote,oldMeta);
      if (!position.envelope || position.invalid || position.envelope.coreHash !== pinned.core) fail('云端学习断点无效');
      if (!receipt) {
        if (!global.confirm('核心学习数据已与云端revision 14完全一致。本次只备份并完成未结束事务、恢复内存和学习位置，不重写核心数据、不上传。是否继续？')) fail('已取消，原保护保留');
        stage = '当前完整安全归档';
        const evidence = await global.PocketTransactionEvidence.collect({readRemote:settings=>settings?.metadataOnly ? Promise.all([options.readHead(),options.readGeneration()]).then(([head,generation])=>({uid:options.uid,head,generation})) : options.readRemote()});
        if (!evidence.collectionComplete) fail('当前完整证据无法安全核验');
        await localCheck();
        const archive = {version:1,kind:'current-receive-finish-v1',local:old.local,remote:old.remote,evidence};
        const backup = await options.vault.save(archive);
        const readback = await options.vault.read(backup);
        if (JSON.stringify(readback) !== JSON.stringify(archive)) fail('当前安全归档读回不一致');
        receipt = {version:1,id:'receive-finish-'+parsed.rescue.id,journal,backup,originalReference:parsed.rescue,target:{...head},coreHash:pinned.core,createdAt:Date.now()};
        await localCheck(); await cloudCheck(); await saveReceipt('prepared');
        targetMeta = JSON.stringify({version:2,approval:oldMeta.approval,rescueKey:backup,uid:options.uid,generation:head.generation,revision:14,snapshotId:head.snapshotId,base:core(),conflict:false,lastCloudSaveAt:oldMeta.lastCloudSaveAt || null});
      }
      const isolate = global.PocketDataDeletion?.exclusive;
      if (!isolate || !options.applyMemory || !global.PocketStorage.resumeVerifiedRead) fail('安全隔离或内存接口不可用');
      return await isolate(async () => {
        stage = '内存及学习位置';
        await localCheck(); await cloudCheck(); await localCheck();
        options.applyMemory(JSON.parse(store.getItem(global.PocketDeviceSync.KEYS[0])),{deferNavigation:true});
        global.PocketLearningContinuation.renderIncoming({...position,alreadyPublished:false,stale:null},remote,options.uid);
        if (JSON.stringify(global.PocketLearningMemoryEvidence.snapshot()) !== JSON.stringify(JSON.parse(store.getItem(global.PocketDeviceSync.KEYS[0])))) fail('内存与持久化数据不同');
        await localCheck(); await cloudCheck(); await localCheck();
        stage = '绑定及完成凭据';
        options.bind(remote,core(),receipt.backup);
        if (store.getItem(META) !== targetMeta) fail('绑定读回不符');
        const pending = read(PENDING);
        if (pending && pending.id !== '497d2bd1-7bae-4b4e-b2fe-064d756692f5') fail('待发布位置已变化');
        if (pending) store.removeItem(PENDING);
        await localCheck(); await saveReceipt('verified'); await cloudCheck(); await localCheck();
        stage = '对应日志交接';
        if (store.getItem(JOURNAL) === journal) store.removeItem(JOURNAL);
        if (store.getItem(JOURNAL) !== null) fail('对应事务日志结束读回失败');
        options.release();
        global.PocketSyncMemory.acceptVerifiedRead(store.getItem(global.PocketDeviceSync.KEYS[0]));
        await localCheck(); await cloudCheck(); await localCheck(); await saveReceipt('complete');
        return {completed:true,revision:14};
      });
    } catch (error) {
      options.protect();
      let protectionError = '';
      try { if (receipt && journal && store.getItem(JOURNAL) === null) store.setItem(JOURNAL,journal); }
      catch (_) { protectionError = '对应日志无法重新写入，当前页面仍保持写入保护，收尾归档及未完成凭据保留。'; }
      throw Error('事务收尾停止于「'+stage+'」：'+error.message+'。核心数据未主动重写，原副本及保护保留。'+protectionError);
    }
  }
  global.PocketCurrentReceiveFinish = Object.freeze({pending,run,RECEIPT});
})(globalThis);

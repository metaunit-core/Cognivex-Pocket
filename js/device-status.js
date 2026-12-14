/* pocket-build */
globalThis.PocketBuild?.register("js/device-status.js", "2026.12.06-archive-diag.1-8f65f191a990", "608fc5a3d56608e1646fe94d2bf5d86f8d04d3247b39a563c1cc77e595e55ae1");
(function (global) {
  'use strict';
  const IDENTITY = 'pocket-device-identity-v1', CONTROL = 'pocket-device-status-control-v1';
  const FRESH_MS = 120000;
  const core = ['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'];
  const timestamp = value => value?.toMillis?.() ?? (Number.isFinite(value) ? value : null);
  const sameBase = (left, right) => ['generation','revision','snapshotId'].every(key => left?.[key] === right?.[key]);
  const dirtyPeer = (peers, generation) => peers.find(peer => peer.generation === generation && (peer.pending === 'dirty' || peer.hasChanges === true));
  const peerLock = peer => {
    const device = peer.deviceType === 'tablet' ? '平板' : peer.deviceType === 'phone' ? '手机' : '其他设备';
    return {kind:'D',reason:device + '存在未上传的学习进度，请先在' + device + '保存至云端',blocked:true};
  };
  function classify({meta, head, dirty, peers = [], now = Date.now(), complete = false, own, protected: protectedState = false}) {
    const risk = dirtyPeer(peers,meta?.generation || head?.generation);
    if (protectedState || !meta || !head || head.generation !== meta.generation || head.revision < meta.revision ||
        head.revision === meta.revision && head.snapshotId !== meta.snapshotId) {
      if (!protectedState && meta && !meta.conflict && risk) return dirty ? {kind:'F',reason:'本机与其他设备均有未上传进度，请核对后接续',blocked:true,peerConflict:true} : peerLock(risk);
      return {kind:'F', reason:'同步安全状态待核验', blocked:false};
    }
    const changed = !sameBase(meta, head);
    if (meta.conflict || changed && dirty) return {kind:meta.conflict ? 'F' : 'E', reason:'本机与云端均有不同进度，请核对后接续', blocked:false};
    if (risk && dirty) return {kind:'F',reason:'本机与其他设备均有未上传进度，请核对后接续',blocked:true,peerConflict:true};
    if (risk) return peerLock(risk);
    if (changed) return {kind:'C', reason:'发现更新的云端学习进度', blocked:false};
    if (dirty) return {kind:'B', reason:'本机有新的学习进度尚未上传', blocked:false};
    const fresh = peer => peer.schemaVersion === 1 && Number.isSafeInteger(peer.sequence) && peer.sequence > 0 &&
      /^[a-f0-9]{64}$/.test(peer.coreHash || '') && /^[a-f0-9]{64}$/.test(peer.positionHash || '') &&
      peer.pending === 'clean' && sameBase(peer.baseline,head) && peer.generation === head.generation &&
      timestamp(peer.reportedAt) !== null && now - timestamp(peer.reportedAt) >= 0 && now - timestamp(peer.reportedAt) < FRESH_MS;
    const all = own ? [own,...peers] : peers;
    const both = complete && !!own && all.every(fresh) && all.every(peer=>peer.coreHash === own.coreHash && peer.positionHash === own.positionHash) &&
      all.some(peer=>peer.deviceType === 'phone') && all.some(peer=>peer.deviceType === 'tablet');
    return {kind:'A', reason:both ? '手机、平板学习进度已同步' : '本机与云端已核验一致；其他设备状态未完全核验', blocked:false, both};
  }
  function create({adapter, store, uid, deviceType = 'unknown', sha, localState, readVersion, current = () => true, reportAllowed = () => true, onChange = () => {}, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout}) {
    let identity;
    try { identity = JSON.parse(store.getItem(IDENTITY)); } catch (_) {}
    if (!identity || identity.version !== 1 || !/^[a-f0-9-]{36}$/.test(identity.id)) {
      identity = {version:1,id:global.crypto.randomUUID()}; store.setItem(IDENTITY,JSON.stringify(identity));
      if (store.getItem(IDENTITY) !== JSON.stringify(identity)) throw Error('设备身份读回核验失败');
    }
    let stopped = false, task = null, timer = null, unsubscribe = null, peers = [], own = null, complete = false, epoch = 0;
    let view = {kind:'unknown',reason:'其他设备状态尚未核验',blocked:false};
    let lastHead = null, checkedAt = 0, versionCheckedAt = 0, observedAt = null;
    let expiryTimer = null, presentationEpoch = 0, started = false;
    let latestLocal = null, latestPosition = null;
    const emptyIntent = () => ({report:false,force:false,changed:false,authoritative:false,version:null});
    let queued = emptyIntent(), wake = false, versionEpoch = 0, retryTimer = null, retryCount = 0, savedReportPending = false, verifyingPeer = null;
    const verificationEvidence = new Set();
    let rejectedEvidence = [];
    const hasIntent = intent => intent.report || intent.force || intent.changed || intent.authoritative || intent.version;
    function mergeIntent(intent) {
      for (const field of ['report','force','changed','authoritative']) queued[field] ||= !!intent[field];
      if (intent.version) queued.version = intent.version;
    }
    function cancelExpiry() { clearTimer(expiryTimer); expiryTimer = null; presentationEpoch++; }
    function presentAgain() {
      cancelExpiry();
      if (!active()) return;
      const token = presentationEpoch;
      void Promise.resolve().then(localState).then(local => {
        if (active() && token === presentationEpoch) publish(local);
      }).catch(() => {
        if (!active() || token !== presentationEpoch) return;
        if (view.kind === 'A') { view = {kind:'unknown',both:false,blocked:false,reason:'当前同步状态待核验'}; onChange({...view}); }
      });
    }
    const foreground = () => {
      if (!global.document || global.document.visibilityState !== 'hidden') {
        presentAgain();
        if (hasIntent(queued)) { retryCount = 0; schedule(); }
      }
    };
    async function bounded(work, expire = () => {}) {
      let timeout;
      try { return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timeout=setTimer(()=>{expire();reject(Object.assign(Error('设备状态核验超时'),{code:'DEVICE_STATUS_TIMEOUT'}));},12000);})]); }
      finally { clearTimer(timeout); }
    }
    const key = CONTROL + ':' + uid;
    const active = () => {
      try { return !stopped && current() && JSON.parse(store.getItem(IDENTITY))?.id === identity.id; }
      catch (_) { return false; }
    };
    const ensure = token => { if (!active() || token !== epoch) throw Error('设备状态会话已变化'); };
    const readControl = () => { try { return JSON.parse(store.getItem(key)) || {}; } catch (_) { return {}; } };
    peers = Array.isArray(readControl().peers) ? readControl().peers : [];
    const retainedRisk = () => dirtyPeer(peers,JSON.parse(store.getItem('pocket-device-sync-v1') || 'null')?.generation || lastHead?.generation);
    try { const risk = retainedRisk(); if (risk) view = peerLock(risk); } catch (_) {}
    function collect(records, confirmed = false) {
      let needsVerification = false;
      rejectedEvidence = [];
      const known = new Map([...peers,...(own ? [own] : [])].map(record=>[record.deviceId,record]));
      for (const record of records) {
        if (!record || typeof record.deviceId !== 'string') continue;
        const previous = known.get(record.deviceId);
        if (previous && Number.isSafeInteger(previous.sequence) && Number.isSafeInteger(record.sequence) && record.sequence <= previous.sequence) continue;
        if (previous && (previous.pending === 'dirty' || previous.hasChanges === true) && record.pending !== 'dirty' && record.hasChanges !== true) {
          const verified = confirmed && versionCheckedAt && now()-versionCheckedAt >= 0 && now()-versionCheckedAt < 5000 &&
            record.pending === 'clean' && record.hasChanges === false && sameBase(record.baseline,lastHead) && record.generation === lastHead?.generation &&
            Number.isSafeInteger(record.sequence) && record.sequence > previous.sequence && timestamp(record.reportedAt) !== null &&
            now()-timestamp(record.reportedAt) >= 0 && now()-timestamp(record.reportedAt) < FRESH_MS &&
            /^[a-f0-9]{64}$/.test(record.coreHash || '') && /^[a-f0-9]{64}$/.test(record.positionHash || '');
          if (!verified) { needsVerification = true; rejectedEvidence.push(record); continue; }
        }
        if (!previous || Number.isSafeInteger(record.sequence) && (!Number.isSafeInteger(previous.sequence) || record.sequence >= previous.sequence)) known.set(record.deviceId,record);
      }
      peers = [...known.values()].filter(record=>record.deviceId !== identity.id);
      own = known.get(identity.id) || null;
      return needsVerification;
    }
    function compensate() {
      const evidence = rejectedEvidence.filter(record => !verificationEvidence.has(JSON.stringify([record.deviceId,record.sequence,record.generation,record.baseline])));
      if (!evidence.length) return;
      for (const record of evidence) verificationEvidence.add(JSON.stringify([record.deviceId,record.sequence,record.generation,record.baseline]));
      verifyingPeer = evidence[0].deviceType === 'tablet' ? '平板' : evidence[0].deviceType === 'phone' ? '手机' : '其他设备';
      mergeIntent({force:true,authoritative:true}); wake = true;
    }
    function invalidateVersion() { versionEpoch++; versionCheckedAt = 0; checkedAt = 0; presentAgain(); }
    function retainPeers() {
      store.setItem(key,JSON.stringify({...readControl(),peers:peers.map(peer=>({...peer,reportedAt:timestamp(peer.reportedAt)}))}));
    }
    function publish(local) {
      cancelExpiry();
      const wasBlocked = view.blocked;
      latestLocal = local; latestPosition = store.getItem('pocket-learning-continuation-v1');
      const time = now();
      view = {...classify({...local,head:lastHead,peers,own,complete,now:time}),modifiedAt:readControl().modifiedAt || null,cloudSavedAt:timestamp(lastHead?.updatedAt)};
      if (view.kind === 'A' && (!versionCheckedAt || time < versionCheckedAt || time - versionCheckedAt >= FRESH_MS)) {
        view = {...view,kind:'unknown',both:false,reason:'当前云端状态待核验；其他设备最新状态待核验'};
      } else if (view.kind === 'A' && !view.both) view.reason = '本机与云端已核验一致；其他设备最新状态待核验';
      if (verifyingPeer && view.kind === 'D') view.reason = '正在核验' + verifyingPeer + '最新同步状态';
      if (savedReportPending) view.reportHint = '学习进度已保存，设备状态待更新';
      const deadlines = [versionCheckedAt + FRESH_MS,...[own,...peers].filter(Boolean).map(record => timestamp(record.reportedAt) === null ? 0 : timestamp(record.reportedAt) + FRESH_MS)].filter(deadline => deadline > time);
      if (view.kind === 'A' && deadlines.length) {
        const token = presentationEpoch;
        expiryTimer = setTimer(() => { if (active() && token === presentationEpoch) presentAgain(); },Math.min(...deadlines) - time);
      }
      onChange({...view});
      if (wasBlocked && !view.blocked && complete) { global.PocketCloudSession?.invalidate(); global.PocketCloudSession?.schedule(); }
    }
    async function refresh(options = {}) {
      if (!active()) return {kind:'unknown',blocked:false,reason:'设备状态会话已变化，请重新核验'};
      if (!options.force && !options.report && !options.changed && !options.authoritative && !hasIntent(queued) && checkedAt && now()-checkedAt >= 0 && now()-checkedAt < 5000 &&
          (!options.version || sameBase(options.version.head,lastHead) && options.version.head?.dataHash === lastHead?.dataHash)) return view;
      mergeIntent(options);
      if (!reportAllowed()) return view;
      if (!hasIntent(queued) && checkedAt && now()-checkedAt < 5000) return view;
      clearTimer(timer); timer = null;
      wake = true;
      if (task) return task;
      clearTimer(retryTimer); retryTimer = null;
      task = Promise.resolve().then(async () => {
        let passes = 0;
        do {
          wake = false;
          const intent = queued; queued = emptyIntent();
          await run(intent);
          passes++;
        } while (wake && hasIntent(queued) && active() && reportAllowed() && passes < 3);
        return view;
      }).finally(() => {
        task = null;
        if (wake && hasIntent(queued) && active() && reportAllowed()) schedule();
      });
      return task;
    }
    async function run(intent) {
      const {report,changed,version,authoritative} = intent;
      let reportDone = !report, authorityDone = !authoritative;
      let stage = 'local';
      const token = epoch;
        let expired = false;
        const check = () => { ensure(token); if (expired) throw Error('设备状态请求已超时，迟到结果已忽略'); };
        const wait = work => bounded(work,()=>{expired=true;});
        try {
          const pinned = JSON.stringify(core.map(key=>[key,store.getItem(key)]));
          const pinnedMeta = store.getItem('pocket-device-sync-v1'), pinnedPosition = store.getItem('pocket-learning-continuation-v1');
          const protectionKeys = [...(global.PocketDeviceSync?.RECOVERY_BLOCKERS || []),'pocket-device-sync-journal-v1','pocket-relearning-repair-journal-v1','pocket-controlled-cloud-recovery-v1'];
          const protections = () => JSON.stringify(protectionKeys.map(key=>[key,store.getItem(key)]));
          const pinnedProtections = protections();
          const unchanged = () => {
            check();
            if (pinned !== JSON.stringify(core.map(key=>[key,store.getItem(key)])) || pinnedMeta !== store.getItem('pocket-device-sync-v1') || pinnedPosition !== store.getItem('pocket-learning-continuation-v1') || pinnedProtections !== protections()) throw Object.assign(Error('报告期间学习状态变化'),{code:'DEVICE_STATUS_CHANGED'});
          };
          const local = await wait(localState); unchanged();
          const coreHash = await wait(()=>sha(local.core)), positionHash = await wait(()=>sha(local.position || '')); unchanged();
          const signature = JSON.stringify([local.meta.generation,local.meta.revision,local.meta.snapshotId,coreHash,positionHash,local.dirty,!!local.protected]);
          const control = readControl();
          if (version && lastHead?.generation === version.head?.generation && lastHead.revision > version.head.revision) intent.version = null;
          const supplied = intent.version;
          const mustRead = authoritative || lastHead?.generation === local.meta.generation && lastHead.revision < local.meta.revision;
          if (mustRead) { global.PocketCloudSession?.invalidateVersion(); invalidateVersion(); }
          if (mustRead || version || !lastHead || !versionCheckedAt || now()-versionCheckedAt >= 5000 || lastHead.generation !== local.meta.generation) {
            stage = 'version';
            const versionToken = versionEpoch;
            const result = mustRead ? await wait(readVersion) : supplied || await wait(readVersion); unchanged();
            if (versionToken !== versionEpoch) throw Object.assign(Error('云端版本凭据已变化，请重新核验'),{code:'DEVICE_STATUS_SUPERSEDED'});
            if (result.generation && (result.uid !== uid || result.head?.uid !== uid || result.generation.uid !== uid || result.generation.generation !== result.head.generation ||
                result.generation.lastRevision !== result.head.revision || result.generation.protocolVersion !== 3 || result.generation.rulesVerified !== true)) throw Error('设备状态权威版本或绑定周期核验失败');
            lastHead = result.head;
            versionCheckedAt = now();
            authorityDone = true;
          }
          const modifiedAt = local.dirty && changed && control.signature !== signature ? observedAt || now() : local.dirty ? control.modifiedAt || null : null;
          if (local.dirty && changed && control.signature !== signature) store.setItem(key,JSON.stringify({...control,version:1,modifiedAt}));
          const baseline = Object.fromEntries(['generation','revision','snapshotId'].map(field=>[field,local.meta[field]]));
          if (report && control.signature !== signature) {
            stage = 'report';
            const value = {schemaVersion:1,clientBuild:global.PocketBuild?.view?.().loaderBuild || 'unknown',uid,deviceId:identity.id,deviceType,
              generation:local.meta.generation,baseline,coreHash,positionHash,pending:local.protected ? 'protected' : local.dirty ? 'dirty' : 'clean',hasChanges:local.dirty,modifiedAt};
            const before = JSON.stringify(local);
            const result = await wait(()=>adapter.reportDeviceStatus(uid,identity.id,value,unchanged)); check();
            const after = await wait(localState); check();
            if (JSON.stringify(after) !== before) { mergeIntent({report:true}); wake = true; complete = false; }
            else {
              own = result;
              store.setItem(key,JSON.stringify({...readControl(),version:1,signature,modifiedAt,sequence:result.sequence}));
              reportDone = true; savedReportPending = false;
            }
          } else if (report) { reportDone = true; savedReportPending = false; }
          stage = 'devices';
          const records = await wait(()=>adapter.readDeviceStates(uid)); check();
          const needsVerification = collect(records,true);
          if (needsVerification) compensate();
          if (authoritative && !queued.authoritative) verifyingPeer = null;
          retainPeers();
          complete = true;
          checkedAt = now();
          const latest = await wait(localState); check(); publish(latest);
          retryCount = 0;
        } catch (error) {
          if (active() && token === epoch) {
            mergeIntent({report:!reportDone,changed:!reportDone && changed,authoritative:!authorityDone,force:true});
            complete = false;
            cancelExpiry();
            versionCheckedAt = 0;
            let risk;
            try { risk = retainedRisk(); } catch (_) {}
            view = risk ? {kind:view.peerConflict ? 'F' : 'D',peerConflict:!!view.peerConflict,blocked:true,reason:view.peerConflict ? '本机与其他设备均有未上传进度，请核对后接续' : '其他设备曾报告未上传进度，当前状态核验失败，请先在该设备保存'} : {kind:'unknown',blocked:false,reason:'其他设备状态未核验：' + error.message};
            verifyingPeer = null;
            if (savedReportPending) view.reportHint = '学习进度已保存，设备状态待更新';
            onChange({...view});
            if (stage !== 'version' && ['unavailable','deadline-exceeded','network-request-failed','auth/network-request-failed','DEVICE_STATUS_TIMEOUT'].includes(error.code) && retryCount < 2) {
              const delay = 500 * 2 ** retryCount++;
              clearTimer(retryTimer); retryTimer = setTimer(() => { retryTimer = null; if (active()) void refresh(); },delay);
            }
          }
        }
        return view;
    }
    function schedule(changed = false) {
      if (!active()) return;
      if (changed) { observedAt = now(); retryCount = 0; }
      mergeIntent({report:true,changed});
      checkedAt = 0;
      clearTimer(timer); timer = setTimer(()=>{timer=null;void refresh();},350);
    }
    function start() {
      if (started || !active()) return;
      started = true;
      onChange({...view});
      global.document?.addEventListener?.('visibilitychange',foreground);
      global.addEventListener?.('pageshow',foreground);
      global.addEventListener?.('focus',foreground);
      global.addEventListener?.('online',foreground);
      if (typeof adapter.watchDeviceStates !== 'function') { onChange(view); return; }
      unsubscribe = adapter.watchDeviceStates(uid, records => {
        if (!active()) return;
        const needsVerification = collect(records,true);
        complete = true;
        checkedAt = 0;
        try { retainPeers(); } catch (_) { complete = false; }
        const risk = retainedRisk();
        if (risk && !['D','E','F'].includes(view.kind)) {
          view = view.kind === 'B' ? {kind:'F',reason:'本机与其他设备均有未上传进度，请核对后接续',blocked:true,peerConflict:true} : peerLock(risk);
          onChange({...view});
        }
        presentAgain();
        if (needsVerification) { compensate(); if (wake) void refresh(); }
        if (peers.some(peer=>peer.generation === lastHead?.generation && (peer.pending === 'dirty' || peer.hasChanges === true))) global.PocketCloudSession?.invalidate();
      }, error => {
        if (!active()) return;
        complete = false;
        cancelExpiry();
        view = {kind:view.peerConflict ? 'F' : view.blocked ? 'D' : 'unknown',peerConflict:!!view.peerConflict,blocked:!!view.blocked,both:false,reason:'设备状态监听中断：' + error.message}; onChange({...view});
      });
      schedule();
    }
    const riskSignature = () => {
      const meta = JSON.parse(store.getItem('pocket-device-sync-v1') || 'null');
      if (meta?.uid && meta.uid !== uid) throw Error('设备状态账号已变化，请重新核验。');
      return JSON.stringify(peers.filter(peer=>peer.generation === (meta?.generation || lastHead?.generation) && (peer.pending === 'dirty' || peer.hasChanges === true)).map(peer=>[peer.deviceId,peer.sequence,peer.generation]));
    };
    function assertSync(action, {controlled = false, permit = null} = {}) {
      if (!['save','load'].includes(action)) return;
      if (!active()) throw Error('设备状态会话已变化，请重新核验。');
      const signature = riskSignature();
      if (signature === '[]') return signature;
      if (action === 'load' && permit === signature) return signature;
      if (permit !== null) throw Object.assign(Error('同步期间其他设备状态变化，原有数据及保护已保留。'),{code:'PEER_DIRTY_LOCKED'});
      const meta = latestLocal?.meta;
      if (action === 'load' && controlled && latestLocal?.dirty && meta?.uid === uid &&
          latestLocal.core === JSON.stringify(core.map(key=>[key,store.getItem(key)])) &&
          latestPosition === store.getItem('pocket-learning-continuation-v1') &&
          sameBase(meta,JSON.parse(store.getItem('pocket-device-sync-v1') || 'null'))) return signature;
      throw Object.assign(Error(view.reason || '其他设备存在未上传进度，请先在对应设备保存至云端。'),{code:'PEER_DIRTY_LOCKED'});
    }
    return Object.freeze({start,refresh,schedule,assertSync,view:()=>({...view}),identity:identity.id,
      invalidateVersion,
      saved(){savedReportPending=true;retryCount=0;schedule();presentAgain();},
      diagnostics:()=>({deviceId:identity.id,deviceType,uid,state:{...view},serverConfirmed:complete,peerCount:peers.length,pending:{...queued,version:!!queued.version},retryCount}),
      stop(){stopped=true;epoch++;clearTimer(timer);clearTimer(retryTimer);queued=emptyIntent();cancelExpiry();unsubscribe?.();unsubscribe=null;
        global.document?.removeEventListener?.('visibilitychange',foreground);
        global.removeEventListener?.('pageshow',foreground);global.removeEventListener?.('focus',foreground);global.removeEventListener?.('online',foreground);}});
  }
  let session = null, suspended = 0, operation = null;
  global.PocketDeviceStatus = Object.freeze({IDENTITY,CONTROL,FRESH_MS,classify,create,
    attach(options){session?.stop();session=create({...options,current:options.current,reportAllowed:()=>!suspended});session.start();return session;},
    detach(){session?.stop();session=null;},
    changed(key){if(!suspended && (core.includes(key) || key === 'pocket-learning-continuation-v1'))session?.schedule(true);},
    async prepareSync(action, controlled = false){await session?.refresh({force:true});session?.assertSync(action,{controlled});},
    assertSync(action, options = {}){return session?.assertSync(action || operation?.action,{...options,permit:operation?.session === session && action !== 'save' ? operation?.permit : null});},
    async manual(work, {action, controlled = false} = {}){
      if (operation) throw Error('云端存档操作正在执行，请等待完成。');
      const permit = session?.assertSync(action,{controlled});
      operation = {action,permit,session};suspended++;
      const owner = session;
      try{const result=await work();if(action==='save' && session===owner)owner?.saved();return result;}finally{suspended--;operation=null;if(session===owner)owner?.schedule();}
    },
    schedule(){session?.schedule();},
    invalidateVersion(){session?.invalidateVersion();},
    check(version){return session?.refresh({version}) || Promise.resolve({kind:'unknown',blocked:false});},
    diagnostics(){return session?.diagnostics() || {state:'inactive'};},
    state(){return session?.view() || {kind:'unknown',blocked:false};}});
})(globalThis);

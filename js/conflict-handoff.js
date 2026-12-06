/* pocket-build */
globalThis.PocketBuild?.register("js/conflict-handoff.js", "2026.12.06-archive-diag.1-13b077937742", "ce9f50edb1219282292212ee01449e0b389936afd22f40f4e332bde442b170cf");
(function (global) {
  'use strict';
  const KEY = 'pocket-conflict-handoff-20261204-v1';
  const ID = 'offline-conflict-20261204';
  const reference = Object.freeze({
    generation: 'c23393e2-e582-4183-ac3f-baf9eecbd183', revision: 8,
    ipad: 'c5fc3f5b811032039dbf081ac0b145592a8bfd48201cfe7fc28a7bc42c3fe608',
    phone: '9301924c0dddca7ec2899396ac8a98b08fd34b2419a40fa9cb963727eefc98d0',
    cloud: '06c5bd9b26afe83b051c08a265d7af042e893696cd5ec9a3ec3eaa271a1ceade',
    candidate: '8d16836ca9be1548cc916a1882169207409fa3fb3f9935848352e6bb4732afaa',
    file: 'd71cd9297308ef177a045c7f03d03d8eb9ada0bca0f1343b27872377695d7e5b'
  });
  const approvedPhoneCompletion = '3352186ee812b2606e97bae2caffc80655ad8a065214a0ede900279ab311f69d';
  const store = () => global.PocketEnvironment.requireStorage();
  const read = () => JSON.parse(store().getItem(KEY) || 'null');
  const headOf = head => Object.fromEntries(['uid','generation','revision','snapshotId','dataHash'].map(key => [key,head[key]]));
  const same = (left,right) => JSON.stringify(left) === JSON.stringify(right);
  const sha = value => global.PocketCloudBackup.sha(value);
  const core = backup => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key,backup.entries.find(entry => entry.key === key)?.content ?? null]));
  let recovering = false;
  function create(api) {
    const local = () => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key,store().getItem(key)]));
    const put = values => values.forEach(({key,content}) => content === null ? store().removeItem(key) : store().setItem(key,content));
    const backupEntries = backup => backup.entries.map(({key,content}) => ({key,content}));
    const continuation = () => global.PocketLearningContinuation;
    const notify = () => {if(global.CustomEvent)global.dispatchEvent?.(new global.CustomEvent('pocket-sync-applied'));};
    function journal(value) {
      const text = JSON.stringify(value); store().setItem(KEY,text);
      if (store().getItem(KEY) !== text) throw Error('交接日志读回失败，未确认交接完成。');
    }
    function ready() {
      const identity = api.identity();
      if (!identity.uid || !api.online()) throw Error('请登录原账号并联网后重试交接。');
      api.guard(identity.token,identity.uid);
      const meta = api.readMeta();
      if (meta?.uid !== identity.uid || meta.generation !== reference.generation) throw Error('既有账号或绑定周期与本次交接不符，已停止。');
      if (api.hasInput()) throw Error('存在未保存输入，请先保存，未应用交接。');
      return identity;
    }
    async function verified(backup) {
      if (!(await global.PocketLearningBackup.verify(JSON.stringify(backup))).valid) throw Error('交接完整存档校验失败。');
    }
    async function remoteState(identity) {
      const remote = await api.transport.inspectSync(); api.guard(identity.token,identity.uid);
      if (remote.uid !== identity.uid || remote.head.generation !== reference.generation || remote.generation.protocolVersion !== 3 || remote.generation.rulesVerified !== true) throw Error('云端账号、周期或版本保护校验失败。');
      await verified(remote.snapshot.backup); return remote;
    }
    async function requireOriginal(remote) {
      if (remote.head.revision !== reference.revision || remote.head.dataHash !== reference.cloud || await sha(core(remote.snapshot.backup)) !== reference.phone) throw Error('云端已不再是本次审核的revision 8，未上传或覆盖。');
    }
    async function snapshot(remote,role,extra = {}) {
      const identity = ready(), originalText = local(), originalMeta = store().getItem(global.PocketDeviceSync.META);
      if (await sha(originalText) !== reference[role]) throw Error('本机学习数据与本次'+role+'来源不一致，保留实际数据并停止。');
      const localBackup = await global.PocketLearningBackup.create(); await verified(localBackup);
      if (core(localBackup) !== originalText) throw Error('创建安全副本期间本机变化，已停止。');
      const copy = {version:1,kind:ID,uid:identity.uid,role,local:localBackup,remote:remote.snapshot.backup,originalText,originalMeta,
        originalView: global.PocketNavigation?.current() || {page:'home'},
        originalContinuation: continuation() ? [continuation().KEY,continuation().CONTROL].map(key => ({key,content:store().getItem(key)})) : [],...extra};
      const safety = await api.vault.save(copy), confirmed = await api.vault.read(safety);
      if (!same(copy,confirmed)) throw Error('交接安全副本读回失败，未继续。');
      if (local() !== originalText || store().getItem(global.PocketDeviceSync.META) !== originalMeta) throw Error('保全期间本机发生变化，原数据保留。');
      const latest = await api.adapter.head(identity.uid); api.guard(identity.token,identity.uid);
      if (!same(headOf(latest),headOf(remote.head))) throw Error('保全期间云端版本变化，未继续。');
      return {copy,safety};
    }
    async function readCopy(operation) {
      const identity = api.identity();
      if (operation?.version !== 1 || operation.kind !== ID || operation.uid !== identity.uid || !['ipad','phone'].includes(operation.role)) throw Error('一次性交接记录无效或账号不匹配。');
      const copy = await api.vault.read(operation.safety);
      if (copy.kind !== ID || copy.uid !== identity.uid || copy.role !== operation.role || await sha(copy.originalText) !== reference[operation.role]) throw Error('交接来源安全副本不匹配，已停止。');
      await verified(copy.local); await verified(copy.remote);
      if (core(copy.local) !== copy.originalText) throw Error('交接原文副本不一致。');
      if (operation.phoneTaskSafety) {
        const saved = await api.vault.read(operation.phoneTaskSafety);
        if (operation.role !== 'phone' || saved.kind !== ID+'-phone-task' || saved.uid !== identity.uid || !same(saved.source,operation.safety)) throw Error('手机重学安全副本来源不符，已停止。');
        await verified(saved.copy.local);
        if (core(saved.copy.local) !== saved.copy.originalText || !(await acceptedPhoneCopy(copy,saved.copy))) throw Error('手机安全副本存在非本次重学差异，已停止。');
        return saved.copy;
      }
      return copy;
    }
    async function acceptedPhoneCopy(before,after) {
      return await sha(before.originalText) === reference.phone && await sha(after.originalText) === approvedPhoneCompletion || phoneTaskOnly(before,after);
    }
    function phoneTaskOnly(before,after) {
      const previous = JSON.parse(before.local.rawState), actual = JSON.parse(after.local.rawState);
      const pairs = value => JSON.parse(value.originalText);
      if (pairs(before).some(([key,value]) => key !== 'cognivex-pocket-state' && pairs(after).find(entry=>entry[0]===key)?.[1] !== value)) return false;
      if (!global.PocketRelearning || !global.PocketReviewAdmission) return false;
      const expected = JSON.parse(before.local.rawState), batch = actual.relearning;
      if (!batch || !Array.isArray(batch.queue)) return false;
      if (!same(expected.relearning,batch)) {
        if (!Number.isFinite(batch.startedAt) || batch.queue.length !== 1 || typeof batch.id !== 'string' || batch.id === previous.relearning?.id) return false;
        delete expected.relearning;
        global.PocketRelearning.start(expected,batch.queue.map(item=>item.materialId),batch.startedAt);
        const generated = expected.relearning, generatedId = generated.id;
        generated.id=batch.id;
        generated.queue.forEach(item=>{item.taskId=item.taskId.replace(generatedId+':',batch.id+':');});
        const run = global.PocketExecutor.getCurrentGroup(generated.engine).run;
        const actualRun = global.PocketExecutor.getCurrentGroup(batch.engine).run;
        if (!Number.isFinite(actualRun?.startedAt) || actualRun.startedAt < batch.startedAt) return false;
        run.startedAt=actualRun.startedAt;
      }
      const equal = () => JSON.stringify(expected) === JSON.stringify(actual);
      if (equal()) return JSON.stringify(previous) !== JSON.stringify(actual);
      global.PocketReviewAdmission.trackEntry(expected,'selected');
      return equal() && JSON.stringify(previous) !== JSON.stringify(actual);
    }
    async function phoneTaskCopy(remote,operation,copy) {
      if (local() === copy.originalText && store().getItem(global.PocketDeviceSync.META) === copy.originalMeta) return {operation,copy};
      const source = await api.vault.read(operation.safety);
      const expected = local(), originalMeta = store().getItem(global.PocketDeviceSync.META);
      const oldBinding = JSON.parse(source.originalMeta), binding = JSON.parse(originalMeta);
      const bindingFields = ['version','uid','generation','revision','snapshotId','base','approval'];
      const changed = bindingFields.filter(key=>!same(oldBinding?.[key],binding?.[key]));
      if (changed.length) throw Error('手机绑定凭据变化：'+changed.join('、')+'；未覆盖。');
      const localBackup = await global.PocketLearningBackup.create();await verified(localBackup);
      const current = {...copy,local:localBackup,originalText:expected,originalMeta,
        originalView:global.PocketNavigation?.current() || {page:'home'},
        originalContinuation:continuation() ? [continuation().KEY,continuation().CONTROL].map(key=>({key,content:store().getItem(key)})) : []};
      if (core(localBackup) !== expected || !(await acceptedPhoneCopy(source,current))) throw Error('手机数据与本次已授权舍弃的重学状态不一致，未覆盖，请保留当前数据。');
      const record = {...current,version:1,kind:ID+'-phone-task',uid:operation.uid,source:operation.safety,previousSafety:operation.phoneTaskSafety || null,copy:current};
      const phoneTaskSafety = await api.vault.save(record);
      if (!same(await api.vault.read(phoneTaskSafety),record)) throw Error('手机当前完整安全副本读回失败，未继续。');
      const latest = await api.adapter.head(operation.uid);
      ready();
      if (local() !== expected || store().getItem(global.PocketDeviceSync.META) !== originalMeta || !same(read(),operation) || !same(headOf(latest),headOf(remote.head))) throw Error('手机保全期间学习数据或云端版本变化，原数据保留。');
      operation={...operation,phoneTaskSafety};journal(operation);
      return {operation,copy:current};
    }
    async function recover(operation) {
      const copy = await readCopy(operation), targetRecord = await api.vault.read(operation.targetReference);
      if (targetRecord.kind !== ID+'-target' || targetRecord.uid !== operation.uid || targetRecord.role !== operation.role) throw Error('中断目标副本不匹配。');
      const target = targetRecord.target;
      if (!target) throw Error('交接中断记录缺少已验证目标，原数据保留。');
      await verified(target);
      if (await sha(core(target)) !== reference.candidate) throw Error('交接中断目标不符，已停止。');
      const before = backupEntries(copy.local), after = backupEntries(target);
      for (const key of global.PocketDeviceSync.KEYS) {
        const value = store().getItem(key);
        if (value !== before.find(entry=>entry.key===key).content && value !== after.find(entry=>entry.key===key).content) throw Error('中断后出现新的学习修改，已保留，不自动回退。');
      }
      const presentMeta = store().getItem(global.PocketDeviceSync.META), presentText = local();
      const parsedMeta = JSON.parse(presentMeta || 'null');
      if (presentMeta !== copy.originalMeta && !(parsedMeta?.uid === operation.uid && parsedMeta.base === core(target) && parsedMeta.snapshotId === operation.head.snapshotId)) throw Error('中断后绑定记录变化，已停止。');
      const interruptedCopy = await global.PocketLearningBackup.create();
      await api.vault.save({version:1,kind:ID+'-interrupted',local:interruptedCopy,meta:presentMeta,operation});
      recovering = true;
      try {
        const identity = ready();
        await api.exclusive(() => {
          api.guard(identity.token,identity.uid);
          if (!same(read(),operation) || local() !== presentText || store().getItem(global.PocketDeviceSync.META) !== presentMeta) throw Error('回退期间交接状态或学习内容变化，未覆盖。');
          put(before); put(copy.originalContinuation);
          store().setItem(global.PocketDeviceSync.META,copy.originalMeta);
          notify();
          if (local() !== copy.originalText) throw Error('原始学习数据回退读回失败。');
          if (global.PocketSyncMemory) {
            api.applyMemory(JSON.parse(copy.local.rawState),{deferNavigation:true});
            continuation()?.renderLocal(copy.originalView);
            put(before);put(copy.originalContinuation);
          }
          journal({...operation,phase:'verified'});
        });
        const state = global.PocketStorage.loadState();
        if (JSON.stringify(state) !== copy.local.rawState || local() !== copy.originalText) throw Error('恢复后学习状态不一致，保留事务副本。');
        return !global.PocketSyncMemory;
      } catch (error) { if(read()?.safety?.checksum===operation.safety.checksum&&read()?.phase!=='done')journal({...operation,phase:'applying'}); throw error; }
      finally { recovering = false; }
    }
    async function apply(remote,operation,copy) {
      const identity = ready(), expected = local(), expectedMeta = store().getItem(global.PocketDeviceSync.META);
      if (expected !== copy.originalText || expectedMeta !== copy.originalMeta) throw Error('应用前本机学习或绑定记录变化，未覆盖。');
      const incoming = remote.snapshot.backup;
      if (await sha(core(incoming)) !== reference.candidate) throw Error('云端并非已审核候选，未接续。');
      const positions = continuation() ? await continuation().plan(core(incoming),remote,api.readMeta()) : null;
      const isolate = api.exclusive;
      if (!isolate || !global.PocketSyncMemory) throw Error('应用尚未完整启动，请重新打开后继续交接；数据未覆盖。');
      const currentHead = await api.adapter.head(identity.uid);api.guard(identity.token,identity.uid);
      if (!same(headOf(currentHead),headOf(remote.head))) throw Error('应用前云端版本再次变化，已停止。');
      const targetReference = await api.vault.save({version:1,kind:ID+'-target',uid:identity.uid,role:operation.role,target:incoming});
      if (!same((await api.vault.read(targetReference)).target,incoming)) throw Error('目标完整安全副本读回失败。');
      const finalHead = await api.adapter.head(identity.uid);api.guard(identity.token,identity.uid);
      if (!same(headOf(finalHead),headOf(remote.head)) || local() !== expected || store().getItem(global.PocketDeviceSync.META) !== expectedMeta) throw Error('目标保全期间学习数据或云端版本变化，未覆盖。');
      operation = {...operation,phase:'applying',head:headOf(remote.head),targetReference};
      journal(operation);
      recovering = true;
      let written = false;
      try {
        await isolate(() => {
          api.guard(identity.token,identity.uid);
          if (api.hasInput() || local() !== expected || store().getItem(global.PocketDeviceSync.META) !== expectedMeta) throw Error('应用期间本机出现新修改，未覆盖。');
          written = true;put(api.project(incoming));notify();
          api.applyMemory(JSON.parse(incoming.rawState),{deferNavigation:true});
          if (continuation()) continuation().renderIncoming({...positions,conflict:false},remote,identity.uid);
          if (local() !== core(incoming)) throw Error('接续后的学习原文不一致。');
          const next = {...JSON.parse(expectedMeta),base:core(incoming),generation:remote.head.generation,revision:remote.head.revision,snapshotId:remote.head.snapshotId,conflict:false,rescueKey:operation.phoneTaskSafety || operation.safety};
          delete next.conflictReport;
          store().setItem(global.PocketDeviceSync.META,JSON.stringify(next));
          if (store().getItem(global.PocketDeviceSync.META) !== JSON.stringify(next)) throw Error('交接基线读回失败。');
          if (positions?.pending || positions?.stale) continuation().acknowledge({stale:positions.pending?.id || positions.stale},remote.head,remote.head,identity.uid);
          journal({...operation,phase:'done',completedAt:Date.now()});
        });
      } catch (error) {
        if (!written) {journal({...operation,phase:'verified'});throw error;}
        const failedText = local(), failedMeta = store().getItem(global.PocketDeviceSync.META);
        try {
          await isolate(() => {
            api.guard(identity.token,identity.uid);
            if (local() !== failedText || store().getItem(global.PocketDeviceSync.META) !== failedMeta) throw Error('回退前出现新的学习修改或绑定变化，原样保留，不自动覆盖。');
            put(backupEntries(copy.local));put(copy.originalContinuation);store().setItem(global.PocketDeviceSync.META,copy.originalMeta);
            notify();api.applyMemory(JSON.parse(copy.local.rawState),{deferNavigation:true});continuation()?.renderLocal(copy.originalView);
            put(backupEntries(copy.local));put(copy.originalContinuation);
            if (local() !== copy.originalText) throw Error('交接回退读回失败。');
            journal({...operation,phase:'verified'});
          });
        } catch (rollback) { throw Error(error.message+' 回退尚未确认，安全副本和事务均保留：'+rollback.message); }
        throw error;
      } finally { recovering = false; }
      api.publish('本次历史冲突交接完成','完整候选已校验；日常使用保存至云端、从云端接续。');
      return {complete:true,role:operation.role,revision:remote.head.revision};
    }
    async function execute(action,payload = {}) {
      if (!['phone-check','ipad','phone'].includes(action) || payload.confirmed !== true) throw Error('请明确确认本次限定交接操作。');
      let operation = read();
      if (operation?.phase === 'done') throw Error('本机本次交接已经完成，一次性入口已失效，请使用日常存档按钮。');
      if (operation?.phase === 'applying') {
        if (await recover(operation)) return {reloadRequired:true};
        operation = read();
      }
      const identity = ready();
      let remote = await remoteState(identity);
      if (action === 'phone-check') {
        await requireOriginal(remote);
        const {copy,safety} = await snapshot(remote,'phone');
        const proof = {version:1,kind:ID,uid:identity.uid,phoneCore:reference.phone,head:headOf(remote.head)};
        proof.checksum = await sha(JSON.stringify(proof));
        journal({version:1,kind:ID,uid:identity.uid,role:'phone',phase:'phone-checked',safety,head:headOf(remote.head),proof});
        if (local() !== copy.originalText) throw Error('手机核对期间发生变化，凭据作废。');
        return {proof};
      }
      if (action === 'ipad') {
        if (operation && operation.role !== 'ipad') throw Error('本机已有其他角色的交接，不能替换。');
        if (!operation) {
          await requireOriginal(remote);
          const proof = payload.phoneProof, unsigned = proof && {...proof};if(unsigned)delete unsigned.checksum;
          if (!proof || proof.kind !== ID || proof.version !== 1 || proof.uid !== identity.uid || proof.phoneCore !== reference.phone || !same(proof.head,headOf(remote.head)) || await sha(JSON.stringify(unsigned)) !== proof.checksum) throw Error('需要手机本次只读核对凭据，不能用旧备份或虚假凭据代替。');
          if (await sha(payload.candidateText || '') !== reference.file) throw Error('候选文件不是已经验收的原文件，未应用。');
          const candidate = JSON.parse(payload.candidateText);await verified(candidate);
          if (await sha(core(candidate)) !== reference.candidate) throw Error('候选学习数据指纹不符。');
          const values = backupEntries(candidate), position = await continuation().handoffPosition(candidate,remote.head,ID);
          values.find(entry=>entry.key===continuation().SLOT).content=position;
          const upload = await global.PocketLearningBackup.createFromEntries(values);
          const saved = await snapshot(remote,'ipad',{upload,phoneProof:proof});
          operation = {version:1,kind:ID,uid:identity.uid,role:'ipad',phase:'prepared',safety:saved.safety,head:headOf(remote.head)};journal(operation);
        }
        const copy = await readCopy(operation);await verified(copy.upload);
        if (await sha(core(copy.upload)) !== reference.candidate || local() !== copy.originalText || store().getItem(global.PocketDeviceSync.META) !== copy.originalMeta) throw Error('本机已偏离审核来源或上传副本异常，已停止。');
        if (remote.head.revision === reference.revision) {
          await requireOriginal(remote);
          if (!same(headOf(remote.head),operation.head)) throw Error('云端基线与交接日志不一致。');
          journal({...operation,phase:'uploading'});
          const check = () => {api.guard(identity.token,identity.uid);if(api.hasInput() || local() !== copy.originalText || store().getItem(global.PocketDeviceSync.META) !== copy.originalMeta || read()?.safety?.checksum !== operation.safety.checksum)throw Error('上传期间本机或交接记录变化，已停止。');};
          await api.transport.commitSync(copy.upload,remote.head,true,check);
          remote = await remoteState(identity);
        }
        if (remote.head.revision !== reference.revision+1 || !same(remote.snapshot.backup.entries,copy.upload.entries)) throw Error('云端结果未能确认为本次完整上传，保持保护，不重复覆盖。');
        operation={...operation,phase:'verified',head:headOf(remote.head)};journal(operation);
        return apply(remote,operation,copy);
      }
      if (action === 'phone') {
        if (operation?.role !== 'phone') throw Error('手机需要先完成本次只读核对，原记录保留。');
        let copy = await readCopy(operation);
        const envelope = JSON.parse(remote.snapshot.backup.entries.find(entry=>entry.key===continuation().SLOT)?.content || 'null');
        if (remote.head.revision !== reference.revision+1 || await sha(core(remote.snapshot.backup)) !== reference.candidate || envelope?.id !== ID || !same(envelope.parent,{generation:reference.generation,revision:reference.revision,snapshotId:operation.proof.head.snapshotId})) throw Error('云端不是本次已验证交接版本，手机未接续。');
        ({operation,copy}=await phoneTaskCopy(remote,operation,copy));
        return apply(remote,{...operation,phase:'verified',head:headOf(remote.head)},copy);
      }
      throw Error('交接操作无效。');
    }
    return Object.freeze({execute});
  }
  function refresh() {
    const section=global.document?.getElementById('oneoff-conflict-controls');if(!section)return;
    try {section.hidden=global.PocketEnvironment.mode!=='cloud-sync'||read()?.phase==='done';}
    catch(error){section.hidden=global.PocketEnvironment.mode!=='cloud-sync';global.document.getElementById('oneoff-conflict-result').textContent=error.message;}
  }
  global.PocketConflictHandoff = Object.freeze({KEY,reference,create,refresh,
    pending(){const value=read();return !!value&&value.phase!=='done';},
    complete(){return read()?.phase==='done';},
    recoveryReady(){if(read()?.phase==='applying'&&!recovering)throw Error('本次历史冲突交接中断，原副本保留，请在一次性交接入口安全重试。');}
  });
  global.document?.addEventListener?.('DOMContentLoaded',()=>{
    const parent=global.document.getElementById('device-sync-settings');if(!parent)return;
    const section=global.document.createElement('details');section.id='oneoff-conflict-controls';section.className='data-management-section';
    section.innerHTML='<summary>本次历史冲突交接（一次性）</summary><p>仅处理已审核的51份资料候选，不重新合并或初始化。先在手机只读核对并保存凭据，再由iPad确认上传，最后手机确认接续。核对后请暂不继续学习；任何学习数据变化都会停止。</p><button type="button" data-handoff="phone-check">手机①：只读核对并保存凭据</button><label>iPad：已验收候选文件<input type="file" id="oneoff-conflict-file" accept=".json,application/json"></label><label>iPad：手机本次核对凭据<input type="file" id="oneoff-phone-proof" accept=".json,application/json"></label><button type="button" data-handoff="ipad">iPad②：确认交接并完整读回</button><button type="button" data-handoff="phone">手机③：确认接续已核验存档</button><p id="oneoff-conflict-result" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere"></p><button type="button" id="oneoff-conflict-reload" hidden>安全回退已核验，重新打开后继续</button>';
    parent.append(section);let busy=false;
    section.addEventListener('click',async event=>{
      const button=event.target.closest('[data-handoff]');if(!button||busy)return;
      const action=button.dataset.handoff;
      const question=action==='phone-check'?'只读核对手机原文及云端revision 8，并保全完整副本？本步不写云端。':action==='ipad'?'确认仅使用已验收候选解决本次冲突？将再次保全iPad及云端原数据，沿用原周期提交下一版本，完整读回成功后才完成交接。':'确认保全手机完整副本后，接续本次已核验的候选？不会上传手机旧数据。';
      if(!global.confirm(question))return;
      busy=true;section.querySelectorAll('button,input').forEach(node=>{node.disabled=true;});
      const status=global.document.getElementById('oneoff-conflict-result');status.textContent='正在核对并保护数据，请等待…';
      try {
        const payload={confirmed:true};
        if(action==='ipad'&&!read()){
          const candidate=global.document.getElementById('oneoff-conflict-file').files[0],proof=global.document.getElementById('oneoff-phone-proof').files[0];
          if(!candidate||!proof)throw Error('首次iPad交接请选择验收候选和手机核对凭据；失败重试无需重新选择。');
          payload.candidateText=await candidate.text();payload.phoneProof=JSON.parse(await proof.text());
        }
        const settings=global.document.getElementById('pocket-settings');if(settings)settings.open=false;
        const result=await global.PocketDeviceCloud.conflictHandoff(action,payload);
        if(result.proof){
          const url=URL.createObjectURL(new Blob([JSON.stringify(result.proof,null,2)],{type:'application/json'})),anchor=global.document.createElement('a');anchor.href=url;anchor.download='Pocket-phone-handoff-proof.json';global.document.body.append(anchor);anchor.click();anchor.remove();global.setTimeout(()=>URL.revokeObjectURL(url),60000);
          status.textContent='手机核对通过，已发起凭据下载。把Pocket-phone-handoff-proof.json传给iPad，暂不继续学习；iPad完成后回此处点击手机③。';if(settings)settings.open=true;
        }else if(result.reloadRequired){status.textContent='已核验原状态安全回退。请重新打开本页后在这里重试，无需重新上传或选择文件。';global.document.getElementById('oneoff-conflict-reload').hidden=false;if(settings)settings.open=true;}
        else {status.textContent='本次交接完成，revision '+result.revision+' 已完整核验。请使用日常存档按钮。';global.alert(status.textContent);}
      }catch(error){status.textContent='已停止：'+error.message+' 原数据和安全副本保留，不要清除保护记录。';const settings=global.document.getElementById('pocket-settings');if(settings)settings.open=true;}
      finally{busy=false;section.querySelectorAll('button,input').forEach(node=>{node.disabled=false;});refresh();}
    });
    global.document.getElementById('oneoff-conflict-reload').addEventListener('click',()=>global.location.reload());refresh();
  },{once:true});
})(globalThis);

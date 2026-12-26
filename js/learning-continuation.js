/* pocket-build */
globalThis.PocketBuild?.register("js/learning-continuation.js", "2026.12.06-archive-diag.1-38f9ef164d28", "18ad972b2472e8227c241cc5f3f4fce586c1251059f40555f4611b5c4c9ff1ae");
(function (global) {
  'use strict';
  const store = global.PocketEnvironment.requireStorage();
  const KEY = 'pocket-learning-continuation-v1', CONTROL = 'pocket-learning-continuation-control-v1';
  const SLOT = 'pocket-last-view-v1', KIND = 'pocket-learning-continuation';
  const read = key => { try { return JSON.parse(store.getItem(key) || 'null'); } catch (_) { return null; } };
  const fields = ['page', 'view', 'model', 'level', 'stage', 'method', 'outputPage', 'learningMode', 'videoId', 'subject', 'focusGroup', 'questionList'];
  let engaged = false, eligible = true, blurred = false, applying = false, captureEpoch = 0, captureError = '', capturing = null;
  let lastInteraction = null;
  const coreText = backup => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key, backup.entries.find(entry => entry.key === key)?.content ?? null]));
  const localText = () => JSON.stringify(global.PocketDeviceSync.KEYS.map(key => [key, store.getItem(key)]));
  const sameHead = (left, right) => !!left && !!right && ['generation', 'revision', 'snapshotId'].every(key => left[key] === right[key]);
  const headOf = meta => ({ generation: meta.generation, revision: meta.revision, snapshotId: meta.snapshotId });
  function sessionAnchor(state) {
    if (!state || !Array.isArray(state.materials)) return null;
    const session = state.activeSessionType === 'material-review' ? state.materialReviewSession : state.currentSession;
    const material = state.materials?.find(item => item.id === session?.materialId);
    if (!session || session.draft || !material) return null;
    if (!['output','groupComplete','materialComplete','materialCompletePending','queueComplete'].includes(session.currentStep)) return null;
    let scoped;
    try { scoped = global.PocketGrouping?.reviewMaterial ? global.PocketGrouping.reviewMaterial(material, state.activeSessionType === 'material-review' ? session.reviewLayoutId : null) : material; }
    catch (_) { return null; }
    const group = scoped.groups?.[session.currentGroupIndex];
    const run = group?.runs?.[session.currentRunIndex];
    if (['output','groupComplete'].includes(session.currentStep) && (!group || !run)) return null;
    return { type: state.activeSessionType || 'learning', materialId: material.id, step: session.currentStep,
      group: session.currentGroupIndex ?? null, run: session.currentRunIndex ?? null, groupId: group?.id ?? null, runId: run?.id ?? null, mode: session.mode ?? null };
  }
  function resolve(input, state) {
    if (!input || typeof input !== 'object' || !state || !Array.isArray(state.materials)) return null;
    if (input.sourceContext || input.draftPage || input.underlying?.sourceContext || input.underlying?.draftPage) return null;
    const view = Object.fromEntries(fields.filter(key => ['string', 'number', 'boolean'].includes(typeof input[key])).map(key => [key, input[key]]));
    let anchor;
    if (view.page === 'video-learning') {
      if (!Object.hasOwn(global.PocketVideoLearning?.modes || {}, view.view)) return null;
      const progress = global.PocketVideoLearning.progress(state);
      anchor = { kind: 'video-guidance', mode: view.view, position: progress[view.view], question: progress.currentQuestion };
      if (view.videoId) return null;
      const parent = ['relearning', 'daily-review', 'focus-review'].includes(input.underlying?.page) ? resolve(input.underlying, state) : null;
      if (['relearning', 'daily-review', 'focus-review'].includes(input.underlying?.page) && !parent) return null;
      const underlying = parent?.anchor || sessionAnchor(state);
      if (underlying) view.underlying = parent?.view || { page: 'learning' };
      anchor.task = underlying;
    } else if (view.page === 'relearning') {
      if (!state.relearning) return null;
      const checkpoint = global.PocketRelearning.checkpoint(state);
      if (!checkpoint && state.relearning.phase !== 'complete') return null;
      anchor = { kind: 'relearning', id: state.relearning.id, phase: state.relearning.phase, checkpoint };
    } else if (view.page === 'daily-review') {
      const round = state.dailyReverseReview?.round;
      if (!round || !Array.isArray(round.ids) || round.ids.some(id => !state.materials.some(material => material.id === id))) return null;
      if (global.PocketDailyReverse && (!global.PocketDailyReverse.validRound(round) || round.day !== global.PocketDailyReverse.day())) return null;
      anchor = { kind: 'daily', id: round.id, index: round.index, taskIndex: round.taskIndex ?? null, session: round.session ?? null };
    } else if (view.page === 'focus-review') {
      const active = global.PocketFocusReview?.active(state);
      if (!active || view.focusGroup !== active.group.id) return null;
      const question = global.PocketFocusReview.root(state).questions.find(item => item.id === active.question?.id);
      if (question?.status !== 'active' || !global.PocketFocusReview.locate(state, active.question)) return null;
      anchor = { kind: 'focus', group: active.group.id, run: active.run.id, session: active.session };
    } else if (view.page === 'training' && view.view === 'model') {
      anchor = { kind: 'training-model' };
    } else if (['learning', 'output-sop', 'practice', 'summary-cards', 'independent-practice'].includes(view.page)) {
      const base = input.underlying;
      if (base?.page === 'relearning' || base?.page === 'daily-review' || base?.page === 'focus-review') {
        const parent = resolve(base, state);
        if (!parent) return null;
        view.underlying = parent.view; anchor = parent.anchor;
      } else {
        anchor = sessionAnchor(state);
        if (!anchor) return null;
        if (view.page !== 'learning') view.underlying = { page: 'learning' };
      }
      if (view.page === 'output-sop' && !['teaching', 'problems', 'knowledge'].includes(view.model)) return null;
      if (view.page === 'practice' && !['check','ready','notReady'].includes(view.view)) return null;
      if (view.page === 'output-sop' && input.operational) {
        const operational = global.PocketOutputSOP?.validateOperational(view.model, input.operational);
        if (!operational || !['operational','situations'].includes(view.level)) return null;
        view.operational = operational;
      }
    } else return null;
    return { view, anchor };
  }
  function validView(input, state) {
    try { return resolve(input, state); } catch (_) { return null; }
  }
  function localScene(input, state) {
    if (!input || input.sourceContext || input.draftPage || input.underlying?.sourceContext || input.underlying?.draftPage) return null;
    if (input.outputPage !== undefined && !['','video','questions'].includes(input.outputPage)) return null;
    if (input.page === 'learned-content') return {view:{page:'learned-content'},anchor:{kind:'learned-content'}};
    if (input.learningMode !== undefined && !['bottomUp','topDown'].includes(input.learningMode)) return null;
    const position = validView(input, state);
    if (!position) return null;
    if (position.view.page === 'training') return null;
    const anchor = JSON.parse(JSON.stringify(position.anchor));
    if (anchor.kind === 'video-guidance' && (!input.underlying || input.underlying.page === 'home')) {
      delete anchor.task; delete position.view.underlying;
    }
    const session = anchor.kind === 'relearning' ? global.PocketRelearning.current(state) : null;
    if (session) anchor.current = {groupId:session.group?.id ?? null,start:session.group?.start,end:session.group?.end,
      startedAt:session.run?.startedAt ?? null,completedAt:session.run?.completedAt ?? null};
    if (anchor.materialId) {
      const material = state.materials.find(item => item.id === anchor.materialId);
      const active = state.activeSessionType === 'material-review' ? state.materialReviewSession : state.currentSession;
      const scoped = global.PocketGrouping.reviewMaterial(material, active?.reviewLayoutId || null);
      const group = scoped.groups[anchor.group], run = group?.runs?.[anchor.run];
      anchor.current = {status:material.status,layout:active?.reviewLayoutId ?? null,start:group?.start,end:group?.end,
        startedAt:run?.startedAt ?? null,completedAt:run?.completedAt ?? null,outputCompleted:run?.outputCompleted ?? null};
    }
    return {view:position.view,anchor};
  }
  function canReceive() {
    return !engaged && !global.document?.hidden && !global.document?.querySelector?.('dialog[open], #pocket-settings[open]');
  }
  // Continuation envelopes use validView's canonical wire format. localScene's
  // additional evidence is reconstructed only after the full core snapshot hash
  // proves that the current groups/runs are the ones bound to the record.
  async function validateLocalRecord(record, state, pending = true) {
    const raw = localText(), metaRaw = store.getItem(global.PocketDeviceSync.META), meta = read(global.PocketDeviceSync.META);
    const uid = global.PocketDeviceCloud?.identity?.()?.uid || meta?.uid;
    if (!record || !uid || record.uid !== uid || meta?.uid !== uid || meta.conflict ||
        (pending ? record.version !== 1 : record.version !== undefined && record.version !== 1) ||
        typeof record.id !== 'string' || !record.id || record.id.length > 80 ||
        JSON.stringify(JSON.parse(store.getItem('cognivex-pocket-state') || 'null')) !== JSON.stringify(state)) return null;
    const canonical = validView(record.position?.view, state);
    const scene = localScene(record.position?.view, state);
    if (!canonical || !scene) return null;
    // Accept only either complete known representation, never a partial merge.
    const serialized = JSON.stringify(record.position);
    if (serialized !== JSON.stringify(canonical) && serialized !== JSON.stringify(scene)) return null;
    if (record.coreHash !== await global.PocketCloudBackup.sha(raw) || localText() !== raw ||
        store.getItem(global.PocketDeviceSync.META) !== metaRaw ||
        (global.PocketDeviceCloud?.identity?.()?.uid || meta.uid) !== uid) return null;
    return scene;
  }
  async function capturePosition(options = {}) {
    if (applying || global.PocketEnvironment.mode !== 'cloud-sync') return;
    const meta = read(global.PocketDeviceSync.META);
    if (!meta || meta.conflict || global.PocketDeviceCloud?.identity?.()?.uid !== meta.uid) return;
    if (global.PocketDeviceSyncUI?.hasUnsubmitted?.() || (!options.savedInput && global.PocketDeviceSyncUI?.hasInput())) return;
    const token = ++captureEpoch, original = localText();
    const current = global.PocketNavigation?.current();
    if (current?.sourceContext) return;
    const view = current?.page === 'output-sop' && ['operational','situations'].includes(current.level)
      ? { ...current, operational: global.PocketOutputSOP?.exportOperational(current.model) } : current;
    const learningState = JSON.parse(store.getItem('cognivex-pocket-state') || 'null');
    let position = validView(view, learningState);
    if (!position) {
      const previous = read(KEY) || read(CONTROL);
      const validated = previous?.uid === meta.uid && validView(previous.position?.view, learningState);
      if (validated && JSON.stringify(validated) === JSON.stringify(previous.position)) position = validated;
    }
    if (!position) return;
    const coreHash = await global.PocketCloudBackup.sha(original);
    const latest = read(global.PocketDeviceSync.META);
    if (token !== captureEpoch || localText() !== original || applying || global.PocketEnvironment.mode !== 'cloud-sync' ||
        latest?.uid !== meta.uid || latest.conflict || global.PocketDeviceCloud?.identity?.()?.uid !== meta.uid) return;
    const previous = read(KEY), known = read(CONTROL);
    const equal = value => value?.uid === meta.uid && value.coreHash === coreHash && JSON.stringify(value.position) === JSON.stringify(position);
    if (equal(previous) || (!previous && equal(known))) { captureError = ''; return; }
    global.PocketCloudSession?.assertWrite(KEY);
    global.PocketCloudSignal.ensureReady();
    if (view?.operational) global.PocketNavigation.remember(view);
    const serialized = JSON.stringify({ version: 1, uid: meta.uid, id: global.crypto.randomUUID(), base: headOf(latest), coreHash, position });
    store.setItem(KEY, serialized);
    if (store.getItem(KEY) !== serialized) throw Error('学习位置本机读回失败，原学习数据未修改。');
    captureError = '';
    global.PocketDeviceCloud?.requestSync?.(250);
  }
  function capture(options) {
    const pending = capturePosition(options); capturing = pending;
    pending.finally(() => { if (capturing === pending) capturing = null; }).catch(() => {});
    return pending;
  }
  async function plan(local, remote, meta) {
    if (capturing) await capturing;
    if (captureError) throw Error(captureError);
    const cloudText = coreText(remote.snapshot.backup), cloudHash = await global.PocketCloudBackup.sha(cloudText);
    let envelope = null, invalid = false;
    try {
      const content = remote.snapshot.backup.entries.find(entry => entry.key === SLOT)?.content;
      const value = content && content.length <= 32000 ? JSON.parse(content) : null;
      if (value?.kind === KIND) {
        const position = validView(value.position?.view, JSON.parse(remote.snapshot.backup.rawState));
        if (value.version !== 1 || typeof value.id !== 'string' || !value.id || value.id.length > 80 || value.coreHash !== cloudHash ||
            value.parent?.generation !== remote.head.generation || !Number.isSafeInteger(value.parent?.revision) || value.parent.revision < 1 || value.parent.revision >= remote.head.revision ||
            typeof value.parent.snapshotId !== 'string' || !value.parent.snapshotId || value.parent.snapshotId.length > 128 ||
            !position || JSON.stringify(position) !== JSON.stringify(value.position)) invalid = true;
        else envelope = value;
      }
    } catch (_) { invalid = true; }
    const candidate = read(KEY);
    if (candidate?.uid === meta.uid && (candidate.version !== 1 || typeof candidate.id !== 'string' || !candidate.id || candidate.id.length > 80)) throw Error('本机学习位置队列格式异常，原记录及学习数据保留，未覆盖云端位置。');
    const hash = local === cloudText ? cloudHash : await global.PocketCloudBackup.sha(local);
    const position = candidate && validView(candidate.position?.view, JSON.parse(JSON.parse(local)[0][1]));
    const pending = candidate?.version === 1 && candidate.uid === meta.uid && candidate.coreHash === hash && position && JSON.stringify(position) === JSON.stringify(candidate.position) ? candidate : null;
    const alreadyPublished = !!pending && (envelope?.id === pending.id || envelope?.coreHash === pending.coreHash && JSON.stringify(envelope.position) === JSON.stringify(pending.position));
    const conflict = !!pending && !alreadyPublished && (!sameHead(pending.base, remote.head) || !sameHead(meta, remote.head));
    const outgoing = pending && !alreadyPublished && !conflict ? JSON.stringify({ kind: KIND, version: 1, id: pending.id, coreHash: hash, parent: headOf(remote.head), position: pending.position }) : null;
    return { pending, stale: candidate && !pending ? candidate.id : null, envelope, invalid, dirty: !!outgoing, conflict, outgoing, alreadyPublished };
  }
  function acknowledge(result, previous, head, uid) {
    const pending = read(KEY);
    if (pending?.uid === uid && (pending.id === result.pending?.id || pending.id === result.stale)) store.removeItem(KEY);
    else if (pending?.uid === uid && sameHead(pending.base, previous)) store.setItem(KEY, JSON.stringify({ ...pending, base: headOf(head) }));
    if (result.pending) store.setItem(CONTROL, JSON.stringify({ ...result.pending, head: headOf(head) }));
  }
  function accept(result, remote, uid) {
    if (result.alreadyPublished || result.stale) acknowledge(result, remote.head, remote.head, uid);
    const known = read(CONTROL);
    if (applying || (!eligible && (!result.envelope || known?.id === result.envelope.id)) || !canReceive() || global.PocketDeviceSyncUI?.hasInput()) return false;
    if (!result.envelope && !result.invalid) return false;
    const state = JSON.parse(store.getItem('cognivex-pocket-state'));
    const current = result.envelope && validView(result.envelope.position.view, state);
    const view = current && JSON.stringify(current) === JSON.stringify(result.envelope.position) ? current.view : { page: sessionAnchor(state) ? 'learning' : 'home' };
    applying = true;
    try {
      global.PocketNavigation.resumeLearning(view);
      if (result.envelope) store.setItem(CONTROL, JSON.stringify({ uid, coreHash: result.envelope.coreHash, position: result.envelope.position, id: result.envelope.id, head: headOf(remote.head) }));
      eligible = false;
      return true;
    } finally { applying = false; }
  }
  function foreground() { engaged = false; eligible = true; global.PocketDeviceCloud?.requestSync?.(); }
  function failed(error) { if (error.code === 'CLOUD_SESSION_LOCKED') return; captureError = '学习位置保存失败，学习数据仍保留在本机：' + error.message; global.PocketDeviceCloud?.requestSync?.(); }
  function renderLocal(view = global.PocketNavigation.current()) {
    const state = JSON.parse(store.getItem('cognivex-pocket-state'));
    const position = validView(view, state);
    const previous = applying; applying = true;
    try { global.PocketNavigation.resumeLearning(position?.view || {page:'home'}); }
    finally { applying = previous; }
  }
  for (const name of ['click', 'input', 'change', 'keydown']) global.document?.addEventListener?.(name, event => {
    if (!event.isTrusted || applying || global.PocketEnvironment.mode !== 'cloud-sync') return;
    if (global.PocketStudyGuides?.isReadOnlyInteraction(event)) return;
    if (global.PocketReviewUI?.isPaperGuideInteraction(event)) return;
    if (global.PocketVideoLearningUI?.isReflectionReadOnlyInteraction(event)) return;
    if (global.PocketVideoLearningUI?.isExplorationReadOnlyInteraction(event)) return;
    if (event.target?.closest?.('#cloud-session-dialog, #controlled-cloud-confirm, #pocket-exit-button, .review-question-template, .basic-review-fold-toggle, .question-failure-toggle, .question-reflection-toggle, #video-learning-system .question-inner-toggle, #video-learning-system .question-advanced > summary, .relearning-selection-dialog')) return;
    if (event.target?.closest?.('#cloud-archive-actions')?.id === 'cloud-archive-actions') return;
    engaged = true;
    lastInteraction = {event:name,tag:event.target?.tagName || null,id:event.target?.id || null};
    const target = event.target;
    if (target?.closest?.('#pocket-settings, #firebase-account')) return;
    const savedInput = ['input','change'].includes(name), before = savedInput ? localText() : null;
    global.setTimeout(() => {
      if (savedInput && before === localText()) return;
      if (savedInput) global.setTimeout(() => capture({savedInput:true}).catch(failed), 0);
      else capture().catch(failed);
    }, 0);
  }, true);
  global.addEventListener?.('pageshow', foreground);
  global.addEventListener?.('blur', () => { blurred = true; });
  global.addEventListener?.('focus', () => { if (blurred) { blurred = false; foreground(); } });
  global.document?.addEventListener?.('visibilitychange', () => { if (!global.document.hidden) foreground(); });
  global.addEventListener?.('online', () => { if (!engaged) eligible = true; global.PocketDeviceCloud?.requestSync?.(); });
  global.PocketLearningContinuation = Object.freeze({ SLOT, KEY, CONTROL, plan, acknowledge, accept, canReceive, capture, foreground, renderLocal, localScene, validateLocalRecord,
    receiveDiagnostics() { return {engaged,hidden:!!global.document?.hidden,
      openWindows:[...(global.document?.querySelectorAll?.('dialog[open], #pocket-settings[open]') || [])].map(node=>({tag:node.tagName,id:node.id || null})),
      lastInteraction,capturing:!!capturing}; },
    async handoffPosition(backup,parent,id) {
      const state=JSON.parse(backup.rawState),position=validView({page:'relearning'},state);
      if (!position || !global.PocketRelearning.checkpoint(state)) throw Error('候选的iPad学习位置无效，未交接。');
      return JSON.stringify({kind:KIND,version:1,id,coreHash:await global.PocketCloudBackup.sha(coreText(backup)),parent:headOf(parent),position});
    },
    async manual(work) { engaged = false; eligible = true; if (capturing) await capturing; return work(); },
    ready: () => capturing || Promise.resolve(),
    async archivePending(uid) {
      if (capturing) await capturing;
      const candidate=read(KEY),known=read(CONTROL);
      if (candidate?.uid!==uid || candidate.version!==1) return false;
      const raw=localText(),position=validView(candidate.position?.view,JSON.parse(store.getItem('cognivex-pocket-state') || 'null'));
      if (!position || JSON.stringify(position)!==JSON.stringify(candidate.position) || candidate.coreHash!==await global.PocketCloudBackup.sha(raw)) return false;
      if (localText()!==raw) return true;
      return !(known?.uid===uid && known.coreHash===candidate.coreHash && JSON.stringify(known.position)===JSON.stringify(candidate.position));
    },
    hasPending(uid) { if (read(KEY)?.uid !== uid) return false; const meta = read(global.PocketDeviceSync.META); return meta?.uid === uid && meta.conflict !== true; },
    renderIncoming(result, remote, uid) { if (!accept(result, remote, uid)) renderLocal(); },
    suspend(work) { const previous = applying; applying = true; try { return work(); } finally { applying = previous; } } });
})(globalThis);

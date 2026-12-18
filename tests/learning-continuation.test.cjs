'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { local, remote, initial } = require('./helpers/pocket-cloud-fixture.cjs');
(async () => {
  const state = initial(); state.currentSession = { materialId: 'A', currentStep: 'output', currentGroupIndex: 0, currentRunIndex: 0, mode: 'review' };
  state.relearning = { version: 3, id: 'settled-batch', phase: 'complete', completedAt: 2 };
  state.dailyReverseReview = { round: { id: 'round', ids: ['A'], index: 0, taskIndex: 0 } };
  const device = local(remote(), state); device.engine.dispose();
  const context = device.context, store = device.store, events = new Map(); let input = false, current, resumed = null, requests = 0;
  context.document = { hidden: false, querySelector: () => null, addEventListener: (name, handler) => events.set(name, handler) };
  context.addEventListener = (name, handler) => events.set('window:' + name, handler);
  context.PocketDeviceCloud = { identity: () => ({ uid: 'A' }), requestSync: () => requests++ };
  context.PocketDeviceSyncUI = { hasInput: () => input };
  context.PocketNavigation = { register() {}, current: () => current, resumeLearning: view => { resumed = view; } };
  for (const name of ['video-learning', 'relearning', 'learning-continuation']) vm.runInContext(fs.readFileSync('js/' + name + '.js', 'utf8'), context);
  const module = context.PocketLearningContinuation, head = { uid: 'A', generation: 'generation', revision: 4, snapshotId: 'snapshot-4' };
  const meta = { uid: 'A', ...head }; store.set(context.PocketDeviceSync.META, JSON.stringify(meta));
  const original = store.get('cognivex-pocket-state');
  const text = () => JSON.stringify(context.PocketDeviceSync.KEYS.map(key => [key, store.get(key) ?? null]));
  async function cloud(position, newHead = { ...head, revision: 5, snapshotId: 'snapshot-5' }) {
    const source = await context.PocketLearningBackup.create();
    const backup = await context.PocketLearningBackup.createFromEntries(source.entries.map(entry => ({ key: entry.key, content: entry.key === module.SLOT ? position : entry.content })));
    return { head: newHead, snapshot: { backup } };
  }
  current = { page: 'learning', context: { ignored: true }, scrollY: 999, openDetails: ['pocket-settings'] };
  await module.capture();
  const first = JSON.parse(store.get(module.KEY)); assert.ok(first.id);
  assert.equal(first.position.anchor.materialId, 'A'); assert.equal(first.position.anchor.groupId, 'a1');
  assert.equal(first.position.view.scrollY, undefined); assert.equal(first.position.view.context, undefined);
  let inspected = await module.plan(text(), await cloud(null, head), meta);
  assert.equal(inspected.dirty, true); assert.equal(inspected.conflict, false);
  let published = await cloud(inspected.outgoing);
  let received = await module.plan(text(), published, meta);
  assert.equal(received.alreadyPublished, true); assert.equal(received.conflict, false);
  module.acknowledge(inspected, head, published.head, 'A');
  assert.equal(store.has(module.KEY), false);
  module.accept(received, published, 'A'); assert.equal(resumed.page, 'learning'); resumed = null;
  module.accept(received, published, 'A'); assert.equal(resumed, null, 'same head cannot repeatedly jump');
  await module.capture(); assert.equal(store.has(module.KEY), false, 'restored or unchanged position cannot echo');
  for (const view of [{page:'home'}, {page:'training',view:'overview'}, {page:'new-material-locked'}, {page:'storage-cleanup-guide'}, {page:'video-learning',view:'invalid'}]) {
    current = view; await module.capture(); assert.equal(store.has(module.KEY), false);
  }
  for (const view of [{page:'video-learning',view:'question',learningMode:'bottomUp'}, {page:'relearning',outputPage:'questions'}, {page:'daily-review'}, {page:'training',view:'model'}, {page:'summary-cards',underlying:{page:'relearning'}}]) {
    current = view; await module.capture(); const pending = JSON.parse(store.get(module.KEY)); assert.ok(pending);
    inspected = await module.plan(text(), await cloud(null, head), meta); assert.equal(inspected.dirty, true);
    published = await cloud(inspected.outgoing); received = await module.plan(text(), published, meta);
    module.foreground(); resumed = null; module.accept(received, published, 'A'); assert.equal(resumed.page, view.page);
    store.delete(module.KEY);
  }
  current = {page:'video-learning',view:'question'}; await module.capture();
  const pending = store.get(module.KEY), newer = {...head,revision:9,snapshotId:'snapshot-9'};
  const conflict = await module.plan(text(), await cloud(null, newer), meta); assert.equal(conflict.conflict, true);
  assert.equal(store.get(module.KEY), pending, 'concurrent position must stay preserved');
  const inFlight = await module.plan(text(), await cloud(null, head), meta);
  const next = JSON.parse(pending); next.id = 'new-local-position-during-upload'; store.set(module.KEY, JSON.stringify(next));
  module.acknowledge(inFlight, head, newer, 'A');
  assert.equal(JSON.parse(store.get(module.KEY)).id, next.id); assert.equal(JSON.parse(store.get(module.KEY)).base.revision, 9);
  store.delete(module.KEY);
  const invalid = JSON.parse(inFlight.outgoing); invalid.coreHash = '0'.repeat(64);
  const badRemote = await cloud(JSON.stringify(invalid)); const badPlan = await module.plan(text(), badRemote, meta);
  assert.equal(badPlan.invalid, true); module.foreground(); resumed = null; module.accept(badPlan, badRemote, 'A'); assert.equal(resumed.page, 'learning');
  const legacy = await module.plan(text(), await cloud('{"page":"home","openDetails":["settings"]}'), meta);
  assert.equal(legacy.envelope, null); assert.equal(legacy.dirty, false);
  module.foreground(); input = true; resumed = null; module.accept(received, published, 'A'); assert.equal(resumed, null); input = false;
  events.get('click')({type:'click',isTrusted:true,target:{tagName:'A',closest:selector=>selector.includes('.review-question-template')?{className:'review-question-template'}:null}});
  assert.equal(module.canReceive(), true, 'known readonly template browsing does not engage learning');
  events.get('click')({type:'click',isTrusted:true,target:{tagName:'BUTTON',id:'actual-learning-action',closest:()=>null}});
  assert.equal(module.canReceive(), false, 'actual activity blocks remote replacement');
  module.foreground(); assert.equal(module.canReceive(), true);
  const missing = JSON.parse(inFlight.outgoing); missing.position.view.videoId = 'missing-video';
  assert.equal((await module.plan(text(), await cloud(JSON.stringify(missing)), meta)).invalid, true);
  assert.equal(store.get('cognivex-pocket-state'), original); assert.ok(requests > 0);
  console.log('PASS continuation whitelist, exact core hash/version binding, task/group/run anchors, video/relearning/daily/model/OUTPUT parent, invalid/legacy fallback, input/activity protection, no echo, revision-only conflict, in-flight rebase, no core/history mutation');
})().catch(error => { console.error(error); process.exitCode = 1; });

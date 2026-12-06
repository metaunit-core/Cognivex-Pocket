/* pocket-build */
globalThis.PocketBuild?.register("js/archive-diagnostics.js", "2026.12.06-archive-diag.1-5d887774065a", "d836bd3fa18159c05d52997d13a6d1eef915af987946e2487ac3c70161f42552");
(function (global) {
  'use strict';
  const names = { resources: '运行资源', entry: '受控恢复入口', local: '本机数据摘要', cloud: '云端版本与快照', binding: '账号、绑定及 generation', page: '输入及页面保护', safety: '安全副本及读回', restore: '恢复、完整性及绑定', result: '执行结果' };
  let current = null;
  const listeners = new Set();
  const view = () => current && JSON.parse(JSON.stringify({ ...current, build: global.PocketBuild?.view() || { state: 'unavailable' } }));
  const emit = () => { const result = view(); for (const listener of listeners) listener(result); };
  function start(action) {
    current = { action, phase: '开始', abnormal: false, failedStep: null, steps: Object.fromEntries(Object.keys(names).map(key => [key, { name: names[key], status: '未执行', detail: '' }])) };
    emit();
  }
  function step(key, status, detail = '') {
    if (!current) start('受控恢复');
    if (!Object.hasOwn(names, key)) return;
    current.phase = names[key]; current.steps[key] = { name: names[key], status, detail };
    if (status === '失败') { current.abnormal = true; current.failedStep = key; }
    emit();
  }
  function fail() {
    if (!current) start('存档');
    current.abnormal = true;
    const active = Object.keys(names).find(key => current.steps[key].status === '核验中');
    if (active) step(active, '失败', current.steps[active].detail || '本步骤未完成；未标记为成功。');
    else emit();
  }
  function finish() { if (current) { current.abnormal = false; current.failedStep = null; current.phase = '完成'; emit(); } }
  global.PocketArchiveDiagnostics = Object.freeze({ start, step, fail, finish, view, subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); } });
})(globalThis);

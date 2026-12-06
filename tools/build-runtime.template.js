(function (global) {
  'use strict';
  const config = __POCKET_BUILD_CONFIG__;
  const actual = new Map();
  let loaded = false;
  function view() {
    const html = global.document?.querySelector('meta[name="pocket-build"]')?.content || null;
    const css = global.document?.documentElement && global.getComputedStyle(global.document.documentElement).getPropertyValue('--pocket-running-build').trim().replace(/^"|"$/g, '');
    const missing = Object.keys(config.scripts).filter(file => !actual.has(file));
    const mismatched = [...actual].filter(([file, stamp]) => stamp.id !== config.id || stamp.hash !== config.scripts[file]).map(([file, stamp]) => ({ file, build: stamp.id }));
    const state = html !== config.id || mismatched.length || css && css !== config.id || loaded && (missing.length || !css) ? 'mismatch' : missing.length || !css ? 'pending' : 'verified';
    return { loaderBuild: config.id, htmlBuild: html, actualBuilds: [...new Set([...actual.values()].map(value => value.id))], cssBuild: css || null, state, missing, mismatched, registered: actual.size, expected: Object.keys(config.scripts).length };
  }
  function render() {
    const node = global.document?.getElementById('pocket-build-version');
    if (!node) return;
    const result = view();
    node.textContent = '运行构建：' + result.loaderBuild + (result.state === 'verified' ? ' · 资源已核验' : result.state === 'pending' ? ' · 资源核验中' : ' · 资源版本不一致，请重新载入') + (result.actualBuilds.some(id => id !== result.loaderBuild) ? '；实际脚本：' + result.actualBuilds.join('、') : '');
    node.dataset.buildState = result.state;
  }
  global.PocketBuild = Object.freeze({
    register(file, id, hash) { actual.set(file, { id, hash }); render(); },
    view,
    ensureCurrent() { const result = view(); if (result.state !== 'verified') throw Error('运行资源版本尚未核验一致，请普通重新载入页面；不要清除网站数据。'); }
  });
  global.document?.addEventListener('DOMContentLoaded', render);
  global.addEventListener('load', () => { loaded = true; render(); });
})(globalThis);

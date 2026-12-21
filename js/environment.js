/* pocket-build */
globalThis.PocketBuild?.register("js/environment.js", "2026.12.06-archive-diag.1-0b63b0b745ac", "e7e01ebd94f50ce8923e1802fe90a21f8faf2b00aae653d4584d4441b8f59489");
(function (global) {
  'use strict';
  const BLOCKED = '安全阻断：环境初始化失败，已停止学习存储与 Firebase。请检查页面文件后重新加载。';
  function show(message) {
    const banner = global.document?.getElementById('environment-banner');
    if (banner) { banner.textContent = message; banner.hidden = !message; }
  }
  let environment, initialized = false;
  try {
    const url = new URL(global.location.href);
    if (!['http:', 'https:', 'file:'].includes(url.protocol)) throw Error('无法识别的页面地址');
    const path = decodeURIComponent(url.pathname);
    const unambiguous = !/%(?:2f|5c|25)/i.test(url.pathname) && !path.includes('\\');
    const official = url.origin === 'https://metaunit-core.github.io' && !url.username && !url.password && unambiguous &&
      (path === '/Cognivex-Pocket' || path.startsWith('/Cognivex-Pocket/'));
    const isTest = !official;
    const prefix = isTest ? 'pocket-development-v1:' : '';
    const native = global.localStorage;
    if (!native || !['getItem', 'setItem', 'removeItem'].every(key => typeof native[key] === 'function')) throw Error('本机存储不可用');
    function ready() {
      if (!initialized || global.PocketEnvironment !== environment || !Object.isFrozen(environment)) throw Error(BLOCKED);
    }
    function learningWrite(key) {
      if (!['cognivex-pocket-state','pocket-training-sop-model-v1','pocket-listening-start-v1'].includes(String(key)) || mode() !== 'cloud-sync') return;
      if (!global.PocketCloudSession) throw Error('云端学习版本门禁尚未加载，禁止写入；本机数据保留。');
      global.PocketCloudSession.assertWrite(String(key));
    }
    const keys = () => Array.from({ length: native.length }, (_, i) => native.key(i)).filter(key => key?.startsWith(prefix));
    const storage = isTest ? Object.freeze({
      get length() { ready(); return keys().length; },
      key(index) { ready(); return keys()[index]?.slice(prefix.length) ?? null; },
      getItem(key) { ready(); return native.getItem(prefix + String(key)); },
      setItem(key, value) { ready(); native.setItem(prefix + String(key), String(value)); },
      removeItem(key) { ready(); native.removeItem(prefix + String(key)); },
      clear() { ready(); keys().forEach(key => native.removeItem(key)); }
    }) : Object.freeze({
      get length() { ready(); return native.length; },
      key(index) { ready(); return native.key(index); },
      getItem(key) { ready(); return native.getItem(key); },
      setItem(key, value) {
        ready();
        const changed = native.getItem(String(key)) !== String(value);
        if (changed) learningWrite(key);
        native.setItem(String(key), String(value));
        if (changed) global.PocketDeviceStatus?.changed(String(key));
      },
      removeItem(key) {
        ready();
        const changed = native.getItem(String(key)) !== null;
        if (changed) learningWrite(key);
        native.removeItem(String(key));
        if (changed) global.PocketDeviceStatus?.changed(String(key));
      },
      clear() { throw Error('禁止批量清除正式学习存储。'); }
    });
    const modeKey = prefix + 'pocket-device-mode-v1';
    const mode = () => {
      if (!official) return 'local-only';
      try { const value = JSON.parse(native.getItem(modeKey)); return value?.version === 1 && value.authorized === true && value.mode === 'cloud-sync' ? 'cloud-sync' : 'local-only'; }
      catch (_) { return 'local-only'; }
    };
    environment = Object.freeze({ version: 1, isTest, get firebaseAllowed() { ready(); return official && mode() === 'cloud-sync'; }, prefix,
      get mode() { ready(); return mode(); },
      setMode(value) {
        ready();
        if (!['local-only', 'cloud-sync'].includes(value) || (isTest && value !== 'local-only')) throw Error('本地开发与测试固定使用独立本地模式。');
        native.setItem(modeKey, JSON.stringify({ version: 1, mode: value, authorized: value === 'cloud-sync' }));
      },
      get storage() { ready(); return storage; },
      requireStorage() { ready(); return storage; },
      assertFirebaseAllowed() { ready(); if (!official || mode() !== 'cloud-sync') throw Error(isTest ? '测试环境禁止连接 Firebase。' : '独立本地模式禁止连接 Firebase。'); }
    });
    Object.defineProperty(global, 'PocketEnvironment', { value: environment, writable: false, configurable: false });
    global.document?.addEventListener?.('DOMContentLoaded', () => show(isTest ? '测试环境｜不会连接 Firebase' : ''));
    initialized = true;
  } catch (_) {
    show(BLOCKED);
    global.document?.addEventListener?.('DOMContentLoaded', () => show(BLOCKED));
  }
})(globalThis);

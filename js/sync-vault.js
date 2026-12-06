/* pocket-build */
globalThis.PocketBuild?.register("js/sync-vault.js", "2026.12.06-archive-diag.1-5d887774065a", "3cf359af064c0b6de54488c4948409092b3c8fa3f21c85fe12506c84ff33e36d");
(function (global) {
  'use strict';
  const LATEST = 'pocket-sync-vault-latest-v1';
  function create(options) {
    const storage = options.storage;
    let opening = null;
    async function digest(value) {
      const bytes = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    function connect() {
      if (opening) return opening;
      if (!options.indexedDB) return Promise.reject(Error('当前浏览器无法使用同步安全副本库，未覆盖学习数据。'));
      opening = new Promise((resolve, reject) => {
        let finished = false;
        const timer = global.setTimeout(() => fail(Error('同步安全副本库打开超时，请关闭其他 Pocket 页面后重试。')), 10000);
        function fail(error) {
          if (finished) return;
          finished = true; global.clearTimeout(timer); reject(error);
        }
        let request;
        try { request = options.indexedDB.open(options.name, 1); }
        catch (error) { fail(error); return; }
        request.onerror = () => fail(request.error || Error('无法打开同步安全副本库。'));
        request.onblocked = () => fail(Error('同步安全副本库被其他页面占用，未修改学习数据。'));
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('copies')) request.result.createObjectStore('copies', { keyPath: 'id' });
        };
        request.onsuccess = () => {
          if (finished) { request.result.close(); return; }
          finished = true; global.clearTimeout(timer);
          request.result.onversionchange = () => { request.result.close(); opening = null; };
          resolve(request.result);
        };
      }).catch(error => { opening = null; throw error; });
      return opening;
    }
    async function transaction(mode, work) {
      const database = await connect();
      return new Promise((resolve, reject) => {
        let operation, request;
        try { operation = database.transaction('copies', mode); request = work(operation.objectStore('copies')); }
        catch (error) { reject(error); return; }
        operation.oncomplete = () => resolve(request.result);
        operation.onabort = () => reject(operation.error || request.error || Error('同步安全副本事务未完成。'));
        operation.onerror = () => {};
      });
    }
    async function read(reference) {
      if (reference?.version !== 1 || reference.kind !== 'indexeddb' || !/^sync-[a-f0-9-]{36}$/.test(reference.id || '') || !/^[a-f0-9]{64}$/.test(reference.checksum || '')) throw Error('同步安全副本索引无效。');
      const record = await transaction('readonly', store => store.get(reference.id));
      if (!record || record.version !== 1 || record.checksum !== reference.checksum || await digest(record.text) !== reference.checksum) throw Error('同步安全副本缺失或校验失败，禁止恢复或覆盖。');
      return JSON.parse(record.text);
    }
    async function save(value) {
      const text = JSON.stringify(value), checksum = await digest(text);
      const reference = { version: 1, kind: 'indexeddb', id: 'sync-' + global.crypto.randomUUID(), checksum };
      await transaction('readwrite', store => store.add({ id: reference.id, version: 1, text, checksum, createdAt: Date.now() }));
      const confirmed = await read(reference);
      if (JSON.stringify(confirmed) !== text) throw Error('同步安全副本读回不一致，未覆盖学习数据。');
      storage.setItem(LATEST, JSON.stringify(reference));
      if (storage.getItem(LATEST) !== JSON.stringify(reference)) throw Error('同步安全副本索引保存失败，未覆盖学习数据。');
      return reference;
    }
    return Object.freeze({ save, read, latest() {
      const reference = JSON.parse(storage.getItem(LATEST) || 'null');
      if (!reference) throw Error('本机尚无同步安全副本。');
      return read(reference);
    }, async close() { if (opening) { const database = await opening; database.close(); opening = null; } } });
  }
  const env = global.PocketEnvironment;
  const vault = create({ storage: env.requireStorage(), indexedDB: global.indexedDB, name: env.prefix + 'pocket-sync-safety-v1' });
  global.PocketSyncVault = Object.freeze({ ...vault, create });
})(globalThis);

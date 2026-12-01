'use strict';
const { createHash, randomUUID } = require('node:crypto');
module.exports = function vault() {
  const records = new Map();
  const digest = text => createHash('sha256').update(text).digest('hex');
  let failed = false;
  return { records, fail(value) { failed = value; }, async save(value) {
    if (failed) throw Error('isolated safety quota failure');
    const text = JSON.stringify(value), id = 'sync-' + randomUUID(), checksum = digest(text);
    records.set(id, text);
    return { version: 1, kind: 'indexeddb', id, checksum };
  }, async read(reference) {
    const text = records.get(reference.id);
    if (!text || digest(text) !== reference.checksum) throw Error('isolated safety copy corrupted');
    return JSON.parse(text);
  } };
};

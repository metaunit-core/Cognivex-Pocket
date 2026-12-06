'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
module.exports = function install(context) {
  const parser = context.URL;
  context.URL = URL;
  const previous = context.location;
  context.location = Object.assign(new URL('https://metaunit-core.github.io/Cognivex-Pocket/'), previous);
  if (context.location.origin === 'https://metaunit-core.github.io') {
    const original = context.localStorage;
    context.localStorage = new Proxy(original, { get(target, property) {
      if (property === 'getItem') return key => key === 'pocket-device-mode-v1' ? JSON.stringify({version:1,mode:'cloud-sync',authorized:true}) : target.getItem(key);
      return Reflect.get(target, property);
    } });
  }
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/environment.js'), 'utf8'), context);
  context.URL = parser;
  if (!context.PocketEnvironment) throw Error('Mock environment initialization failed');
  context.PocketCloudSession = {assertWrite(){},restore:work=>work()};
};

'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict'), vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..'), temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'pocket-build-test-'));
try {
  for (const file of ['index.html','build.config.json','js','css','tools']) fs.cpSync(path.join(root,file),path.join(temporary,file),{recursive:true});
  const run = (...args) => spawnSync(process.execPath,[path.join(temporary,'tools/prepare-build.cjs'),...args],{encoding:'utf8'});
  assert.equal(run('--check').status,0);
  const file = path.join(temporary,'js/firebase-ui.js'), original = fs.readFileSync(file,'utf8');
  const old = '/* pocket-build */\nglobalThis.PocketBuild?.register("js/firebase-ui.js", "obsolete", "obsolete");\n';
  for (const damaged of [old+original, original.replace(/(import[^\n]+\n)/,'$1'+old), original+old]) {
    fs.writeFileSync(file,damaged);
    assert.notEqual(run('--check').status,0,'duplicate registration must fail');
    assert.equal(run().status,0);
    assert.equal(fs.readFileSync(file,'utf8'),original,'repair must preserve original business source');
    assert.equal(run('--check').status,0);
  }
  fs.writeFileSync(file,original.replace(/(PocketBuild\?\.register\([^,]+, )"[^"]+"/,'$1"obsolete"'));
  assert.notEqual(run('--check').status,0,'old version must fail');run();
  fs.writeFileSync(file,original.replace(/(from '[^'?]+)\?v=[^']+/,'$1?v=obsolete'));
  assert.notEqual(run('--check').status,0,'old module reference must fail');run();
  const htmlPath=path.join(temporary,'index.html'), html=fs.readFileSync(htmlPath,'utf8');
  fs.writeFileSync(htmlPath,html.replace(/\?v=[^" ]+/, '?v=obsolete'));
  assert.notEqual(run('--check').status,0,'old HTML reference must fail');run();
  const source=fs.readFileSync(path.join(temporary,'js/build-runtime.js'),'utf8');
  const config=JSON.parse(source.match(/const config = (.*);/)[1]);
  const context={document:{querySelector:()=>({content:config.id}),documentElement:{},getElementById:()=>null,addEventListener(){}},getComputedStyle:()=>({getPropertyValue:()=>config.id}),addEventListener(){}};
  vm.runInNewContext(source,context);
  for(const [name,hash] of Object.entries(config.scripts)) context.PocketBuild.register(name,config.id,hash);
  assert.equal(context.PocketBuild.view().state,'verified');
  context.PocketBuild.register('js/firebase-ui.js','obsolete',config.scripts['js/firebase-ui.js']);
  assert.equal(context.PocketBuild.view().state,'mismatch');assert.throws(()=>context.PocketBuild.ensureCurrent());
  console.log('PASS duplicate registrations at start/middle/end; stale stamps and module/HTML references rejected; deterministic repair; runtime old-resource guard retained.');
} finally { fs.rmSync(temporary,{recursive:true,force:true}); }

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const output = __dirname;
const current = path.resolve(output, '../..');
const baseline = path.join(output, 'baseline');
function run(root, label) {
  const directory = path.join(output, label);
  fs.mkdirSync(directory, {recursive:true});
  return fs.readdirSync(path.join(root, 'tests')).filter(name => name.endsWith('.test.cjs')).sort().map(name => {
    const result = cp.spawnSync(process.execPath, [path.join(root, 'tests', name)], {cwd:root,encoding:'utf8',timeout:45000});
    const log = (result.stdout || '') + (result.stderr || '') + (result.error ? String(result.error) : '');
    fs.writeFileSync(path.join(directory, name + '.log'), log);
    return {name,passed:result.status === 0,status:result.status,signature:log.replaceAll(root, '<ROOT>').replaceAll(root.replaceAll('\\','/'), '<ROOT>')};
  });
}
const before = run(baseline, 'before');
const after = run(current, 'after');
const failures = after.filter(item => !item.passed).map(item => {
  const old = before.find(previous => previous.name === item.name);
  return {name:item.name,baselineFailed:!!old && !old.passed,identicalFailureLog:old?.signature === item.signature};
});
const result = {baselineCommit:cp.execFileSync('git',['rev-parse','HEAD'],{cwd:current,encoding:'utf8'}).trim(),before:{total:before.length,passed:before.filter(item=>item.passed).length},after:{total:after.length,passed:after.filter(item=>item.passed).length},failures,newFailures:failures.filter(item=>!item.baselineFailed)};
fs.writeFileSync(path.join(output,'test-comparison.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));

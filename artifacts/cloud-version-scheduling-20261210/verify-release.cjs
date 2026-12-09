'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),base='https://metaunit-core.github.io/Cognivex-Pocket/';
const mode=process.argv[2],target='2026.12.06-archive-diag.1-8f5e71f75e2c';
const hash=body=>crypto.createHash('sha256').update(body).digest('hex');
async function get(file,version){const response=await fetch(base+file+(version&&/^(js|css)\//.test(file)?'?v='+version:''),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error(file+': HTTP '+response.status);return Buffer.from(await response.arrayBuffer());}
function resources(html){return [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+\.(?:js|css))(?:\?[^" ]*)?"/g)].map(match=>match[1]);}
(async()=>{
 const html=await get('index.html'),text=html.toString(),build=text.match(/<meta name="pocket-build" content="([^"]+)"/)[1];
 const files=new Map([['index.html',html]]),pending=new Set(resources(text));pending.add('sw.js');
 while(pending.size){const batch=[...pending].slice(0,8);batch.forEach(file=>pending.delete(file));await Promise.all(batch.map(async file=>{
  const body=await get(file,build);files.set(file,body);
  if(file.endsWith('.js'))for(const match of body.toString().matchAll(/from\s+['"](\.\/?[^'"?]+\.js)(?:\?[^'"]*)?['"]/g)){const dependency=path.posix.normalize(path.posix.join(path.posix.dirname(file),match[1]));if(!files.has(dependency))pending.add(dependency);}
 }));}
 const report={build,files:[...files].map(([file,body])=>({file,bytes:body.length,sha256:hash(body)})),mismatches:[]};
 if(mode==='backup'){
  for(const [file,body] of files){const dest=path.join(__dirname,'online-before',file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,body);}
 }else{
  if(build!==target)report.mismatches.push('HTML build '+build);
  for(const [file,body] of files){const local=fs.readFileSync(path.join(root,file));if(!body.equals(local))report.mismatches.push(file+' byte mismatch');}
  for(const [file,body] of files)if(file.endsWith('.js')&&file!=='sw.js'&&file!=='js/build-runtime.js'){
   const registrations=[...body.toString().matchAll(/PocketBuild\?\.register\("[^"]+", "([^"]+)"/g)];
   if(registrations.length!==1||registrations[0][1]!==target)report.mismatches.push(file+' registration mismatch');
  }
  const urls=[...text.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+\.(?:js|css))(?:\?v=([^" ]+))?"/g)];
  for(const match of urls)if(match[2]!==target)report.mismatches.push(match[1]+' URL mismatch');
 }
 fs.writeFileSync(path.join(__dirname,mode==='backup'?'online-before-report.json':'online-after-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({mode,build,files:files.size,scriptRegistrations:[...files.keys()].filter(file=>file.endsWith('.js')&&file!=='sw.js'&&file!=='js/build-runtime.js').length,mismatches:report.mismatches}));
 if(report.mismatches.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/firebase-adapter.js','utf8').replace(/^import .*;\r?\n/m,'')
 .replace('export async function connectFirebase()','async function connectFirebase()')
 .replace(/const \[appSDK, authSDK, dbSDK\] = await Promise\.all\(\[[\s\S]*?\]\);/,'const [appSDK,authSDK,dbSDK] = injected;');
(async()=>{
 let next,failed,received=0,errors=0,stopped=0,allowed=true;
 const auth={currentUser:{uid:'A'}};
 const db={getFirestore:()=>({}),doc:()=>({}),collection:()=>({}),onSnapshot:(reference,options,handler,error)=>{next=handler;failed=error;return()=>{stopped++;};}};
 const globals={PocketEnvironment:{firebaseAllowed:true,assertFirebaseAllowed(){assert.equal(allowed,true);}}};
 const create=new Function('globalThis','injected','firebaseConfig','SDK_VERSION',source+';return connectFirebase;');
 const service=await create(globals,[{initializeApp:()=>({options:{projectId:'isolated'}})},{getAuth:()=>auth,setPersistence:async()=>{},browserLocalPersistence:'LOCAL'},db],{},'isolated')();
 const stop=service.adapter.watchDeviceStates('A',()=>received++,()=>errors++);
 const snapshot=(fromCache,hasPendingWrites)=>({metadata:{fromCache,hasPendingWrites},docs:[{data:()=>({uid:'A'})}]});
 next(snapshot(true,false));assert.equal(received,0);
 next(snapshot(false,true));assert.equal(received,0);
 next(snapshot(false,false));assert.equal(received,1);
 auth.currentUser={uid:'B'};next(snapshot(false,false));assert.equal(received,1);assert.equal(errors,1);
 failed(Error('offline'));assert.equal(errors,2);stop();assert.equal(stopped,1);
 allowed=false;assert.throws(()=>service.adapter.watchDeviceStates('A',()=>{},()=>{}));
 console.log(JSON.stringify({passed:7,scope:'isolated adapter metadata and lifecycle unit tests'}));
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const firestore=require('firebase/firestore');
const {doc,getDoc,setDoc,deleteDoc,serverTimestamp,Timestamp}=firestore;
(async()=>{
 if(!/^(localhost|127\.0\.0\.1):8085$/.test(process.env.FIRESTORE_EMULATOR_HOST || ''))throw Error('Local emulator required');
 const environment=await initializeTestEnvironment({projectId:'demo-pocket-backup-test',firestore:{rules:fs.readFileSync(path.join(__dirname,'../../firestore.rules'),'utf8')}});
 let passed=0;
 try {
  await environment.clearFirestore();
  const generation='isolated_generation_token',deviceId='12345678-1234-1234-1234-123456789abc';
  await environment.withSecurityRulesDisabled(async context=>{
   const database=context.firestore();
   await setDoc(doc(database,'users/A/backup/generation'),{uid:'A',generation,protocolVersion:3,rulesVerified:true,lastRevision:5});
   await setDoc(doc(database,'users/A/backupCycles/'+generation),{uid:'A',generation,createdAt:Timestamp.now()});
  });
  const owner=environment.authenticatedContext('A').firestore(),other=environment.authenticatedContext('B').firestore(),guest=environment.unauthenticatedContext().firestore();
  const target=database=>doc(database,'users/A/deviceStates/'+deviceId);
  const value=()=>({schemaVersion:1,clientBuild:'isolated',uid:'A',deviceId,deviceType:'phone',generation,baseline:{generation,revision:5,snapshotId:'five'},coreHash:'a'.repeat(64),positionHash:'b'.repeat(64),pending:'clean',hasChanges:false,modifiedAt:null,sequence:1,reportedAt:serverTimestamp()});
  await assertSucceeds(setDoc(target(owner),value()));passed++;
  await assertSucceeds(getDoc(target(owner)));passed++;
  await assertFails(getDoc(target(other)));passed++;
  await assertFails(getDoc(target(guest)));passed++;
  await assertFails(setDoc(target(guest),value()));passed++;
  await assertFails(setDoc(target(other),{...value(),sequence:2}));passed++;
  await assertFails(deleteDoc(target(owner)));passed++;
  for(const change of [{sequence:1},{sequence:0},{sequence:3},{uid:'B'},{deviceId:'wrong'},{generation:'old_generation_token'},
   {reportedAt:Timestamp.fromMillis(1)},{body:'forbidden'},{deviceType:'desktop'},{pending:'anything'},{coreHash:'bad'},
   {baseline:{generation,revision:6,snapshotId:'six'}},{baseline:{generation,revision:5,snapshotId:'five',extra:true}},
   {modifiedAt:9999999999999},{clientBuild:'x'.repeat(101)},{hasChanges:true},{sequence:9007199254740992},
   {baseline:{generation,revision:5,snapshotId:''}},{baseline:'invalid'},{schemaVersion:2},{modifiedAt:'yesterday'}]) {
   await assertFails(setDoc(target(owner),{...value(),sequence:2,...change}));passed++;
  }
  await assertSucceeds(setDoc(target(owner),{...value(),sequence:2,pending:'dirty',hasChanges:true,modifiedAt:1}));passed++;
  const source=fs.readFileSync(path.join(__dirname,'../../js/firebase-adapter.js'),'utf8')
   .replace(/^import .*;\r?\n/m,'').replace('export async function connectFirebase()','async function connectFirebase()')
   .replace(/const \[appSDK, authSDK, dbSDK\] = await Promise\.all\(\[[\s\S]*?\]\);/,'const [appSDK,authSDK,dbSDK] = injected;');
  const authentication={currentUser:{uid:'A'}};
  const globals={PocketEnvironment:{firebaseAllowed:true,assertFirebaseAllowed(){}}};
  const metrics={documentReads:0,queryReads:0,transactionReads:0,transactionWrites:0};
  const create=new Function('globalThis','injected','firebaseConfig','SDK_VERSION',source+';return connectFirebase;');
  const service=await create(globals,[{initializeApp:()=>({options:{projectId:'demo-pocket-device-status-test'}})},{getAuth:()=>authentication,setPersistence:async()=>{},browserLocalPersistence:'LOCAL'},
   {...firestore,getFirestore:()=>owner,
    getDocFromServer:reference=>{metrics.documentReads++;return firestore.getDocFromServer(reference);},
    getDocsFromServer:reference=>{metrics.queryReads++;return firestore.getDocsFromServer(reference);},
    runTransaction:(database,work)=>firestore.runTransaction(database,transaction=>work({
      get:reference=>{metrics.transactionReads++;return transaction.get(reference);},
      set(reference,value){metrics.transactionWrites++;return transaction.set(reference,value);}}))}],{},'isolated')();
  const payload={...value(),pending:'clean',hasChanges:false};delete payload.sequence;delete payload.reportedAt;
  const started=performance.now();
  const reported=await service.adapter.reportDeviceStatus('A',deviceId,payload,()=>{});
  const firstReportMs=performance.now()-started;
  if(reported.sequence!==3)throw Error('Actual adapter sequence incorrect');passed++;
  const competing=await Promise.all([service.adapter.reportDeviceStatus('A',deviceId,payload,()=>{}),service.adapter.reportDeviceStatus('A',deviceId,payload,()=>{})]);
  if(competing.some(item=>item.sequence!==3))throw Error('Identical concurrent reports were not coalesced');passed++;
  await service.adapter.readDeviceStates('A');passed++;
  let denied=false;try{await service.adapter.reportDeviceStatus('A',deviceId,payload,()=>{throw Error('stale session');});}catch(_){denied=true;}
  if(!denied)throw Error('Guard was ignored');passed++;
  console.log(JSON.stringify({passed,metrics,firstReportMs,payloadBytes:Buffer.byteLength(JSON.stringify(payload)),scope:'local Firestore emulator only; payload bytes exclude SDK/network overhead and rules-dependent reads'}));
 } finally {await environment.cleanup();}
})().catch(error=>{console.error(error);process.exitCode=1;});

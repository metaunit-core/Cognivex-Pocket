'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/firebase-adapter.js','utf8')
  .replace(/^import .*;\r?\n/m,'').replace('export async function connectFirebase','async function connectFirebase')
  .replace(/import\(base \+ '([^']+)'\)/g,"loadSDK('$1')");
let retainedUser=null,signOuts=0,loads=0,persistenceCalls=0,mode='cloud-sync';
const sdk={
  'firebase-app.js':{initializeApp:()=>({options:{projectId:'isolated-test'}}),async deleteApp(){}},
  'firebase-auth.js':{
    browserLocalPersistence:{type:'LOCAL'},getAuth:()=>({currentUser:retainedUser}),
    async setPersistence(auth,persistence){assert.equal(persistence.type,'LOCAL');persistenceCalls++;},
    onAuthStateChanged(auth,handler){queueMicrotask(()=>handler(auth.currentUser));return()=>{};},
    async signInWithEmailAndPassword(auth,email,password){assert.equal(password,'test-only');retainedUser=auth.currentUser={uid:'isolated-test-user'};},
    async signOut(auth){signOuts++;retainedUser=auth.currentUser=null;}
  },
  'firebase-firestore.js':{getFirestore:()=>({}),async terminate(){}}
};
async function launch(){
  const context={console,queueMicrotask,SDK_VERSION:'test',firebaseConfig:{},PocketEnvironment:{get firebaseAllowed(){return mode==='cloud-sync';},assertFirebaseAllowed(){assert.equal(mode,'cloud-sync');}},loadSDK:async name=>{loads++;return sdk[name];}};
  vm.createContext(context);vm.runInContext(source,context);
  return vm.runInContext('connectFirebase()',context);
}
async function user(service){return new Promise(resolve=>service.observe(resolve));}
(async()=>{
  let service=await launch();assert.equal(await user(service),null);
  await service.login('isolated@example.invalid','test-only');assert.equal((await user(service)).uid,'isolated-test-user');
  await service.dispose();assert.equal(signOuts,0);
  for(const lifecycle of ['refresh','close-and-reopen','PWA-new-runtime']){
    service=await launch();assert.equal((await user(service)).uid,'isolated-test-user',lifecycle);await service.dispose();
  }
  service=await launch();await service.logout();assert.equal(signOuts,1);await service.dispose();
  service=await launch();assert.equal(await user(service),null);await service.dispose();
  const before=loads;mode='local-only';await assert.rejects(launch());assert.equal(loads,before);
  assert.equal(persistenceCalls,6);
  console.log('PASS native adapter with mocked official SDK: LOCAL persistence selected each runtime; disposal retains session; refresh/reopen/PWA lifecycle; explicit logout honored; local-only no SDK load. Not a real iOS persistence test.');
})().catch(error=>{console.error(error);process.exitCode=1;});

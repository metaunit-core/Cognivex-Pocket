'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {boot,seed}=require('./helpers/pocket-learning-ui.cjs');
const app=boot();vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/video-learning.js'),'utf8'),app.context);
const model=app.context.PocketVideoLearning;
for(const [version,mapping] of [[undefined,[0,1,2,2,3,3,4]],[2,[0,1,2,2,3,3,3,4]],[3,[0,1,2,3,3,3,4]],[4,[0,1,2,3,3,4]],[5,[0,1,2,3,4]]]){
  mapping.forEach((expected,index)=>{
    const state=seed(0);state.videoLearning={version:1,records:[],guidance:{intro:2,continuous:4,question:index,currentQuestion:37,learningMode:'bottomUp',future:{preserve:true}}};
    if(version!==undefined)state.videoLearning.guidance.questionStepVersion=version;
    const bytes=JSON.stringify(state);assert.equal(model.progress(state).question,expected);assert.equal(JSON.stringify(state),bytes);
    for(let repeat=0;repeat<3;repeat++){
      model.saveProgress(state,'question','step',expected);assert.equal(state.videoLearning.guidance.questionStepVersion,5);assert.equal(model.progress(state).question,expected);
      assert.equal(model.progress(JSON.parse(JSON.stringify(state))).question,expected);assert.equal(model.progress(state).currentQuestion,37);assert.equal(state.videoLearning.guidance.learningMode,'bottomUp');assert.deepEqual(state.videoLearning.guidance.future,{preserve:true});assert.deepEqual(state.materials,[]);assert.equal(state.currentSession,null);assert.deepEqual(state.videoLearning.records,[]);
    }
    assert.throws(()=>model.saveProgress(state,'question','step',5),/步骤/);
  });
}
console.log('PASS five-step progress: every old version/position, 6→5 semantic mapping, read-only restore, repeatable saves, unchanged question/mode/task/material/records/unknown fields.');

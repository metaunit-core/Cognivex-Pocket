// Run: node tests/links-regression.test.cjs. Isolated DOM/storage only.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'executor.test.cjs'),'utf8');
const checks=`
let linkKind;
function linkArea(){return walk(app.nodes['learning-content']).find(node=>node.className==='video-link-area'&&node.children.some(child=>child.tag==='h4'&&child.textContent===(linkKind==='video'?'视频入口':'输出入口')));}
function linkClick(label){const node=walk(linkArea()).find(node=>node.tag==='button'&&node.textContent===label);assert.ok(node,label);assert.ok(!node.disabled);node.fire('click');}
function linkSubmit(){const form=walk(linkArea()).find(node=>node.tag==='form');assert.ok(form);form.fire('submit');}
function openLinks(kind) {
  linkKind=kind;
  if(kind==='output') { const entry=walk(app.nodes['learning-content']).find(node=>node.className==='output-entry'&&node.children.some(child=>child.tag==='strong'&&child.textContent==='训练内化'));assert.ok(entry);entry.fire('click'); }
  else assert.ok(walk(app.nodes['learning-content']).some(node=>node.className==='video-link-area'));
}
data.clear();app=boot();app.nodes['start-button'].fire('click');createMaterial('数学','链接回归','1-2','1');
for(const kind of ['video','output']) {
  app=boot();openLinks(kind);
  const checkpoint=JSON.stringify(saved().currentSession);
  linkClick('＋ 新增链接');fill(app,'group-'+kind+'-title','入口1');fill(app,'group-'+kind+'-url',kind+':one');linkSubmit();
  assert.equal(saved().materials[0][kind+'Links'].length,1);assert.equal(JSON.stringify(saved().currentSession),checkpoint);
  app=boot();openLinks(kind);linkClick('修改');fill(app,'group-'+kind+'-title','已编辑');fill(app,'group-'+kind+'-url',kind+':edited');linkSubmit();
  assert.equal(saved().materials[0][kind+'Links'][0].url,kind+':edited');assert.equal(JSON.stringify(saved().currentSession),checkpoint);
  app=boot();openLinks(kind);confirmReset=false;linkClick('删除');assert.equal(saved().materials[0][kind+'Links'].length,1);
  confirmReset=true;linkClick('删除');confirmReset=false;assert.equal(saved().materials[0][kind+'Links'].length,0);
  assert.equal(JSON.stringify(saved().currentSession),checkpoint);
  app=boot();openLinks(kind);linkClick('＋ 新增链接');fill(app,'group-'+kind+'-title','共享入口');fill(app,'group-'+kind+'-url',kind+':shared');linkSubmit();
}
finishActiveMaterial();const linkOwner=saved().materials[0];const savedLinks=JSON.stringify([linkOwner.videoLinks,linkOwner.outputLinks]);
const reviewState=saved(),older=JSON.parse(JSON.stringify(reviewState.materials[0]));older.id='older-review-fixture';older.groups.forEach((group,index)=>{group.id='older-fixture-'+index;});reviewState.materials.unshift(older);if(reviewState.dailyReverseReview)reviewState.dailyReverseReview.saveOrder=[older.id,...reviewState.materials.slice(1).map(material=>material.id)];app.context.PocketStorage.saveState(reviewState);app=boot();app.nodes['start-review-button'].fire('click');assert.equal(JSON.stringify([saved().materials[0].videoLinks,saved().materials[0].outputLinks]),savedLinks);
for(const kind of ['video','output']) {
  app=boot();openLinks(kind);
  assert.ok(walk(app.nodes['learning-content']).some(n=>n.tag==='a'&&n.href===kind+':shared'));
}
console.log('PASS: VIDEO/OUTPUT named link add/edit/delete/cancellation, independent stores, shared Group review access and no checkpoint advancement.');
`;
vm.runInNewContext(source+checks,{require,__dirname,console,URL},{filename:__filename});

/* pocket-build */
globalThis.PocketBuild?.register("js/app.js", "2026.12.06-archive-diag.1-38f9ef164d28", "fddfcf0022398332e1b34e9b39b1c9b08f2e15c4024800a0321452275d686388");
(function () {
  'use strict';
  const storage = window.PocketStorage;
  const daily = window.PocketDailyReverse;
  const needsAdmission = target => window.PocketReviewAdmission?.needsReview(target) ?? daily?.needsReview(target);
  const calculateGroups = window.PocketGrouping.calculateGroups;
  const executor = window.PocketExecutor;
  const normalizeExternalUri = window.PocketExternalLinks.normalizeUri;
  let state = storage.loadState();
  window.PocketLearningMemoryEvidence = Object.freeze({ snapshot: () => JSON.parse(JSON.stringify(state)) });
  window.PocketVideoLearningUI?.attach({get:()=>state,save:change=>{state=storage.updateState(state,change);}});
  window.PocketReviewUI.attachVideoState({get:()=>state,save:change=>{state=storage.updateState(state,change);}});
  window.PocketFocusReviewUI?.attach({ get: () => state, save: change => { state = storage.updateState(state, change); refreshDailyReviewAttention(); } });
  window.PocketQuickMaterial?.attach({ save: change => { state = storage.updateState(state, change); } });
  window.PocketRelearning?.attach({get:()=>state,save:change=>{state=storage.updateState(state,change);refreshDailyReviewAttention();}});
  window.PocketLearningQuestionRemoval?.attach({get:()=>state,save:change=>{state=storage.updateState(state,change);}});
  let dailyView = window.PocketNavigation?.read().page === 'daily-review' ||
    (['summary-cards','independent-practice'].includes(window.PocketNavigation?.read().page) && window.PocketNavigation?.read().underlying?.page === 'daily-review');
  const titleNodes = new Map();
  // OUTPUT choices are transient display state, never a learning checkpoint.
  let outputViewKey = '', outputView = '';
  let dailyOutputRestore = '';
  // An unfinished basic-info draft is not a formal learning checkpoint.
  let homeView = window.PocketNavigation?.read().page === 'home' || window.PocketNavigation?.read().underlying?.page === 'home';
  let draftPage = null;
  let sourceContext = null;
  let learnedView = window.PocketNavigation?.read().page === 'learned-content';
  let newMaterialLocked = window.PocketNavigation?.read().page === 'new-material-locked';
  let newMaterialForm = null; // Display-only draft; never replaces an active learning session.
  let activeHomePanel=null, homeGroupingReady=false;
  const message = document.getElementById('message');
  const content = document.getElementById('learning-content');
  const startButton = document.getElementById('start-button');
  function continueAfterListening() {
    dailyView = false;
    sourceContext = null;
    homeView = false;
    if (!getActiveSession()) beginMaterial();
    else render();
  }
  const heading = document.getElementById('learning-heading');
  let materialsDialog, materialsList, materialsConfirm, materialsStatus, materialsDelete, materialsRelearn;
  const selectedMaterials = new Set();
  let materialConfirmation = 0, materialsFromSelectedReview = false;
  function closeMaterialsDialog() {
    if (!materialsDialog || materialsDialog.hidden) return;
    materialConfirmation++;
    if (materialsDialog.close) materialsDialog.close();
    else materialsDialog.removeAttribute('open');
    materialsDialog.hidden = true;
    document.getElementById('learned-material-details')?.focus();
  }
  let openMaterialsDialog;
  function initializeMaterialsDialog() {
    materialsDialog = element('dialog', '', 'materials-dialog'); materialsDialog.id = 'materials-dialog'; materialsDialog.hidden = true;
    materialsDialog.setAttribute('aria-labelledby', 'materials-dialog-title');
    const title = element('h2', '全部学习资料'); title.id = 'materials-dialog-title';
    const close = element('button', '关闭', 'secondary'); close.type = 'button'; close.addEventListener('click', closeMaterialsDialog);
    const header = element('div', '', 'materials-dialog-header'); header.append(title, close);
    materialsList = element('div'); materialsList.id = 'material-list-items';
    const oldList = element('div', '', 'review-materials'); oldList.id = 'review-materials';
    const body = element('div', '', 'materials-dialog-body'); body.append(materialsList, oldList);
    materialsStatus = element('p'); materialsStatus.id = 'materials-dialog-status'; materialsStatus.setAttribute('role', 'status');
    materialsDelete = element('button', '删除选中资料（0）', 'secondary'); materialsDelete.type = 'button'; materialsDelete.id = 'delete-selected-materials'; materialsDelete.disabled = true;
    materialsRelearn=element('button','重学','secondary');materialsRelearn.type='button';materialsRelearn.id='relearn-selected-materials';materialsRelearn.disabled=true;
    let startingRelearn=false;
    materialsRelearn.addEventListener('click',()=>{
      if(startingRelearn || materialsRelearn.disabled || materialsDialog.hidden || !materialsConfirm.hidden || !selectedMaterials.size)return;
      startingRelearn=true;materialsRelearn.disabled=true;
      try{
        const learning=window.PocketRelearning;
        if(!learning)throw Error('重学功能尚未加载，请刷新后重试。');
        learning.request([...selectedMaterials],{onContinue:closeMaterialsDialog,selectedReview:materialsFromSelectedReview});
      }catch(error){materialsStatus.textContent='重学未启动：'+error.message;}
      finally{startingRelearn=false;updateMaterialSelection();}
    });
    materialsConfirm = element('section'); materialsConfirm.id = 'materials-delete-confirm'; materialsConfirm.hidden = true;
    materialsConfirm.setAttribute('role', 'alertdialog'); materialsConfirm.setAttribute('aria-labelledby', 'materials-confirm-title');
    const cancelConfirmation = () => { materialConfirmation++; materialsConfirm.hidden = true; body.hidden = false; materialsDelete.hidden = false; materialsRelearn.hidden=false; materialsDelete.focus(); };
    materialsDelete.addEventListener('click', () => {
      if (materialsDelete.disabled || !selectedMaterials.size) return;
      const selected = state.materials.filter(m => selectedMaterials.has(m.id));
      if (selected.length !== selectedMaterials.size) { materialsStatus.textContent = '资料列表已变化，请重新打开后选择。'; return; }
      const snapshot = JSON.stringify(state);
      const confirmation = ++materialConfirmation;
      materialsConfirm.replaceChildren();
      const prompt = element('h3', `确认删除选中的 ${selected.length} 条学习资料？`); prompt.id = 'materials-confirm-title';
      const names = element('ul'); selected.forEach(m => names.append(element('li', `${m.subject} · ${m.title}`)));
      const warning = element('p', '这些资料对应的本地学习数据将被删除。');
      const cancel = element('button', '取消', 'secondary'); cancel.type = 'button'; cancel.addEventListener('click', cancelConfirmation);
      const confirm = element('button', '确认删除'); confirm.type = 'button'; confirm.id = 'confirm-delete-materials';
      let executing = false, finished = false;
      confirm.addEventListener('click', () => {
        if (executing || finished || confirmation !== materialConfirmation || materialsConfirm.hidden || materialsDialog.hidden) return;
        executing = true; confirm.disabled = true;
        try {
          if (JSON.stringify(state) !== snapshot) throw Error('学习状态已变化，请取消后重新选择资料。');
          state = storage.updateState(state, next => window.PocketMaterialDeletion.remove(next, selected.map(m => m.id)));
          finished = true;
          newMaterialForm = null; draftPage = null; outputViewKey = ''; outputView = ''; dailyOutputRestore = '';
          showHome();
          selectedMaterials.clear(); renderMaterialsList();
          cancelConfirmation();
          materialsStatus.textContent = `已删除 ${selected.length} 条资料，本机最新状态已保存。云端结果请查看原备份状态。`;
        } catch (error) { materialsStatus.textContent = finished ? '资料已从本机删除并保存，但页面更新失败，请刷新：' + error.message : '删除未完成：' + error.message; }
        finally { executing = false; confirm.disabled = finished; }
      });
      materialsConfirm.append(prompt, names, warning, cancel, confirm);
      materialsStatus.textContent = ''; body.hidden = true; materialsDelete.hidden = true; materialsRelearn.hidden=true; materialsConfirm.hidden = false; cancel.focus();
    });
    materialsDialog.addEventListener('cancel', event => { event.preventDefault(); closeMaterialsDialog(); });
    materialsDialog.addEventListener('close', () => { materialsDialog.hidden = true; });
    const actions=element('div','','materials-dialog-actions');actions.append(materialsDelete,materialsRelearn);
    materialsDialog.append(header, body, materialsConfirm, materialsStatus, actions); document.body.append(materialsDialog);
    openMaterialsDialog = (source) => {
      materialsFromSelectedReview=source?.currentTarget?.id==='selected-review-entry';
      materialConfirmation++;
      selectedMaterials.clear(); materialsStatus.textContent = window.PocketRelearning?.pending(state) ? '已有未完成的重学任务；点击重学将优先继续原任务，不会覆盖。' : ''; materialsConfirm.hidden = true; body.hidden = false; materialsDelete.hidden = false;materialsRelearn.hidden=false;
      renderMaterialsList(); materialsDialog.hidden = false;
      if (materialsDialog.showModal) materialsDialog.showModal(); else materialsDialog.setAttribute('open', '');
      window.PocketRelearning?.mountUnfinished?.({dialog:materialsDialog,header,body,confirmation:materialsConfirm,notice:materialsStatus,actions,onContinue:closeMaterialsDialog,onCancelled:()=>{selectedMaterials.clear();materialsStatus.textContent='';renderMaterialsList();}});
      close.focus();
    };
    document.getElementById('learned-material-details')?.addEventListener('click', openMaterialsDialog);
  }
  function renderMaterialsList() {
    materialsList.replaceChildren();
    const order = [...(state.dailyReverseReview?.saveOrder || [])];
    state.materials.forEach(m => { if (!order.includes(m.id)) order.push(m.id); });
    state.materials.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).forEach(material => {
      const row = element('div', '', 'material-selection-row'); appendMaterialName(row, material);
      const label = element('label', '', 'material-selection-checkbox');
      const input = element('input'); input.type = 'checkbox'; input.setAttribute('data-material-id', material.id);
      input.setAttribute('aria-label', `选择 ${material.subject} · ${material.title}`); input.checked = selectedMaterials.has(material.id);
      input.addEventListener('change', () => { if (input.checked) selectedMaterials.add(material.id); else selectedMaterials.delete(material.id); updateMaterialSelection(); });
      const meta=element('div','','material-selection-meta');
      const count=material.relearningCount===undefined ? 0 : material.relearningCount;
      meta.append(label,element('small',`已选做学习 ${Number.isSafeInteger(count) && count>=0 ? count : '异常'} 次`,'material-relearning-count'));
      label.append(input); row.append(meta); materialsList.append(row);
    });
    if (!state.materials.length) materialsList.append(element('p', '暂无学习资料。'));
    updateMaterialSelection();
  }
  function updateMaterialSelection() {
    materialsDelete.textContent = `删除选中资料（${selectedMaterials.size}）`; materialsDelete.disabled = selectedMaterials.size === 0;
    materialsRelearn.disabled=selectedMaterials.size===0;
  }
  initializeMaterialsDialog();

  function showMessage(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  function commit(change, redraw = true) {
    try {
      state = storage.updateState(state, change);
      // Separate write: completed material history must already be durable before advancing.
      if (state.materialReviewSession?.currentStep === 'materialCompletePending') {
        state = storage.updateState(state, next => window.PocketMaterialReview.advanceQueue(next));
        redraw = true;
      }
      showMessage('');
      if (redraw === true) {dailyView=false;homeView = false;sourceContext = null;learnedView=false;newMaterialLocked=false;}
      if (redraw === 'global') renderGlobalReview();
      else if (redraw) render();
      return true;
    } catch (error) {
      if (error.message === daily?.MESSAGE) { guideDaily(error.message); return false; }
      if (error.message === '请先完成已学内容的资料间倒序复习，再新增资料。') {
        newMaterialLocked=true;learnedView=false;homeView=false;render();return false;
      }
      if (state.materialReviewSession?.currentStep === 'materialCompletePending') {
        render();
        showMessage('本条资料复习历史已保存，队列切换保存失败。请重试保存或刷新页面。');
      } else showMessage('保存失败，操作未完成。请检查浏览器存储设置后重试。');
      return false;
    }
  }

  function getActiveSession() {
    const session = state.currentSession;
    return session && session.materialId && session.currentStep !== 'complete' ? session : null;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function field(form, name, label, value, placeholder, numeric = false) {
    const input = element('input');
    input.id = name;
    input.name = name;
    input.value = value || '';
    input.placeholder = placeholder;
    if (numeric) input.inputMode = 'numeric';
    const caption = element('label', label);
    caption.htmlFor = name;
    form.append(caption, input);
    return input;
  }

  function editMaterialDraft(session, change, redraw = true, redrawTarget = render) {
    if (session !== newMaterialForm) return commit(change, redraw);
    change({ currentSession: session });
    if (redraw) redrawTarget();
    return true;
  }
  function creationBlock(target = state) {
    const active = target.currentSession;
    if (active?.materialId && !['materialComplete', 'complete'].includes(active.currentStep)) return '已有未完成的学习进度，请先继续原任务；可以先填写资料，但暂不能创建。';
    if (needsAdmission(target)) return daily.MESSAGE;
    if (!window.PocketMaterialReview.canCreate(target)) return '请先完成已学内容的资料间倒序复习，再新增资料。';
    return '';
  }
  function renderBasic(session, target = content, titleNode = heading, redrawTarget = render) {
    titleNode.textContent = '新资料';
    const back = element('button', '← 返回', 'practice-back new-material-back');
    back.type = 'button';
    back.addEventListener('click', () => {
      if (window.PocketNavigation) window.PocketNavigation.back();
      else showHome();
      window.scrollTo?.(0,0);
    });
    target.append(back);
    target.append(element('p', '吃透一个老师的思维刷讲义→大量分组刷题', 'new-material-guidance'));
    const draft = session.draft;
    const form = element('form');
    form.noValidate = true;
    const subject = field(form, 'subject', '学科', draft.subject, '例如：数学');
    const title = field(form, 'title', '资料名称', draft.title, '例如：函数第一课时');
    const error = element('p', '', 'field-error');
    error.setAttribute('role', 'alert');
    const button = element('button', '下一步：分组设置');
    button.type = 'submit';
    form.append(error, button);
    function saveDraft() {
      return editMaterialDraft(session, next => {
        next.currentSession.draft.subject = subject.value;
        next.currentSession.draft.title = title.value;
      }, false);
    }
    subject.addEventListener('input', saveDraft);
    title.addEventListener('input', saveDraft);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!subject.value.trim() || !title.value.trim()) {
        error.textContent = '请填写学科和资料名称。';
        return;
      }
      draftPage = null;
      editMaterialDraft(session, next => {
        next.currentSession.draft.subject = subject.value.trim();
        next.currentSession.draft.title = title.value.trim();
        next.currentSession.currentStep = 'grouping';
      }, true, redrawTarget);
    });
    target.append(form);
  }

  function rangeText(group) {
    if (group.questionsInactive === true) return '无有效题目（历史 Group）';
    if (typeof group.questionRange === 'string' && group.questionRange.trim()) return group.questionRange;
    return group.start === group.end ? String(group.start) : `${group.start}-${group.end}`;
  }

  function renderMaterialLink(material, expected, kind) {
    const name = kind === 'video' ? '视频' : '输出';
    const property = `${kind}Links`;
    const links = material[property];
    const area = element('section', '', 'video-link-area');
    const editor = element('div');
    function changeLinks(change) {
      try {
        if (expected.sessionType === 'daily-reverse') {
          const round = state.dailyReverseReview?.round;
          if (!dailyView || round?.id !== expected.roundId || round?.index !== expected.index || round?.taskIndex !== expected.taskIndex || daily.current(state)?.id !== material.id) return;
          state = storage.updateState(state, next => {
            if (daily.current(next)?.id !== material.id || next.dailyReverseReview.round.taskIndex !== expected.taskIndex) throw Error('每日复习资料已变化，请刷新后重试。');
            change(next.materials.find(item => item.id === material.id)[property]);
          });
          showMessage(''); render(); return;
        }
        const key = expected.sessionType === 'material-review' ? 'materialReviewSession' : 'currentSession';
        const { session, material: currentMaterial } = executor.getCurrentGroup(state, key);
        if ((state.activeSessionType || 'learning') !== expected.sessionType || currentMaterial !== material ||
            session.materialId !== expected.materialId || session.currentGroupIndex !== expected.currentGroupIndex ||
            session.currentRunIndex !== expected.currentRunIndex || session.mode !== expected.mode ||
            session.currentStep !== expected.currentStep) return;
        // Independent storage write: never advance a learning or review queue.
        state = storage.updateState(state, next => {
          const target = executor.getCurrentGroup(next, key).material;
          change(target[property]);
        });
        showMessage('');
        render();
      } catch (error) {
        showMessage('保存失败，操作未完成。请检查浏览器存储设置后重试。');
      }
    }
    function renderEditor(existing) {
      editor.replaceChildren();
      const form = element('form');
      form.noValidate = true;
      const title = field(form, `group-${kind}-title`, '名称', existing?.title,
        kind === 'video' ? '例如：老师A｜本组课程' : '例如：自由笔记｜本组输出');
      const input = field(form, `group-${kind}-url`, '链接', existing?.url, '粘贴从 App 导出的链接');
      input.type = 'text';
      input.inputMode = 'url';
      input.autocapitalize = 'none';
      input.spellcheck = false;
      const error = element('p', '', 'field-error');
      error.setAttribute('role', 'alert');
      const save = element('button', '保存', 'secondary');
      save.type = 'submit';
      const cancel = element('button', '取消', 'video-link-edit');
      cancel.type = 'button';
      cancel.addEventListener('click', () => editor.replaceChildren());
      form.append(error, save, cancel);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const url = normalizeExternalUri(input.value);
        const label = title.value.trim();
        if (!label || !url) { error.textContent = '请填写名称和链接。'; return; }
        if (!window.PocketExternalLinks.canNavigate(url)) {
          error.textContent = '不能使用 javascript:、data: 或 vbscript: 等可执行代码协议。';
          return;
        }
        changeLinks(items => {
          if (existing) {
            const index = items.findIndex(link => link.id === existing.id);
            if (index !== -1) items[index] = { ...items[index], title: label, url };
          } else {
            let id;
            do { id = `link-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
            while (items.some(link => link.id === id));
            items.push({ id, title: label, url });
          }
        });
      });
      editor.append(form);
      title.focus?.();
    }
    area.append(element('h4', `${name}入口`));
    const list = element('ul', '', 'group-link-list');
    links.forEach(entry => {
      const row = element('li', '', 'group-link-row');
      const url = normalizeExternalUri(entry.url);
      const label = entry.title || `本组${name}`;
      if (window.PocketExternalLinks.canNavigate(url)) {
        const link = element('a', label, 'video-link-button');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        row.append(link);
      } else row.append(element('span', label, 'group-link-unavailable'));
      const actions = element('div', '', 'group-link-actions');
      const edit = element('button', '修改', 'video-link-edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', `修改${label}`);
      edit.addEventListener('click', () => renderEditor(entry));
      const remove = element('button', '删除', 'video-link-edit');
      remove.type = 'button';
      remove.setAttribute('aria-label', `删除${label}`);
      remove.addEventListener('click', () => {
        if (!window.confirm(`确定删除「${label}」入口吗？`)) return;
        changeLinks(items => {
          const index = items.findIndex(link => link.id === entry.id);
          if (index !== -1) items.splice(index, 1);
        });
      });
      actions.append(edit, remove);
      row.append(actions);
      list.append(row);
    });
    const add = element('button', '＋ 新增链接', 'video-link-edit group-link-add');
    add.type = 'button';
    add.addEventListener('click', () => renderEditor());
    area.append(list, add, editor);
    return area;
  }
  function groupingVisualIcon(pathData) {
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg'), path = document.createElementNS('http://www.w3.org/2000/svg','path');
    icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true'); icon.setAttribute('focusable','false');
    path.setAttribute('d',pathData); icon.append(path); return icon;
  }
  function groupingVisualTitle(text) {
    const title = element('h3','','grouping-ui-title'), icon = element('span','','grouping-ui-title-icon');
    icon.append(groupingVisualIcon('m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5'));
    title.append(icon,element('span',text)); return title;
  }
  function groupingPreviewRow(index,range) {
    const row = element('li'); row.append(element('span',`第${index+1}组：`,'grouping-ui-group-number'),element('span',range,'grouping-ui-group-range')); return row;
  }
  function renderGrouping(session, target = content, title = heading) {
    title.textContent = '分组设置';
    target.append(groupingVisualTitle('题目分组'));
    const guide = element('details','','grouping-ui-guide'), guideTitle = element('summary');
    guideTitle.append(groupingVisualIcon('M12 7c-3-3-7-3-10-2v15c3-1 7-1 10 2m0-15c3-3 7-3 10-2v15c-3-1-7-1-10 2V7'),element('span','分组学习指引'));
    const guideBody = element('div','','grouping-ui-guide-body');
    [['01','确定分组大小','根据当前资料的题目难度和自己的能力，确定当前讲义每组处理多少道题。'],
      ['02','设置笔记图层','在自由笔记里面设置空白、答案、分组图层，在分组图层每组最后一道题处标注好划分，然后回到空白图层做题，对完答案就清空空白页面的内容，分组图层要显示并且不动。']].forEach(([number,label,text])=>{
      const step = element('section','','grouping-ui-guide-step'), stepTitle = element('h4');
      stepTitle.append(element('span',number,'grouping-ui-step-number'),element('span',label));step.append(stepTitle,element('p',text));guideBody.append(step);
    });
    const layers = element('div','','grouping-ui-layers');['空白图层','答案图层','分组图层'].forEach(text=>layers.append(element('span',text)));
    guideBody.append(layers);guide.append(guideTitle,guideBody);target.append(guide);
    const draft = session.draft;
    const materialInfo = element('div','','grouping-ui-info');
    materialInfo.append(element('p',draft.subject,'grouping-ui-info-label'),element('p',draft.title,'grouping-ui-material-title'));target.append(materialInfo);
    const form = element('form','','grouping-ui-form');
    form.noValidate = true;
    const range = field(form, 'question-range', '题号范围', draft.questionRange, '例如：1-30');
    const size = field(form, 'group-size', '每组题数', draft.groupSize, '例如：5', true);
    const error = element('p', '', 'field-error');
    error.setAttribute('role', 'alert');
    const preview = element('div');
    preview.setAttribute('aria-live', 'polite');
    const button = element('button', '确认分组，开始学习');
    button.type = 'submit';
    form.append(error, preview, button);

    function updatePreview(save) {
      const result = calculateGroups(range.value, size.value);
      preview.replaceChildren();
      error.textContent = range.value || size.value ? result.error : '';
      button.disabled = !!result.error;
      if (!result.error) {
        preview.append(element('p', `共 ${result.groups.length} 组`));
        const list = element('ul', '', 'group-list grouping-ui-preview');
        result.groups.forEach((group, index) => list.append(groupingPreviewRow(index,rangeText(group))));
        preview.append(list);
      }
      if (save) {
        editMaterialDraft(session, next => {
          const nextDraft = next.currentSession.draft;
          nextDraft.questionRange = range.value;
          nextDraft.groupSize = size.value;
          nextDraft.groups = result.groups;
        }, false);
      }
      return result;
    }
    range.addEventListener('input', () => updatePreview(true));
    size.addEventListener('input', () => updatePreview(true));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const result = updatePreview(false);
      if (result.error) return;
      if (!session.draft.subject.trim() || !session.draft.title.trim()) {
        showMessage('请先填写学科和资料名称。');
        return;
      }
      if (session === newMaterialForm) {
        if (needsAdmission(state)) { if(target===content)guideDaily(daily.MESSAGE);else showMessage(daily.MESSAGE); return; }
        const reason = creationBlock();
        if (reason) { showMessage(reason); return; }
      }
      const saved = commit(next => {
        if (session === newMaterialForm) {
          daily?.assertCanCreate(next);
          const reason = creationBlock(next);
          if (reason) throw Error(reason);
          const timestamp = Date.now();
          let id = `material-${timestamp}`, suffix = 0;
          while (next.materials.some(item => item.id === id) || next.currentSession?.materialId === id) id = `material-${timestamp}-${++suffix}`;
          next.currentSession = { ...JSON.parse(JSON.stringify(session)), materialId: id, createdAt: timestamp };
          next.activeSessionType = 'learning';
        }
        const current = next.currentSession;
        const material = {
          id: current.materialId,
          subject: current.draft.subject,
          title: current.draft.title,
          questionRange: range.value.trim(),
          groupSize: Number(size.value),
          status: 'learning', completedAt: null, addedToReviewAt: null,
          totalGroups: result.groups.length,
          videoLinks: [], outputLinks: [], externalLinksVersion: 1,
          groups: result.groups.map(group => ({
            ...group, videoCompleted: false, outputCompleted: false, executionCompleted: false, runs: []
          })),
          createdAt: current.createdAt
        };
        window.PocketMaterialReview.createMaterial(next,material);
        current.title = material.title;
        current.currentGroupIndex = 0;
        current.mode = 'new';
        executor.startRun(next, { groupIndex: 0, mode: 'new',
          schedulerState: { phase: 'new', newGroupIndex: 0, reviewGroupIndex: 0 } });
        delete current.draft;
      });
      if (saved && session === newMaterialForm) {
        newMaterialForm = null;homeGroupingReady=false;
        document.getElementById('home-grouping-content')?.replaceChildren();setHomePanel(null);
      }
    });
    updatePreview(false);
    target.append(form);
  }

  function renderExecutor(session, material, dailyTask = null) {
    if (material && (dailyTask?.item.reviewLayoutId || session.reviewLayoutId)) material = window.PocketGrouping.reviewMaterial(material, dailyTask?.item.reviewLayoutId || session.reviewLayoutId);
    const isMaterialReview = session.sessionType === 'material-review';
    const isDailyReview = !!dailyTask;
    heading.textContent = isDailyReview ? '每日正序复习' : isMaterialReview ? '整条资料复习' : '当前学习区';
    if (isMaterialReview && session.currentStep === 'queueBlocked') {
      content.append(element('p',session.blockedReason || '复习队列记录已缺失，原历史已保留。'));
      const rebuild=element('button','重新建立完整复习轮次');rebuild.type='button';
      rebuild.addEventListener('click',()=>commit(next=>window.PocketMaterialReview.rebuild(next)));content.append(rebuild);
      return;
    }
    if (isMaterialReview && session.currentStep === 'materialCompletePending') {
      content.append(element('p', '本组复习已保存，正在准备下一步。'));
      const retry = element('button', '重试保存');
      retry.type = 'button';
      retry.addEventListener('click', () => commit(() => {}));
      content.append(retry);
      return;
    }
    if (isMaterialReview && session.currentStep === 'queueComplete') {
      content.append(element('h3', '✓ 本轮复习全部完成', 'completion-title'),
        element('p',session.queueVersion===2 ? `已复习：${session.completedGroupCount}组` : `已复习：${session.materialIds.length}条资料`, 'completion-note'));
      const finished = element('ul', '', 'group-list');
      session.materialIds.forEach(id => {
        const item = state.materials.find(entry => entry.id === id);
        finished.append(item ? trackName(element('li'), item, m => `✓ ${m.subject} · ${m.title}`) : element('li', '原资料已缺失，复习历史已保留'));
      });
      const reviewed = element('details', '', 'completed-review-materials');
      const summary = element('summary');
      summary.append(element('span', '查看已复习资料'), element('span', `${session.materialIds.length}份`, 'completed-review-count'));
      reviewed.append(summary, finished);
      content.append(reviewed);
      const button = element('button', '返回当前学习');
      button.type = 'button';
      button.addEventListener('click', () => {
        const current = state.materialReviewSession;
        if (state.activeSessionType === 'material-review' && current &&
            current.materialId === session.materialId && current.currentRunIndex === session.currentRunIndex &&
            current.currentStep === 'queueComplete') commit(next => window.PocketMaterialReview.returnToLearning(next));
      });
      content.append(button);
      const add=element('button','新增资料 →');add.type='button';add.addEventListener('click',beginMaterial);content.append(add);
      return;
    }
    if (session.currentStep === 'materialComplete') {
      content.append(element('h3', '✓ 当前资料完成', 'completion-title'),
        element('p', material.subject, 'subject-label'), trackName(element('p', '', 'material-title'), material, m => m.title),
        element('p', `题目：${material.groups.map(group=>window.PocketGrouping.displayRange(material,group)).join('；')}`, 'completion-note'), element('p', `共${material.groups.length}组`, 'completion-note'),
        element('p', '所有分组学习已完成', 'completion-note'), element('p', '已自动保存为学习历史', 'completion-note'));
      const button = element('button', '开始下一份资料');
      button.type = 'button';
      const reviewFirst=!window.PocketMaterialReview.canCreate(state) && window.PocketMaterialReview.counts(state).available>0;
      if(reviewFirst)content.append(element('p','新增下一份资料前，需要完成当天全部新学资料的资料间倒序复习。','completion-note'));
      button.addEventListener('click', () => {
        const current = getActiveSession();
        if (current && current.materialId === session.materialId && current.currentStep === 'materialComplete' &&
            material.status === 'completed') {
          if(!window.PocketMaterialReview.canCreate(state) && window.PocketMaterialReview.counts(state).available>0)commit(next=>window.PocketMaterialReview.open(next));
          else beginMaterial();
        }
      });
      content.append(button);
      return;
    }
    const details = element('dl', '', 'material-context');
    const group = material.groups[session.currentGroupIndex];
    if (!group) {
      content.append(element('p', '找不到当前分组，请检查本机学习数据。'));
      return;
    }
    const number = session.currentGroupIndex + 1;
    const run = dailyTask ? dailyTask.item.run : group.runs && group.runs[session.currentRunIndex];
    if (!run) {
      content.append(element('p', '当前执行记录未保存，请刷新重试。'));
      return;
    }
    const identities = window.PocketGrouping.learningIdentity(material,group);
    [['学科', material.subject], ['资料', identities.map(item=>item.title).join(' / ') || material.title],
      ['当前', `${isDailyReview ? '每日正序复习' : isMaterialReview ? '整条资料复习' : session.mode === 'review' ? '复习' : '新学'}｜第${number}/${material.groups.length}组`],
      ['题目', identities.length > 1 ? identities.map(item=>`${item.title}：${item.range}`).join('；') : identities[0]?.range || rangeText(group)]].forEach(([label, value]) => {
      const classes = { '学科': 'subject-label', '资料': 'material-title', '当前': 'assignment-title', '题目': 'question-range' };
      const valueNode = element('dd', value, classes[label]);
      if (label === '资料' && group.questionSources === undefined) trackName(valueNode, material, m => m.title);
      details.append(element('dt', label, 'visually-hidden'), valueNode);
    });
    const outputLayout=session.currentStep==='output' ? element('section','','output-task-layout') : null;
    const contextArea=outputLayout ? element('section','','output-current-context') : content;
    contextArea.append(details);
    if (isMaterialReview && session.queueVersion===2) contextArea.append(element('p',`本轮第 ${session.currentQueueIndex+1}/${session.queue.length} 组 · 已完成 ${session.completedGroupCount} 组`));
    const keyQuestions = element('details', '', 'group-key-questions');
    keyQuestions.id = 'group-key-questions-panel';
    const keyStatus = element('p', '', 'field-error');
    keyStatus.setAttribute('role', 'status');
    const groupIndex = session.currentGroupIndex;
    const keyChoices = element('div'); keyChoices.id = 'group-key-questions';
    const metrics = element('div', '', 'group-latest-metrics');
    if(group.questionRemovalHistory?.length) {
      const history=[];
      if(group.latestAccuracyQuestionRange && group.latestAccuracyQuestionRange!==group.questionRange)history.push(`原正确率对应题号：${window.PocketGrouping.displaySavedRange(material,group,group.latestAccuracyQuestionRange)}`);
      if(group.latestDurationQuestionRange && group.latestDurationQuestionRange!==group.questionRange)history.push(`原用时对应题号：${window.PocketGrouping.displaySavedRange(material,group,group.latestDurationQuestionRange)}`);
      if(history.length)metrics.append(element('p',history.join('；')+'。重新填写将保存为当前有效题号的成绩。','data-management-help'));
    }
    window.PocketReviewUI.metrics(metrics, { values: group, status: keyStatus, save: (field, value, ratio) => {
      state = storage.updateState(state, next => {
        const target = window.PocketGrouping.reviewMaterial(next.materials.find(item => item.id === material.id), dailyTask?.item.reviewLayoutId || session.reviewLayoutId)?.groups[groupIndex];
        if (!target) throw Error('找不到当前分组。');
        target[field] = value;
        if (field === 'latestAccuracyPercent') target.latestAccuracyRatio = ratio;
        if (target.questionRemovalHistory?.length || dailyTask?.item.reviewLayoutId || session.reviewLayoutId) {
          if(field==='latestAccuracyPercent')target.latestAccuracyQuestionRange=rangeText(target);
          if(field==='latestDurationMinutes')target.latestDurationQuestionRange=rangeText(target);
        }
      });
    } });
    keyQuestions.append(element('summary', '本组重点题目'));
    if(!outputLayout)keyQuestions.append(metrics);
    keyQuestions.append(keyChoices);
    if(!outputLayout)keyQuestions.append(keyStatus);
    window.PocketFocusReviewUI?.collection(keyChoices, material.id, groupIndex, dailyTask?.item.reviewLayoutId || session.reviewLayoutId);
    if(!outputLayout)content.append(keyQuestions);
    const progress = element('progress', '', 'group-progress');
    progress.max = material.groups.length;
    progress.value = number;
    progress.setAttribute('aria-label', `当前组位置：第${number}组，共${material.groups.length}组`);
    contextArea.append(progress);
    const task = element('section', '', 'current-task');
    // 捕获渲染时的断点，所有事件只通过保存后的 state 推进页面。
    const expected = {
      ...(dailyTask ? { roundId: dailyTask.round.id, index: dailyTask.round.index, taskIndex: dailyTask.round.taskIndex } : {}),
      materialId: session.materialId,
      currentGroupIndex: session.currentGroupIndex,
      currentStep: session.currentStep,
      currentRunIndex: session.currentRunIndex,
      mode: session.mode,
      sessionType: isDailyReview ? 'daily-reverse' : isMaterialReview ? 'material-review' : 'learning'
    };
    function actionButton(text, action) {
      const button = element('button', text);
      button.type = 'button';
      button.disabled = !!sourceContext;
      button.addEventListener('click', () => {
        if (isDailyReview) {
          if (saveDaily(next => daily.transition(next, action, expected))) afterDailyStep();
        } else commit(next => executor.transition(next, action, expected));
      });
      return button;
    }
    function renderVideoContents(container) {
      container.append(element('h3', '当前任务', 'task-eyebrow'), element('span', 'VIDEO', 'step-badge'));
      window.PocketReviewUI.videoIntroduction(container,{materialId:material.id,groupKey:group.id || JSON.stringify([session.currentGroupIndex,group.start,group.end])});
      window.PocketReviewUI.videoFurtherStages(container);
      container.append(renderMaterialLink(material, expected, 'video'));
    }
    if (session.currentStep === 'output') {
      const viewKey = JSON.stringify(expected);
      if (outputViewKey !== viewKey) { outputViewKey = viewKey; outputView = isDailyReview ? dailyOutputRestore : ''; dailyOutputRestore = ''; }
      const records=element('section','','output-records');records.append(metrics,keyStatus,keyQuestions);
      window.PocketReviewUI.output(task, {
        reviewGuidance: isDailyReview || isMaterialReview || session.mode === 'review',
        guidanceKey: 'learning:'+JSON.stringify(expected),
        records,
        view: outputView, video: renderVideoContents,
        outputLinks: () => renderMaterialLink(material, expected, 'output'),
        videoLinks: () => renderMaterialLink(material, expected, 'video'),
        onView: name => {
          outputView = name;
          window.PocketNavigation?.remember({page:isDailyReview ? 'daily-review' : 'learning',outputPage:name,sourceContext});
        },
        complete: () => actionButton('输出达标 → 下一步', 'outputDone')
      });
    } else if (session.currentStep === 'groupComplete') {
      task.append(element('h3', `第${number}组本轮完成`, 'completion-title'), element('p', `题目 ${window.PocketGrouping.displayRange(material,group)}`, 'completion-note'),
        element('p', `输出 ${run.outputCompleted ? '✓' : '未完成'}`, 'completion-check'));
      const button = actionButton('继续', 'continue');
      task.append(button);
    } else {
      task.append(element('p', '当前学习阶段无法识别，请检查本机学习数据。'));
    }
    if(outputLayout){outputLayout.append(contextArea,task);content.append(outputLayout);}
    else content.append(task);
  }

  function renderGlobalReview() {
    window.PocketVideoLearningUI?.home();
    const history = window.PocketHistory;
    const reviewed = history.getReviewMaterials(state);
    const counts=window.PocketMaterialReview.counts(state);
    document.getElementById('pending-count').textContent = '已学 Group：'+counts.total+'组';
    document.getElementById('review-count').textContent = '已学资料：'+reviewed.length+'条';
    const done=document.getElementById('review-completed-count');
    const pending=document.getElementById('review-pending-group-count');
    if(done)done.textContent='本轮已复习：'+counts.done+'组';
    if(pending)pending.textContent='本轮待复习：'+counts.pending+'组';
    const reviewButton=document.getElementById('start-review-button');
    reviewButton.disabled=counts.available===0;
    setMaterialReviewButtonLabel(reviewButton);
    const list = document.getElementById('review-materials');
    list.replaceChildren();
    const focusEntry = document.getElementById('focus-review-entry');
    if (focusEntry) {
      focusEntry.replaceChildren();
      focusEntry.setAttribute('role', 'region'); focusEntry.setAttribute('aria-labelledby', 'today-review-heading');
      const header = element('div', '', 'today-review-header');
      const title = element('h3', '今日复习'); title.id = 'today-review-heading';
      const recent = element('div', '', 'data-management-help'); recent.id = 'review-admission-status'; recent.setAttribute('role', 'status');
      header.append(title, recent);
      const actions = element('div', '', 'today-review-actions');
      focusEntry.append(header, element('p', '新增资料前，完成以下任意一种复习即可。', 'today-review-hint'), actions);
      appendSelectedReviewButton(actions);
      appendDailyReviewButton(actions, 'daily-reverse-review-entry');
      window.PocketFocusReviewUI?.entry(actions, focusEntry);
    } else { appendSelectedReviewButton(list); appendDailyReviewButton(list, 'daily-reverse-review-entry'); }
    refreshAdmissionStatus();
    const timestamp = state.review.lastReviewedAt;
    const time = document.getElementById('review-time');
    time.textContent = timestamp === null ? '暂无记录' : new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).format(new Date(timestamp));
    if (timestamp !== null) time.dateTime = new Date(timestamp).toISOString();
    else time.removeAttribute('datetime');
  }

  function setMaterialReviewButtonLabel(button) {
    if (state.materialReviewSession && state.materialReviewSession.currentStep !== 'queueComplete') {
      button.textContent = '继续复习';
    } else {
      button.replaceChildren(element('span', '当天新学资料复习'));
    }
  }

  function renderLearnedContent() {
    heading.textContent='已学内容区';
    const counts=window.PocketMaterialReview.counts(state);
    content.append(element('p','已学资料：'+window.PocketHistory.getReviewMaterials(state).length+'条'),
      element('p','已学 Group：'+counts.total+'组'),element('p','本轮已复习：'+counts.done+'组'));
    const pendingFold = element('details', '', 'learned-content-fold');
    pendingFold.append(element('summary','本轮待复习：'+counts.pending+'组'));
    const list = element('ul', '', 'learned-materials');
    const savedOrder = [...(state.dailyReverseReview?.saveOrder || [])];
    state.materials.forEach(material => { if (!savedOrder.includes(material.id)) savedOrder.push(material.id); });
    window.PocketHistory.getReviewMaterials(state)
      .sort((a, b) => savedOrder.indexOf(b.id) - savedOrder.indexOf(a.id))
      .forEach(material => { const item = element('li'); appendMaterialName(item, material); list.append(item); });
    pendingFold.append(list);
    content.append(pendingFold);
    const reminder = element('p', '今日新增资料前，可完成每日正序复习或有效重点 Group 复习，任选一种。', 'review-entry-reminder');
    reminder.id = 'review-entry-reminder';
    if (daily?.shouldAnimate(state)) reminder.className += ' daily-review-attention';
    content.append(reminder);
    const start=element('button');
    setMaterialReviewButtonLabel(start);
    start.type='button';start.disabled=!counts.available;
    start.addEventListener('click',()=>commit(next=>window.PocketMaterialReview.open(next)));content.append(start);
    {
      const add=element('button','新增资料 →');add.type='button';add.addEventListener('click',beginMaterial);content.append(add);
    }
  }

  function refreshDailyReviewButton(button) {
    const needed = daily.needsReview(state), hasMaterials = daily.learned(state).length > 0;
    button.textContent = button.id === 'daily-reverse-review-entry' ? '正序复习全部' : needed && state.dailyReverseReview?.round?.day === daily.day() ? '继续每日正序复习' : !needed && hasMaterials ? '今日正序复习已完成' : '每日正序复习';
    if(button.id==='daily-reverse-review-entry'){
      const count=window.PocketReviewAdmission?.entryCounts(state).daily || 0;
      const label=element('span',`${count}次`,'focus-review-entry-count');label.hidden=count===0;
      button.replaceChildren(element('span','正序复习全部','focus-review-entry-title'),label);
    }
    button.disabled = button.id === 'daily-reverse-review-entry' ? false : !hasMaterials || !needed;
    button.className = 'secondary' + (daily.shouldAnimate(state) ? ' daily-review-attention' : '');
  }
  function refreshDailyReviewAttention() {
    refreshAdmissionStatus();
    if (!daily || document.hidden) return;
    const reminder = document.getElementById('review-entry-reminder');
    if (reminder) reminder.className = 'review-entry-reminder' + (daily.shouldAnimate(state) ? ' daily-review-attention' : '');
    for (const id of ['daily-reverse-review-entry', 'daily-reverse-review-button']) {
      const button = document.getElementById(id);
      if (button) { try { refreshDailyReviewButton(button); } catch (_) { button.className = 'secondary'; } }
    }
  }
  function appendDailyReviewButton(container, id) {
    if (!daily) return;
    const button = element('button', '每日正序复习', 'secondary'); button.id = id; button.type = 'button';
    try { refreshDailyReviewButton(button); }
    catch (error) { button.disabled = true; container.append(element('p', error.message)); }
    button.addEventListener('click', () => {
      if (!saveDaily(next => { daily.markClicked(next); window.PocketReviewAdmission?.markClicked(next, 'daily'); })) return;
      refreshDailyReviewAttention();
      if (saveDaily(next => {daily.start(next);if(id==='daily-reverse-review-entry')window.PocketReviewAdmission?.trackEntry(next,'daily');})) { dailyView = true; learnedView = false; homeView = false; sourceContext = null; render(); }
    });
    const hint = element('p', '今日新增资料前，可完成每日正序复习或有效重点 Group 复习，任选一种。', 'data-management-help');
    if (id === 'daily-reverse-review-entry') container.append(button);
    else container.append(button, hint);
  }
  function appendSelectedReviewButton(container) {
    const button=element('button','','secondary');button.id='selected-review-entry';button.type='button';
    const namespace='http://www.w3.org/2000/svg',icon=document.createElementNS(namespace,'svg'),path=document.createElementNS(namespace,'path');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    path.setAttribute('d','m3 6 1.5 1.5L7 5M10 6h11M3 12l1.5 1.5L7 11M10 12h11M3 18l1.5 1.5L7 17M10 18h11');icon.append(path);
    const count=window.PocketReviewAdmission?.entryCounts(state).selected || 0;
    const label=element('span',`${count}次`,'focus-review-entry-count');label.hidden=count===0;
    button.append(icon,element('span','自主选择复习组合','focus-review-entry-title'),label);button.addEventListener('click',openMaterialsDialog);container.append(button);
  }
  function refreshAdmissionStatus() {
    const attention=homeReviewAttention();refreshHomeShortcuts(attention);
    const materialsButton = document.getElementById('learned-material-details');
    if (materialsButton) materialsButton.className = 'secondary material-list-entry';
    const selectedButton = document.getElementById('selected-review-entry');
    if (selectedButton) {
      try { selectedButton.className = 'secondary' + (attention.selected ? ' daily-review-attention' : ''); }
      catch (_) { selectedButton.className = 'secondary'; }
    }
    const parent = document.getElementById('focus-review-entry');
    if (!parent || !window.PocketReviewAdmission) return;
    const focusButton = document.getElementById('focus-review-home-button');
    if (focusButton) {
      try { focusButton.className = 'secondary' + (attention.focus ? ' daily-review-attention' : ''); }
      catch (_) { focusButton.className = 'secondary'; }
    }
    let summary = document.getElementById('review-admission-status');
    if (!summary) { summary = element('div', '', 'data-management-help'); summary.id = 'review-admission-status'; summary.setAttribute('role', 'status'); parent.append(summary); }
    try { summary.replaceChildren(element('p', window.PocketReviewAdmission.lines(state)[0].replace('最近点击：每日正序复习', '最近：正序复习全部').replace('最近点击：', '最近：'))); }
    catch (error) { summary.textContent = error.message; }
  }
  function trackName(node, material, format, property = 'textContent') {
    const update = current => { if (property === 'aria-label') node.setAttribute(property, format(current)); else node[property] = format(current); };
    update(material);
    if (!titleNodes.has(material.id)) titleNodes.set(material.id, new Set());
    titleNodes.get(material.id).add(update);
    return node;
  }
  function appendMaterialName(container, material) {
    const label = trackName(element('span'), material, m => `${m.subject} · ${m.title}`);
    const open = element('button', '', 'video-link-edit'); open.type = 'button'; open.append(label);
    trackName(open, material, m => `查看「${m.title}」资料详情`, 'aria-label');
    open.addEventListener('click', () => { closeMaterialsDialog(); renderMaterialDetail(material.id); });
    container.append(open);
  }

  function appendMetadataEditor(container, id) {
    const material = state.materials.find(item => item.id === id);
    for (const [key, label] of [['subject', '学科'], ['title', '资料名称']]) {
      const input = field(container, 'edit-material-' + key, label, material[key], '请输入' + label);
      const status = element('p', '', 'field-error'); status.setAttribute('role', 'status');
      container.append(status);
      const save = () => {
        const current = state.materials.find(item => item.id === id);
        if (input.value.trim() && input.value.trim() === current?.[key]) { input.value = current[key]; return; }
        try {
          state = storage.updateMaterialMetadata(state, id, key, input.value);
          const updated = state.materials.find(item => item.id === id);
          input.value = updated[key];
          for (const update of titleNodes.get(id) || []) update(updated);
          status.textContent = label + '已自动保存。';
        } catch (error) {
          input.value = current?.[key] || '';
          status.textContent = '保存失败：' + error.message;
        }
      };
      input.addEventListener('input', () => { status.textContent = ''; });
      input.addEventListener('blur', save);
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); save(); }
      });
    }
  }

  function renderMaterialDetail(id) {
    const material = state.materials.find(item => item.id === id);
    if (!material) return;
    dailyView = false; homeView = false; learnedView = true; newMaterialLocked = false;
    heading.textContent = '资料详情'; content.hidden = false; content.replaceChildren();
    startButton.hidden = true;
    window.PocketNavigation?.remember({ page: 'learned-content' });
    content.append(trackName(element('h3'), material, m => `${m.subject} · ${m.title}`));
    content.append(element('p',`题号范围：${material.groups.some(group=>group.questionSources) ? material.groups.map(group=>window.PocketGrouping.displayRange(material,group)).join('；') : material.questionRange}`));
    const list = element('ul', '', 'group-list');
    material.groups.forEach((group, index) => {
      const item = element('li', `第${index + 1}组：${window.PocketGrouping.displayRange(material,group)} · ${group.executionCompleted ? '已学习' : '未学习'}`);
      list.append(item);
    });
    content.append(list);
    const change = element('button', '更改资料', 'secondary'); change.type = 'button';
    const area = element('div');
    change.addEventListener('click', () => {
      area.replaceChildren();
      appendMetadataEditor(area, id);
      const summaryRow = element('div', '', 'material-summary-actions');
      const summaryEntry = element('button', '重点题号总结', 'secondary material-action-note'); summaryEntry.type = 'button';
      const summaryPanel = element('section'); summaryPanel.id = 'material-question-summary-panel'; summaryPanel.hidden = true;
      summaryEntry.setAttribute('aria-controls', summaryPanel.id); summaryEntry.setAttribute('aria-expanded', 'false');
      const summaryLabel = element('label', '重点题号总结'); summaryLabel.setAttribute('for', 'material-question-summary');
      const summaryInput = element('textarea', '', 'material-summary-text'); summaryInput.id = 'material-question-summary'; summaryInput.rows = 8;
      summaryInput.placeholder = '独立做的时候可以写入有问题的题号，看视频重点看这些题号';
      let lastSavedSummary = '';
      const summaryStatus = element('p', '', 'field-error'); summaryStatus.setAttribute('role', 'status');
      try { lastSavedSummary = storage.readMaterialSummary(id); summaryInput.value = lastSavedSummary; }
      catch (failure) { summaryInput.readOnly = true; summaryStatus.textContent = failure.message; }
      summaryInput.addEventListener('input', () => {
        try {
          state = storage.updateMaterialSummary(id, summaryInput.value, lastSavedSummary);
          lastSavedSummary = summaryInput.value; summaryStatus.textContent = '已自动保存';
        } catch (failure) { summaryStatus.textContent = '尚未保存：' + failure.message; }
      });
      summaryEntry.addEventListener('click', () => {
        summaryPanel.hidden = !summaryPanel.hidden;
        summaryEntry.setAttribute('aria-expanded', String(!summaryPanel.hidden));
      });
      summaryPanel.append(summaryLabel, summaryInput, summaryStatus); summaryRow.append(summaryEntry);
      try { window.PocketGrouping.assertAppendAvailable(state, id); }
      catch (error) { area.append(summaryRow, summaryPanel, element('p', error.message, 'field-error')); return; }
      const appendEntry = element('button', '追加题目与分组', 'secondary material-action-append'); appendEntry.type = 'button';
      const appendPanel = element('section'); appendPanel.id = 'append-groups-panel'; appendPanel.hidden = true;
      appendEntry.setAttribute('aria-controls', appendPanel.id); appendEntry.setAttribute('aria-expanded', 'false');
      appendEntry.addEventListener('click', () => {
        appendPanel.hidden = !appendPanel.hidden;
        appendEntry.setAttribute('aria-expanded', String(!appendPanel.hidden));
      });
      const appendIcon = pathData => {
        const icon = document.createElementNS('http://www.w3.org/2000/svg','svg'), path = document.createElementNS('http://www.w3.org/2000/svg','path');
        icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true'); icon.setAttribute('focusable','false');
        path.setAttribute('d',pathData); icon.append(path); return icon;
      };
      const appendTitle = element('h3','','append-panel-title'), titleIcon = element('span','','append-panel-icon');
      titleIcon.append(appendIcon('m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5'));
      appendTitle.append(titleIcon,element('span','追加题目与分组'));
      const lastGroupInfo = element('div','','append-last-group'), lastGroupLabel = element('p','','append-last-group-label');
      lastGroupLabel.append(appendIcon('M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'),element('span','当前最后一组'));
      const lastGroupRow = element('div','','append-last-group-row'), lastGroupRange = element('div','','append-last-group-range');
      lastGroupRange.append(element('span','题号','append-last-group-range-label'),element('span',window.PocketGrouping.displayRange(material,material.groups[material.groups.length - 1])));
      lastGroupRow.append(element('strong',`第${material.groups.length}组`,'append-last-group-number'),lastGroupRange);
      lastGroupInfo.append(lastGroupLabel,lastGroupRow); appendPanel.append(appendTitle,lastGroupInfo);
      const form = element('form'); form.noValidate = true;
      const sourceLabel = element('p','资料来源','append-source-label'), sourceChoice = element('input');
      sourceChoice.id = 'append-source-choice';
      sourceChoice.type = 'hidden'; sourceChoice.value = 'existing';
      sourceLabel.id = 'append-source-label';
      const sourceButtons = element('div','','append-source-options');
      sourceButtons.setAttribute('role','group'); sourceButtons.setAttribute('aria-labelledby',sourceLabel.id);
      const sourceOptions = [['existing','沿用原资料','M12 7c-3-3-7-3-10-2v15c3-1 7-1 10 2m0-15c3-3 7-3 10-2v15c-3-1-7-1-10 2V7'],
        ['new','填写新资料名称','M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M12 12v6m-3-3h6']].map(([value,title,pathData])=>{
        const option = element('button','','append-source-option'); option.type = 'button';
        const icon = document.createElementNS('http://www.w3.org/2000/svg','svg'), path = document.createElementNS('http://www.w3.org/2000/svg','path');
        icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true'); icon.setAttribute('focusable','false'); path.setAttribute('d',pathData); icon.append(path);
        const check = element('span','✓','append-source-check'); check.setAttribute('aria-hidden','true');
        option.setAttribute('aria-pressed',String(value === sourceChoice.value)); option.append(icon,element('span',title),check);
        sourceButtons.append(option); return {value,option};
      });
      form.append(sourceLabel,sourceChoice,sourceButtons);
      const sourceFields = element('div'); sourceFields.hidden = true;
      const sourceTitle = field(sourceFields,'append-source-title','新资料名称','','请输入本次追加题目的资料名称');
      const originalRange = field(sourceFields,'append-original-range','原资料实际题号范围','','例如：1-6 或 1-3, 7-9');
      sourceFields.append(element('p','直接填写原资料上的题号，后台自动编号；不同来源可以使用相同题号。','data-management-help'));
      form.append(sourceFields);
      const hasSources = material.groups.some(group=>group.questionSources);
      const range = field(form, 'append-question-range', '新增题号', '', '例如：16-20, 23, 25-30');
      const rangeCaption = form.children[form.children.length-2];
      const size = field(form, 'append-group-size', '每组题数', material.groupSize || 5, '例如：5', true);
      const regroupEntry = element('button', '改分组情况', 'secondary material-action-regroup'); regroupEntry.type = 'button';
      const regroupPanel = element('section','','grouping-ui-regroup'); regroupPanel.id = 'review-regroup-panel'; regroupPanel.hidden = true;
      regroupEntry.setAttribute('aria-controls', regroupPanel.id); regroupEntry.setAttribute('aria-expanded', 'false');
      regroupEntry.addEventListener('click', () => {
        regroupPanel.hidden = !regroupPanel.hidden;
        regroupEntry.setAttribute('aria-expanded', String(!regroupPanel.hidden));
        if (regroupPanel.hidden || regroupPanel.children.length) return;
        const current = state.materials.find(item => item.id === id);
        const expected = JSON.stringify(current);
        try {
          const layoutId = window.PocketGrouping.reviewId(current);
          const planned = window.PocketGrouping.reviewMaterial(current, layoutId);
          const info = element('div','','grouping-ui-info'), statistics = element('div','','grouping-ui-statistics');
          info.append(element('p','当前资料','grouping-ui-info-label'),element('p',current.title,'grouping-ui-material-title'));
          [['最新题目总数',window.PocketGrouping.materialNumbers(current).length],['当前复习分组数量',planned.groups.filter(group => group.questionsInactive !== true).length]].forEach(([label,value])=>{
            const statistic = element('div');statistic.append(element('span',label+'：','grouping-ui-info-label'),element('strong',String(value)));statistics.append(statistic);
          });
          info.append(statistics);
          const protection = element('p','','grouping-ui-protection');
          protection.append(groupingVisualIcon('M12 3 3 7v5c0 5 9 10 9 10s9-5 9-10V7l-9-4Zm-4 9 3 3 5-6'),element('span','只改变今后的复习分组，原学习分组、完成状态和历史记录保留。'));
          regroupPanel.append(groupingVisualTitle('改分组情况'),info,protection);
          const newSize = field(regroupPanel, 'review-group-size', '新的每组题数', current.reviewGrouping?.layouts.find(layout => layout.id === layoutId)?.groupSize || current.groupSize || 5, '例如：5', true);
          const estimate = element('p','','grouping-ui-estimate'), ranges = element('ul', '', 'group-list grouping-ui-preview'), notice = element('p', '', 'field-error grouping-ui-notice'); notice.setAttribute('role', 'alert');
          const confirm = element('button', '确认重新分组'); confirm.type = 'button';
          const cancelRegroup = element('button', '取消', 'secondary'); cancelRegroup.type = 'button';
          const refresh = () => {
            ranges.replaceChildren(); estimate.textContent = ''; confirm.disabled = true;
            try {
              const groups = window.PocketGrouping.previewRegroupSources(current, newSize.value);
              estimate.append(element('span','预计新分组数量：'),element('strong',String(groups.length)));
              groups.forEach((group, index) => {
                const item = groupingPreviewRow(index,window.PocketGrouping.displayRange(current,group));
                ranges.append(item);
              });
              window.PocketGrouping.assertRegroupAvailable(state, id);
              notice.textContent = ''; confirm.disabled = false;
            } catch (failure) { notice.textContent = failure.message; }
          };
          newSize.addEventListener('input', refresh);
          cancelRegroup.addEventListener('click', () => { regroupPanel.hidden = true; regroupPanel.replaceChildren(); regroupEntry.setAttribute('aria-expanded', 'false'); });
          confirm.addEventListener('click', () => {
            if (confirm.disabled) return;
            try {
              state = storage.updateState(state, next => window.PocketGrouping.regroup(next, id, newSize.value, expected));
              regroupPanel.hidden = true; regroupPanel.replaceChildren();
              regroupEntry.setAttribute('aria-expanded', 'false');
              showMessage('今后的复习分组已更新，原学习记录保持不变。');
            } catch (failure) { notice.textContent = failure.message; }
          });
          regroupPanel.append(estimate, ranges, notice, confirm, cancelRegroup); refresh();
        } catch (failure) { regroupPanel.append(element('p', failure.message, 'field-error grouping-ui-notice')); }
      });
      const error = element('p', '', 'field-error'); error.setAttribute('role', 'alert');
      const preview = element('ul', '', 'group-list');
      const save = element('button', '保存新增分组'); save.type = 'submit';
      const cancel = element('button', '取消', 'secondary'); cancel.type = 'button';
      cancel.addEventListener('click', () => { area.replaceChildren(); });
      const update = () => {
        preview.replaceChildren();
        try {
          const options = sourceChoice.value === 'new' ? window.PocketGrouping.actualAppend(material,originalRange.value,size.value,sourceTitle.value) : hasSources ? window.PocketGrouping.actualAppend(material,range.value,size.value,material.title,'material:'+material.id) : {range:range.value,source:undefined};
          const groups = window.PocketGrouping.previewAppendSources(material, options.range, size.value,options.source);
          groups.forEach((group, index) => {
            const item = element('li', `第${material.groups.length + index + 1}组${group.questionSources ? '' : '：'+rangeText(group)}`);
            window.PocketReviewUI.questionSources(item,material,group); preview.append(item);
          });
          error.textContent = ''; save.disabled = false; return true;
        } catch (failure) { error.textContent = failure.message; save.disabled = true; return false; }
      };
      range.addEventListener('input', update); size.addEventListener('input', update);
      const changeSource = () => {
        sourceFields.hidden = sourceChoice.value !== 'new';range.hidden = sourceChoice.value === 'new';rangeCaption.hidden = range.hidden;
        sourceOptions.forEach(({value,option})=>option.setAttribute('aria-pressed',String(value === sourceChoice.value)));
        update();
      };
      sourceChoice.addEventListener('change',changeSource);
      sourceOptions.forEach(({value,option})=>option.addEventListener('click',()=>{sourceChoice.value=value;changeSource();}));
      sourceTitle.addEventListener('input', update); originalRange.addEventListener('input', update);
      form.addEventListener('submit', event => {
        event.preventDefault(); if (save.disabled || !update()) return;
        try {
          state = storage.updateState(state, next => sourceChoice.value === 'new' ? window.PocketGrouping.appendActual(next,id,originalRange.value,size.value,sourceTitle.value) : hasSources ? window.PocketGrouping.appendActual(next,id,range.value,size.value,material.title,'material:'+material.id) : window.PocketGrouping.appendToMaterial(next, id, range.value, size.value));
          dailyView = false; learnedView = false; homeView = false; sourceContext = null; newMaterialLocked = false; newMaterialForm = null;
          render(); showMessage('新增分组已保存，继续原有学习流程。');
        } catch (failure) { error.textContent = failure.message; }
      });
      form.append(error, preview, save, cancel); appendPanel.append(form);
      summaryRow.prepend(appendEntry, regroupEntry);
      area.append(summaryRow, appendPanel, regroupPanel, summaryPanel); save.disabled = true;
    });
    const back = element('button', '返回已学内容', 'secondary'); back.type = 'button'; back.addEventListener('click', showLearnedContent);
    content.append(change, area, back);
  }

  function guideDaily(message) {
    dailyView = false; showLearnedContent(); showMessage(message);
    const button = document.getElementById('daily-reverse-review-entry') || document.getElementById('daily-reverse-review-button');
    button?.scrollIntoView?.({ block: 'center' }); button?.focus?.({ preventScroll: true });
  }
  function saveDaily(change) {
    try {
      state = storage.updateState(state, next => { if (change(next) === false) throw Error('本份资料已处理，请查看当前复习进度。'); });
      showMessage(''); return true;
    } catch (error) { showMessage(error.message); return false; }
  }
  function renderDailyReview() {
    heading.textContent = '每日正序复习'; startButton.hidden = true;
    const exit = element('button', '返回已学内容', 'secondary'); exit.type = 'button'; exit.addEventListener('click', showLearnedContent); content.append(exit);
    const round = state.dailyReverseReview?.round;
    if (!round || !daily.validRound(round) || round.day !== daily.day()) { content.append(element('p', '日期或复习进度已变化，请返回已学内容，主动开始今日复习。')); return; }
    if (daily.complete(round, daily.day())) { content.append(element('p', '今日正序复习已完成。原有复习状态保持独立。')); return; }
    if (round.order !== 'oldest-first') content.append(element('p', '本轮沿用已保存的复习顺序；下一轮按最早保存到最新保存执行。', 'data-management-help'));
    const material = daily.current(state);
    if (!material) { content.append(element('p', '本轮资料缺失或进度异常，未自动跳过，请先保留 JSON 并核查。')); return; }
    content.append(element('p', `${round.index + 1} / ${round.ids.length}`, 'assignment-title'), trackName(element('h3', '', 'material-title'), material, m => `${m.subject} · ${m.title}`));
    let active;
    try { active = daily.task(state); } catch (error) { content.append(element('p', error.message)); return; }
    if (!active) { content.append(element('p', '请返回已学内容，点击继续每日复习以建立独立分组任务。')); return; }
    renderExecutor({ sessionType: 'daily-reverse', materialId: material.id, currentGroupIndex: active.groupIndex,
      currentRunIndex: round.taskIndex, currentStep: 'output', mode: 'daily-reverse' }, material, active);
  }
  function afterDailyStep() {
      if (!daily.complete(state.dailyReverseReview?.round, daily.day())) { render(); return; }
      try {
        render(); // Completion is already durable; keep its page if navigation fails.
        dailyView = false;
        window.PocketLearning.startNewMaterial(); // Preserve both existing creation gates.
      } catch (error) {
        dailyView = true;
        showMessage('今日正序复习已完成并保存，无法打开新增资料页面：' + error.message);
      }
  }

  function render() {
    startButton.textContent = '正式开始学习新资料';
    // Independent entry: restoring another learning view must not hide quick input.
    const quickEntry = document.getElementById('quick-material-entry'); if (quickEntry) quickEntry.hidden = false;
    content.hidden = false;
    titleNodes.clear(); renderGlobalReview();
    content.replaceChildren();
    if (dailyView && daily) {
      const round = state.dailyReverseReview?.round;
      window.PocketNavigation?.setContext({ type: 'daily-reverse', roundId: round?.id, index: round?.index });
      renderDailyReview(); window.PocketNavigation?.remember({ page: 'daily-review', outputPage: outputView }); return;
    }
    const active = state.activeSessionType === 'material-review' ? state.materialReviewSession : state.currentSession;
    window.PocketNavigation?.setContext({type:state.activeSessionType || 'learning',
      materialId:active?.materialId || null,step:active?.currentStep || null,
      group:active?.currentGroupIndex ?? null,run:active?.currentRunIndex ?? null});
    if (newMaterialLocked) {
      startButton.hidden=true;
      newMaterialForm ||= { mode: 'new', currentStep: 'basic', currentGroupIndex: 0,
        draft: { subject: '', title: '', questionRange: '', groupSize: '', groups: [] } };
      const reason = creationBlock();
      if (reason) content.append(element('p', reason));
      const busy=getActiveSession() && !['materialComplete','complete'].includes(getActiveSession().currentStep);
      const back=element('button',busy ? '继续上次学习' : '返回已学内容区 →');back.type='button';
      back.addEventListener('click',()=>{if(busy){newMaterialLocked=false;homeView=false;render();}else showLearnedContent();});content.append(back);
      if (newMaterialForm.currentStep === 'grouping') renderGrouping(newMaterialForm);
      else renderBasic(newMaterialForm);
      window.PocketNavigation?.remember({page:'new-material-locked'});return;
    }
    if (learnedView) {
      startButton.hidden=true;renderLearnedContent();
      window.PocketNavigation?.remember({page:'learned-content'});return;
    }
    if (homeView) {
      heading.textContent = '当前学习区';
      const unfinishedMain=getActiveSession() && !['materialComplete','complete'].includes(getActiveSession().currentStep);
      const unfinishedReview=state.activeSessionType==='material-review' && state.materialReviewSession?.currentStep!=='queueComplete';
      const hasProgress = !!unfinishedMain || (unfinishedReview && !window.PocketMaterialReview.canCreate(state));
      content.append(element('p',hasProgress ? '上次学习进度已保存，可继续学习。' : '目前没有进行中的学习'));
      startButton.hidden = false;
      if (hasProgress) startButton.textContent = '继续上次学习';
      window.PocketNavigation?.remember({page:'home'});
      return;
    }
    window.PocketNavigation?.remember({page:'learning',outputPage:outputView,draftPage,sourceContext});
    if (sourceContext) {
      if (sourceContext.type === 'review-selection' || sourceContext.type === 'learned-content') {
        learnedView=true;renderLearnedContent();startButton.hidden=true;return;
      }
      const material = state.materials.find(item => item.id === sourceContext.materialId);
      if (material && ['basic','grouping'].includes(sourceContext.step)) {
        heading.textContent = sourceContext.step === 'basic' ? '新资料' : '分组设置';
        const form = element('form');
        const fields = sourceContext.step === 'basic' ?
          [['subject','学科',material.subject],['title','资料名称',material.title]] :
          [['question-range','题号范围',material.questionRange],['group-size','每组题数',String(material.groupSize)]];
        fields.forEach(([name,label,value]) => {const input=field(form,name,label,value,'');input.readOnly=true;if(name==='title')trackName(input,material,m=>m.title,'value');});
        form.addEventListener('submit',event => event.preventDefault());
        content.append(form);
        const resume = element('button','继续当前学习');resume.type='button';
        resume.addEventListener('click',() => {sourceContext=null;homeView=false;render();});content.append(resume);
        startButton.hidden=true;
        return;
      }
      const group = material?.groups[sourceContext.group];
      const run = group?.runs[sourceContext.run];
      if (material && run && ['output','groupComplete'].includes(sourceContext.step)) {
        startButton.hidden=true;
        renderExecutor({...active,materialId:material.id,currentGroupIndex:sourceContext.group,currentRunIndex:sourceContext.run,
          currentStep:sourceContext.step,mode:run.mode,sessionType:sourceContext.type},material);
        const inputs = content.querySelectorAll?.('input, textarea, form button') || [];
        inputs.forEach(node => {node.disabled=true;});
        return;
      }
      sourceContext=null;
    }
    if (state.activeSessionType === 'review-selection' || state.activeSessionType === 'learned-content') {
      startButton.hidden=true;renderLearnedContent();return;
    }
    if (state.activeSessionType === 'material-review') {
      startButton.hidden = true;
      const session = state.materialReviewSession;
      const material = session && state.materials.find(item => item.id === session.materialId);
      if (session && (material || session.currentStep==='queueBlocked' || session.currentStep==='queueComplete')) renderExecutor(session, material);
      return;
    }
    const session = getActiveSession();
    startButton.hidden = !!session;
    heading.textContent = '当前学习区';
    if (!session) {
      content.append(element('p', '目前没有进行中的学习'));
      return;
    }
    const material = state.materials.find(item => item.id === session.materialId);
    if (material && material.groups && material.groups.length) {
      renderExecutor(session, material);
    }
    else if (session.currentStep === 'grouping') {
      if (draftPage === 'basic') renderBasic(session);
      else renderGrouping(session);
    }
    else {
      renderBasic(session);
    }
  }

  document.getElementById('reset-data-button')?.addEventListener('click', async () => {
    const button = document.getElementById('reset-data-button');
    const status = document.getElementById('local-reset-status');
    try {
      const deletion = window.PocketDataDeletion;
      if (!deletion) throw Error('本机清空保护尚未就绪，请刷新后重试。');
      const preview = deletion.preview(), count = preview.counts;
      const text = `将清空当前设备的学习记录：\nMaterial：${count.materials}\nGroup：${count.groups}\nRun：${count.runs}\n\nFirebase 最新备份、历史版本和账号不会删除；其他设备及导出的 JSON 文件不受影响。清空后自动云端备份暂停。\n\n请输入 CLEAR：`;
      if (window.prompt(text) !== 'CLEAR') return;
      if (!window.confirm('再次确认：清空本机学习数据？\nFirebase 云端备份保留，自动备份将暂停。')) return;
      button.disabled = true;
      if (status) status.textContent = '正在暂停自动备份并清空本机记录，请稍候…';
      const message = await deletion.clearLocal(preview.raw);
      if (status) status.textContent = message;
      window.location.reload();
    } catch (error) {
      if (status) status.textContent = error.message;
      showMessage(error.message);
    } finally { button.disabled = false; }
  });
  document.getElementById('start-review-button').addEventListener('click',()=>commit(next=>window.PocketMaterialReview.open(next)));
  function beginMaterial() {
    try { if (needsAdmission(state)) {
      dailyView=false;newMaterialLocked=true;learnedView=false;homeView=false;sourceContext=null;
      window.PocketNavigation?.hideTools();render();showMessage(daily.MESSAGE);return true;
    } }
    catch (error) { showMessage(error.message); return false; }
    const active = getActiveSession();
    if (state.activeSessionType !== 'material-review' && active?.draft && ['basic', 'grouping'].includes(active.currentStep)) {
      dailyView=false;newMaterialLocked=false;learnedView=false;homeView=false;sourceContext=null;
      window.PocketNavigation?.hideTools();render();return true;
    }
    const busy=getActiveSession() && !['materialComplete','complete'].includes(getActiveSession().currentStep);
    if (busy || !window.PocketMaterialReview.canCreate(state)) {
      dailyView=false;newMaterialLocked=true;learnedView=false;homeView=false;sourceContext=null;
      window.PocketNavigation?.hideTools();render();return true;
    }
    sourceContext = null;
    homeView = false;
    draftPage = null;
    return commit(next => {
      daily?.assertCanCreate(next);
      if (!window.PocketMaterialReview.canCreate(next)) throw Error('请先完成已学内容的资料间倒序复习，再新增资料。');
      const timestamp = Date.now();
      let id = `material-${timestamp}`;
      let suffix = 0;
      while (next.materials.some(item => item.id === id) || next.currentSession?.materialId === id) {
        id = `material-${timestamp}-${++suffix}`;
      }
      next.currentSession = {
        materialId: id,
        mode: 'new', currentGroupIndex: 0, currentStep: 'basic', createdAt: timestamp,
        draft: { subject: '', title: '', questionRange: '', groupSize: '', groups: [] }
      };
      next.activeSessionType = 'learning';
    });
  }
  startButton.addEventListener('click', () => {
    const unfinishedMain=getActiveSession() && !['materialComplete','complete'].includes(getActiveSession().currentStep);
    const unfinishedReview=state.activeSessionType==='material-review' && state.materialReviewSession?.currentStep!=='queueComplete';
    if (homeView && (unfinishedMain || (unfinishedReview && !window.PocketMaterialReview.canCreate(state)))) {
      homeView = false;
      render();
      return;
    }
    if (unfinishedMain) return;
    beginMaterial();
  });
  function homeReviewAttention() {
    let common=false,focus=false;
    try{common=!!daily?.shouldAnimate(state);}catch(_) {}
    try{focus=!!window.PocketReviewAdmission?.shouldAnimateFocus(state);}catch(_) {}
    return {selected:common,daily:common,focus};
  }
  function refreshHomeShortcuts(attention=homeReviewAttention()) {
    const reviewAttention=attention.selected || attention.daily || attention.focus;
    for(const panel of ['learned','review','video','grouping']){
      const button=document.getElementById('home-'+panel+'-shortcut');if(!button)continue;
      button.className='home-shortcut'+(activeHomePanel===panel?' is-selected':'')+(panel==='review' && reviewAttention?' daily-review-attention':'');
      button.setAttribute('aria-expanded',String(activeHomePanel===panel));
    }
  }
  function renderHomeGrouping() {
    const host=document.getElementById('home-grouping-content'),title=document.getElementById('home-grouping-heading');
    if(!host)return;
    host.replaceChildren();
    const notice=document.getElementById('home-grouping-notice');notice.textContent=creationBlock();
    if(state.currentSession?.draft && ['basic','grouping'].includes(state.currentSession.currentStep)){
      const resume=element('button','继续已有资料设置');resume.type='button';resume.addEventListener('click',beginMaterial);host.append(resume);return;
    }
    newMaterialForm ||= {mode:'new',currentStep:'basic',currentGroupIndex:0,draft:{subject:'',title:'',questionRange:'',groupSize:'',groups:[]}};
    if(newMaterialForm.currentStep==='grouping')renderGrouping(newMaterialForm,host,title);
    else renderBasic(newMaterialForm,host,title,renderHomeGrouping);
    homeGroupingReady=true;
  }
  function setHomePanel(panel) {
    activeHomePanel=panel;
    const area=document.getElementById('home-panel-area');if(!area)return;
    area.hidden=panel===null;
    for(const name of ['learned','review','video','grouping']){
      const node=document.getElementById('home-'+name+'-panel');if(node)node.hidden=name!==panel;
    }
    if(panel==='grouping' && !homeGroupingReady)renderHomeGrouping();
    refreshHomeShortcuts();
  }
  const reviewShortcut=document.getElementById('home-review-shortcut');
  const reviewPanel=document.getElementById('home-review-panel');
  if(reviewShortcut&&reviewPanel)reviewShortcut.after(reviewPanel);
  for(const panel of ['learned','review','video','grouping']){
    document.getElementById('home-'+panel+'-shortcut')?.addEventListener('click',()=>{
      if(panel==='video')openVideoPanel();
      else if(panel==='grouping' && activeHomePanel!==panel)openHomeGrouping();
      else setHomePanel(activeHomePanel===panel?null:panel);
    });
  }
  document.getElementById('home-panel-close')?.addEventListener('click',()=>setHomePanel(null));
  function showHome() {
    dailyView = false;
    newMaterialLocked=false;learnedView=false;
    sourceContext = null;
    homeView = true;
    window.PocketNavigation?.hideTools();
    render();
  }
  function openHomeGrouping() {
    window.PocketNavigation?.checkpoint();
    if(!homeView || document.getElementById('pocket-main').hidden)showHome();
    setHomePanel('grouping');
    document.getElementById('home-panel-area')?.scrollIntoView?.({block:'start'});
  }
  function openVideoPanel() {window.PocketStudyGuides.openVideo();}
  function openStagedVideo() {
    const source=window.PocketNavigation.taskView() || {page:'learning'};
    window.PocketNavigation.navigate({page:source.page,subject:source.subject,focusGroup:source.focusGroup,outputPage:'video'});
    const video=document.getElementById('video-learning-view');
    if(!video || video.hidden){
      window.PocketNavigation.back();setHomePanel('video');
      showMessage('当前没有可进入的有效 Group/Run，请先继续原学习任务，再进入分阶段视频学习。');
      return false;
    }
    return true;
  }
  window.PocketLearning = Object.freeze({ startNewMaterial: beginMaterial, showHome, openHomeGrouping, openVideoPanel, openStagedVideo, resume: () => {dailyView=false;learnedView=false;newMaterialLocked=false;homeView=false;render();} });
  window.PocketNavigation?.register('home',showHome);
  window.PocketNavigation?.register('learning',view => {
    dailyView = false;
    homeView=false;
    learnedView=false;newMaterialLocked=false;
    sourceContext = view.sourceContext || null;
    draftPage = view.draftPage === 'basic' ? 'basic' : null;
    if (['video','questions',''].includes(view.outputPage)) {
      const session = state.activeSessionType === 'material-review' ? state.materialReviewSession : state.currentSession;
      if (session?.currentStep === 'output') {
        outputView = view.outputPage;
        outputViewKey = JSON.stringify({materialId:session.materialId,currentGroupIndex:session.currentGroupIndex,
          currentStep:session.currentStep,currentRunIndex:session.currentRunIndex,mode:session.mode,
          sessionType:state.activeSessionType === 'material-review' ? 'material-review' : 'learning'});
      }
    }
    render();
  });
  window.PocketNavigation?.register('listening',continueAfterListening);
  function showLearnedContent() {
    dailyView = false;
    learnedView=true;newMaterialLocked=false;homeView=false;sourceContext=null;
    window.PocketNavigation?.hideTools();render();
  }
  window.PocketNavigation?.register('learned-content',showLearnedContent);
  window.PocketNavigation?.register('daily-review', view => { dailyView = true; homeView = false; learnedView = false; outputViewKey = ''; dailyOutputRestore = view.outputPage || ''; render(); });
  window.PocketNavigation?.register('new-material-locked',()=>{dailyView=false;newMaterialLocked=true;learnedView=false;homeView=false;render();});
  let postLoadListenersInstalled = false;
  window.PocketSyncMemory = Object.freeze({ acceptVerifiedRead(raw) { state = storage.resumeVerifiedRead(raw); installPostLoadListeners(); showMessage(''); }, apply(incoming, options = {}) {
    const scroll = window.scrollY;
    state = JSON.parse(JSON.stringify(incoming));
    newMaterialForm = null; draftPage = null; outputViewKey = ''; dailyOutputRestore = '';
    if (options.deferNavigation === true) {
      const active = state.activeSessionType === 'material-review' ? state.materialReviewSession : state.currentSession;
      window.PocketNavigation?.setContext({type:state.activeSessionType || 'learning',materialId:active?.materialId || null,
        step:active?.currentStep || null,group:active?.currentGroupIndex ?? null,run:active?.currentRunIndex ?? null});
      return;
    }
    if (window.PocketNavigation?.refresh) window.PocketNavigation.refresh(render); else render();
    window.scrollTo?.(0, scroll);
  } });
  // 第一阶段测试 session 没有正式资料，保留其 ID，转成可恢复的新资料草稿。
  const legacy = getActiveSession();
  if (legacy && !legacy.draft && !state.materials.some(item => item.id === legacy.materialId)) {
    commit(next => {
      next.currentSession.currentStep = 'basic';
      next.currentSession.draft = { subject: '', title: '', questionRange: '', groupSize: '', groups: [] };
    }, false);
    // 保存失败时保留原数据，并等待刷新重试，避免渲染不存在的草稿。
    if (!state.currentSession.draft) return;
  }
  const needsGroupState = executor.needsInitialization(state);
  if (needsGroupState && !commit(next => executor.initializeGroups(next), false)) {
    render();
    return;
  }
  if (window.PocketHistory.needsInitialization(state) && !commit(next => window.PocketHistory.initialize(next), false)) {
    showMessage('保存失败，资料完成状态尚未保存。请刷新后重试。');
    return;
  }
  if (window.PocketMaterialReview.needsInitialization(state) &&
      !commit(next => window.PocketMaterialReview.initialize(next), false)) return;
  if (executor.needsVideoUpgrade(state) && !commit(next => executor.upgradeVideoSteps(next), false)) {
    showMessage('原 VIDEO 断点转换保存失败，原进度仍保留，请刷新重试。');
    return;
  }
  // Recover a close or failed save between completion and the next-material snapshot.
  if (state.materialReviewSession?.currentStep === 'materialCompletePending' &&
      !commit(next => window.PocketMaterialReview.advanceQueue(next), false)) return;
  render();
  showMessage(storage.getNotice());
  installPostLoadListeners();
  function installPostLoadListeners() {
  if (postLoadListenersInstalled) return;
  postLoadListenersInstalled = true;
  window.addEventListener?.('pocket-local-test-cleared', () => {
    window.PocketLocalTestTools.assertAllowed();
    window.PocketNavigation.resetLocalTest();
    state = storage.loadState();
    newMaterialForm = null; draftPage = null; dailyView = false; dailyOutputRestore = '';
    outputViewKey = ''; outputView = '';
    showHome(); showMessage(''); window.scrollTo?.(0, 0);
  });
  // Daily review gates creation only; page restore/focus must preserve the current task.
  window.addEventListener?.('focus', refreshDailyReviewAttention);
  window.addEventListener?.('pageshow', refreshDailyReviewAttention);
  document.addEventListener?.('visibilitychange', refreshDailyReviewAttention);
  window.addEventListener?.('pocket-daily-test-date-change', () => {
    if (dailyView || learnedView || newMaterialLocked) render();
    else renderGlobalReview();
  });
  }
})();

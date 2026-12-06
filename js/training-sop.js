/* pocket-build */
globalThis.PocketBuild?.register("js/training-sop.js", "2026.12.06-archive-diag.1-2a56e762dadf", "97fedb19216457b9850c331307885eea1bbc41423e01626c7a1bc8edda0fe521");
(function () {
  'use strict';
  const pocketLocalStore = globalThis.PocketEnvironment.requireStorage();
  // SOP navigation restores the DOM; breakthrough explicitly starts a new material.
  const get = id => document.getElementById(id);
  const pocket = get('pocket-main');
  const practice = get('practice-tool');
  const entry = get('practice-readiness-button');
  const tool = document.createElement('main');
  tool.id = 'training-sop'; tool.className = 'practice-tool'; tool.hidden = true;
  document.body.append(tool);
  const key = 'pocket-training-sop-model-v1';
  const fields = ['status', 'purpose', 'parent', 'child', 'materials'];
  const recallTemplate = `下面是我的学习笔记，请根据笔记内容：
不要一下子全都回答，而是先回答第1个问题，我反馈，然后慢慢往下面方向带

1. 理解： 请用通俗易懂的口语化语言教会我真正理解这些知识，思考产生这个知识是为了解决什么问题
如果我是小孩我会怎么思考容易理解？
如果我是专业的人呢？
我如何用一句话口语化总结心得

2. 记忆： 请教我如何理解性地记住这些知识，并且能够独立回忆。
我如何用一句话口语化总结心得

3、地图：如果我在脑海中回忆笔记内容，回忆的地图是什么样的？

3. 考试： 如果你是出题人，你会怎样考查这些知识？
4. 检测： 请根据笔记内容出一套测试卷，检测我是否真正掌握。
5.运用：我如何运用这些知识在该领域进行创新型思考和实践应用。
严格要求： 试卷题目、答案和解析都必须以我提供的笔记为依据。请先认真学习和理解笔记，再根据笔记内容出题和解答，不要随意编造或超出笔记范围。

试卷分为两种形式：

- 形式一｜互动检测： 你现场出题，我现场选择或回答。每次回答后，你判断正误、讲解原因，帮助我边做题边理解学习。
- 形式二｜整理复习： 形式一全部答完后，把形式一中出现过的题目和答案解析整理成两个独立区域：前面统一为「题目区」，末端统一为「答案解析区」。方便我直接复制到笔记后面，以后遮住答案复习重做。`;
  const labels = ['当前状态', '目的', '母链', '子链', '已有资料'];
  const template = "请根据我的「达标—能力链模型」为当前学习目的构建训练模型。\r\n\r\n【我的输入】\r\n\r\n① 当前状态：\r\n{当前状态}\r\n\r\n② 目的：\r\n{目的}\r\n\r\n③ 母链：\r\n{母链}\r\n\r\n④ 子链：\r\n{子链}\r\n\r\n⑤ 已有资料：\r\n{已有资料}\r\n\r\n\r\n【请严格按照以下逻辑分析】\r\n\r\n一、达标准\r\n\r\n进入一个学习目标以后，先说明：\r\n① 当前状态\r\n② 目的\r\n③ 已有资料\r\n\r\n然后确定：最终达标标准是什么？\r\n\r\n核心问题：\r\n如果我真的练成了，我应该能够独立做到什么？\r\n\r\n例如：\r\n知识点 → 脱离资料能熟练默写、口语化讲明白。\r\n题目 → 能在合理时间内独立、稳定、正确完成。\r\n\r\n\r\n二、能力链\r\n\r\n确定达标标准以后，再问：\r\n\r\n我要达到这个标准，\r\n背后需要哪些能力连续工作？\r\n\r\n母链：\r\n根据学习一个陌生学科时，\r\n从该学科对应的所有课程内容中，\r\n提纯出一条学科能力链。\r\n\r\n子链：\r\n针对该学科中具体的一门课程，\r\n提纯出当前课程能力链，\r\n并允许根据真实训练动态自适应修改。\r\n\r\n能力 A → 能力 B → 能力 C → …… → 最终表现\r\n\r\n每个能力节点说明：\r\n\r\n① 它解决现实中的什么问题？\r\n② 它锻炼什么核心能力？\r\n③ 它弱的时候，我实际会出现什么表现？\r\n\r\n\r\n三、最小补强操作\r\n\r\n结合：\r\n\r\n当前状态 + 已有资料 + 实际训练方式\r\n\r\n确定某个节点弱时：\r\n\r\n最小增加什么训练动作，\r\n就能直接训练这个能力？\r\n\r\n执行：\r\n\r\n找到断点\r\n→ 最小干预\r\n→ 马上重新输出验证。\r\n\r\n\r\n【最终输出格式】\r\n\r\n1. 当前目的\r\n2. 最终达标标准\r\n3. 母能力链\r\n4. 当前子能力链\r\n\r\n5. 各节点：\r\n- 解决什么现实问题\r\n- 锻炼什么能力\r\n- 弱时有什么表现\r\n- 利用现有资料的最小补强操作\r\n\r\n6. 当前最值得优先关注的能力节点\r\n\r\n7. 实际训练时如何使用这套模型\r\n\r\n\r\n要求：\r\n\r\n- 模型必须服务于实际学习\r\n- 不要为了理论完整增加不必要节点\r\n- 能力链允许以后根据真实训练动态修改\r\n- 输出尽量口语化、清晰、可直接执行";
  let scroll = 0, generated = '', view = 'overview';
  function habitsIcon(name) {
    const paths = {
      cloud: 'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 11.5-1A4.5 4.5 0 0 1 18 18Z',
      chevron: 'm9 5 7 7-7 7',
      tick: 'm5 12 4 4L19 6',
      graduation: 'm2 9 10-5 10 5-10 5Zm4 2v6c4 3 8 3 12 0v-6m4-2v8',
      book: 'M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Zm0 0v15',
      library: 'M3 3v18m5-18v18m5-18v18m3-17 5 16M2 21h20',
      file: 'M14 2H5v20h14V7Zm0 0v5h5M8 12h8m-8 4h8',
      tablet: 'M5 2h14v20H5ZM11 18h2',
      phone: 'M7 2h10v20H7ZM11 18h2',
      notebook: 'M15 3H6v18h14v-8M3 7h5m-5 5h5m-5 5h5m7-9 5-5 2 2-5 5-3 1Z',
      back: 'm14 5-7 7 7 7M7 12h14',
      down: 'M12 3v18m-7-7 7 7 7-7',
      battery: 'M3 6h16v12H3Zm19 4v4M7 10v4',
      bulb: 'M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .9-1 1.6-1 2H9c0-.4 0-1.1-1-2Z',
      brain: 'M12 5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 3 7 3 3 0 0 0 5 0 3 3 0 0 0 5 0 4 4 0 0 0 3-7 4 4 0 0 0-2.2-7A3 3 0 0 0 12 5Zm0 0v13M8 8H5m3 5H4m12-5h3m-3 5h4',
      play: 'M10 8l6 4-6 4ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
      help: 'M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
      check: 'M14 2H5v20h14V7Zm0 0v5h5M8 14l3 3 5-6',
      target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-4 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
      video: 'M3 5h13v14H3Zm13 5 6-4v12l-6-4',
      link: 'm10 13 4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 10a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1',
      layers: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
      database: 'M21 5c0 2-4 3-9 3S3 7 3 5s4-3 9-3 9 1 9 3ZM3 5v14c0 2 4 3 9 3s9-1 9-3V5M3 12c0 2 4 3 9 3s9-1 9-3',
      refresh: 'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${paths[name]}"/></svg>`;
  }
  tool.innerHTML = `
    <button id="training-back" class="practice-back" type="button">← 返回 Pocket</button>
    <section id="training-overview" aria-labelledby="training-overview-title">
      <header class="training-overview-header">
        <p class="training-overview-eyebrow">COGNIVEX · CORE MECHANISM</p>
        <h1 id="training-overview-title" tabindex="-1">核心运行机制</h1>
        <p class="training-overview-subtitle">定义能力目标 · 执行 OUTPUT · 检测反馈 · 持续补强</p>
      </header>
      <section class="training-system-explanation" aria-labelledby="training-system-title">
        <p><strong>核心目标：通过针对性训练与持续检测，将知识和方法转化为长期稳定、能够独立迁移的实际能力。</strong></p>
        <section class="training-system-part">
          <h2 id="training-system-title">一、能力链模型｜明确练什么</h2>
          <p>根据不同学科、领域的最终目标，拆解需要掌握的知识、思维方法和具体能力。</p>
          <p>明确：</p>
          <ul>
            <li><strong>目标能力：</strong> 最终需要独立完成什么？</li>
            <li><strong>达标标准：</strong> 达到什么水平才算掌握？</li>
            <li><strong>当前表现：</strong> 已经具备哪些能力，哪些仍然薄弱？</li>
            <li><strong>能力断点：</strong> 是知识、理解、方法选择、执行、熟练度还是迁移存在问题？</li>
          </ul>
          <p><strong>核心作用：明确练什么、为什么练、练到什么程度。</strong></p>
        </section>
        <section class="training-system-part">
          <h2>二、OUTPUT｜明确怎么练</h2>
          <p>OUTPUT 是 Cognivex 的完整训练执行体系。</p>
          <p>通过视频学习、分组循环、构建解题体系和实战操作，实现从模仿学习到独立解决陌生问题的能力发展。</p>
          <h3>① 视频三阶段｜学会</h3>
          <p>通过连续看课、视频分段看和逐题突破，反复尝试、琢磨老师的思路、对标理解、独立重做。</p>
          <p><strong>目标：从不会做，到能够不看答案独立做对原题，并解释关键思路。</strong></p>
          <h3>② 分组循环训练｜巩固与深化</h3>
          <p>将视频阶段已经学会的题目纳入分组循环，通过反复独立重做、间隔复习和今日复习，减少遗忘，提高熟练度。</p>
          <p>在训练过程中，结合训练内化和逐题突破，继续研究已学题目，发现理解断点并针对性补强。</p>
          <p><strong>目标：从刚刚会做，到长期记得、熟练做对、深入理解。</strong></p>
          <h3>③ 构建解题体系｜提炼与贯通</h3>
          <p>从已学知识和题目中提炼：</p>
          <ul>
            <li>题目结构与识别特征</li>
            <li>解题突破口</li>
            <li>方法选择依据</li>
            <li>最优解题路径</li>
            <li>方法适用条件与局限</li>
            <li>不同题目之间的联系与迁移规律</li>
          </ul>
          <p>通过主动回忆、总结、对标和变式训练，将零散的解题经验组织成能够独立调用的体系。</p>
          <p><strong>目标：从会做一道题，到理解一类题的解题规律。</strong></p>
          <h3>④ 实战操作｜独立迁移</h3>
          <p>面对陌生题、综合题和真实任务，独立完成：</p>
          <p>观察结构 → 寻找突破口 → 选择方法 → 执行验证 → 监控修正。</p>
          <p>通过限时训练和实际任务检验解题能力。</p>
          <p><strong>目标：面对没见过的问题，也能够快速、准确地找到正确路径并独立解决。</strong></p>
        </section>
        <section class="training-system-part">
          <h2>三、检测反馈｜判断是否达标</h2>
          <p>通过 OUTPUT 各环节中的实际表现和专项检测，判断当前能力是否达到能力链模型规定的标准。</p>
          <p>发现断点后，选择对应的 OUTPUT 操作：</p>
          <ul>
            <li>原题不会 → 视频学习、逐题突破。</li>
            <li>原题容易忘或不熟练 → 分组循环、今日复习。</li>
            <li>理解不深入 → 训练内化、对标复盘。</li>
            <li>方法不会提炼 → 构建解题体系。</li>
            <li>陌生题不会迁移 → 实战分析、变式训练、针对性补强。</li>
          </ul>
          <p>补强后重新检测，直至达到相应能力标准。</p>
        </section>
        <section class="training-system-principle" aria-labelledby="training-system-principle-title">
          <h2 id="training-system-principle-title">四、核心原则｜通用 OUTPUT × 领域专项能力</h2>
          <h3>能力链模型：领域专项适配</h3>
          <p>根据不同学科和领域，定义需要训练的具体能力、薄弱表现和达标标准。</p>
          <p>解决：</p>
          <p><strong>练什么？练到什么程度？</strong></p>
          <h3>OUTPUT：通用训练框架</h3>
          <p>提供从学习、模仿、独立重做、循环巩固、深入理解、构建体系到实战迁移的完整训练方法。</p>
          <p>根据领域特点与当前能力断点，选择和调整具体操作，不要求所有领域机械执行相同流程。</p>
          <p>解决：</p>
          <p><strong>怎么练？</strong></p>
          <h3>检测反馈：闭环优化</h3>
          <p>通过实际表现检验能力，定位断点，针对性补强，并重新检测。</p>
          <p>解决：</p>
          <p><strong>练得怎么样？下一步应该补什么？</strong></p>
        </section>
        <hr>
        <section class="training-system-part training-system-loop">
          <h2>Cognivex 核心训练闭环</h2>
          <p><strong>能力链模型：明确目标与达标标准</strong></p>
          <p>↓</p>
          <p><strong>OUTPUT：视频三阶段 → 分组循环 → 构建解题体系 → 实战操作</strong></p>
          <p>↓</p>
          <p><strong>实际检测：判断是否达标</strong></p>
          <p>↓</p>
          <p><strong>定位断点 → 选择对应 OUTPUT 操作 → 针对性补强</strong></p>
          <p>↓</p>
          <p><strong>再次检测，直到达标</strong></p>
        </section>
        <section class="training-system-part">
          <h2>最终目标</h2>
          <p>从模仿老师到独立做对，从重复练习到长期熟练，从深入理解到构建解题体系，最终能够面对陌生问题，独立识别结构、寻找突破口、选择正确方法并快速准确地解决。</p>
          <p><strong>核心公式：</strong></p>
          <p><strong>能力链模型（练什么、练到什么程度） × OUTPUT（怎么练） × 检测反馈（是否达标）＝持续发展的独立解决问题能力。</strong></p>
        </section>
      </section>
      <section class="practice-condition"><span class="practice-number">01</span><h2>构建学科能力链模型</h2><p>给后续刷题和检测建立能力锚点</p><button id="training-build" type="button">开始构建 →</button></section>
      <section class="practice-condition training-output-entry">
        <span class="practice-number">02</span><h2>OUTPUT｜训练执行体系</h2><p>从模仿学习到独立解决陌生问题</p>
        <div class="training-output-stage"><h3>01 视频三阶段</h3><p>模仿、琢磨、独立重做 → 学会</p></div>
        <div class="training-output-stage"><h3>02 分组循环</h3><p>循环巩固、训练内化 → 熟练与深化</p></div>
        <div class="training-output-stage"><h3>03 构建解题体系</h3><p>提炼规律、贯通方法 → 迁移</p></div>
        <div class="training-output-stage"><h3>04 实战操作</h3><p>陌生题独立解题 → 检验能力</p></div>
        <button id="training-output-guide-entry" type="button">查看 OUTPUT 执行说明 →</button>
      </section>
    </section>
    <section id="training-output-guide" aria-labelledby="training-output-guide-title" hidden>
      <h1 id="training-output-guide-title" tabindex="-1">OUTPUT｜训练执行体系</h1>
    </section>
    <section id="training-external-information" aria-labelledby="training-external-information-title" hidden>
      <h1 id="training-external-information-title" tabindex="-1">外部信息补强机制</h1>
      <div class="external-information-goal"><strong>核心目标：</strong> 当自己和 AI 都无法解决问题时，主动寻找外部资料，辅助理解，继续推进学习。</div>
      <h2>一、执行流程</h2>
      <ol class="external-information-steps">
        <li><strong>明确问题：</strong> 找出自己不理解的知识或解题步骤。</li>
        <li><strong>提问 AI：</strong> 先让 AI 尝试解释和解决。</li>
        <li><strong>外部检索：</strong> AI 无法解决时，提问AI我提的这个问题专业术语和搜索关键词是什么。通过小红书、微信公众号、搜索引擎等渠道寻找相关资料。</li>
        <li><strong>AI 辅助理解：</strong> 将找到的资料提供给 AI，让 AI 帮助分析、解释，并核对正确性。</li>
        <li><strong>一句话总结：</strong> 自己暂时理解关键道理后，用一句话记录学习心得。</li>
        <li><strong>继续学习：</strong> 停止搜索，返回原来的学习任务。</li>
      </ol>
      <section class="external-information-stop"><h2>二、停止深入原则</h2><p>暂时理解关键道理后，用一句话总结心得，停止搜索，继续学习；后续逐步深化，遇到反复卡点再补强。</p></section>
      <h2>三、核心原则</h2>
      <ul>
        <li>不依赖单一老师、资料或 AI。</li>
        <li>AI 无法解决，不代表问题无法解决。</li>
        <li>外部资料和 AI 的解释都需要判断、核对。</li>
        <li>不追求一次性彻底理解，允许随着后续学习逐步深化。</li>
        <li>如果问题反复出现或阻碍后续学习，再针对性深入研究。</li>
      </ul>
      <section class="external-information-concept"><h2>四、核心理念</h2><p><strong>遇到问题不停止，理解到位不过度深入，通过持续学习逐步深化认知。</strong></p></section>
    </section>
    <section id="training-learning-habits" aria-labelledby="training-learning-habits-title" hidden>
      <header class="habits-header"><button id="learning-habits-back" type="button" aria-label="返回首页">${habitsIcon('back')}</button><h1 id="training-learning-habits-title" tabindex="-1">学习方式与习惯</h1></header>
      <section class="habits-card habits-gold habits-schedule">
        <h2>阶段性学习安排</h2><p class="habits-gold-muted">根据实际情况灵活变动</p>
        <section class="habits-schedule-step"><h3>01 · 优先完成</h3><h4>刷完柜子里的纸质题目</h4><p>按照原有学习机制进行分组、训练和内化。</p></section>
        <div class="habits-flow-arrow">${habitsIcon('down')}</div>
        <section class="habits-schedule-step"><h3>02 · 电子化沉淀</h3><h4>收集重点题目和心得笔记</h4><p>将值得反复重做的重点题目拍照，并将解题心得、总结笔记统一整理到平板电子进步本中。</p><p>优先收集处于能力边界区、值得反复训练的题目，不盲目收集所有题目。</p></section>
        <div class="habits-flow-arrow">${habitsIcon('down')}</div>
        <section class="habits-schedule-step"><h3>03 · 后续安排</h3><h4>再去工作（灵活变动）</h4><p>完成上述纸质资料的学习及电子化沉淀后，再根据实际情况灵活安排工作与学习。</p></section>
        <section class="habits-nus-direction"><h3>${habitsIcon('graduation')}长期学习方向 · NUS CS</h3><p>进入 NUS CS 后，每学会一门专业知识，就思考它能够解决 Cognivex 的什么问题。</p></section>
        <section class="habits-schedule-insight"><h3>一句话心得</h3><p>先消化纸质资料，再将重点题目和心得沉淀为可随身携带、反复学习的电子资源，灵活安排工作与学习。</p></section>
      </section>
      <section class="habits-card habits-normal">
        <div class="habits-normal-label"><h2>${habitsIcon('tablet')}正常学习</h2><span>优先执行</span></div>
        <h3>平板＋2026网课讲义</h3>
        <ol class="habits-checklist"><li><span>1</span>学习讲义中的新题目</li><li><span>2</span>在平板上独立做题</li><li><span>3</span>理解方法、整理笔记</li></ol>
      </section>
      <div class="habits-flow-arrow habits-power">${habitsIcon('down')}<span>平板或手写笔没电</span></div>
      <section class="habits-card habits-flow"><h2>${habitsIcon('battery')}按以下顺序继续学习</h2>
        <section class="habits-step"><span class="habits-step-number">01</span><div class="habits-step-content"><h3>先做柜子里的纸质题目</h3>
          <div class="habits-actions"><p>找到当前学习内容对应的题型</p>${habitsIcon('down')}<p>将题目分组录入系统</p>${habitsIcon('down')}<p>按照原有学习机制完成训练</p></div>
          <p class="habits-gold-muted">保持做题手感和学习状态。</p>
        </div></section>
        <div class="habits-step-divider">${habitsIcon('down')}<hr></div>
        <section class="habits-step"><span class="habits-step-number">02</span><div class="habits-step-content"><h3>再重做2026网课旧讲义</h3><p>重做讲义中已经学过、做过的题目。</p><p class="habits-priority">一定先做纸质题目，再做旧讲义内容，保持学习状态不掉。</p></div></section>
        <div class="habits-flow-arrow habits-stable">${habitsIcon('down')}<span>进入稳定学习状态</span></div>
        <section class="habits-step"><span class="habits-step-number">03</span><div class="habits-step-content"><h3>自由选择学习媒介</h3><p>进入状态后，不再受学习媒介影响。</p></div></section>
        <div class="habits-pair habits-media"><div class="habits-subcard">${habitsIcon('phone')}<h4>手机＋纸笔</h4><p>做网盘电子题目</p></div><div class="habits-subcard">${habitsIcon('tablet')}<h4>继续使用平板</h4><p>充电后恢复学习</p></div></div>
      </section>
      <section class="habits-region"><h2>两项固定原则</h2>
        <div class="habits-card habits-gold"><header class="habits-principle-heading">${habitsIcon('file')}<div><p>模拟考试</p><h3>必须使用纸质试卷</h3></div></header><hr><p>适应真实考试环境，检验自己的实际解题能力。</p></div>
        <div class="habits-card habits-gold"><header class="habits-principle-heading">${habitsIcon('notebook')}<div><p>进步本</p><h3>必须使用电子笔记本</h3></div></header><hr>
          <div class="habits-pair"><div class="habits-subcard">${habitsIcon('file')}<h4>纸质题目</h4><p>扫描／拍照</p></div><div class="habits-subcard">${habitsIcon('tablet')}<h4>电子题目</h4><p>截图／导入</p></div></div>
          <div class="habits-flow-arrow">${habitsIcon('down')}</div>
          <div class="habits-subcard habits-summary">${habitsIcon('notebook')}<h4>统一电子进步本</h4><p>积累 · 总结 · 重做 · 内化</p></div>
        </div>
      </section>
      <section class="habits-region"><h2>学习资料分类</h2>
        <div class="habits-card habits-materials">
          <div class="habits-material">${habitsIcon('cloud')}<div><h3>网盘最新电子题目</h3><p>新题训练、大量刷题</p></div><span>01</span></div>
          <div class="habits-material">${habitsIcon('book')}<div><h3>2026 网课讲义</h3><p>新知识学习、旧题重做</p></div><span>02</span></div>
          <div class="habits-material">${habitsIcon('library')}<div><h3>柜子里的纸质题目</h3><p>对应题型训练、维持学习状态</p></div><span>03</span></div>
          <div class="habits-material">${habitsIcon('file')}<div><h3>最新纸质模拟题</h3><p>真实考试训练</p></div><span>04</span></div>
        </div>
      </section>
      <section class="habits-card habits-insight"><h3>${habitsIcon('bulb')}一句话心得</h3><p>学习媒介可以切换，学习状态不能轻易中断。模拟卷固定用纸质，进步本统一用电子，最终让知识和解题能力刻在脑子里。</p></section>
    </section>
    <section id="training-active-recall" aria-labelledby="training-active-recall-title" hidden>
      <header class="recall-header"><button id="active-recall-back" type="button" aria-label="返回首页">${habitsIcon('back')}</button><h1 id="training-active-recall-title" tabindex="-1">主动回忆—内化机制</h1></header>
      <section class="recall-card recall-blue recall-intro"><h2>${habitsIcon('brain')}主动回忆 · 独立输出 · 循环复习</h2>
        <p>把学过的内容转化成问题，通过主动回忆、独立输出和循环复习，真正消化理解，逐渐形成长期记忆与独立运用能力。</p><hr><h3>适用场景</h3>
        <div class="recall-grid recall-scenarios"><div>${habitsIcon('notebook')}课堂笔记</div><div>${habitsIcon('book')}教材内容</div><div>${habitsIcon('file')}题目总结</div><div>${habitsIcon('play')}日常学习类视频</div></div>
        <p class="recall-muted recall-scope-emphasis">适用于任何新旧知识点的内化理解，取代画线、抄写等表面动作。</p>
      </section>
      <section class="recall-card recall-daily"><h2>${habitsIcon('play')}日常学习类视频</h2>
        <div class="recall-subcard recall-center"><h4>正常观看视频</h4><p class="recall-muted">不必增加过多操作压力</p></div><div class="recall-arrow">${habitsIcon('down')}</div>
        <div class="recall-subcard recall-center"><h4>看完后执行主动回忆—内化机制</h4><p class="recall-muted">第一次学习不必追求永久掌握</p></div>
      </section>
      <header class="recall-phase"><span>01</span><div><h2>第一次内化</h2><p>将知识转化为能够独立输出的内容</p></div></header>
      <div class="recall-card recall-blue recall-steps">
        <section><h3><span class="recall-number">1</span>笔记转问题</h3><p>把课堂笔记、教材内容、题目总结或视频学习笔记发给 AI。</p>
          <div class="recall-subcard"><p>让 AI 根据笔记内容提出关键理解问题。</p>
            <div class="recall-deep"><h4>${habitsIcon('help')}题目区</h4><p class="recall-muted">集中展示问题，不显示答案</p></div><div class="recall-arrow">${habitsIcon('down')}</div>
            <div class="recall-deep"><h4>${habitsIcon('check')}答案区</h4><p class="recall-muted">答案及解析统一放在末端</p></div>
          </div><p class="recall-purpose">目的：把被动阅读变成主动提取知识。</p>
        </section>
        <section><h3><span class="recall-number">2</span>先口述回忆</h3>
          <ol class="recall-subcard recall-checklist"><li>不看笔记和答案</li><li>回忆老师是怎么讲的</li><li>自己先口述回答，并说明为什么</li></ol>
          <p class="recall-muted">遇到不会的地方，先尝试独立回忆，不要立即查看答案。</p>
        </section>
        <section><h3><span class="recall-number">3</span>再独立手写</h3><p>对于重要问题，把答案独立写出来。</p>
          <div class="recall-grid recall-writing"><div>数学推导</div><div>解题过程</div><div>重要概念的逻辑关系</div><div>需要准确表达的知识</div></div>
          <p class="recall-muted">简单概念可以主要口述，不要求所有问题都手写。</p>
        </section>
        <section><h3><span class="recall-number">4</span>核对答案，定位断点</h3><p>对照老师的笔记、讲解或可靠答案。</p>
          <div class="recall-subcard recall-gold recall-questions"><h4>问自己三个问题</h4><p>${habitsIcon('help')}哪里没有回忆出来？</p><p>${habitsIcon('help')}哪里理解错误？</p><p>${habitsIcon('help')}哪一步无法独立解释？</p></div>
          <p>有问题就回到老师对应的讲解，重新理解。</p>
        </section>
        <section><h3><span class="recall-number">5</span>再次复现</h3>
          <div class="recall-subcard recall-center recall-reproduce"><h4>遮住答案</h4><div class="recall-arrow">${habitsIcon('down')}</div><h4>重新口述或手写</h4><div class="recall-arrow">${habitsIcon('down')}</div><h4>独立、正确地解释关键内容</h4></div>
          <p class="recall-muted">第一次内化不必追求所有内容都达到长期掌握的程度，后续通过循环复习不断深化。</p>
        </section>
      </div>
      <section class="recall-card recall-gold recall-standard"><h2>${habitsIcon('target')}本次内化达标标准</h2><p>不看笔记和答案，能够独立回答关键问题，讲清楚理由，并在需要时写出完整的关键过程。</p><hr><h3>如果不能做到</h3>
        <div class="recall-subcard recall-highlight recall-center"><p>返回对应知识或讲解</p><div class="recall-arrow">${habitsIcon('down')}</div><p>补强理解</p><div class="recall-arrow">${habitsIcon('down')}</div><p>再次回答</p></div>
      </section>
      <div class="recall-arrow recall-connection">${habitsIcon('down')}<span>第一次内化完成 ≠ 学习结束</span></div>
      <header class="recall-phase recall-phase-gold"><span>02</span><div><h2>长期循环复习</h2><p>通过后续复习不断深化内化程度</p></div></header>
      <section class="recall-card recall-cycle"><h3><span class="recall-number">6</span>纳入复习循环</h3><p>将值得长期掌握的学习内容纳入原有的新增资料分组及复习机制。</p><h4 class="recall-cycle-subtitle">日常视频学习完成后</h4>
        <div class="recall-grid recall-sources"><div class="recall-subcard recall-center">${habitsIcon('video')}<h4>原始视频</h4><p class="recall-muted">保留知识来源</p><p class="recall-muted">方便针对性补强</p></div><div class="recall-subcard recall-center">${habitsIcon('notebook')}<h4>内化内容</h4><p class="recall-muted">笔记 · 关键问题</p><p class="recall-muted">答案解析 · 心得</p></div></div>
        <div class="recall-arrow">${habitsIcon('down')}</div><div class="recall-subcard recall-highlight recall-center recall-link">${habitsIcon('link')}<h4>关联为同一份学习资料</h4><p>原始视频＋对应内化内容</p></div>
        <div class="recall-arrow">${habitsIcon('down')}</div><div class="recall-subcard recall-highlight recall-center recall-grouping">${habitsIcon('layers')}<h4>新增资料分组</h4><p>与其他学习资料使用相同的学习机制</p></div>
        <div class="recall-arrow">${habitsIcon('down')}</div><section class="recall-card recall-gold recall-pool"><h2>${habitsIcon('database')}统一复习池</h2>
          <div class="recall-grid"><div class="recall-subcard recall-highlight recall-center">${habitsIcon('book')}<h4>正式学习资料</h4></div><div class="recall-subcard recall-highlight recall-center">${habitsIcon('play')}<h4>日常视频资料</h4></div></div><hr>
          <p class="recall-pool-ending">${habitsIcon('refresh')}按照原有机制循环复习</p>
        </section>
      </section>
    </section>
    <section id="training-recall-template" aria-labelledby="training-recall-template-title" hidden>
      <h1 id="training-recall-template-title" tabindex="-1">AI 提问模板</h1>
      <textarea id="active-recall-template" rows="18" readonly aria-label="AI 提问模板"></textarea><button id="active-recall-copy" type="button">复制模板</button><p id="active-recall-copy-status" role="status"></p>
    </section>
    <section id="training-model" aria-labelledby="training-model-title" hidden>
      <span class="practice-number">01</span><h1 id="training-model-title" tabindex="-1">构建学科能力链模型</h1>
      <p class="practice-intro">讲义吃透后，为后续大量刷题和检测建立能力锚点。</p>
      <form id="training-form">${fields.map((field,i) => `<label for="training-${field}">${labels[i]}</label><textarea id="training-${field}" rows="4"></textarea>`).join('')}
        <p id="training-save-status" role="status" class="practice-intro"></p><button type="submit">生成能力链模型 →</button>
      </form>
    </section>
    <section id="training-prompt" aria-labelledby="training-prompt-title" hidden>
      <h1 id="training-prompt-title" tabindex="-1">能力链 Prompt 已生成</h1>
      <p class="practice-intro">进入 ChatGPT 后，自己点击输入框，粘贴后发送。</p>
      <button id="training-copy-open" type="button">复制并打开 ChatGPT</button>
      <button id="training-copy" class="practice-secondary" type="button">复制提示词</button>
      <p id="training-copy-status" role="status" class="practice-intro"></p>
      <a id="training-chatgpt-link" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" hidden>打开 ChatGPT ↗</a>
      <button id="training-copy-again" class="practice-secondary" type="button">再次复制</button>
      <button id="training-edit" class="practice-back" type="button">返回修改</button>
      <details class="training-preview"><summary>查看完整提示词 / 手动复制</summary><textarea id="training-prompt-text" rows="14" readonly aria-label="完整能力链提示词"></textarea></details>
    </section>
    <section id="training-detection" aria-labelledby="training-detection-title" hidden>
      <span class="practice-number">03</span><h1 id="training-detection-title" tabindex="-1">模拟检测</h1><p class="practice-intro">目标：检验能力能不能真正转化成考试得分。</p>
      <section class="practice-condition"><span class="practice-number">01</span><h2>全真限时模拟</h2><p>按高考规定时间和真实答题环境，独立完成第一次见到的试卷。</p></section>
      <section class="practice-condition"><span class="practice-number">02</span><h2>考场思维复盘</h2><p>写小作文，还原：<br>当时怎么想？<br>哪里卡住？<br>为什么换路？<br>为什么没有换路？</p></section>
      <section class="practice-condition"><span class="practice-number">03</span><h2>能力链找断点</h2><p>把题目 + 作答 + 思维复盘交给 AI，对照「达标—能力链模型」，寻找最先出现的能力断点。</p><p class="practice-definition">必要时继续校准能力链模型，确定最小补强操作。</p></section>
      <section class="practice-condition"><span class="practice-number">04</span><h2>专题突破</h2><p>根据暴露出的断点，返回分组阶段，进行针对性训练。</p><p class="practice-definition">重点使用对应能力断点的最小补强操作。补强后重新进入模拟检测。</p></section>
      <section class="training-goal"><h2>最终看 3 件事</h2><p>01 · 会做的题<br>能不能又快又准？</p><p>02 · 第一次见到的题<br>能不能在高考规定时间和环境下稳定拿分？</p><p>03 · 达标—能力链模型<br>能不能越来越准确地定位断点，并指导下一步训练？</p></section>
      <p class="training-cycle">检测<br>↓<br>找断点<br>↓<br>专题突破<br>↓<br>再检测</p><button id="training-breakthrough" type="button">返回分组阶段 → 专题突破</button><button id="training-detection-overview" class="practice-back" type="button">← 返回学习训练总纲</button>
    </section>`;
  const habits=get('training-learning-habits');
  const habitsGraphic=name=>{const holder=document.createElement('span');holder.innerHTML=habitsIcon(name);return holder.firstElementChild;};
  habits.querySelectorAll('.habits-schedule-step')[1].lastElementChild.classList.add('habits-priority');
  const normalSteps=habits.querySelectorAll('.habits-checklist > li');
  normalSteps.forEach((step,index)=>{
    if(index===normalSteps.length-1)return;
    const arrow=document.createElement('li');arrow.className='habits-check-arrow';arrow.setAttribute('aria-hidden','true');arrow.append(habitsGraphic('down'));step.after(arrow);
  });
  habits.querySelector('.habits-power').prepend(habitsGraphic('battery'));
  habits.querySelector('.habits-stable').append(habitsGraphic('tick'));
  const flow=habits.querySelector('.habits-flow'),choice=flow.querySelectorAll('.habits-step')[2];
  choice.classList.add('habits-choice');choice.querySelector('.habits-step-content').append(flow.querySelector('.habits-media'));
  const principles=habits.querySelectorAll('.habits-region')[0];principles.classList.add('habits-card','habits-principles');
  const notebook=principles.querySelectorAll('.habits-card')[1];notebook.classList.replace('habits-gold','habits-blue');
  const merge=notebook.querySelector('.habits-flow-arrow');merge.classList.add('habits-merge');merge.replaceChildren(habitsGraphic('down'),habitsGraphic('down'));
  habits.querySelector('.habits-insight').classList.add('habits-gold');
  function habitsFold(section,header,expanded,key,caption=null){
    const heading=document.createElement('h2');heading.className='habits-fold-heading';
    const button=document.createElement('button');button.type='button';button.className='habits-fold-toggle';button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-controls','habits-fold-'+key);
    const label=document.createElement('span');label.className='habits-fold-title';label.append(...(header.tagName==='H2'?header:header.querySelector('h2')).childNodes);button.append(label);
    const badge=header.tagName==='H2'?null:header.querySelector('span');if(badge){badge.classList.add('habits-fold-badge');button.append(badge);}
    if(caption){const subtitle=document.createElement('span');subtitle.className='habits-fold-caption';subtitle.append(...caption.childNodes);button.append(subtitle);caption.remove();}
    button.append(habitsGraphic('chevron'));heading.append(button);header.replaceWith(heading);
    const body=document.createElement('div');body.id='habits-fold-'+key;body.className='habits-fold-body';body.hidden=!expanded;
    body.append(...Array.from(section.childNodes).filter(child=>child!==heading));section.append(body);section.classList.add('habits-fold');
    button.addEventListener('click',()=>{body.hidden=!body.hidden;button.setAttribute('aria-expanded',String(!body.hidden));});
  }
  const schedule=habits.querySelector('.habits-schedule'),normal=habits.querySelector('.habits-normal'),index=habits.querySelectorAll('.habits-region')[1];
  habitsFold(schedule,schedule.querySelector('h2'),false,'schedule',schedule.querySelector(':scope > p'));
  habitsFold(normal,normal.querySelector('.habits-normal-label'),false,'normal');
  habitsFold(flow,flow.querySelector('h2'),false,'power');
  habitsFold(principles,principles.querySelector('h2'),false,'principles');
  habitsFold(index,index.querySelector('h2'),false,'materials');
  get('active-recall-template').value=recallTemplate;
  const outputGuideBody=document.createElement('div');outputGuideBody.className='training-system-explanation';
  const outputExplanation=Array.from(get('training-overview').querySelectorAll('.training-system-part')).find(section=>section.querySelector('h2')?.textContent==='二、OUTPUT｜明确怎么练').cloneNode(true);
  outputExplanation.querySelector('h2').remove();
  outputExplanation.querySelectorAll('p')[1].textContent='通过视频三阶段、分组循环、构建解题体系和实战操作，实现从模仿学习到独立解决陌生问题的能力发展。';
  const outputLoop=get('training-overview').querySelector('.training-system-loop').cloneNode(true);outputLoop.querySelector('h2').textContent='训练闭环';
  outputGuideBody.append(outputExplanation,outputLoop);get('training-output-guide').append(outputGuideBody);
  const overviewBody=get('training-overview').querySelector('.training-system-explanation');
  const overviewParts=Array.from(overviewBody.children).filter(node=>node.matches('section'));
  function overviewFold(nodes,title,description) {
    const fold=document.createElement('details');fold.className='training-overview-fold';
    const summary=document.createElement('summary');
    const heading=document.createElement('span');heading.className='training-overview-label';
    const number=document.createElement('span');number.className='training-overview-number';number.textContent=title.slice(0,2);
    const label=document.createElement('span');label.textContent=title.slice(3);heading.append(number,label);summary.append(heading);
    if(description){const caption=document.createElement('span');caption.className='training-overview-caption';caption.textContent=description;summary.append(caption);}
    const body=document.createElement('div');body.className='training-overview-content';body.append(...nodes);
    fold.append(summary,body);return fold;
  }
  [[0,'01 能力链模型','明确目标能力、达标标准、当前表现与能力断点。'],
    [2,'03 检测反馈','实际检测 → 定位断点 → 针对性补强 → 再次检测'],
    [3,'04 核心原则','通用 OUTPUT × 领域专项能力']].forEach(([index,title,description])=>{
      const section=overviewParts[index];section.replaceWith(overviewFold(Array.from(section.children),title,description));
    });
  const outputSection=overviewParts[1];
  outputSection.querySelector('h2').remove();
  const phaseHeadings=Array.from(outputSection.querySelectorAll('h3'));
  phaseHeadings.forEach((heading,index)=>{
    const nodes=[heading];let next=heading.nextElementSibling;
    while(next&&next.tagName!=='H3'){nodes.push(next);next=next.nextElementSibling;}
    const anchor=document.createElement('span');heading.before(anchor);
    const goal=nodes.pop();
    const fold=overviewFold(nodes,['01 视频三阶段','02 分组循环训练','03 构建解题体系','04 实战操作'][index]);
    fold.classList.add('training-overview-phase');goal.classList.add('training-overview-goal');fold.querySelector('summary').append(goal);
    anchor.replaceWith(fold);
  });
  const outputFold=overviewFold(Array.from(outputSection.children),'02 OUTPUT','从模仿学习到独立解决陌生问题');
  outputFold.classList.add('training-overview-output');outputFold.open=true;outputSection.replaceWith(outputFold);
  overviewBody.querySelectorAll('.training-system-loop > p').forEach(node=>{
    node.classList.add(node.textContent==='↓'?'training-loop-arrow':'training-loop-node');
  });
  function show(name) {
    if (!['overview','model','prompt','detection','output-guide','external-information','active-recall','recall-template','learning-habits'].includes(name)) return false;
    if(name==='learning-habits')habits.querySelectorAll('.habits-fold-toggle').forEach(button=>{button.setAttribute('aria-expanded','false');get(button.getAttribute('aria-controls')).hidden=true;});
    if (name === 'prompt') {
      const draft = values();
      generated = template.replace(/\{(当前状态|目的|母链|子链|已有资料)\}/g,(_,label) => draft[fields[labels.indexOf(label)]]);
      get('training-prompt-text').value = generated;
    }
    view = name; pocket.hidden = true; practice.hidden = true; tool.hidden = false;
    get('training-back').hidden = ['learning-habits','active-recall'].includes(name);
    ['overview','model','prompt','detection','output-guide','external-information','active-recall','recall-template','learning-habits'].forEach(v => { get('training-'+v).hidden = v !== name; });
    get('training-back').textContent = name==='recall-template'?'← 返回':['overview','external-information','active-recall','learning-habits'].includes(name) ? '← 返回 Pocket' : '← 总纲';
    window.scrollTo(0,0); get('training-'+name+'-title').focus({preventScroll:true});
    window.PocketNavigation?.remember({page:'training',view:name});
  }
  function returnToPocket() {
    tool.hidden = true; practice.hidden = true; pocket.hidden = false;
    entry.focus({preventScroll:true}); window.scrollTo(0,scroll);
    window.PocketNavigation?.remember(window.PocketNavigation.pocket());
  }
  const values = () => Object.fromEntries(fields.map(f => [f,get('training-'+f).value]));
  function save() {
    try { globalThis.PocketCloudSignal?.ensureReady(); pocketLocalStore.setItem(key,JSON.stringify(values())); globalThis.PocketCloudSignal?.saved(key); get('training-save-status').textContent = '已保存到本机'; }
    catch (_) { get('training-save-status').textContent = '本机保存失败；当前输入仍保留，请在离开或刷新前复制备份。'; }
  }
  try {
    const draft = JSON.parse(pocketLocalStore.getItem(key) || '{}');
    fields.forEach(f => { if (draft && typeof draft[f] === 'string') get('training-'+f).value = draft[f]; });
  } catch (_) { get('training-save-status').textContent = '无法读取本机草稿，请自行填写。'; }
  fields.forEach(f => get('training-'+f).addEventListener('input',save));
  globalThis.addEventListener?.('pocket-sync-applied', () => {
    const draft = JSON.parse(pocketLocalStore.getItem(key) || '{}');
    fields.forEach(f => { get('training-'+f).value = typeof draft[f] === 'string' ? draft[f] : ''; });
    get('training-save-status').textContent = '云端数据已同步';
  });
  globalThis.addEventListener?.('pocket-local-test-cleared', () => {
    globalThis.PocketLocalTestTools.assertAllowed();
    fields.forEach(f => { get('training-'+f).value = ''; });
    get('training-save-status').textContent = '';
  });
  entry.addEventListener('click',() => { scroll = window.scrollY; show('overview'); });
  get('external-information-entry').addEventListener('click',()=>{window.PocketNavigation.checkpoint();show('external-information');});
  get('active-recall-entry').addEventListener('click',()=>{window.PocketNavigation.checkpoint();show('active-recall');});
  get('learning-tips').addEventListener('click',()=>window.PocketNavigation.navigate({page:'training',view:'learning-habits'}));
  get('learning-habits-back').addEventListener('click',()=>get('training-back').click());
  get('active-recall-back').addEventListener('click',()=>get('training-back').click());
  get('active-recall-copy').addEventListener('click',async()=>{
    const control=get('active-recall-copy');control.disabled=true;
    try {await navigator.clipboard.writeText(recallTemplate);get('active-recall-copy-status').textContent='已复制模板';}
    catch (_) {get('active-recall-template').focus();get('active-recall-template').select();get('active-recall-copy-status').textContent='复制失败，请手动复制上方模板。';}
    finally {control.disabled=false;}
  });
  get('training-back').addEventListener('click',() => {
    if (window.PocketNavigation) window.PocketNavigation.back();
    else if (view === 'overview') returnToPocket(); else show('overview');
  });
  get('training-build').addEventListener('click',() => show('model'));
  get('training-practice')?.addEventListener('click',() => window.PocketPracticeReadiness.show('check'));
  get('training-simulation')?.addEventListener('click',() => show('detection'));
  get('training-output-guide-entry').addEventListener('click',()=>{window.PocketNavigation?.checkpoint();show('output-guide');});
  get('training-breakthrough').addEventListener('click',() => {
    if (!window.PocketLearning.startNewMaterial()) return;
    returnToPocket();
    get('subject').focus({preventScroll:true});
    window.scrollTo(0,0);
  });
  get('training-detection-overview').addEventListener('click',() => show('overview'));
  get('training-edit').addEventListener('click',() => show('model'));
  get('training-form').addEventListener('submit',event => {
    event.preventDefault(); save(); const draft = values();
    // Replace once: placeholder-like user input remains literal text.
    generated = template.replace(/\{(当前状态|目的|母链|子链|已有资料)\}/g,(_,label) => draft[fields[labels.indexOf(label)]]);
    get('training-prompt-text').value = generated; get('training-copy-status').textContent = '';
    get('training-chatgpt-link').hidden = true; show('prompt');
  });
  async function copy(open) {
    const buttons = ['training-copy-open','training-copy','training-copy-again'].map(get);
    buttons.forEach(b => { b.disabled = true; });
    try {
      await navigator.clipboard.writeText(generated);
      get('training-copy-status').textContent = '已复制。请打开 ChatGPT，粘贴后发送。';
      get('training-chatgpt-link').hidden = false;
      if (open) { try { const tab = window.open('https://chatgpt.com/','_blank'); if (tab) tab.opener = null; } catch (_) {} }
    } catch (_) { get('training-copy-status').textContent = '复制失败。请重试，或展开完整提示词后手动复制。'; }
    finally { buttons.forEach(b => { b.disabled = false; }); }
  }
  get('training-copy-open').addEventListener('click',() => copy(true));
  get('training-copy').addEventListener('click',() => copy(false));
  get('training-copy-again').addEventListener('click',() => copy(false));
  window.PocketTrainingSOP = {show,returnToPocket};
  window.PocketNavigation?.register('training',saved => show(saved.view));
})();

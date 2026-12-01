# 第一阶段隔离验证记录

## 实际修改范围

- `js/device-sync.js`：新增同步协调器、独立基线、首次初始化检查、冲突保留、双键安全应用与恢复日志。
- `js/device-sync-ui.js`：新增本机模式、只读差异检查、已核验云端副本导出、首页真实状态及输入保护。
- `js/environment.js`：本机 cloud-sync/local-only，默认关闭云端连接；本地测试强制 local-only。
- `js/firebase-adapter.js`：head 服务端监听、逐操作模式校验、模式退出时终止连接。
- `js/cloud-backup.js`：被动引擎、复用现有校验/分块/CAS 的同步传输接口、手动恢复后的同步失效处理。
- `js/storage.js`、`js/material-deletion.js`：恢复保护、成功业务删除的精确前后凭据；不改删除和学习算法。
- `js/app.js`、`js/navigation.js`、`js/training-sop.js`：安全替换内存状态及相关页面/模型输入，保留设备导航。
- `js/device-local-data.js`、`js/backup-safety.js`：适配正式网站本地模式，不绕过原本机数据保护。
- `index.html`、`css/style.css`：加载模块、设置区和简洁状态样式。
- `tests/device-mode.test.cjs`、`tests/device-sync.test.cjs`、`tests/device-sync.browser.cjs`：新隔离测试。
- `tests/helpers/environment.cjs`、`tests/helpers/pocket-cloud-fixture.cjs`、`tests/environment-isolation.test.cjs`：模拟环境明确授权，适配安全默认模式；不连接真实 SDK。
- `DEVICE_SYNC.md`、`DEVELOPMENT.md`：边界、协议、初始化、发布锁和 PWA 限制。

## 验证

1. 所有项目 JS 文件 Node 语法检查通过，`git diff --check` 通过。
2. 新模式单元测试通过：正式网站默认本地、显式授权、模式保存、非法配置 fail-closed、开发测试不能授权云端、原学习字节不变。
3. 双设备使用原分块快照引擎和内存云适配器：新增/修改/授权删除、Run/复习/视频/成绩/训练模型、导航不传输、重复通知无回传循环、未提交输入保护、离线与重开、冲突持久化、损坏快照拒绝、内存更新失败回滚、启动恢复日志、损坏日志阻止写入、生产发布锁、监听释放均通过。
4. 原云端备份、JSON 导出/校验、本机清除、环境隔离、人工比较确认测试通过。
5. 全量单元脚本：107 个，78 通过、29 失败。用 Git HEAD 导出的只读源码副本对照：原 105 个，75 通过、30 失败；当前失败全部已存在于原基线，无新增失败。没有为修复旧断言或旧 DOM mock 重构业务。
6. 无头 Edge 真实应用页面：320/390/430/1440px，静态文件全部由测试拦截提供，无实际生产请求。默认正式地址本地模式、刷新保持、无 Firebase SDK/Auth/Firestore 请求、无横向溢出或页面异常。额外使用纯内存云适配器验证接收后真实 app 内存刷新及下一次原入口保存。

截图：`home-*.png`、`settings-*.png`；`isolated-receive-390.png` 为隔离适配器接收后通过原入口保存草稿的实际页面，不是正式账号截图。

## 尚未验证与限制

- 没有连接、写入、迁移或启用任何正式数据，没有改 Firebase 配置或线上规则，没有部署或 push。
- 使用模拟适配器而非真实 Emulator/测试项目；未验证线上规则、真实登录、实际 SDK head 监听及跨网络表现。
- 未验证真实手机、平板、已安装 PWA、系统后台挂起；manifest.json/sw.js 仍为空，离线冷启动不能承诺。
- 生产发布锁保持 false；首次正式初始化 UI 未开放，不能未经人工备份核对直接启用。
- 同时编辑不自动合并；需先保存双方并人工比较，再重新检查初始化。
- 删除后又有其他未同步编辑时，减少保护可能保守暂停，不能悄悄自动放行。
- 完整基线与应急副本使用本机空间；配额不足会暂停而非删除副本或覆盖数据。需要保留离机备份。

正式启用前按 `DEVICE_SYNC.md` 备份手机、平板、云端，校验、比较、确定权威版本；Firebase 后台只先核对同 UID、认证域名、现有协议规则，不需要本阶段修改生产规则或新建生产项目。

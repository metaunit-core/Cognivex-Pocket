# 发布记录

- 发布提交：181fb2cb2b04db8008babdd45682d42932824a34
- 正式构建：2026.12.06-archive-diag.1-8f5e71f75e2c
- 上一稳定提交：981f895ee985b24044b1c4d1c6ee5b720af51a7f
- 上一线上构建：2026.12.06-archive-diag.1-0e090536ed10
- GitHub Pages对应提交工作流：completed / success。
- 实际下载核验：65个文件，含HTML、全部相关JS/CSS及空sw.js；全部字节一致，61个脚本构建注册一致，HTML资源参数一致。
- 按HTML构建参数获取实际资源，不将推送成功作为部署完成依据。结果见online-after-report.json。
- 线上程序回退副本：online-before目录及online-before-report.json。
- 上一提交完整归档：previous-stable-981f895.zip。
- 必要时经授权使用git revert 181fb2c并正常推送回退；不强推，不回退设备数据。部署前后仍需单独验证线上文件。
- 仓库不注册Service Worker，sw.js为空；采用统一构建资源参数及运行时一致性检查。本次未清理任何设备缓存或存储。真实设备是否已加载最新页面须由用户验收。
- 提交范围：64项程序资源及4项针对性测试。artifacts、真实备份、事务证据、运行产物均未提交。
- 本地已有事务证据安全副本经隔离原生应用恢复路径验证，原始证据字节保持不变；没有读取或操作真实设备当前IndexedDB。
- device-sync.test.cjs在新代码与修改前HEAD对照中均于第71行因覆盖冻结storage.setItem失败，确认为既有夹具问题。
- 未操作生产Firebase、规则或真实设备学习数据。等待iPhone/iPad实机验收。

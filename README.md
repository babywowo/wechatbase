## AI八段锦智能教学小程序 - 基础模块 + 训练模块骨架

本仓库当前已完成基础模块首版沉淀，并新增“整套训练模式 V1”代码骨架，已打通：登录、用户、协议、权限、设置、帮助、上传、注销，以及训练模板下发、训练会话创建、训练完成与报告查询链路。小程序端现已补齐真实相机帧输入适配层（camera + onCameraFrame）与本地评分主循环骨架；端侧评分已支持基于 landmarks 的阶段候选、阶段置信、姿态优先推进与时间兜底，并输出更丰富的实时提示与训练报告语义；训练页已接入微信小程序 `tfjsPlugin + tfjs 3.13.x + @tensorflow-models/pose-detection@1.0.1` 的真实 BlazePose 包装层，可优先尝试 33 点 landmarks 实时评分，失败时自动降级为模拟姿态评分。

### 目录结构
- `backend/`：Node.js API 服务
- `miniprogram/`：原生微信小程序页面骨架
- `AI八段锦智能教学小程序 - 完整功能性架构设计.md`：原始功能架构文档

### 已实现的基础接口
- 登录：`POST /api/v1/auth/wx-login`
- 退出：`POST /api/v1/auth/logout`
- 用户：`GET/PUT /api/v1/user/me`
- 注销：`POST /api/v1/user/cancel`
- 协议：`GET /api/v1/agreements/latest`、`POST /api/v1/agreements/accept`
- 权限：`GET /api/v1/permissions/status`、`POST /api/v1/permissions/report`
- 设置：`GET/PUT /api/v1/settings/me`
- 配置：`GET /api/v1/app/config`
- 帮助：`GET /api/v1/help/faq-categories`、`GET /api/v1/help/faqs`、`GET /api/v1/help/contact`
- 上传：`POST /api/v1/upload/image`

### 已实现的训练骨架接口
- 当前训练计划：`GET /api/v1/training/programs/active`
- 训练模板：`GET /api/v1/training/templates/:templateId`
- 训练会话：`POST /api/v1/training/sessions`
- 完成训练：`POST /api/v1/training/sessions/:sessionId/complete`
- 训练报告：`GET /api/v1/training/sessions/:sessionId/report`

### 启动后端
1. `cd backend`
2. `npm start`

默认地址：`http://127.0.0.1:3000`

如需切换端口：`$env:PORT=3100; npm start`

MySQL 开发一键启动：
- `npm run dev:mysql`
- 会自动依次执行：启动本地 MySQL → 初始化数据库 → 以 `DATA_DRIVER=mysql` 启动后端
- 如 `3000` 端口已占用，可使用：`$env:PORT=3100; npm run dev:mysql`

### 数据驱动说明
- 默认使用内存仓储：`DATA_DRIVER=memory`
- 切换 MySQL：`DATA_DRIVER=mysql`
- 环境变量样例见：`backend/.env.example`

初始化 MySQL：
1. 执行 `npm run db:mysql:start` 启动本地开发 MySQL
2. 执行 `npm run db:mysql:status` 查看状态
3. 执行 `npm run db:init` 初始化库表
4. 使用 `DATA_DRIVER=mysql npm start` 启动

本地 MySQL 脚本说明：
- 适用于 Windows 本地开发环境
- 默认使用安装路径：`C:\Program Files\MySQL\MySQL Server 8.4`
- 默认数据目录：`%LOCALAPPDATA%\baduanjin-mysql\Data`
- 默认连接：`127.0.0.1:3306`
- 默认账号：`root`
- 默认密码：空
- 停止本地 MySQL：`npm run db:mysql:stop`

### 微信登录说明
- 默认 `WECHAT_LOGIN_MODE=auto`
- 未配置 `WECHAT_APPID/WECHAT_SECRET` 时，自动降级为 mock 登录，便于本地联调
- 配齐小程序凭证后，会调用微信 `code2session` 完成正式登录

### 自动化验证
- 执行：`npm test`
- 当前 smoke test 已覆盖：健康检查、登录、用户信息、协议、设置、FAQ、权限、联系我们、图片上传、整套训练骨架链路、账号注销

### 小程序开发说明
1. 用微信开发者工具打开仓库根目录或 `miniprogram/` 所在项目。
2. 在 `miniprogram/app.js` 中确认 `baseUrl`，当前默认开发地址指向 `http://127.0.0.1:3100/api/v1`。
3. 如需真机调试，请改为可被设备访问的后端地址。
4. 本地开发联调时，请在微信开发者工具关闭“校验合法域名 / web-view / TLS / HTTPS 证书”，仓库的 `project.private.config.json` 已默认将 `urlCheck` 设为 `false`。

### 整套训练页联调步骤
1. 启动后端服务，推荐使用：`cd backend` 后执行 `$env:PORT=3100; npm start`。
2. 在微信开发者工具打开 `miniprogram/`，确认首页可进入“整套训练”。
3. 先完成登录，再进入训练页点击“开始训练”。
4. 首次真机联调前，需要在微信小程序后台“插件管理”里添加 `tfjsPlugin`（provider：`wx6afed118d9e81df9`），并在开发者工具执行一次“工具 → 构建 npm”。
5. 页面会创建真实训练会话，并优先尝试初始化 `tfjsPlugin`、注册 `wechat_blazepose_tfjs` 真实处理器并启动相机帧输入适配层；若插件、模型、相机权限、帧监听或处理器不可用，则自动降级为模拟评分。
6. 训练页“训练控制台”里新增了“启用真实处理器”按钮与真实处理器状态，可手动重试 BlazePose 初始化。
7. 点击“开始训练”后，可在训练页看到相机预览、输入模式、输入状态、姿态帧数、关键点数量、阶段候选、阶段置信、阶段推进方式与动作质量摘要等实时状态。
8. 点击“结束并提交”后，会把本地生成的报告提交到后端，再通过报告接口回显结果。
9. 若后续需要替换真实实现，可通过 `miniprogram/utils/pose-processor-registry.js` 的注册能力，或直接向 `app.globalData.mediaPipePoseProcessor` / `poseProcessor` 注入一个支持 `processFrame(frame)` / `detectPose(frame)` 的姿态处理器；当前默认真实包装器位于 `miniprogram/utils/wechat-blazepose-processor.js`。
10. `app.globalData.poseRuntimeConfig.blazePose` 可配置 `modelType`、`enableSmoothing`、`useMirrorModelHost`、`detectorModelUrl`、`landmarkModelUrl`，便于在不同网络环境或模型镜像之间切换。
11. 若暂时还未接入或不想使用真实 SDK，可先在训练页点击“启用示例处理器”，用内置 demo 处理器走通“已注册处理器 → landmarks 标准化 → 实时评分”的整条链路。

### 当前实现特点
- 后端支持 `memory/mysql` 双数据驱动
- 已接入正式微信登录能力，并保留本地 mock 降级
- 上传文件会保存到 `backend/uploads/`
- 已新增 `training` 上层业务模块最小骨架，支持整套训练模板、会话与报告
- 小程序整套训练页已接入真实相机帧输入适配层、`tfjsPlugin` 页面级初始化与 BlazePose tfjs runtime 包装器，支持 camera 帧流、自动降级模拟模式、阶段候选/置信展示和报告汇总
- 已补齐姿态处理器注册/标准化工具与 landmarks 驱动评分逻辑，可在不改页面结构的前提下继续接入真实 MediaPipe / 姿态 SDK，并优先按姿态特征推进阶段、必要时回退到模板时间节奏
- 已增加内置示例姿态处理器、动作质量摘要与更丰富的训练报告语义，便于在未接入真实 SDK 时先验证处理器注册与真实 landmarks 驱动链路
- 当前未引入管理后台、支付、站内消息、意见反馈等后续模块

### 基础模块沉淀文档
- `docs/基础模块功能说明书.md`
- `docs/基础模块接口规划.md`

### 基础模块产品化文档
- `docs/基础模块接口手册.md`
- `docs/基础模块接入指南.md`
- `docs/基础模块错误码与审计规范.md`

### 基础模块运行与服务化文档
- `docs/基础模块运行配置矩阵.md`
- `docs/基础模块服务元信息与健康检查.md`
- `docs/基础模块版本与变更策略.md`

### 基础模块治理文档
- `docs/基础模块回归清单.md`
- `docs/基础模块兼容性约束.md`
- `docs/基础模块安全基线.md`

### 训练模块设计文档
- `docs/整套训练模式V1实现方案.md`

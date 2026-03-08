## AI八段锦智能教学小程序 - 第一阶段基础功能代码骨架

本仓库当前聚焦“通用基础功能”首版实现，已打通：登录、用户、协议、权限、设置、帮助、上传、注销等基础链路，不含八段锦 AI 识别业务。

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
- 当前 smoke test 已覆盖：健康检查、登录、用户信息、协议、设置、FAQ、权限、联系我们、图片上传、账号注销

### 小程序开发说明
1. 用微信开发者工具打开仓库根目录或 `miniprogram/` 所在项目。
2. 在 `miniprogram/app.js` 中确认 `baseUrl`，当前默认开发地址指向 `http://127.0.0.1:3100/api/v1`。
3. 如需真机调试，请改为可被设备访问的后端地址。
4. 本地开发联调时，请在微信开发者工具关闭“校验合法域名 / web-view / TLS / HTTPS 证书”，仓库的 `project.private.config.json` 已默认将 `urlCheck` 设为 `false`。

### 当前实现特点
- 后端支持 `memory/mysql` 双数据驱动
- 已接入正式微信登录能力，并保留本地 mock 降级
- 上传文件会保存到 `backend/uploads/`
- 当前未引入管理后台、支付、站内消息、意见反馈等后续模块

### 基础模块沉淀文档
- `docs/基础模块功能说明书.md`
- `docs/基础模块接口规划.md`

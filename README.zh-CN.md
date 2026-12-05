# 匿名多语言问卷系统

基于 Cloudflare Pages、Pages Functions、D1 和原生 JavaScript 构建的独立问卷应用。支持六种界面语言、三种回收方式，不依赖第三方问卷平台。

[English](README.en.md) | **简体中文**

## 功能

- **六种语言**：简体中文、繁体中文（台湾）、繁体中文（香港）、英语、日语、韩语。
- **三种填写方式**：在线提交、纸质问卷打印、浏览器端加密纸质问卷。
- **纸质填写台**：支持数字填写、本机草稿恢复、随滚动更新的章节导航、移动端适配和黑白 A4 打印。
- **包容性题目**：158 个可搜索的性别认同选项，分为 10 组；本地化标签与英文并列显示。
- **知情同意与年龄筛查**：提交前确认同意，跨境同意单独勾选，未满 18 周岁不进入正式问卷。
- **隐私控制**：不收集姓名、学号、手机号、身份证号或社交账号；IP 仅保存按日期加盐的 SHA-256 摘要，用于限制同日重复提交。
- **可选人机验证**：可通过环境变量启用 Turnstile。
- **CSV 导出**：token 鉴权，UTF-8 BOM 编码，便于电子表格软件打开。

## 架构

```text
浏览器
  ├─ 在线问卷 ──────────────────┐
  ├─ 纸质填写台 ── 打印          │
  └─ 加密纸质问卷                │
                                 ▼
                  Cloudflare Pages / Functions
                                 │
                                 ▼
                         D1（SQLite 数据库）
                                 │
                       带 token 鉴权的 CSV 导出
```

翻译和加密纸质问卷都在浏览器端完成。Cloudflare Pages 提供静态资源，Pages Functions 校验提交，D1 保存答卷。

## 目录结构

```text
.
├── public/
│   ├── index.html                  # 在线问卷
│   ├── paper.html                  # 纸质填写台与 A4 问卷
│   ├── paper-encrypt.html          # 浏览器端 AES-256-GCM 加密
│   ├── paper-decode.html           # 本地解密工具
│   ├── paper-editor.js             # 草稿、导航和打印逻辑
│   ├── immersive.css / .js         # 响应式首页效果
│   ├── styles.css                  # 问卷与弹窗样式
│   ├── js/i18n.js                  # 零依赖国际化引擎
│   ├── locales/                    # zh-CN、zh-TW、zh-HK、en、ja、ko
│   └── licenses/                   # 随附字体许可证
├── functions/api/
│   ├── submit.js                   # 提交接口
│   └── export.csv.js               # 带鉴权的 CSV 导出接口
├── migrations/                     # D1 数据库迁移
├── analysis/                       # R 分析与绘图脚本
├── figures/                        # 报告图表
├── 社会实践报告.md                  # 配套实践报告
└── wrangler.toml                   # Cloudflare 配置模板
```

## 快速开始

环境要求：Node.js 22 或更高版本，以及一个 Cloudflare 账号。

### 1. 安装依赖

```bash
npm install
```

### 2. 填写部署信息

本公开版本不包含真实部署身份信息。部署前，请在六个 `public/locales/*.json` 文件及 `public/*.html` 的对应静态兜底文本中替换以下占位符：

| 占位符 | 应填写的内容 |
|---|---|
| `{CONTACT_EMAIL}` | 调查联系邮箱 |
| `{MAILING_ADDRESS}` | 纸质问卷收件地址 |
| `{ORGANIZATION}` | 机构名称 |
| `{MAILING_POSTCODE}` | 邮政编码 |
| `{SURVEY_URL}` / `{SURVEY_HOST}` | 文档中使用的可选链接 |

将 `wrangler.toml` 中的 `database_id` 换成自己的 D1 数据库 ID。不要提交密钥、访问 token、真实数据库 ID 或个人信息。

在线问卷默认请求同源 API。如果 API 部署在另一个域名，请在 `public/index.html` 中配置 `window.SURVEY_API_BASE`。

### 3. 创建数据库并执行迁移

```bash
npx wrangler login
npx wrangler d1 create survey-db
```

把返回的数据库 ID 填入 `wrangler.toml`，然后执行迁移：

```bash
npx wrangler d1 migrations apply survey-db --remote
```

### 4. 配置密钥

```bash
npx wrangler pages secret put EXPORT_TOKEN
```

请使用足够长的随机字符串。可选的人机验证变量为 `TURNSTILE_SITE_KEY` 和 `TURNSTILE_SECRET_KEY`；未配置时不启用人机验证。

### 5. 本地运行

```bash
npx wrangler d1 migrations apply survey-db --local
npm run dev
```

### 6. 部署

```bash
npm run deploy
```

也可以在 Cloudflare Pages 中连接本仓库，将构建输出目录选为 `public/`。

## 数据导出

```text
https://<你的域名>/api/export.csv?token=<EXPORT_TOKEN>
```

token 会出现在查询字符串中，可能进入浏览器历史或代理日志。不要分享带 token 的导出链接；问卷结束后应更换 token。

## 隐私说明

- 问卷答卷不会交由 AI 服务处理。
- 服务端只保存 `IP + 日期` 的 SHA-256 摘要，用于限制同日重复提交，不保存明文 IP。
- 开放题不得填写可识别个人身份的内容。
- 敏感题可以跳过，或选择“不愿透露”。
- Cloudflare 会处理基础设施元数据；部署者需要自行配置合适的数据辖区，并根据实际使用方式发布准确的告知同意文本。
- 纸质填写台的草稿保存在浏览器本机存储中，不会上传。

## 分析脚本

`analysis/` 目录包含配套报告使用的 R 分析流程。原始答卷文件不包含在本仓库中。将 `SURVEY_PROJECT_ROOT` 设置为存放本地数据和输出文件的目录：

```bash
SURVEY_PROJECT_ROOT=/path/to/project Rscript analysis/01_stats.R
```

`analysis/analysis_public.R` 提供了报告核心计算的精简、路径无关版本。

## 技术栈

| 组件 | 用途 |
|---|---|
| Cloudflare Pages | 静态页面托管 |
| Pages Functions | 无服务端 API |
| D1 | 无服务器 SQLite 数据库 |
| Turnstile | 可选人机验证 |
| 原生 JavaScript | 前端与本地加密 |
| R | 统计分析与绘图 |

## 许可证

当前未附带许可证文件。再分发或复用代码前，请先添加符合你意愿的许可证。

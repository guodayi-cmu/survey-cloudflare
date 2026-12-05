# 高校大学生恋爱现状调研问卷

[English](README.md) | **简体中文**

为《形势与政策》社会实践课程自建的匿名问卷系统，附带由它产出的调研报告与分析代码。系统完全运行在 Cloudflare Pages、Pages Functions 和 D1 上。

**问卷地址：** <https://surveycmu.66110721.xyz>

![系统架构](figures/fig01_architecture.png)

## 为什么自己搭

问卷涉及性别认同、性取向、恋爱经历和情感压力。用商业问卷平台更省事，但这些数据就会落在我们看不到条款细节的第三方手里。所以我们自己写了一套小系统，收集什么、怎么存、谁能导出，每一处隐私相关的决定都能在这个仓库里查到。

## 实践报告

**[高校大学生恋爱现状与公共亲密边界认知调查](社会实践报告.md)**

混合渠道调查：本系统回收有效问卷 95 份，另引入一套独立共享数据 226 份。两套数据始终分开分析，不合并成一个样本。报告包含摘要、研究方法、统计结论、图表，以及脱敏后的核心 R 分析代码。

## 界面设计

前端已改造为莫奈花园主题的沉浸式首页，通过原画图层、枝叶与睡莲前景、轻微视差和光尘动效营造艺术氛围；问卷填写页采用安静的编辑式布局，保证可读性。已适配小屏手机、手机、平板竖屏、手机横屏、笔记本与桌面端，并遵循系统“减少动态”设置。

在 Cloudflare Pages 和本地开发时，问卷默认请求同源 API；静态预览环境会自动回退到已配置的线上问卷 API。提交接口同时加入 CORS 支持，便于预览环境跨域调用。

## 功能

| 功能 | 说明 |
|---|---|
| **六种语言** | 简体中文、繁体中文（台湾）、繁体中文（香港）、English、日本語、한국어 |
| **匿名填写** | 不收集姓名、学号、手机号、身份证号等直接身份信息 |
| **年龄筛查** | 未满 18 周岁在进入问卷前即被拦截 |
| **性别认同** | 158 个选项，分 10 组，支持搜索 |
| **国家/地区选择** | 非中国大陆户籍时自动弹出 |
| **跨境传输同意** | 数据在境外存储和处理，单独征得同意（《个人信息保护法》第 39 条） |
| **纸质问卷** | 可打印 A4 空白问卷邮寄，也可在浏览器内加密后打印密文邮寄 |
| **端到端加密** | `paper-encrypt.html` 在浏览器本地完成 AES-256-GCM 加密，服务器接触不到明文 |
| **CSV 导出** | 需 token 鉴权；UTF-8 带 BOM，Excel 直接打开不乱码 |
| **最少设备信息** | 只记录平台、屏幕尺寸、时区、网络类型；IP 地址从不以明文保存 |

## 隐私说明

- **数据不经过任何 AI。** 问卷结果不会发送给任何 AI 服务，也不会由 AI 处理。
- **不保存明文 IP。** 服务器只保存「IP + 当天日期」的 SHA-256 摘要，唯一用途是拦截同一天内的重复提交。摘要不可逆，推不回原始 IP；每天混入的日期不同，不同日期的记录之间也无法关联。保存的请求头中同样不含 IP 字段。
- **开放题**请勿填写能识别你身份的内容。
- **用途限定。** 数据仅用于本次课程作业的统计分析。
- **基础设施。** Cloudflare 的信息安全与隐私管理体系接受独立第三方审计，覆盖 ISO 27001、ISO 27701、ISO 27018、SOC 2 Type II 等框架。

## 项目结构

```text
survey-cloudflare/
├── public/                      # 静态前端，由 Pages 托管
│   ├── index.html               # 在线问卷
│   ├── paper.html               # A4 空白纸质问卷（打印用）
│   ├── paper-encrypt.html       # 浏览器内 AES-256-GCM 加密的纸质问卷
│   ├── paper-decode.html        # 加密问卷解密演示
│   ├── immersive.css / .js       # 分层首页、视差与光尘动效
│   ├── styles.css                # 问卷与弹窗设计系统
│   ├── js/i18n.js               # 零依赖国际化引擎
│   └── locales/                 # zh-CN、zh-TW、zh-HK、en、ja、ko
├── functions/api/               # Pages Functions 后端
│   ├── submit.js                # 问卷提交接口
│   └── export.csv.js            # 需鉴权的 CSV 导出接口
├── migrations/                  # D1 数据库迁移（0001–0005）
├── analysis/                    # 统计与绘图 R 脚本
│   ├── 00_setup.R               # 公共设置：数据载入、字体、配色、主题
│   ├── 01_stats.R               # 统计检验
│   ├── 02_figures_main.R        # 主要图表
│   ├── 03_figures_advanced.R    # 相关热图、MCA 双标图、词云
│   └── analysis_public.R        # 脱敏版核心分析代码（即报告附录）
├── figures/                     # 报告所用图表
├── 社会实践报告.md               # 调研报告
└── wrangler.toml                # Cloudflare 配置
```

## 快速开始

**环境要求：** Node.js 22+，以及一个 Cloudflare 账号。

1. 安装依赖

   ```bash
   npm install
   ```

2. 登录 Cloudflare

   ```bash
   npx wrangler login
   ```

3. 创建 D1 数据库，把输出的 `database_id` 填进 `wrangler.toml`

   ```bash
   npx wrangler d1 create survey-db
   ```

4. 执行数据库迁移

   ```bash
   npx wrangler d1 migrations apply survey-db --remote
   ```

5. 设置导出 token（自己生成一串足够长的随机字符串）

   ```bash
   npx wrangler pages secret put EXPORT_TOKEN
   ```

6. 部署

   ```bash
   npx wrangler pages deploy public --project-name survey-cloudflare
   ```

   也可以在 Cloudflare 控制台连接本仓库，推送后自动部署。

### 本地开发

```bash
npx wrangler d1 migrations apply survey-db --local
npm run dev
```

## 导出数据

在浏览器中打开：

```text
https://<你的域名>/api/export.csv?token=<EXPORT_TOKEN>
```

token 放在查询参数里，会留在浏览器历史和代理日志中。不要把链接发给别人，问卷结束后记得更换 token。

## 技术栈

| 组件 | 用途 |
|---|---|
| Cloudflare Pages | 静态页面托管 |
| Pages Functions | Serverless 后端接口 |
| D1 | Serverless SQLite 数据库 |
| Turnstile | 人机验证（可按需开启） |
| R | 统计分析与绘图 |

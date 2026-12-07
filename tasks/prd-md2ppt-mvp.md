# PRD: md2ppt -- 开源项目科幻风 PPT 生成 CLI（MVP）

## 1. Introduction / Overview

开发者在技术分享、团队内训或社区演讲中介绍一个 GitHub 开源项目时，通常已经有一份自己的 Markdown 演讲提纲（包含个人视角、使用心得与讲解节奏），而项目本身的背景介绍、安装命令、特性说明和核心代码散落在开源仓库的 `README.md` 与 GitHub 元信息中。手动将两份资料整合并排版成视觉统一的 PPT 耗时且容易版面混乱。

`md2ppt` 是一个面向开发者的命令行工具（CLI），它接收用户的「个人 PPT Markdown 大纲」与目标「GitHub 仓库链接」，通过多阶段 AI Agent 自动拉取并清洗仓库信息，以用户大纲为主线融合官方事实，经由严格校验的结构化中间层（`DeckIR`）和固定科幻主题渲染引擎，直接输出原生可编辑的 `.pptx` 演示文稿。

## 2. Goals

- 在 60 秒内将「个人 Markdown 大纲 + GitHub 仓库链接」转化为一份 8--12 页、风格统一的科幻风原生 `.pptx` 文件。
- 保证叙事主导权归用户所有：输出内容遵循个人 Markdown 大纲的结构与观点，同时准确补齐来自 `README.md` 和 GitHub API 的事实数据与代码片段。
- 消除大模型直接排版导致的文本框重叠与样式漂移：所有页面均受限于 8 套固定科幻版式与字数预算 Schema。
- 同时支持「一键直出」和「先生成大纲人工微调、再渲染 PPT」两种 CLI 工作流，兼顾效率与可控性。
- 零浏览器运行时依赖：MVP 阶段不依赖 Playwright 或 LibreOffice 即可完成本地安装与高质量渲染（代码高亮直接渲染为原生可编辑彩色文本）。

## 3. User Stories

### US-001: 定义 `Outline` 与 `DeckIR` 数据契约及字数预算规则

**Description:** As a developer, I want strict Zod schemas for `Outline` and `DeckIR` so that LLM outputs are validated against layout rules and text budgets before rendering.

**Acceptance Criteria:**
- [ ] 定义 `OutlineSchema`，包含文稿标题、副标题、目标语言、仓库元数据摘要及 `slides` 数组（每页含 `index`、`role`、`layout`、`title`、`keyPoints`、`sourceRefs`）
- [ ] 定义 `DeckIRSchema`，覆盖 8 种版式联合类型（`cover`、`section`、`hero-metric`、`bento-cards`、`code-demo`、`diagram-focus`、`compare-split`、`takeaway-cta`），每页均包含必填的 `speakerNotes` 字段
- [ ] 在 Schema 中内置可校验的字数与条目数上限（例如：单页标题 ≤ 28 字，`bento-cards` 卡片数限定 3--4 张，每卡正文 ≤ 60 字，`code-demo` 代码 ≤ 14 行）
- [ ] 单元测试覆盖合法 JSON 通过校验、超长文本与非法版式名返回明确字段级错误路径
- [ ] Typecheck 与 Lint 通过

### US-002: 实现个人 Markdown 读取与 GitHub 仓库语料抓取清洗

**Description:** As a user, I want `md2ppt` to read my local Markdown outline and automatically fetch the target GitHub repository's `README.md` and metadata so that I do not have to copy repository details manually.

**Acceptance Criteria:**
- [ ] 支持解析标准 GitHub URL（`https://github.com/owner/repo`、带 `.git` 后缀或子路径）及简写格式 `owner/repo`
- [ ] 通过 GitHub REST API 拉取仓库元信息（`name`、`description`、`stargazers_count`、`forks_count`、`language`、`license`、`topics`、`html_url`）及默认分支 `README.md` 原文，支持通过环境变量 `GITHUB_TOKEN` 提升限额
- [ ] 自动清洗 `README.md` 噪音：移除常见徽章图片（如 `shields.io`、`badge.fury.io`）、HTML 注释块与贡献者头像墙，并将相对路径图片转换为 `raw.githubusercontent.com` 绝对 URL
- [ ] 输出带来源标记的 `SourceContext` 对象，明确区分 `userNotes`、`repoMeta` 与清洗后的 `readmeSections` / `codeBlocks` / `images`
- [ ] 支持可选参数 `--readme <path>` 从本地文件读取 README 以覆盖远程拉取，便于离线开发与单测
- [ ] 当输入不存在的本地路径、非法 GitHub URL 或仓库返回 404 / 403 限流时，抛出带修复建议的结构化错误
- [ ] 单元测试覆盖 URL 解析、徽章清洗、相对路径图片重写与错误场景
- [ ] Typecheck 与 Lint 通过

### US-003: 实现叙事融合大纲 Agent（`Outline Agent`）

**Description:** As a user, I want an AI agent to fuse my personal Markdown outline with the repository's `README.md` so that the generated slide plan keeps my storyline while incorporating accurate official facts.

**Acceptance Criteria:**
- [ ] 通过 OpenAI 兼容协议（读取 `OPENAI_API_KEY`、`OPENAI_BASE_URL`、`OPENAI_MODEL`）调用模型，返回通过 `OutlineSchema` 校验的 `Outline` 对象
- [ ] Prompt 明确设定融合规则：以 `userNotes` 作为叙事主线与核心观点，仅从 `README.md` 和 `repoMeta` 提取支撑该主线的特性、数据、命令与架构细节，不照搬 README 目录顺序
- [ ] 生成页数默认控制在 8--12 页（允许通过 `--slides <n>` 覆盖目标页数），每页自动匹配 8 种版式之一且首尾固定为 `cover` 与 `takeaway-cta`
- [ ] 当模型返回不符合 `OutlineSchema` 的 JSON 时，自动附带 Zod 错误信息重试最多 2 次；仍失败则返回包含具体校验错误的失败结果
- [ ] 使用 Mock LLM 客户端的单元测试验证正常解析与 2 次重试恢复逻辑
- [ ] Typecheck 与 Lint 通过

### US-004: 实现单页内容编排 Agent（`Composer Agent`）

**Description:** As a user, I want an AI agent to expand the approved outline into concrete, layout-compliant slide content with concise code snippets and speaker notes so that every slide is ready for presentation.

**Acceptance Criteria:**
- [ ] 接收 `Outline` 与 `SourceContext`，输出严格通过 `DeckIRSchema` 校验的 `DeckIR` 对象
- [ ] 针对 `code-demo` 版式，自动将冗长示例代码裁剪为 8--12 行适合投屏展示的核心片段，并标注正确的编程语言标识（如 `ts`、`bash`、`go`、`python`）
- [ ] 针对内容超过单页字数预算的大纲节点，自动提炼压缩或拆分为连续两页，确保不触发字数超限校验失败
- [ ] 为每一页生成 2--4 句口语化演讲备注（`speakerNotes`），提示讲解重点与过渡语
- [ ] 当模型输出未通过 `DeckIRSchema` 校验时，自动回传校验错误并重试最多 2 次
- [ ] 使用 Mock LLM 客户端的单元测试验证 `DeckIR` 生成、超限重试与演讲备注完整性
- [ ] Typecheck 与 Lint 通过

### US-005: 实现固定科幻主题与 8 套版式确定性 PPTX 渲染引擎

**Description:** As a user, I want `DeckIR` to be rendered into a consistent, sci-fi themed native `.pptx` file so that the slides look polished out of the box and remain editable in PowerPoint or Keynote.

**Acceptance Criteria:**
- [ ] 内置固定科幻主题配置：16:9 宽屏画布、深空暗底（`#070B14`）、霓虹青主色（`#00F0FF`）、电光紫辅色（`#7C3AED`）、半透明暗色卡片、HUD 边角装饰线框与规范字体栈
- [ ] 基于 `PptxGenJS` 实现全部 8 套版式渲染器：`cover`、`section`、`hero-metric`、`bento-cards`、`code-demo`、`diagram-focus`、`compare-split`、`takeaway-cta`
- [ ] 每页渲染完成后自动写入 `speakerNotes` 至幻灯片备注区，并在非封面页统一渲染页眉章节标签与科幻风格页码（如 `03 / 10`）
- [ ] 提供一份覆盖全部 8 套版式的静态 `examples/mock-deck.json`，无需调用任何 LLM 即可执行渲染并产出可正常打开的 `.pptx` 文件
- [ ] 自动化测试验证生成的 `.pptx` 为有效 ZIP / OOXML 结构，包含预期幻灯片页数及对应 XML 文本与备注内容
- [ ] Typecheck 与 Lint 通过

### US-006: 实现 `Shiki` 原生代码高亮渲染与 `diagram-focus` 视觉呈现

**Description:** As a presenter, I want code snippets in `code-demo` slides to have crisp syntax highlighting and `diagram-focus` slides to show clean architecture visuals without requiring a browser runtime.

**Acceptance Criteria:**
- [ ] 在 `code-demo` 版式中集成 `Shiki`（`codeToTokens`），将语法高亮 Token 直接映射为 `PptxGenJS` 彩色原生文本运行块，置于带窗口栏装饰的深色终端卡片内，在 PowerPoint 中可自由选中编辑
- [ ] 当遇到 `Shiki` 不支持的语言标识时，自动回退为纯文本等宽样式并输出终端警告，不中断整个渲染流程
- [ ] 在 `diagram-focus` 版式中支持两种渲染模式：当提供有效图片 URL 且下载成功时按比例居中嵌入；当无可用图片或下载失败时，自动渲染由 3--5 个科幻节点与连接箭头组成的原生矢量架构流程图
- [ ] 单元测试覆盖主流语言高亮 Token 转换、未知语言降级及无图场景的矢量流程图渲染
- [ ] Typecheck 与 Lint 通过

### US-007: 实现 `md2ppt` CLI 命令集（`generate`、`outline`、`render`）

**Description:** As a user, I want a clean CLI supporting both one-command generation and a two-step outline-then-render workflow so that I can generate decks quickly or edit the outline before final rendering.

**Acceptance Criteria:**
- [ ] 提供 `md2ppt generate --notes <path> --repo <url> [-o <file.pptx>] [--readme <path>] [--slides <n>] [--keep-ir]`，一键完成抓取、大纲规划、单页编排与 `.pptx` 输出
- [ ] 提供 `md2ppt outline --notes <path> --repo <url> [-o <outline.json>] [--readme <path>] [--slides <n>]`，仅执行语料融合并输出可手动编辑的 `outline.json`
- [ ] 提供 `md2ppt render --input <file.json> [-o <file.pptx>] [--notes <path>] [--repo <url>] [--readme <path>]`：自动识别输入为 `DeckIR` JSON（直接渲染）或 `Outline` JSON（经 Composer Agent 编排后渲染）
- [ ] 执行过程在终端分阶段展示清晰进度（Ingest -> Outline -> Compose -> Render）及最终输出路径与页数摘要
- [ ] 缺少必填参数或 `OPENAI_API_KEY` 时返回清晰错误提示并以非 0 状态码退出
- [ ] 提供 `--help` 与 `--version` 输出，CLI 集成测试验证参数解析与 `render` 离线端到端运行
- [ ] Typecheck 与 Lint 通过

### US-008: 实现环境变量配置、示例语料与使用文档

**Description:** As a developer setting up `md2ppt`, I want clear configuration templates and ready-to-run examples so that I can configure any OpenAI-compatible model and verify my setup in minutes.

**Acceptance Criteria:**
- [ ] 支持从 `.env` 与系统环境变量加载 `OPENAI_API_KEY`、`OPENAI_BASE_URL`、`OPENAI_MODEL`、`GITHUB_TOKEN`，并在项目根目录提供 `.env.example`
- [ ] 提供可运行的示例文件：`examples/sample-notes.md`（一份开源项目分享提纲示例）与 `examples/mock-deck.json`（离线渲染验收样本）
- [ ] 编写根目录 `README.md`，说明安装步骤、环境变量配置、三个子命令用法及离线测试方法
- [ ] Typecheck、Lint 与全部单元测试通过

## 4. Functional Requirements

- FR-1: 系统必须提供名为 `md2ppt` 的命令行入口，支持 `generate`、`outline`、`render` 三个子命令。
- FR-2: 系统必须读取用户通过 `--notes` 指定的本地 UTF-8 Markdown 文件作为演讲主线输入。
- FR-3: 系统必须解析 `--repo` 传入的 GitHub 仓库链接或 `owner/repo` 标识，并从 GitHub API 获取仓库元数据与默认分支 `README.md`。
- FR-4: 系统必须支持可选的 `--readme` 参数，允许从本地文件读取 `README.md` 以替代远程拉取。
- FR-5: 系统必须在送入模型前清洗 `README.md` 中的常见状态徽章、HTML 注释与冗余装饰标签，以节省上下文并降低噪声。
- FR-6: 系统必须将 `README.md` 中的相对路径图片链接重写为对应的 `raw.githubusercontent.com` 绝对链接。
- FR-7: 系统必须支持通过 `OPENAI_API_KEY`、`OPENAI_BASE_URL` 与 `OPENAI_MODEL` 接入任意 OpenAI 兼容大语言模型服务。
- FR-8: 系统必须在 `Outline Agent` 中以个人 Markdown 大纲为主线编排结构，并从仓库资料中补充准确事实与亮点。
- FR-9: 系统必须在 `Composer Agent` 中将大纲转换为符合 `DeckIRSchema` 校验的结构化 JSON，每页绑定 8 种内置版式之一。
- FR-10: 系统必须在模型返回不合法 JSON 或违反字数预算时，携带校验错误信息自动重试最多 2 次。
- FR-11: 系统必须为每张幻灯片生成演讲者备注，并在生成 `.pptx` 时写入对应幻灯片的 Notes 区域。
- FR-12: 系统必须使用内置固定科幻主题（深空暗底 + 霓虹青 / 电光紫点缀 + HUD 装饰元素）将 `DeckIR` 确定性渲染为 16:9 原生 `.pptx` 文件。
- FR-13: 系统必须使用 `Shiki` 将 `code-demo` 版式的代码片段渲染为带语法高亮色彩的原生可编辑文本块。
- FR-14: 系统必须在 `diagram-focus` 版式中优先安全嵌入有效架构图图片，并在无图或下载失败时自动回退为原生矢量节点流程图。
- FR-15: 系统必须在 `md2ppt render` 中自动区分输入 JSON 是 `Outline` 还是 `DeckIR`，并执行对应后续流程。
- FR-16: 系统必须在开启 `--keep-ir` 时将中间产物 `outline.json` 与 `deck.json` 保存在输出同目录下，便于排错或二次修改。

## 5. Non-Goals (Out of Scope)

- 不包含 Mermaid 代码转图片渲染（需 headless Chromium / Playwright，留待 V1 迭代）。
- 不包含 LibreOffice 转 PNG 及多模态视觉自检自动修版闭环（留待 V1 迭代）。
- 不包含 Web 界面、图形化在线编辑器或实时浏览器预览。
- 不包含多主题切换系统或自定义主题配置文件（MVP 锁定单一高质量科幻主题）。
- 不包含导入、解析或修改现有企业 `.pptx` 母版模板功能。
- 不包含 GitHub OAuth 交互式登录流程（私有仓库仅通过可选 `GITHUB_TOKEN` 环境变量访问）。
- 不包含自动深度遍历整个 GitHub 仓库源码树进行代码分析（MVP 聚焦 `README.md` + 仓库元信息 + 个人大纲）。

## 6. Design Considerations

### 固定科幻主题规范（Sci-Fi Dark Theme）

- **画布规格**：16:9 宽屏（`13.333 × 7.5 in`），安全边距左右 `0.6 in`、上下 `0.5 in`。
- **核心色板**：背景主色 `#070B14`（深空黑），卡片容器 `#0F172A`（半透明暗蓝灰），边框线 `#1E293B` / 强调边 `#00F0FF`（霓虹青），次强调色 `#7C3AED`（电光紫），主文字 `#F8FAFC`，次文字 `#94A3B8`，成功/正向高亮 `#10B981`，警示/劣势高亮 `#F43F5E`。
- **视觉母题**：细线条 HUD 边角括号、卡片顶部 2--3pt 霓虹光条、等宽字体数字标签（`01`、`02`、`SYS // OVERVIEW`）、微弱网格或斜向科技分割线。
- **字体策略**：优先指定跨平台现代无衬线与等宽组合（中文 `PingFang SC` / `Microsoft YaHei`，英文 `Inter` / `Segoe UI`，代码 `JetBrains Mono` / `Menlo` / `Consolas`）。

### 8 套内置版式一览

| 版式 ID | 适用场景 | 核心结构与硬性约束 |
| :--- | :--- | :--- |
| `cover` | 封面页 | 主标题、一句话价值副标题、GitHub 指标胶囊（Stars / 语言 / License）、分享人/日期 |
| `section` | 章节过渡页 | 超大科技感序号（如 `02`）、章节标题、1 句过渡导语 |
| `hero-metric` | 痛点引入 / 核心数据 | 左侧核心论点（≤ 3 条），右侧 2--3 组大字号关键数字指标卡 |
| `bento-cards` | 核心特性展示 | 3 或 4 张等高科幻卡片，每卡含短标题 + 简短说明（≤ 60 字） |
| `code-demo` | Quickstart / 代码演示 | 左侧 3 条关键解读，右侧深色终端窗口 + `Shiki` 语法高亮代码（≤ 14 行） |
| `diagram-focus` | 架构 / 原理展示 | 上部大视野架构图（README 图片或 3--5 节点矢量流程图）+ 底部 2--3 条要点 |
| `compare-split` | 方案对比 / 优缺点 | 左右双栏对比卡片（如「传统痛点 vs 该项目」或「核心优势 vs 局限性」），每栏 ≤ 4 条 |
| `takeaway-cta` | 总结与行动页 | 个人实操结论（≤ 3 条）+ 项目 GitHub 链接卡片 + 适用场景标签 |

## 7. Technical Considerations

- **语言与运行时**：TypeScript 5.x + Node.js 20+（原生支持 `fetch`），使用 ESM 模块与 `tsx` / `tsup` 构建 CLI 可执行入口。
- **核心依赖**：`pptxgenjs`（原生 PPTX 渲染）、`zod`（Schema 校验与结构化约束）、`commander`（CLI 子命令解析）、`shiki`（代码高亮 Token 提取）、`openai`（官方 SDK，兼容 OpenAI / DeepSeek / Gemini / 本地代理接口）、`dotenv`（环境变量加载）。
- **测试框架**：`vitest`（覆盖 Schema 校验、README 清洗、Agent 重试与 PPTX 结构校验）。
- **目录规划**：
  - `src/cli/`：CLI 命令与终端进度提示
  - `src/ingest/`：个人大纲读取、GitHub API 拉取与 README 降噪清洗
  - `src/schema/`：`Outline`、`DeckIR` 与 `SourceContext` 类型及 Zod Schema
  - `src/agents/`：`Outline Agent`、`Composer Agent` 与 Prompt 模板
  - `src/theme/scifi/`：科幻主题 Token、HUD 绘图辅助函数与 8 套版式渲染组件
  - `src/render/`：`PptxGenJS` 编排器、`Shiki` Token 转文本运行块、远程图片安全下载与矢量流程图渲染
- **网络与容错**：GitHub API 未认证限额为 60 次/小时，需在错误提示中明确引导配置 `GITHUB_TOKEN`；下载 README 远程图片设置 5 秒超时与文件大小上限（如 5MB），失败时自动降级为矢量流程图而不导致整体失败。

## 8. Success Metrics

- **端到端可用性**：任意提供 1 份个人 Markdown 大纲和公开 GitHub 仓库链接，通过 `md2ppt generate` 在 60 秒内产出无报错的 `.pptx` 文件，且可在 PowerPoint / Keynote / WPS 中正常打开编辑。
- **版面零溢出率**：通过 `examples/mock-deck.json` 与至少 3 个真实开源项目实测，生成的幻灯片无文本框重叠、无严重文字截断、代码高亮色彩准确。
- **内容融合度**：生成的大纲章节顺序与核心观点覆盖个人 Markdown 大纲 90% 以上的要点，且仓库 Stars、语言、安装命令等事实与目标仓库一致。
- **两段式可控性**：用户编辑 `md2ppt outline` 导出的 JSON 后，通过 `md2ppt render` 能够 100% 反映修改后的页数、版式与要点。

## 9. Open Questions

- 是否需要在 MVP 中默认同时支持中英文输出（例如通过 `--lang zh|en` 控制，默认跟随个人 Markdown 大纲语言）？
- 封面页的分享人姓名与日期，是直接从个人 Markdown 头部（如 YAML Frontmatter）读取，还是额外提供 `--author` 命令行参数覆盖？

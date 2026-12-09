# md2ppt

`md2ppt` 是面向开发者的命令行工具，将「个人 Markdown 演讲大纲」与「GitHub 开源仓库链接」融合，通过双阶段 AI 编排与深空极简 Keynote 确定性渲染引擎，输出原生可编辑的 `.pptx` 演示文稿。

## 核心功能

- **语料采集与降噪**：读取本地个人 Markdown 大纲（支持 YAML Frontmatter），通过 GitHub REST API 拉取仓库元信息与默认分支 `README.md`（支持 `--readme` 本地覆盖），自动清除徽章、HTML 注释与头像墙，并重写相对图片路径。
- **叙事融合大纲（Outline Agent）**：坚守个人大纲的叙事主线与观点，按需从仓库补齐事实、Stars、安装命令与架构细节，按页数划分多章节结构，输出通过 Zod 校验的 `Outline` JSON（失败自动纠错重试最多 2 次）。
- **单页极简编排（Composer Agent）**：展开为受视觉字宽、单页密度与版式均衡硬约束的 `DeckIR`，支持行内 `**关键词**` 高亮与底部金句 `callout`，自动裁剪代码至 8--12 行，并为每页生成口语化演讲备注。
- **零浏览器依赖确定性渲染**：基于 `PptxGenJS`、`Shiki` 与纯 Node `zlib` 程序化深空星云共享母版渲染 8 套固定版式（`cover`、`section`、`hero-metric`、`bento-cards`、`code-demo`、`diagram-focus`、`compare-split`、`takeaway-cta`）；代码为原生可编辑彩色文本，架构图下载失败自动降级为原生矢量流程。
- **双工作流与版本化输出**：支持 `generate` 一键直出与 `outline` -> 人工微调 -> `render` 两段式流程；未传 `-o` 时每次调用自动新建 `.tmp/v<版本>-<时间戳>/` 独立目录，避免覆盖历史版本。

## 流程说明

### 整体处理流水线

```mermaid
flowchart TD
    A["输入：个人 Markdown 大纲 + GitHub 仓库"] --> B["阶段 1：Ingest 语料采集与降噪"]
    B --> C["SourceContext（大纲 + 仓库元数据 + 清洗后 README）"]
    C --> D["阶段 2：Outline Agent（叙事融合与章节规划）"]
    D --> E{"OutlineSchema 校验"}
    E -- "失败（<= 2 次带错重试）" --> D
    E -- "通过" --> F["outline.json"]
    F -. "md2ppt outline 落盘，支持人工微调" .-> G["人工编辑大纲 JSON"]
    G --> H["阶段 3：Composer Agent（单页编排与备注生成）"]
    F --> H
    H --> I{"DeckIRSchema 视觉预算校验"}
    I -- "失败（<= 2 次带错重试）" --> H
    I -- "通过" --> J["deck.json（DeckIR）"]
    K["已有 DeckIR JSON（零 LLM 离线入口）"] --> L["阶段 4：深空极简确定性渲染引擎"]
    J --> L
    L --> M[".tmp/v<版本>-<时间戳>/<repo>.pptx"]
```

### 四阶段职责拆解

1. **阶段 1 -- 语料采集与降噪（Ingest，零 LLM）**
   读取 `--notes` 指定的本地 Markdown 提纲（解析 Frontmatter 标题／作者／日期并检测语言），通过 GitHub REST API 拉取仓库元信息与默认分支 `README.md`（传入 `--readme` 时改读本地文件）；清洗状态徽章、HTML 注释与头像墙，将相对路径图片重写为 `raw.githubusercontent.com` 绝对链接，产出来源隔离的 `SourceContext`。

2. **阶段 2 -- 叙事融合规划（Outline Agent，第 1 次模型调用）**
   以个人大纲为叙事主线，仅从仓库资料中提取支撑主线的事实、指标与代码示例，不照搬 README 目录顺序。首尾固定为 `cover` 与 `takeaway-cta`，8 页以上强制包含至少 2 个 `section` 章节过渡页且禁止连续空章节；若 JSON 或 Schema 校验不通过，自动携带字段级错误重试最多 2 次。

3. **阶段 3 -- 单页极简编排（Composer Agent，第 2 次模型调用）**
   将通过审阅的 `Outline` 展开为 `DeckIR`：每页标题写为单行观点句、正文受 CJK / ASCII 视觉宽度与单页总密度上限约束、禁止标题句号与 `SYS //` 等机械前缀、支持行内 `**关键词**` 与底部金句 `callout`、代码裁剪至 8--12 行（硬上限 14 行、每行 ≤ 76 字符），并为每页生成 2--4 句口语化演讲备注；校验不通过同样自动带错重试最多 2 次。

4. **阶段 4 -- 确定性深空极简渲染（Render，零 LLM / 零浏览器）**
   纯本地将 `DeckIR` 渲染为 16:9 原生 `.pptx`：共享程序化深空星云底图母版，单主色薄荷青 `#2DF0C8` 搭配去卡片化细线留白；章节页自动连续补齐低对比度暗青序号（`01`、`02`、`03`）；`code-demo` 通过 `Shiki` 输出原生可编辑彩色文本（未知语言降级等宽纯文本并告警）；`diagram-focus` 优先安全下载原图（5 秒超时、5MB 上限），失败自动降级为横向箭头矢量流程；所有演讲备注写入幻灯片 Notes 区。

### 三种常见使用路径

- **一键直出（`generate`）**：串联阶段 1 -> 4，适合快速出初稿；开启 `--keep-ir` 会在同目录保存 `outline.json` 与 `deck.json`。
- **两段式可控（`outline` -> `render`）**：先跑阶段 1 -> 2 产出 `outline.json`，人工删改页数、版式或要点后，再由 `md2ppt render` 自动识别为 `Outline` 并接续阶段 3 -> 4。
- **零 Token 复渲（`render` 传入 `DeckIR`）**：直接修改已生成的 `deck.json` 或使用 `examples/mock-deck.json`，跳过全部模型调用，几百毫秒内重渲染 `.pptx`。

## 快速开始

运行前提：Node.js 20+、`pnpm`（推荐）。

```bash
pnpm install
cp .env.example .env
pnpm build
```

离线零 LLM 快速验收（无需配置 `OPENAI_API_KEY`）：

```bash
make mock && make open
# 或直接运行 CLI（默认输出到 .tmp/v<版本>-<时间戳>/md2ppt.pptx）
pnpm dev render --input examples/mock-deck.json
```

## 使用说明

### 1. 一键生成 PPTX（`generate`）

```bash
pnpm dev generate \
  --notes examples/sample-notes.md \
  --repo https://github.com/colinhacks/zod \
  --keep-ir
```

常用参数：`--readme <path>`（本地 README 覆盖）、`--slides <n>`（目标页数 3--20）、`--lang <zh|en>`（语言覆盖）、`--author <name>`（封面分享人覆盖）、`-o <file.pptx>`（显式指定输出路径，默认自动新建 `.tmp/v<版本>-<时间戳>/<repo>.pptx`）、`--keep-ir`（同目录保存 `outline.json` 与 `deck.json`）。

### 2. 两段式可控流程（`outline` -> `render`）

```bash
# 第一步：仅生成可手动编辑的大纲 JSON（默认输出到 .tmp/v<版本>-<时间戳>/outline.json）
pnpm dev outline \
  --notes examples/sample-notes.md \
  --repo colinhacks/zod

# 第二步：编辑 outline.json 后渲染为 .pptx（可选补充 --notes / --repo 增强上下文）
pnpm dev render --input .tmp/v0.1.0-<时间戳>/outline.json --keep-ir
```

### 3. 直接渲染 `DeckIR`（零 LLM 离线模式）

```bash
pnpm dev render --input examples/mock-deck.json
```

`md2ppt render` 会自动识别输入文件是 `DeckIR`（直接渲染）还是 `Outline`（经 Composer Agent 编排后渲染）。

### 4. Makefile 快捷命令

仓库根目录提供 `Makefile` 简化日常调试（执行 `make help` 查看全部参数与目标）：

```bash
make setup           # 安装依赖并按需初始化 .env
make mock            # 零 LLM 离线渲染示例样本
make generate        # 一键生成默认目标（支持 NOTES= REPO= SLIDES= 覆盖）
make outline         # 仅生成可编辑大纲 JSON
make render-outline  # 基于最新 outline.json 编排并渲染
make render-deck     # 基于最新 deck.json 零 LLM 快速重渲
make open            # 用 macOS 默认应用打开最新生成的 .pptx
```

## 配置说明

在项目根目录创建 `.env`（参考 `.env.example`）或通过系统环境变量注入：

- `OPENAI_API_KEY`：`generate`、`outline` 以及从 `Outline` 渲染时必填。
- `OPENAI_BASE_URL`：可选，支持任意 OpenAI 兼容网关（如 DeepSeek `https://api.deepseek.com`、Gemini 兼容端点、OpenRouter、本地代理；程序会自动兼容去除误填的 `/chat/completions` 后缀）。
- `OPENAI_MODEL`：可选，默认 `gpt-4o-mini`。
- `GITHUB_TOKEN`：可选，将 GitHub REST API 限额从 60 次/小时提升至 5,000 次/小时，并支持读取私有仓库。

## 开发与测试

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## 相关文档

- [MVP 产品需求文档](tasks/prd-md2ppt-mvp.md)
- [项目规范](AGENTS.md)
- [项目进度与验证](ROADMAP.md)

## 许可证

MIT License，详见 [LICENSE](LICENSE)。

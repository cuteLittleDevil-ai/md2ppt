# md2ppt

`md2ppt` 是面向开发者的命令行工具，将「个人 Markdown 演讲大纲」与「GitHub 开源仓库链接」融合，通过双阶段 AI 编排与固定科幻主题确定性渲染引擎，输出原生可编辑的 `.pptx` 演示文稿。

## 核心功能

- **语料采集与降噪**：读取本地个人 Markdown 大纲（支持 YAML Frontmatter），通过 GitHub REST API 拉取仓库元信息与默认分支 `README.md`（支持 `--readme` 本地覆盖），自动清除徽章、HTML 注释与头像墙，并重写相对图片路径。
- **叙事融合大纲（Outline Agent）**：坚守个人大纲的叙事主线与观点，按需从仓库补齐事实、Stars、安装命令与架构细节，输出通过 Zod 校验的 `Outline` JSON（失败自动纠错重试最多 2 次）。
- **单页编排与演讲备注（Composer Agent）**：展开为受字数预算硬约束的 `DeckIR`，自动将代码裁剪为 8--12 行投屏片段，并为每页生成口语化演讲备注。
- **零浏览器依赖科幻渲染**：基于 `PptxGenJS` 与 `Shiki` 渲染深空科幻主题与 8 套固定版式（`cover`、`section`、`hero-metric`、`bento-cards`、`code-demo`、`diagram-focus`、`compare-split`、`takeaway-cta`），代码为原生可编辑彩色文本，架构图下载失败自动降级为原生矢量流程图。
- **双工作流支持**：既可 `generate` 一键直出，也可 `outline` 导出 JSON 人工微调后再 `render`。

## 快速开始

运行前提：Node.js 20+、`pnpm`（推荐）。

```bash
pnpm install
cp .env.example .env
pnpm build
```

离线零 LLM 快速验收（无需配置 `OPENAI_API_KEY`）：

```bash
pnpm dev render --input examples/mock-deck.json -o .tmp/demo.pptx
```

## 使用说明

### 1. 一键生成 PPTX（`generate`）

```bash
pnpm dev generate \
  --notes examples/sample-notes.md \
  --repo https://github.com/colinhacks/zod \
  --keep-ir \
  -o ./zod-talk.pptx
```

常用参数：`--readme <path>`（本地 README 覆盖）、`--slides <n>`（目标页数 3--20）、`--lang <zh|en>`（语言覆盖）、`--author <name>`（封面分享人覆盖）、`--keep-ir`（同目录保存 `outline.json` 与 `deck.json`）。

### 2. 两段式可控流程（`outline` -> `render`）

```bash
# 第一步：仅生成可手动编辑的大纲 JSON
pnpm dev outline \
  --notes examples/sample-notes.md \
  --repo colinhacks/zod \
  -o ./outline.json

# 第二步：编辑 outline.json 后渲染为 .pptx（可选补充 --notes / --repo 增强上下文）
pnpm dev render --input ./outline.json -o ./zod-talk.pptx
```

### 3. 直接渲染 `DeckIR`（零 LLM 离线模式）

```bash
pnpm dev render --input examples/mock-deck.json -o ./mock-deck.pptx
```

`md2ppt render` 会自动识别输入文件是 `DeckIR`（直接渲染）还是 `Outline`（经 Composer Agent 编排后渲染）。

## 配置说明

在项目根目录创建 `.env`（参考 `.env.example`）或通过系统环境变量注入：

- `OPENAI_API_KEY`：`generate`、`outline` 以及从 `Outline` 渲染时必填。
- `OPENAI_BASE_URL`：可选，支持任意 OpenAI 兼容网关（如 DeepSeek、Gemini 兼容端点、OpenRouter、本地代理）。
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

# md2ppt ROADMAP

> 本项目进度快照源；同一事项只留一个当前状态，历史「下一步」不构成授权。

## 当前阶段

MVP 开发完成（全量静态检查、26 项单元／集成测试、构建与离线 PPTX 端到端冒烟验证均通过）

## 进行中

- 无

## 待办

- 使用真实 `OPENAI_API_KEY` 与 2--3 个公开 GitHub 仓库做在线端到端实测，并在 PowerPoint / Keynote 中人工复核最终视觉排版

## 阻塞与待确认

- 无

## 最近完成

- 2026-12-07 15:28：完成 MVP 全链路实现（US-001 至 US-008），含 TypeScript 脚手架、Schema 字数预算校验、科幻主题与 8 套版式引擎、`Shiki` 原生高亮、图片安全下载与矢量图降级、GitHub 语料清洗、`Outline` / `Composer` 双 Agent、CLI 三个子命令、示例文件与 `README.md`
- 2026-12-07 15:11：提交 `tasks/prd-md2ppt-mvp.md` 与 `AGENTS.md`（commit `92f435c`）

## 最近验证

- 2026-12-07 15:28：全量验证 `tsc --noEmit`（0 错）、`biome check`（35 文件 0 错）、`vitest run`（5 套件 26/26 通过）、`tsup` 构建成功（`dist/index.js` 96.26 KB）；实跑 `node dist/index.js render --input examples/mock-deck.json` 产出 8 页 295.7 KB 有效 OOXML `.pptx`，356 个形状均在 16:9 画布内无越界；验证缺少 `OPENAI_API_KEY` 时返回清晰提示并以退出码 1 退出；限制：本环境未配置 `OPENAI_API_KEY` 与 LibreOffice，未执行真实在线模型调用与像素截图目检
- 2026-12-07 15:09：`AGENTS.md` 格式、行数（87 行）与占位符检索校验通过

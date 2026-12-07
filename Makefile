.DEFAULT_GOAL := help

# 默认演示目标（可在命令行覆盖，例如：make generate NOTES=foo.md REPO=owner/repo）
NOTES   ?= examples/go-jt808-introduction.md
REPO    ?= https://github.com/cuteLittleDevil/go-jt808
AUTHOR  ?= 陈懂
SLIDES  ?= 10
OUT     ?= .tmp/go-jt808.pptx
OUTLINE ?= .tmp/go-jt808-outline.json
DECK    ?= .tmp/deck.json
README  ?=

README_FLAG := $(if $(README),--readme "$(README)",)
CLI         := ./node_modules/.bin/tsx src/index.ts

.PHONY: help setup mock generate outline render-outline render-deck open check build clean

help: ## 显示可用命令与默认参数
	@echo "md2ppt 常用命令："
	@echo ""
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  make %-16s %s\n", $$1, $$2}'
	@echo ""
	@echo "默认参数："
	@echo "  NOTES   = $(NOTES)"
	@echo "  REPO    = $(REPO)"
	@echo "  AUTHOR  = $(AUTHOR)"
	@echo "  SLIDES  = $(SLIDES)"
	@echo "  OUT     = $(OUT)"

setup: ## 安装依赖并初始化 .env（若尚未存在）
	pnpm install
	@if [ ! -f .env ]; then cp .env.example .env && echo "已创建 .env，请填入 OPENAI_API_KEY 后再运行 generate / outline"; else echo ".env 已存在，跳过创建"; fi

mock: ## 零 LLM 离线渲染示例样本到 .tmp/mock-deck.pptx
	$(CLI) render --input examples/mock-deck.json -o .tmp/mock-deck.pptx

generate: ## 一键融合大纲与 GitHub 仓库并生成 PPTX（保留中间 IR JSON）
	$(CLI) generate \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		--author "$(AUTHOR)" \
		--slides "$(SLIDES)" \
		$(README_FLAG) \
		--keep-ir \
		-o "$(OUT)"

outline: ## 两段式第一步：仅生成可手动编辑的大纲 JSON
	$(CLI) outline \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		--author "$(AUTHOR)" \
		--slides "$(SLIDES)" \
		$(README_FLAG) \
		-o "$(OUTLINE)"

render-outline: ## 两段式第二步：将编辑后的大纲 JSON 编排并渲染为 PPTX
	$(CLI) render \
		--input "$(OUTLINE)" \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		$(README_FLAG) \
		--keep-ir \
		-o "$(OUT)"

render-deck: ## 零 LLM 重渲染已生成的 deck.json（调文案/样式秒级复用）
	$(CLI) render --input "$(DECK)" -o "$(OUT)"

open: ## 用 macOS 默认应用打开已生成的 PPTX
	open "$(OUT)"

check: ## 运行全量类型检查、Biome 规范检查与单元测试
	npm run typecheck
	npm run lint
	npm run test

build: ## 构建可分发的 dist/index.js
	npm run build

clean: ## 清理本次生成的 .tmp/*.pptx 与 .tmp/*.json 产物
	rm -f .tmp/mock-deck.pptx .tmp/go-jt808.pptx .tmp/go-jt808-outline.json .tmp/outline.json .tmp/deck.json

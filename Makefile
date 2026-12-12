.DEFAULT_GOAL := help

# 默认演示目标（可在命令行覆盖，例如：make generate NOTES=foo.md REPO=owner/repo）
# 默认不传 OUT 时，每次调用自动在 .tmp/v<版本>-<时间戳>/ 下新建独立输出目录
NOTES   ?= examples/go-jt808-introduction.md
REPO    ?= https://github.com/cuteLittleDevil/go-jt808
AUTHOR  ?= 陈懂
SLIDES  ?= 12
OUT     ?=
PPTX    ?=
IMG     ?=
GAP     ?= 28
PADDING ?= 32
WIDTH   ?= 1600
OUTLINE ?=
DECK    ?=
README  ?=

README_FLAG := $(if $(README),--readme "$(README)",)
OUT_FLAG    := $(if $(OUT),-o "$(OUT)",)
OUTLINE_FLAG := $(if $(OUTLINE),-o "$(OUTLINE)",)
CLI         := ./node_modules/.bin/tsx src/index.ts

.PHONY: help setup mock generate outline render-outline render-deck open long-image check build clean

help: ## 显示可用命令与默认参数
	@echo "md2ppt 常用命令（每次运行自动输出到 .tmp/v<版本>-<时间戳>/ 新子目录）："
	@echo ""
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  make %-16s %s\n", $$1, $$2}'
	@echo ""
	@echo "默认参数："
	@echo "  NOTES   = $(NOTES)"
	@echo "  REPO    = $(REPO)"
	@echo "  AUTHOR  = $(AUTHOR)"
	@echo "  SLIDES  = $(SLIDES)"
	@echo "  OUT     = $(if $(OUT),$(OUT),自动生成 .tmp/v<版本>-<时间戳>/<repo>.pptx)"

setup: ## 安装依赖并初始化 .env（若尚未存在）
	pnpm install
	@if [ ! -f .env ]; then cp .env.example .env && echo "已创建 .env，请填入 OPENAI_API_KEY 后再运行 generate / outline"; else echo ".env 已存在，跳过创建"; fi

mock: ## 零 LLM 离线渲染示例样本到新的 .tmp/v<版本>-<时间戳>/ 子目录
	$(CLI) render --input examples/mock-deck.json $(OUT_FLAG)

generate: ## 一键融合大纲与 GitHub 仓库并生成 PPTX（自动新建版本+时间戳目录并保留 IR）
	$(CLI) generate \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		--author "$(AUTHOR)" \
		--slides "$(SLIDES)" \
		$(README_FLAG) \
		--keep-ir \
		$(OUT_FLAG)

outline: ## 两段式第一步：仅生成可手动编辑的大纲 JSON 到新的版本+时间戳目录
	$(CLI) outline \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		--author "$(AUTHOR)" \
		--slides "$(SLIDES)" \
		$(README_FLAG) \
		$(OUTLINE_FLAG)

render-outline: ## 两段式第二步：将最新（或指定 OUTLINE=）大纲 JSON 编排并渲染到新子目录
	@TARGET="$(OUTLINE)"; \
	if [ -z "$$TARGET" ]; then \
		TARGET=$$(ls -t .tmp/v[0-9]*/outline.json .tmp/*/outline.json .tmp/*outline*.json 2>/dev/null | head -n 1); \
	fi; \
	if [ -z "$$TARGET" ]; then \
		echo "未找到 outline.json，请先运行 make outline 或传入 OUTLINE=<路径>"; exit 1; \
	fi; \
	echo "Using outline: $$TARGET"; \
	$(CLI) render \
		--input "$$TARGET" \
		--notes "$(NOTES)" \
		--repo "$(REPO)" \
		$(README_FLAG) \
		--keep-ir \
		$(OUT_FLAG)

render-deck: ## 零 LLM 重渲染最新（或指定 DECK=）deck.json 到新的版本+时间戳子目录
	@TARGET="$(DECK)"; \
	if [ -z "$$TARGET" ]; then \
		TARGET=$$(ls -t .tmp/v[0-9]*/deck.json .tmp/*/deck.json .tmp/deck.json 2>/dev/null | head -n 1); \
	fi; \
	if [ -z "$$TARGET" ]; then \
		echo "未找到 deck.json，请先运行 make generate 或传入 DECK=<路径>"; exit 1; \
	fi; \
	echo "Using deck: $$TARGET"; \
	$(CLI) render --input "$$TARGET" $(OUT_FLAG)

open: ## 用 macOS 默认应用打开最新生成（或指定 OUT=）的 PPTX
	@TARGET="$(OUT)"; \
	if [ -z "$$TARGET" ]; then \
		TARGET=$$(ls -t .tmp/v[0-9]*/*.pptx .tmp/*.pptx 2>/dev/null | head -n 1); \
	fi; \
	if [ -z "$$TARGET" ]; then \
		echo "未找到可打开的 .pptx，请先运行 make generate / make mock / make render-deck"; exit 1; \
	fi; \
	echo "Opening: $$TARGET"; \
	open "$$TARGET"

# ./scripts/pptx-to-long-image.sh .tmp/v0.1.0-20261209-213250/Strata.pptx --keep-pdf
long-image: ## 将最新（或指定 PPTX=）PPTX 转为竖向高清长图（macOS Keynote + Swift，零额外依赖）
	@TARGET="$(or $(PPTX),$(OUT))"; \
	if [ -z "$$TARGET" ]; then \
		TARGET=$$(ls -t .tmp/v[0-9]*/*.pptx .tmp/*.pptx 2>/dev/null | head -n 1); \
	fi; \
	if [ -z "$$TARGET" ]; then \
		echo "未找到可转换的 .pptx，请先运行 make generate / make mock 或传入 PPTX=<路径>"; exit 1; \
	fi; \
	echo "Using pptx: $$TARGET"; \
	./scripts/pptx-to-long-image.sh "$$TARGET" $(if $(IMG),"$(IMG)",) --gap "$(GAP)" --padding "$(PADDING)" --width "$(WIDTH)"

check: ## 运行全量类型检查、Biome 规范检查与单元测试
	npm run typecheck
	npm run lint
	npm run test

build: ## 构建可分发的 dist/index.js
	npm run build

clean: ## 清理自动生成的 .tmp/v<版本>-<时间戳>/ 输出目录
	rm -rf .tmp/v[0-9]*-*

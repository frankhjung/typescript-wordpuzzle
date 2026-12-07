.DEFAULT_GOAL := default
.PHONY: build check clean default dictionary format help lint package \
        parity run serve sync test update

SHELL := bash
.SHELLFLAGS := -euo pipefail -c
MAKEFLAGS += --warn-undefined-variables
.DELETE_ON_ERROR:

BOLD   := \033[1m
CYAN   := \033[36m
GREEN  := \033[32m
YELLOW := \033[33m
RESET  := \033[0m

help: ## Display available targets and descriptions
	@printf "\n$(BOLD)$(YELLOW)Default goal:$(RESET) $(GREEN)$(.DEFAULT_GOAL)$(RESET)\n"
	@printf "\n$(BOLD)$(YELLOW)Usage:$(RESET)\n"
	@printf "  make $(CYAN)<target>$(RESET)\n"
	@printf "\n$(BOLD)$(YELLOW)Targets:$(RESET)\n"
	@awk 'BEGIN {FS = ":.*##[ \t]*"}; \
		/^[a-zA-Z_-]+:.*##/ \
		{printf "  $(CYAN)%-12s$(RESET) %s\n", $$1, $$2}' \
		$(MAKEFILE_LIST)
	@printf "\n$(BOLD)$(YELLOW)Environment:$(RESET)\n"
	@printf "  Sync dependencies:   $(GREEN)npm ci$(RESET)\n"
	@printf "  Update dependencies: $(GREEN)npm update$(RESET)\n"
	@printf "  Run CLI directly:    $(GREEN)npx tsx src/cli.ts <args>$(RESET)\n"
	@printf "\n$(BOLD)$(YELLOW)CLI Help:$(RESET)\n"
	@npx tsx src/cli.ts --help

default: format lint check build test ## Default: format, lint, build and test

format: ## Format all tracked source and config files using Prettier
	npx prettier --write .

lint: ## Run ESLint static analysis
	npx eslint .

check: ## Verify types without emitting compiled output
	npx tsc --noEmit

test: ## Execute unit and fast-check property tests
	npx vitest run

parity: ## Verify web solver differential parity against CLI solver
	npx vitest run test/web-parity.test.ts

build: check ## Compile TypeScript and assemble static web distribution
	@node scripts/generate-dict.js
	@npx tsc -p tsconfig.build.json
	@mkdir -p dist
	@cp -r static/* dictionary dist/
	@npx esbuild src/web/app.ts --bundle --format=iife --outfile=dist/app.js

run: ## Run solver with sample input
	npx tsx src/cli.ts -s 4 -r -l eloixbk

serve: build ## Run local HTTP development server on port 8080
	@echo "Serving dist/ on http://localhost:8080..."
	@python3 -m http.server 8080 --directory dist

package: build ## Package dist/ build artefacts into wordpuzzle tarball
	npm pack

sync: ## Install exact dependencies from package-lock.json
	npm ci

update: ## List outdated packages and update dependencies
	npm outdated || true
	npm update

clean: ## Remove build outputs and temporary artefacts
	rm -rf dist coverage *.tgz

dictionary: ## Extract 4+ letter words from /usr/share/dict/words
ifeq (,$(wildcard /usr/share/dict/words))
	@echo "Warning: /usr/share/dict/words not found, skipping"
else
	@echo "Filtering 4+ letter words from system dictionary..."
	@LC_ALL=C grep -E '^[a-z]{4,}$$' /usr/share/dict/words \
	  | grep -Ev '^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$$' \
	  | sort -u > dictionary
	@echo "Dictionary created: $$(wc -l < dictionary) words"
endif

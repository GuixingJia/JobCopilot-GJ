# 依赖管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](dependency-management.md) | [繁體中文](../../zh-Hant-TW/deployment/dependency-management.md)

[GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 已开启 Dependabot 漏洞提醒。常规更新 PR、安全更新 PR 和自动审核分别启用。`main` 只接受本仓库 `dev` 发起的 PR。

## 常规更新

Java 25 生产观察期通过后，提交独立 PR，由维护者人工批准，经 `dev` 合入 `main`。GitHub 从 `main` 读取 `.github/dependabot.yml`，合入后可能立即检查。此后每周按 `America/Phoenix` 时间 09:00 检查，目标分支为 `dev`。

| 日期 | 生态 | 同时开放的常规 PR 上限 |
| --- | --- | ---: |
| 周一 | Maven（`backend`） | 2 |
| 周二 | npm（`frontend`） | 2 |
| 周三 | pip（`ai-service`） | 2 |
| 周四 | GitHub Actions | 1 |
| 周五 | Dockerfile（`backend`、`frontend`、`ai-service`、`middleware/postgres`） | 1 |

相关依赖分组更新。Maven、npm 和 pip 常规更新等待新版本发布满 7 天。五类规则均忽略 SemVer 主版本升级，不根据标题自动关闭 PR。非标准版本标签、次版本、主版本、批量变更、Maven、Docker、Actions 和运行时依赖均需人工审核。Spring Boot、Hibernate、LiteLLM、PyTorch、React 即使只升补丁也需人工审核。

## 低风险自动审核

默认关闭。上线后在 Actions 中启用 `dependabot-auto-merge.yml`，在仓库设置允许 GitHub Actions 创建和批准 PR，最后设置 Actions 变量 `DEPENDABOT_AUTO_MERGE=true`。删除变量即可停止新的自动审核。工作流直接批准并 squash 合并指定提交到 `dev`，无需开启仓库级自动合并。

`.github/scripts/dependabot-review.mjs` 只从默认分支运行，不执行 PR 代码。仅接受本仓库 Dependabot 基于最新 `dev` 创建的单个签名已验证提交，且只允许一个文件中一个稳定版本的补丁递增（主版本至少为 1）：

- `frontend/package-lock.json`：仅 `prettier`、`eslint-config-prettier`、`@types/file-saver`，只能改变版本、npm 官方包地址和 SHA-512 校验值。
- `ai-service/requirements-dev.txt`：仅 `black`、`pytest-timeout`，只能改变精确版本号。

GitHub 依赖图必须确认同一开发依赖的替换，新版本无已知漏洞。同一 PR 和提交的 CI、文档工作流均须成功，包括后端、前端、AI 服务、Security Scan 和 `documentation-version`。证据不全、有人要求修改或添加 `hold`、`manual-review`、`do-not-merge` 标签时不自动合并。

## 安全更新与例外

- 安全更新 PR 在仓库安全设置中另行启用，单独计数，目标为 `main`。由维护者在 `dev` 的小型 PR 中应用修复，人工评审后经 `dev` 合入 `main`，确认提醒解除。紧急修复无需等待周检。
- 主版本升级需说明原因、上游变更、兼容性、迁移方案和回归结果。涉及 CVE 时记录编号、严重度及影响，保留维护者评估和必需检查结果。
- Dependabot PR 跳过 Docker 构建及 Qodana，镜像变更需人工验证。Trivy 仅供参考。`dependency-check-nightly.yml` 每周日 02:00 UTC 运行 OWASP 检查并上传报告，由 @GuixingJia 审阅。
- 只有确认误报时才能修改 `backend/owasp-suppressions.xml`，并记录 CVE、理由和上游依据。

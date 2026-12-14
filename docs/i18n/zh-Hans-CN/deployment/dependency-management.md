# 依赖管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](dependency-management.md) | [繁體中文](../../zh-Hant-TW/deployment/dependency-management.md)

[GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 已开启 Dependabot 漏洞提醒。常规更新 PR 和安全更新 PR 分别启用，不做任何自动合并。`main` 只接受本仓库 `dev` 发起的 PR。

## 常规更新

Java 25 生产观察期通过后，提交独立 PR，由维护者人工批准，经 `dev` 合入 `main`。GitHub 从 `main` 读取 `.github/dependabot.yml`，合入后可能立即检查。

此后每月 1 日按 `America/Phoenix` 时间 09:00 检查，目标分支为 `dev`。每类依赖的全部更新合成一个分组 PR，每月最多 5 个：Maven（`backend`）、npm（`frontend`）、pip（`ai-service`）、GitHub Actions，以及 Dockerfile（`backend`、`frontend`、`ai-service`、`middleware/postgres`）。

Maven、npm 和 pip 常规更新等待新版本发布满 7 天。Maven、npm、pip 和 Docker 规则忽略 SemVer 主版本升级。GitHub Actions 例外：工作流按主版本标签（`@v4`）引用 Actions，能出现的更新只有主版本，而且每次升级都会跑 CI。Docker 规则还忽略 Python 基础镜像的次版本升级（如 `python:3.11` → `3.13`），因为这实际是运行时升级。不根据标题自动关闭 PR，非标准版本标签需人工检查。

每个分组 PR 整体审核，必需检查通过后合并。若组内某个包导致构建失败，为该版本添加 `ignore` 规则，让 Dependabot 重建分组。

## 安全更新与例外

- GitHub 安全更新保持关闭：它总是以默认分支 `main` 为目标，而 `main` 只接受 `dev` 的 PR。常规更新只升级直接依赖，且跳过被忽略的主版本，所以两类修复不会以 PR 形式出现：传递依赖中的修复，以及需要升主版本的修复。至少每月查看一次 [Dependabot 提醒](https://github.com/GuixingJia/JobCopilot-GJ/security/dependabot)，在 `dev` 的小型 PR 中应用修复，人工评审后经 `dev` 合入 `main`，确认提醒解除。紧急修复无需等待月检。
- 主版本升级需说明原因、上游变更、兼容性、迁移方案和回归结果。涉及 CVE 时记录编号、严重度及影响，保留维护者评估和必需检查结果。
- Dependabot PR 跳过 Docker 构建及 Qodana，镜像变更需人工验证。Trivy 仅供参考。`dependency-check-nightly.yml` 每周日 02:00 UTC 运行 OWASP 检查并上传报告，由 @GuixingJia 审阅。
- 只有确认误报时才能修改 `backend/owasp-suppressions.xml`，并记录 CVE、理由和上游依据。

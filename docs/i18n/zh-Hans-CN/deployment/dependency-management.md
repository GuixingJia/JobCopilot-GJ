# 依赖管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](dependency-management.md) | [繁體中文](../../zh-Hant-TW/deployment/dependency-management.md)

本仓库 [GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 由 @GuixingJia 独立维护。Dependabot 配置目前全部注释，主版本拦截和自动合并工作流均已停用；依赖更新通过人工评审的 PR 处理。

## 策略概览

| 更新类型 | 来源 | 评审要求 | 自动合并 | 说明 |
| --- | --- | --- | --- | --- |
| 补丁版本 | 手工 PR | 维护者评估 + 必需检查 | 否 | 低风险安全与缺陷修复。 |
| 次版本 | 手工 PR | 维护者评估 + 必需检查 | 否 | 检查 release notes 中的行为变化。 |
| 主版本 | 手工 PR | 兼容性评估 + 必需检查 | 否 | 附迁移与回归计划。 |
| CVE 紧急修复 | 手工 PR | 维护者评估 + 必需检查 | 否 | 附影响分析和回归计划。 |

## 为什么阻止 Dependabot 主版本升级

主版本可能带来破坏性 API、传递依赖冲突、计划外迁移和跨服务回归成本。保留的 Dependabot 模板会忽略 `semver-major`，但目前未启用；已停用的工作流不会自动关闭 PR。

确需主版本升级时，普通 PR 必须包含：明确原因、基于上游变更日志的兼容清单、现有测试通过证据，以及维护者评估和必需检查通过的证据；不强制要求第二位代码所有者批准。

## Dependabot 配置

配置文件：`.github/dependabot.yml`（当前全部注释；以下为未启用模板的设置）

- Maven、npm、pip 和 GitHub Actions 分别在周一至周四检查。
- 所有生态系统合计最多打开 10 个 PR。
- 忽略 `version-update:semver-major`。
- 使用自动 rebase 降低人工维护成本。

## 自动化工作流

- `block-major-upgrades.yml`：已停用，保留注释模板，不会关闭 PR。
- `dependabot-auto-merge.yml`：已停用，所有更新由 @GuixingJia 评估后合并。
- `dependency-check-nightly.yml`：每周日 02:00 UTC 执行 OWASP dependency-check 并上传报告。

## 依赖 PR 的 CI 行为

- 每个 Dependabot PR 都执行常规测试、lint 和类型检查。
- Dependabot PR 跳过 Docker 构建和 Qodana。
- OWASP dependency-check 只在夜间任务执行，避免短暂误报阻断普通 PR。

## CVE 与安全例外

1. 查看夜间 OWASP 报告或 GitHub Security Advisories。
2. 若补丁/次版本已修复，在 Dependabot 停用期间提交小型手工 PR。
3. 若只能升级主版本，提交兼容性评估、CVE ID 和严重度，记录维护者评估，并通过必需检查。
4. 只有确认误报时才能修改 `backend/owasp-suppressions.xml`，且必须记录理由和上游依据。

## 职责与指标

- @GuixingJia：评估更新、检查 OWASP 报告，并在必需检查通过后合并。
- Dependabot 和自动化模板：保持停用，恢复自动化需另行决定。
- 贡献者：提供变更日志、兼容性证据和回归结果。
- 处理时间取决于维护者的可用时间，不承诺自动合并或固定处理时限。

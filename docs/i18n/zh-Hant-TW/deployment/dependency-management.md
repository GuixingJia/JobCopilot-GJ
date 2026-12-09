# 相依套件管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](../../zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](dependency-management.md)

本儲存庫 [GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 由 @GuixingJia 獨立維護。Dependabot 設定目前全部註解，主版本攔截與自動合併工作流程均已停用；相依套件更新透過人工審查的 PR 處理。

## 策略概覽

| 更新類型 | 來源 | 審查要求 | 自動合併 | 說明 |
| --- | --- | --- | --- | --- |
| 修補版本 | 手動 PR | 維護者評估 + 必需檢查 | 否 | 低風險安全與錯誤修復。 |
| 次版本 | 手動 PR | 維護者評估 + 必需檢查 | 否 | 檢查 release notes 的行為變更。 |
| 主版本 | 手動 PR | 相容性評估 + 必需檢查 | 否 | 附遷移與回歸計畫。 |
| CVE 緊急修復 | 手動 PR | 維護者評估 + 必需檢查 | 否 | 附影響分析與回歸計畫。 |

## 為何阻止 Dependabot 主版本升級

主版本可能帶來破壞性 API、傳遞相依衝突、計畫外遷移和跨服務回歸成本。保留的 Dependabot 範本會忽略 `semver-major`，但目前未啟用；已停用的工作流程不會自動關閉 PR。

確需主版本升級時，一般 PR 必須包含：明確原因、依上游變更日誌整理的相容清單、既有測試通過證據，以及維護者評估和必需檢查通過的證據；不強制要求第二位程式碼擁有者核准。

## Dependabot 設定

設定檔：`.github/dependabot.yml`（目前全部註解；以下為未啟用範本的設定）

- Maven、npm、pip 與 GitHub Actions 分別於週一至週四檢查。
- 所有生態系合計最多開啟 10 個 PR。
- 忽略 `version-update:semver-major`。
- 使用自動 rebase 降低人工維護成本。

## 自動化工作流程

- `block-major-upgrades.yml`：已停用，保留註解範本，不會關閉 PR。
- `dependabot-auto-merge.yml`：已停用，所有更新由 @GuixingJia 評估後合併。
- `dependency-check-nightly.yml`：每週日 02:00 UTC 執行 OWASP dependency-check 並上傳報告。

## 相依套件 PR 的 CI 行為

- 每個 Dependabot PR 都執行一般測試、lint 與型別檢查。
- Dependabot PR 略過 Docker 建置與 Qodana。
- OWASP dependency-check 僅在夜間任務執行，避免暫時性誤報阻擋一般 PR。

## CVE 與安全例外

1. 查看夜間 OWASP 報告或 GitHub Security Advisories。
2. 若修補/次版本已有修正，在 Dependabot 停用期間提交小型手動 PR。
3. 若只能升級主版本，提交相容性評估、CVE ID 與嚴重度，記錄維護者評估，並通過必需檢查。
4. 僅在確認誤報時修改 `backend/owasp-suppressions.xml`，且必須記錄理由與上游依據。

## 職責與指標

- @GuixingJia：評估更新、檢查 OWASP 報告，並在必需檢查通過後合併。
- Dependabot 與自動化範本：保持停用，恢復自動化需另行決定。
- 貢獻者：提供變更日誌、相容性證據與回歸結果。
- 處理時間取決於維護者的可用時間，不承諾自動合併或固定處理時限。

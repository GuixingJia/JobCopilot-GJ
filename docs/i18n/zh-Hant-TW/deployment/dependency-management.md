# 相依套件管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](../../zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](dependency-management.md)

[GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 已啟用 Dependabot 漏洞警示。例行更新 PR、安全更新 PR 與自動審查分別啟用。`main` 只接受本儲存庫 `dev` 發起的 PR。

## 例行更新

Java 25 正式環境觀察期通過後，提交獨立 PR，由維護者人工核准，經 `dev` 合併至 `main`。GitHub 從 `main` 讀取 `.github/dependabot.yml`，合併後可能立即檢查。之後每週依 `America/Phoenix` 時間 09:00 檢查，目標分支為 `dev`。

| 日期 | 生態系 | 同時開啟的例行 PR 上限 |
| --- | --- | ---: |
| 週一 | Maven（`backend`） | 2 |
| 週二 | npm（`frontend`） | 2 |
| 週三 | pip（`ai-service`） | 2 |
| 週四 | GitHub Actions | 1 |
| 週五 | Dockerfile（`backend`、`frontend`、`ai-service`、`middleware/postgres`） | 1 |

相關套件分組更新。Maven、npm 和 pip 例行更新等待新版本發布滿 7 天。五類規則均忽略 SemVer 主版本升級，不依標題自動關閉 PR。非標準版本標籤、次版本、主版本、批次變更、Maven、Docker、Actions 與執行階段相依套件均需人工審查。Spring Boot、Hibernate、LiteLLM、PyTorch、React 即使只升修補版本也需人工審查。

## 低風險自動審查

預設關閉。上線後在 Actions 啟用 `dependabot-auto-merge.yml`，在儲存庫設定允許 GitHub Actions 建立及核准 PR，最後設定 Actions 變數 `DEPENDABOT_AUTO_MERGE=true`。刪除變數即可停止新的自動審查。工作流程直接核准並 squash 合併指定提交至 `dev`，無需啟用儲存庫層級的自動合併。

`.github/scripts/dependabot-review.mjs` 只從預設分支執行，不執行 PR 程式碼。僅接受本儲存庫 Dependabot 以最新 `dev` 建立的單一簽章已驗證提交，且只允許一個檔案中一個穩定版本的修補號遞增（主版本至少為 1）：

- `frontend/package-lock.json`：僅 `prettier`、`eslint-config-prettier`、`@types/file-saver`，只能變更版本、npm 官方套件網址與 SHA-512 驗證值。
- `ai-service/requirements-dev.txt`：僅 `black`、`pytest-timeout`，只能變更精確版本號。

GitHub 相依性圖必須確認同一開發套件的替換，新版本無已知漏洞。同一 PR 和提交的 CI、文件工作流程均須成功，包括後端、前端、AI 服務、Security Scan 和 `documentation-version`。證據不足、有人要求修改或加上 `hold`、`manual-review`、`do-not-merge` 標籤時不自動合併。

## 安全更新與例外

- 安全更新 PR 在儲存庫安全設定中另行啟用，單獨計數，目標為 `main`。由維護者在 `dev` 的小型 PR 中套用修正，人工審查後經 `dev` 合併至 `main`，確認警示解除。緊急修正無需等待週檢。
- 主版本升級需說明原因、上游變更、相容性、遷移方案及迴歸結果。涉及 CVE 時記錄編號、嚴重度與影響，保留維護者評估及必要檢查結果。
- Dependabot PR 略過 Docker 建置及 Qodana，映像檔變更需人工驗證。Trivy 僅供參考。`dependency-check-nightly.yml` 每週日 02:00 UTC 執行 OWASP 檢查並上傳報告，由 @GuixingJia 審閱。
- 僅在確認誤報時修改 `backend/owasp-suppressions.xml`，並記錄 CVE、理由及上游依據。

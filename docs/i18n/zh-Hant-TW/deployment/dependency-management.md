# 相依套件管理策略

> [English](../../../deployment/dependency-management.md) | [简体中文](../../zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](dependency-management.md)

[GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ) 已啟用 Dependabot 漏洞警示。例行更新 PR 與安全更新 PR 分別啟用，不做任何自動合併。`main` 只接受本儲存庫 `dev` 發起的 PR。

## 例行更新

Java 25 正式環境觀察期通過後，提交獨立 PR，由維護者人工核准，經 `dev` 合併至 `main`。GitHub 從 `main` 讀取 `.github/dependabot.yml`，合併後可能立即檢查。

之後每月 1 日依 `America/Phoenix` 時間 09:00 檢查，目標分支為 `dev`。每類生態系的全部更新合成一個分組 PR，每月最多 5 個：Maven（`backend`）、npm（`frontend`）、pip（`ai-service`）、GitHub Actions，以及 Dockerfile（`backend`、`frontend`、`ai-service`、`middleware/postgres`）。

Maven、npm 和 pip 例行更新等待新版本發布滿 7 天。Maven、npm、pip 與 Docker 規則忽略 SemVer 主版本升級。GitHub Actions 例外：工作流程以主版本標籤（`@v4`）參照 Actions，能出現的更新只有主版本，而且每次升級都會執行 CI。Docker 規則也忽略 Python 基礎映像檔的次版本升級（如 `python:3.11` → `3.13`），因為這實際上是執行階段升級。不依標題自動關閉 PR，非標準版本標籤需人工檢查。

每個分組 PR 整體審查，必要檢查通過後合併。若群組內某個套件導致建置失敗，為該版本加上 `ignore` 規則，讓 Dependabot 重建群組。

## 安全更新與例外

- GitHub 安全更新維持關閉：它一律以預設分支 `main` 為目標，而 `main` 只接受 `dev` 的 PR。例行更新只升級直接相依套件，且略過被忽略的主版本，所以兩類修正不會以 PR 形式出現：遞移相依套件中的修正，以及需要升主版本的修正。至少每月檢視一次 [Dependabot 警示](https://github.com/GuixingJia/JobCopilot-GJ/security/dependabot)，在 `dev` 的小型 PR 中套用修正，人工審查後經 `dev` 合併至 `main`，確認警示解除。緊急修正無需等待月檢。
- 主版本升級需說明原因、上游變更、相容性、遷移方案及迴歸結果。涉及 CVE 時記錄編號、嚴重度與影響，保留維護者評估及必要檢查結果。
- Dependabot PR 略過 Docker 建置及 Qodana，映像檔變更需人工驗證。Trivy 僅供參考。`dependency-check-nightly.yml` 每週日 02:00 UTC 執行 OWASP 檢查並上傳報告，由 @GuixingJia 審閱。
- 僅在確認誤報時修改 `backend/owasp-suppressions.xml`，並記錄 CVE、理由及上游依據。

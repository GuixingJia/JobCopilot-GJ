# Dependency Management Policy

> [English](dependency-management.md) | [简体中文](../i18n/zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](../i18n/zh-Hant-TW/deployment/dependency-management.md)

Dependabot alerts are enabled for [GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ). Version PRs and security PRs have separate activation steps. Nothing is merged automatically. Only `dev` can submit a PR to `main`.

---

## Policy at a glance

| Update type | Source | Review required | Auto-merge | Notes |
|---|---|---|---|---|
| Patches and minors | Dependabot or manual | Maintainer assessment + required checks | No | One grouped PR per ecosystem per month. |
| **GitHub Actions major** | Dependabot | Maintainer assessment + required checks | No | Included in the monthly Actions PR. |
| **Other major** (`X → X+1`) | Manual PR | Compatibility assessment + required checks | No | Include a migration and regression plan. |
| **CVE fix** | Security alert | Maintainer assessment + required checks | No | Manual PR to `dev`. Include impact analysis and a regression plan. |

---

## Why we block major version upgrades from Dependabot

Major version upgrades can introduce:

- Breaking API changes that break compile-time or runtime behavior.
- Transitive dependency conflicts (especially in the Maven and npm ecosystems).
- Unplanned migration work (e.g., Spring Boot major upgrades, React major upgrades).
- Extra regression testing effort across backend, frontend, and AI service.

The Maven, npm, pip and Docker rules ignore `version-update:semver-major`. GitHub Actions is the exception: workflows reference Actions by major tag (`@v4`), so a major is the only update that ever appears, and every bump runs CI. The Docker rule also ignores Python base-image minors (for example `python:3.11` → `3.13`), because they are runtime upgrades. No workflow closes PRs based on titles. Check non-SemVer tags and security fixes manually.

If a major upgrade is genuinely required (e.g., to fix a CVE with no patched minor version), open a normal pull request that includes:

1. A clear rationale (CVE ID, performance need, or EOL timeline).
2. A compatibility checklist based on the upstream changelog.
3. Evidence that existing tests pass.
4. A recorded maintainer assessment and the required `main` checks passing; no second code-owner approval is mandatory.

---

## Dependabot configuration

After the Java 25 production observation gate passes, restore automation through a dedicated, manually approved PR via `dev` to `main`. GitHub reads [dependabot.yml](../../.github/dependabot.yml) from `main` and can start version checks immediately on merge.

Checks run monthly, on the first day of the month at 09:00 America/Phoenix, and target `dev`. Each ecosystem puts all of its updates into one grouped PR, so expect at most five PRs a month:

- Maven (`backend`)
- npm (`frontend`)
- pip (`ai-service`)
- GitHub Actions
- Dockerfiles (`backend`, `frontend`, `ai-service`, `middleware/postgres`)

Maven, npm and pip version updates have a seven-day cooldown. Review each grouped PR as a whole and merge it once the required checks pass. If one package in the group breaks the build, add an `ignore` entry for that version and let Dependabot rebuild the group.

### Security updates

GitHub security updates stay disabled. They always target the default branch (`main`), and `main` only accepts PRs from `dev`. Version updates only bump direct dependencies and skip blocked majors, so two kinds of fixes never arrive as a PR:

- Fixes in transitive dependencies (for example a package pulled in by another package's lockfile entry).
- Fixes that need a major upgrade.

Review open [Dependabot alerts](https://github.com/GuixingJia/JobCopilot-GJ/security/dependabot) at least once a month. Reproduce each fix in a small PR to `dev`, then promote `dev` to `main` and verify the alert closes.

---

## Automated workflows

### `dependency-check-nightly.yml`

Runs OWASP dependency-check every Sunday at 02:00 UTC. It is intentionally **not** part of the per-PR CI to avoid blocking merges with transient CVE false-positives. Reports are uploaded as artifacts.

---

## CI behavior for dependency PRs

- Regular CI runs on every Dependabot PR to ensure tests, lint, and type checks still pass.
- **Docker build test** is skipped for Dependabot PRs. Validate changed images manually before promotion.
- **Qodana** is skipped for Dependabot PRs because lockfile changes do not warrant static analysis.
- **OWASP dependency-check** runs weekly. The Trivy scan in PR CI is informational.

---

## Handling CVEs and security exceptions

1. Check the [nightly OWASP report](https://github.com/GuixingJia/JobCopilot-GJ/actions/workflows/dependency-check-nightly.yml) or GitHub Security Advisories.
2. For a patch/minor fix, submit a small reviewed PR to `dev` without waiting for a scheduled check.
3. If the only fix is a **major** version bump:
   - Open a manual PR with a compatibility assessment.
   - Add the CVE ID and severity to the PR description.
   - Add a suppression entry to `backend/owasp-suppressions.xml` **only** if the CVE is a confirmed false-positive.
   - Record the maintainer's assessment and pass the required checks before merging.

### Adding an OWASP suppression

File: `backend/owasp-suppressions.xml`

Only add suppressions when you have evidence that the CVE does not affect the project's usage of the dependency. Include:

- The CVE ID.
- A short justification.
- A link to the upstream issue or release note.

```xml
<suppress>
  <notes>
    CVE-20XX-XXXXX is a false positive for our usage because the vulnerable
    endpoint is not exposed. See: https://...
  </notes>
  <cve>CVE-20XX-XXXXX</cve>
</suppress>
```

---

## Responsibilities

| Role | Responsibility |
|---|---|
| **@GuixingJia** | Assess updates, review OWASP reports, and merge PRs after required checks pass. |
| **Dependabot** | Propose version updates to `dev` and report vulnerable dependencies. |
| **Contributors** | Provide release notes, compatibility evidence, and regression results for proposed updates. |

---

## Success metrics

- Each merged update includes a maintainer assessment and passing required checks.
- Major upgrades include compatibility and regression evidence.
- Manual review timing depends on maintainer availability.

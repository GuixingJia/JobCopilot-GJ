# Dependency Management Policy

> [English](dependency-management.md) | [简体中文](../i18n/zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](../i18n/zh-Hant-TW/deployment/dependency-management.md)

This document defines dependency maintenance for [GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ), maintained by @GuixingJia. The Dependabot configuration is currently commented out, and the major-upgrade blocking and auto-merge workflows are disabled. Dependency changes are handled through manually reviewed PRs.

---

## Policy at a glance

| Update type | Source | Review required | Auto-merge | Notes |
|---|---|---|---|---|
| **Patch** (`X.Y.Z → X.Y.Z+1`) | Manual PR | Maintainer assessment + required checks | No | Security and bug fixes with low risk. |
| **Minor** (`X.Y → X.Y+1`) | Manual PR | Maintainer assessment + required checks | No | Check release notes for behavior changes. |
| **Major** (`X → X+1`) | Manual PR | Compatibility assessment + required checks | No | Include a migration and regression plan. |
| **CVE emergency fix** | Manual PR | Maintainer assessment + required checks | No | Include impact analysis and a regression plan. |

---

## Why we block major version upgrades from Dependabot

Major version upgrades can introduce:

- Breaking API changes that break compile-time or runtime behavior.
- Transitive dependency conflicts (especially in the Maven and npm ecosystems).
- Unplanned migration work (e.g., Spring Boot major upgrades, React major upgrades).
- Extra regression testing effort across backend, frontend, and AI service.

The preserved Dependabot template ignores `semver-major` updates, but it is inactive. The disabled blocking workflow does not close PRs. The maintainer evaluates major upgrades explicitly before merging.

If a major upgrade is genuinely required (e.g., to fix a CVE with no patched minor version), open a normal pull request that includes:

1. A clear rationale (CVE ID, performance need, or EOL timeline).
2. A compatibility checklist based on the upstream changelog.
3. Evidence that existing tests pass.
4. A recorded maintainer assessment and the required `main` checks passing; no second code-owner approval is mandatory.

---

## Dependabot configuration

File: `.github/dependabot.yml` (commented out; the following settings describe the inactive template)

- **Ecosystems**: Maven (backend), npm (frontend), pip (ai-service), GitHub Actions.
- **Schedule**: spread across the week to avoid a Monday PR flood.
  - Maven: Monday
  - npm: Tuesday
  - pip: Wednesday
  - GitHub Actions: Thursday
- **Open PR limit**: 10 total across all ecosystems.
- **Ignored updates**: `version-update:semver-major`.
- **Rebase strategy**: `auto` to reduce manual rebase work.

---

## Automated workflows

### `block-major-upgrades.yml`

Disabled. The file contains a commented template for detecting and closing major Dependabot PRs.

### `dependabot-auto-merge.yml`

Disabled. The file contains a commented template for patch auto-merge; updates are currently reviewed and merged by @GuixingJia.

### `dependency-check-nightly.yml`

Runs OWASP dependency-check every Sunday at 02:00 UTC. It is intentionally **not** part of the per-PR CI to avoid blocking merges with transient CVE false-positives. Reports are uploaded as artifacts.

---

## CI behavior for dependency PRs

- Regular CI runs on every Dependabot PR to ensure tests, lint, and type checks still pass.
- **Docker build test** is skipped for Dependabot PRs because dependency manifest changes do not affect image build logic, and the regular CI already validates service builds.
- **Qodana** is skipped for Dependabot PRs because lockfile changes do not warrant static analysis.
- **OWASP dependency-check** is not run per-PR; it runs nightly instead.

---

## Handling CVEs and security exceptions

1. Check the [nightly OWASP report](https://github.com/GuixingJia/JobCopilot-GJ/actions/workflows/dependency-check-nightly.yml) or GitHub Security Advisories.
2. If a CVE has a patched **patch/minor** version, manually bump it in a small PR while Dependabot is disabled.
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
| **Dependabot template** | Inactive; retain for a future explicit decision to restore automation. |
| **Blocking / auto-merge workflows** | Disabled; do not close or merge PRs. |
| **Contributors** | Provide release notes, compatibility evidence, and regression results for proposed updates. |

---

## Success metrics

- Each merged update includes a maintainer assessment and passing required checks.
- Major upgrades include compatibility and regression evidence.
- Review and merge timing depends on maintainer availability; no automatic merge or fixed turnaround is promised.

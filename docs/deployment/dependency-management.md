# Dependency Management Policy

> [English](dependency-management.md) | [简体中文](../i18n/zh-Hans-CN/deployment/dependency-management.md) | [繁體中文](../i18n/zh-Hant-TW/deployment/dependency-management.md)

Dependabot alerts are enabled for [GuixingJia/JobCopilot-GJ](https://github.com/GuixingJia/JobCopilot-GJ). Version PRs, security PRs and automatic review have separate activation steps. Only `dev` can submit a PR to `main`.

---

## Policy at a glance

| Update type | Source | Review required | Auto-merge | Notes |
|---|---|---|---|---|
| Isolated tooling patch | Dependabot | Allowlist, diff, dependency graph and checks | Opt-in, `dev` only | See criteria below. |
| Other patches and minors | Dependabot or manual | Maintainer assessment + required checks | No | Includes runtime dependencies, grouped changes, Maven, Docker and Actions. |
| **Major** (`X → X+1`) | Manual PR | Compatibility assessment + required checks | No | Include a migration and regression plan. |
| **CVE emergency fix** | Security alert or security PR | Maintainer assessment + required checks | No | Include impact analysis and a regression plan. |

---

## Why we block major version upgrades from Dependabot

Major version upgrades can introduce:

- Breaking API changes that break compile-time or runtime behavior.
- Transitive dependency conflicts (especially in the Maven and npm ecosystems).
- Unplanned migration work (e.g., Spring Boot major upgrades, React major upgrades).
- Extra regression testing effort across backend, frontend, and AI service.

All five version-update rules ignore `version-update:semver-major`. No workflow closes PRs based on titles. Check non-SemVer tags and security fixes manually.

If a major upgrade is genuinely required (e.g., to fix a CVE with no patched minor version), open a normal pull request that includes:

1. A clear rationale (CVE ID, performance need, or EOL timeline).
2. A compatibility checklist based on the upstream changelog.
3. Evidence that existing tests pass.
4. A recorded maintainer assessment and the required `main` checks passing; no second code-owner approval is mandatory.

---

## Dependabot configuration

After the Java 25 production observation gate passes, restore automation through a dedicated, manually approved PR via `dev` to `main`. GitHub reads [dependabot.yml](../../.github/dependabot.yml) from `main` and can start version checks immediately on merge. Weekly checks target `dev` at 09:00 America/Phoenix:

| Day | Ecosystem | Open version PR limit |
|---|---|---:|
| Monday | Maven (`backend`) | 2 |
| Tuesday | npm (`frontend`) | 2 |
| Wednesday | pip (`ai-service`) | 2 |
| Thursday | GitHub Actions | 1 |
| Friday | Dockerfiles (`backend`, `frontend`, `ai-service`, `middleware/postgres`) | 1 |

Related packages are grouped. Maven, npm and pip version updates have a seven-day cooldown. Security updates have their own limits and target `main` when enabled separately in repository security settings. Reproduce the fix in a small PR to `dev`, then promote `dev` to `main` and verify the alert closes.

---

## Automated workflows

### `dependabot-auto-merge.yml`

Off by default. After rollout, enable the workflow in Actions, allow GitHub Actions to create and approve PRs in repository settings, and set the Actions variable `DEPENDABOT_AUTO_MERGE=true` last. Unset it to stop new automatic reviews. The workflow approves and squashes an exact SHA directly; GitHub's repository-wide auto-merge queue is not needed.

The [review script](../../.github/scripts/dependabot-review.mjs) runs from the default branch without running PR code. Only a single verified Dependabot commit directly on current `dev` can qualify. It must change exactly one stable patch version (major ≥ 1) in one file:

- `frontend/package-lock.json`: `prettier`, `eslint-config-prettier` or `@types/file-saver`; only version, npm registry tarball and SHA-512 integrity may change.
- `ai-service/requirements-dev.txt`: `black` or `pytest-timeout`; only the pinned version may change.

GitHub's dependency graph must confirm the same development-only replacement with no known advisory on the new version. Both CI and documentation runs must succeed for that PR and SHA, including all three service jobs, Security Scan and `documentation-version`. Missing evidence, requested changes or a `hold`, `manual-review` or `do-not-merge` label prevent automation. Spring Boot, Hibernate, LiteLLM, PyTorch and React always require manual review, even for patches.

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

- Each merged update includes a maintainer assessment or a recorded automated review and passing required checks.
- Major upgrades include compatibility and regression evidence.
- Manual review timing depends on maintainer availability.

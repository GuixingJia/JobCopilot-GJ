# Branching Strategy & Commit Standards

> **Languages:** English (current) | [简体中文](i18n/zh-Hans-CN/BRANCHING_AND_COMMITS.md) | [繁體中文](i18n/zh-Hant-TW/BRANCHING_AND_COMMITS.md)

This document defines the Git engineering standards for the JobCopilot project. It covers branching strategy, commit conventions, code review workflows, and release management.

> **Status:** Accepted  
> **Scope:** `GuixingJia/JobCopilot-GJ`

---

## 1. Branching Strategy: `dev` Integration and `main` Releases

Topic branches are created from `dev` and merged back through PRs. Only `dev` in `GuixingJia/JobCopilot-GJ` may merge into protected `main`; fork branches with the same name are rejected. This also applies to hotfix and automated release PRs.

```text
feature/*, fix/*, docs/*, hotfix/*
              ↓ PR
             dev
              ↓ PR (five required checks)
             main
```

- `dev` is the long-lived integration branch; CI runs on PRs targeting it.
- `main` is the protected release branch. `Main PR Source (dev only)` validates the source repository and branch using the workflow on `main`, without executing PR code.
- Topic PRs may be squash-merged into `dev`. Use a merge commit for `dev → main`, then fast-forward `dev` to the merged `main`; do not delete `dev`.

### Branch Naming Convention

```
{type}/{issue-number-or-short-description}
```

**Types:**

| Type | Purpose | Example |
|------|---------|---------|
| `feat` | New feature | `feat/123-resume-upload` |
| `fix` | Bug fix | `fix/456-login-timeout` |
| `hotfix` | Production emergency | `hotfix/789-connection-pool` |
| `chore` | Maintenance, deps | `chore/200-bump-spring-boot` |
| `docs` | Documentation only | `docs/300-deployment-guide` |
| `refactor` | Code restructure, no behavior change | `refactor/400-extract-validator` |
| `test` | Test additions | `test/500-auth-edge-cases` |
| `perf` | Performance improvements | `perf/600-vector-caching` |
| `ci` | CI/CD configuration | `ci/700-add-jacoco` |
| `style` | Code formatting only | `style/800-spotless-format` |

**Rules:**
- All lowercase, hyphens for spaces
- Maximum 50 characters after `type/`
- Include the issue number when available; otherwise use a clear short description
- Delete merged topic branches after review; retain `main` and `dev`

### Branch Lifetime Targets

| Branch Type | Target Lifetime | Max Lifetime | Action if Exceeded |
|-------------|----------------|--------------|-------------------|
| Feature | 1-3 days | 5 days | Must split into smaller PRs |
| Bug fix | <1 day | 2 days | Prioritize review |
| Hotfix | <4 hours | 1 day | Emergency review process |

**>500 line PRs have a 40% higher defect rate. Split aggressively.**

---

## 2. Commit Convention: Conventional Commits

Every commit must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification.

### Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Type Reference

| Type | When to Use | Example |
|------|-------------|---------|
| `feat` | New feature | `feat(api): add resume upload endpoint` |
| `fix` | Bug fix | `fix(db): resolve N+1 query in job listing` |
| `perf` | Performance improvement | `perf(vector): optimize cosine similarity` |
| `refactor` | No behavior change | `refactor(job): extract ScreenshotValidator` |
| `docs` | Documentation | `docs(deploy): add Docker Desktop troubleshooting` |
| `test` | Tests only | `test(auth): add SSO edge cases` |
| `chore` | Build/tooling | `chore(deps): bump Spring Boot to 3.5.8` |
| `ci` | CI/CD changes | `ci: add JaCoCo coverage threshold` |
| `style` | Formatting only | `style: apply Spotless formatting` |
| `revert` | Revert previous commit | `revert: feat(api): add resume upload` |

### Scope Reference

| Scope | Area | Typical Files |
|-------|------|--------------|
| `api` | API layer | `backend/api/src/...` |
| `app` | Application layer | `backend/app/src/...` |
| `domain` | Domain layer | `backend/domain/src/...` |
| `infra` | Infrastructure layer | `backend/infrastructure/src/...` |
| `trigger` | Trigger layer | `backend/trigger/src/...` |
| `db` | Database | `backend/**/db/`, migrations |
| `deploy` | Deployment | `docker-compose*.yml`, `.env.example` |
| `docs` | Documentation | `docs/`, `README.md` |
| `ci` | CI/CD pipeline | `.github/workflows/` |
| `frontend` | Frontend app | `frontend/` |
| `ai` | AI service | `ai-service/` |

### Quality Rules

1. **Atomic commits** — one logical change per commit
2. **Imperative mood** — "add feature" not "added feature"
3. **Subject ≤ 72 chars** — must fit in `git log --oneline`
4. **Body wraps at 72 chars** — readable in terminal
5. **Reference issues** — `Fixes #123` or `Refs #456`
6. **No WIP commits on main** — squash or interactive rebase first
7. **Breaking changes must be explicit:**
   ```
   feat(api)!: change auth header format
   
   BREAKING CHANGE: Authorization header now requires "Bearer " prefix.
   ```

### Commit Message Template

Configure the provided template:

```bash
git config commit.template .gitmessage
```

Contents of `.gitmessage`:
```
# <type>(<scope>): <subject>
#
# Why this change?
#
# What changed?
#
# Refs: #XXX
#
# Types: feat|fix|perf|refactor|docs|test|chore|ci|style|revert
# Breaking: add ! after type or BREAKING CHANGE: in footer
```

---

## 3. Code Review Workflow

### PR Template

All PRs use the template in `.github/PULL_REQUEST_TEMPLATE.md`. Required sections:

- **What** — One sentence
- **Why** — Link to issue or problem statement
- **How** — Technical approach, key decisions
- **Testing** — Checklist with mandatory checks
- **Checklist** — Self-review verification

### PR Size Guidelines

| Size | Lines Changed | Review Time | Defect Rate |
|------|--------------|-------------|-------------|
| XS | <10 | 5 min | ~0% |
| S | 10-50 | 15 min | ~5% |
| M | 50-200 | 30 min | ~15% |
| L | 200-500 | 60 min | ~25% |
| XL | >500 | 120+ min | ~40% |

**Rule: If your PR is >400 lines, it must be split.**

### Review SLAs

@GuixingJia handles review and merge decisions. Review timing depends on maintainer availability; there is no team on-call rotation or guaranteed review SLA.

### Review Comment Taxonomy

Prefix all review comments:

| Prefix | Meaning | Blocks Merge? |
|--------|---------|--------------|
| `blocking:` | Must fix before merge | Yes |
| `suggestion:` | Consider this improvement | No |
| `nit:` | Style/formatting preference | No |
| `question:` | Need clarification | Maybe |
| `praise:` | Great work | No |
| `thought:` | Long-term consideration | No |

### Approval Rules

Changes to `main` require a PR from this repository's `dev`, the five status checks below, an up-to-date branch, and resolved conversations. The required approval count is **0** so the sole maintainer can merge their own PRs. CODEOWNERS identifies @GuixingJia; code-owner approval and approval of the latest push are not mandatory. Automatic dependency merging remains disabled.

---

## 4. Branch Protection Rules

### `main` Branch

```yaml
require_pull_request: true
required_reviews: 0
dismiss_stale_reviews: false
require_code_owner_reviews: false
require_last_push_approval: false
require_signed_commits: false
require_linear_history: false
enforce_admins: true
require_up_to_date_branch: true
require_status_checks:
  - "Backend Build & Test"
  - "Frontend Build & Test"
  - "AI Service Build & Test"
  - "documentation-version"
  - "Main PR Source (dev only)"
allow_force_push: false
allow_deletions: false
require_conversation_resolution: true
```

### `release/*` Branches (optional)

```yaml
required_reviews: 1
require_status_checks:
  - "Backend Build & Test"
  - "Frontend Build & Test"
```

---

## 5. CI/CD Integration

### Pre-merge CI Pipeline

The core CI and documentation workflows run on PRs targeting `main`, `dev`, and the legacy `develop` branch. Existing push triggers remain unchanged; source validation runs only for PRs targeting `main`.

| Stage | Checks | Target Duration |
|-------|--------|----------------|
| Lint & Format | Spotless, ESLint, Ruff, Prettier | <30s |
| Type Check | TypeScript strict, mypy | <60s |
| Unit Tests | JUnit 5, pytest | <3 min |
| Integration Tests | Spring Boot + Testcontainers | <5 min |
| Security Scan | Trivy, OWASP dependency-check | <2 min |
| Build | Maven package, Vite build, Docker build | <3 min |

**Total target: <10 minutes**

### CI Rules

- All checks must pass before merge
- Flaky tests quarantined within 24h
- New code must not decrease coverage
- Security findings (HIGH/CRITICAL) block merge

---

## 6. Release Management

### Semantic Versioning (SemVer)

```
MAJOR.MINOR.PATCH[-prerelease]

Examples:
  1.0.0        → First stable release
  1.1.0        → New feature, backward compatible
  1.1.1        → Bug fix
  2.0.0        → Breaking change
```

### Version Bump Decision Matrix

| Change Type | Version Bump | Example |
|-------------|-------------|---------|
| Breaking API change | MAJOR | Remove endpoint, change response shape |
| New feature (backward compatible) | MINOR | Add endpoint, new optional field |
| Bug fix | PATCH | Fix calculation error, typo |
| Performance improvement | PATCH | Optimize query (same behavior) |
| Dependency update (compatible) | PATCH | Bump lodash minor |
| Dependency update (breaking) | MAJOR or MINOR | Evaluate downstream impact |

### Container-First Release

We publish **Docker images only** — no Maven Central, npm registry, or PyPI publishing.

**Artifact registry:** `ghcr.io/guixingjia`

| Component | Image Tag | Example |
|-----------|-----------|---------|
| Backend | `ghcr.io/guixingjia/jobcopilot-backend:vX.Y.Z` | `backend:v1.2.0` |
| Frontend | `ghcr.io/guixingjia/jobcopilot-frontend:vX.Y.Z` | `frontend:v1.2.0` |
| AI Service | `ghcr.io/guixingjia/jobcopilot-ai-service:vX.Y.Z` | `ai-service:v1.2.0` |

**Tag strategy:**
- `vX.Y.Z` — exact release (immutable)
- `vX.Y` — minor line (latest patch)
- `vX` — major line (latest minor)
- `latest` — rolling, use only for dev/test

### Automated Release (release-please)

We use [release-please](https://github.com/googleapis/release-please) for zero-touch releases:

1. Merge topic PRs to `dev`, then merge a checked `dev → main` PR
2. `release-please` creates a release PR with:
   - Version bump in `package.json` / `pom.xml`
   - `CHANGELOG.md` update
3. Human reviews release changes through `dev`; only `dev → main` may update `main`
4. Git tag `vX.Y.Z` created automatically
5. GitHub Release published with auto-generated notes
6. Docker images built and pushed to `ghcr.io/guixingjia/jobcopilot-*:vX.Y.Z`
7. **No package registry publishing** — containers are the only distribution artifact

### Hotfix Process

```
1. Create branch from latest release tag:
   git checkout -b hotfix/issue-XXX-description v1.2.0

2. Implement fix with test

3. PR with 'hotfix' label → expedited review (1 reviewer)

4. Merge into dev, then merge a checked dev -> main PR; cherry-pick to a release branch if needed

5. Tag patch release immediately:
   git tag -a v1.2.1 -m "Hotfix: resolve ..."
   
   # Container images rebuilt automatically from tag via GitHub Actions

6. Deploy to production

7. Post-incident: add regression test to CI
```

**SLA: Fix deployed within 4 hours of identification**

---

## 7. Git Security

### Secrets Prevention

**Pre-commit hooks** (managed via lefthook or husky):
- gitleaks scan on staged files
- Detect-secrets baseline check

**CI scan:**
- Trivy filesystem scan on every PR
- truffleHog in CI pipeline

### Emergency Response (Secret Exposed)

1. **Revoke the credential IMMEDIATELY** — don't wait for history cleanup
2. Remove with `git filter-repo` or BFG Repo-Cleaner
3. Force push cleaned history
4. Contact GitHub support to clear caches
5. Audit credential usage logs
6. Rotate all potentially exposed credentials
7. Add pattern to pre-commit hooks

> **⚠️ Warning:** Even after removing from history, assume the secret is compromised. Anyone who cloned the repo may have it cached.

### Commit Signing (Recommended)

```bash
# SSH signing (simpler than GPG)
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
```

---

## 8. Repository Hygiene

### .gitignore Checklist

**Always ignore:**
- `node_modules/`, `venv/`, `__pycache__/`
- `.env`, `.env.local`, `.env.*.local`
- `*.key`, `*.pem`, `*.p12`
- `.DS_Store`, `Thumbs.db`
- `*.log`, `logs/`
- `dist/`, `build/`, `out/`
- `coverage/`, `.nyc_output/`
- `.idea/`, `.vscode/` (except shared settings)

**Never ignore:**
- `.gitignore` itself
- Lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`)
- `.env.example` (template without secrets)
- `docker-compose.yml`
- `Makefile`, `Taskfile`

### Stale Branch Cleanup

- Delete only reviewed, merged topic branches; retain `main` and `dev`
- Monthly review of stale branches (>30 days old)
- List candidates with `git branch -r --merged main`; review each topic branch before deleting it. Never include `main` or `dev`.

---

## 9. Metrics & Health Dashboard

### Weekly Tracking

| Metric | Good | Great | Target |
|--------|------|-------|--------|
| PR review time | <24h | <4h | <4h |
| PR merge time | <48h | <24h | <24h |
| CI pipeline | <15 min | <10 min | <10 min |
| CI pass rate | >90% | >95% | >95% |
| Branch lifetime | <5 days | <3 days | <3 days |
| Stale branches | <20 | <10 | 0 |
| Code review coverage | >80% | >95% | 100% |

### Repository Health Score

Track weekly at: `.github/health-dashboard.md`

---

## 10. Common Git Commands Cheat Sheet

```bash
# Start feature
git checkout -b feat/123-description dev

# Keep branch rebased
git fetch upstream
git rebase upstream/dev

# Clean up before PR
git rebase -i upstream/dev
# pick → keep
# squash → combine with previous
# fixup → combine, discard message
# reword → change message
# drop → remove

# Fix last commit message
git commit --amend

# Undo last commit (keep changes)
git reset --soft HEAD~1

# Find lost commit
git reflog

# Recover deleted branch
git reflog | grep "checkout: moving"
git checkout -b recovered-branch <sha>

# Remove file from all history (BFG)
bfg --delete-files filename
git reflog expire --expire=now --all
git gc --prune=now --aggressive
```

---

## Attribution

This document is adapted from:
- [Conventional Commits](https://www.conventionalcommits.org/)
- [GitHub Flow](https://docs.github.com/en/get-started/quickstart/github-flow)
- [Semantic Versioning](https://semver.org/)
- [AfrexAI Git Engineering](https://github.com/afrexai/git-engineering)

---

*Last updated: 2026-05-25*
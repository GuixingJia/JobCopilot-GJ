import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const botId = 49699333; // dependabot[bot] on GitHub.com
const lockfile = 'frontend/package-lock.json';
const devRequirements = 'ai-service/requirements-dev.txt';
const checks = {
  'ci.yml': ['Backend Build & Test', 'Frontend Build & Test', 'AI Service Build & Test', 'Security Scan'],
  'docs.yml': ['documentation-version'],
};

function isPatch(from, to) {
  const stable = /^([1-9]\d*\.(?:0|[1-9]\d*))\.(0|[1-9]\d*)$/;
  const a = stable.exec(from);
  const b = stable.exec(to);
  return a && b && a[1] === b[1] && Number(b[2]) > Number(a[2]);
}

function reviewLockfile(before, after) {
  const lock = JSON.parse(before);
  const next = JSON.parse(after);
  if (lock.lockfileVersion !== 3) return;
  for (const name of ['prettier', 'eslint-config-prettier', '@types/file-saver']) {
    const key = `node_modules/${name}`;
    const old = lock.packages[key];
    const pkg = next.packages[key];
    if (!old?.dev || !pkg || !isPatch(old.version, pkg.version)) continue;
    if (!lock.packages[''].devDependencies?.[name] || old.hasInstallScript) return;
    const tarball = `${name.split('/').at(-1)}-${pkg.version}.tgz`;
    if (pkg.resolved !== `https://registry.npmjs.org/${name}/-/${tarball}` ||
        !/^sha512-[A-Za-z0-9+/]{86}==$/.test(pkg.integrity) || pkg.integrity === old.integrity) return;

    // Reconstruct the entire expected file. No new dependencies, install hooks,
    // metadata changes, alternate registries or unrelated lockfile churn.
    const from = old.version;
    old.version = pkg.version;
    old.resolved = pkg.resolved;
    old.integrity = pkg.integrity;
    if (after === JSON.stringify(lock, null, 2) + '\n') return { name, from, to: pkg.version };
    return;
  }
}

// Compare full files, not PR titles, labels, or potentially truncated patches.
export function reviewPatch(path, before, after) {
  if (path === lockfile) return reviewLockfile(before, after);
  if (path !== devRequirements) return;
  const pattern = /^(black|pytest-timeout)==([\d.]+)$/;
  const lines = before.split('\n');
  const updated = after.split('\n');
  if (lines.length !== updated.length) return;
  const changed = lines.findIndex((line, i) => line !== updated[i]);
  if (changed < 0 || lines.slice(changed + 1).some((line, i) => line !== updated[changed + i + 1])) return;
  const a = pattern.exec(lines[changed]);
  const b = pattern.exec(updated[changed]);
  if (a && b && a[1] === b[1] && isPatch(a[2], b[2])) return { name: a[1], from: a[2], to: b[2] };
}

function api(path, method = 'GET', data, raw = false) {
  const result = execFileSync('gh', [
    'api', `repos/${process.env.GITHUB_REPOSITORY}/${path}`, '-X', method,
    ...(raw ? ['-H', 'Accept: application/vnd.github.raw+json'] : []),
    ...(data ? ['--input', '-'] : []),
  ], { encoding: 'utf8', input: JSON.stringify(data), maxBuffer: 2_000_000 });
  return raw ? result : JSON.parse(result);
}

export function review({ workflow_run: trigger, repository }, request = api) {
  const sha = trigger.head_sha;
  const branch = trigger.head_branch;
  const bot = user => user?.id === botId && user.login === 'dependabot[bot]';
  if (!bot(trigger.actor) || trigger.event !== 'pull_request' || trigger.conclusion !== 'success' ||
      trigger.head_repository?.id !== repository.id || !branch.startsWith('dependabot/') ||
      trigger.pull_requests.length !== 1 || trigger.pull_requests[0].base.ref !== 'dev')
    return 'Not a unique Dependabot PR to dev';

  const number = trigger.pull_requests[0].number;
  const path = `pulls/${number}`;
  const pr = request(path);
  const eligible = current => bot(current.user) && current.state === 'open' && !current.draft &&
    current.base.ref === 'dev' && current.base.repo.id === repository.id &&
    current.base.sha === pr.base.sha && current.head.repo?.id === repository.id &&
    current.head.ref === branch && current.head.sha === sha && current.commits === 1 &&
    current.changed_files === 1 && current.mergeable_state === 'clean' &&
    !current.labels.some(label => /^(manual-review|do-not-merge|hold)$/i.test(label.name));
  if (!eligible(pr)) return 'Manual review: PR state, source, base or scope';

  const commit = request(`commits/${sha}`);
  if (!bot(commit.author) || !commit.commit.verification.verified ||
      commit.parents.length !== 1 || commit.parents[0].sha !== pr.base.sha ||
      commit.files.length !== 1 || commit.files[0].status !== 'modified') return 'Manual review: commit';

  const file = commit.files[0].filename;
  if (![lockfile, devRequirements].includes(file))
    return 'Manual review: file outside allowlist';
  const read = ref => request(`contents/${file}?ref=${ref}`, 'GET', undefined, true);
  const patch = reviewPatch(file, read(pr.base.sha), read(sha));
  if (!patch) return 'Manual review: not an isolated tooling patch';

  // Trivy is informational. Require independent confirmation of the exact
  // replacement and reject missing data, runtime packages and known advisories.
  const changes = request(`dependency-graph/compare/${pr.base.sha}...${sha}`);
  const added = changes.find(c => c.change_type === 'added');
  const removed = changes.find(c => c.change_type === 'removed');
  if (changes.length !== 2 || added?.version !== patch.to || removed?.version !== patch.from ||
      !changes.every(c => c.name === patch.name && c.manifest === file && c.scope === 'development') ||
      added.vulnerabilities?.length !== 0) return 'Manual review: dependency graph or advisory';

  for (const [workflow, names] of Object.entries(checks)) {
    const runs = request(`actions/workflows/${workflow}/runs?event=pull_request&head_sha=${sha}`);
    const run = runs.workflow_runs[0];
    if (!run || !bot(run.actor) || run.head_sha !== sha || run.head_repository?.id !== repository.id ||
        run.head_branch !== branch || run.pull_requests.length !== 1 ||
        run.pull_requests[0].number !== number || run.pull_requests[0].base.ref !== 'dev' ||
        run.pull_requests[0].base.sha !== pr.base.sha ||
        run.status !== 'completed' || run.conclusion !== 'success') return `Waiting for ${workflow}`;
    const { jobs } = request(`actions/runs/${run.id}/jobs`);
    if (!names.every(name => jobs.some(job => job.name === name && job.conclusion === 'success')))
      return `Manual review: missing or unsuccessful ${workflow} checks`;
  }

  const reviews = request(`${path}/reviews?per_page=100`);
  if (reviews.length === 100 || reviews.some(r => r.state === 'CHANGES_REQUESTED'))
    return 'Manual review: existing reviews';
  if (!eligible(request(path))) return 'PR changed before approval';
  const summary = `${patch.name} ${patch.from} → ${patch.to}`;
  request(`${path}/reviews`, 'POST', {
    commit_id: sha, event: 'APPROVE', body: `Verified isolated development/test patch: ${summary}. CI and documentation checks passed.`,
  });
  if (!eligible(request(path))) return 'PR changed before merge';
  // dev is not protected: never queue a future merge for an unreviewed SHA.
  const result = request(`${path}/merge`, 'PUT', { sha, merge_method: 'squash' });
  if (!result.merged) throw new Error('GitHub did not merge the reviewed commit');
  return `Merged #${number} into dev: ${summary}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(review(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))));
}

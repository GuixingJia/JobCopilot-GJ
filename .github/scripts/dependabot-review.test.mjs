import assert from 'node:assert/strict';
import { test } from 'node:test';
import { review, reviewPatch } from './dependabot-review.mjs';

const requirements = 'ai-service/requirements-dev.txt';
const lockfile = 'frontend/package-lock.json';

test('only isolated stable patch increases in the dev manifest qualify', () => {
  const before = 'black==24.10.0\npytest-timeout==2.3.1\n';
  const after = before.replace('2.3.1', '2.3.10');
  assert.deepEqual(reviewPatch(requirements, before, after),
    { name: 'pytest-timeout', from: '2.3.1', to: '2.3.10' });
  for (const version of ['2.3.0', '2.3.1', '2.4.0', '3.0.0', '2.3.2rc1', '2.3.2+local']) {
    assert.equal(reviewPatch(requirements, before, before.replace('2.3.1', version)), undefined);
  }
  assert.equal(reviewPatch(requirements, before, after.replace('24.10.0', '24.10.1')), undefined);
  assert.equal(reviewPatch('ai-service/requirements.txt', before, after), undefined);
  assert.equal(reviewPatch(requirements, 'litellm==1.2.3', 'litellm==1.2.4'), undefined);
  assert.equal(reviewPatch('backend/pom.xml', '  <spring.version>3.0.1</spring.version>',
    '  <spring.version>3.0.2</spring.version>'), undefined);
});

test('lockfile review rejects extra changes, registry overrides and install hooks', () => {
  const serialize = data => JSON.stringify(data, null, 2) + '\n';
  const pkg = {
    dev: true, version: '3.8.4', integrity: `sha512-${'A'.repeat(86)}==`,
    resolved: 'https://registry.npmjs.org/prettier/-/prettier-3.8.4.tgz',
  };
  const lock = { lockfileVersion: 3, packages: {
    '': { devDependencies: { prettier: '^3.8.0' } }, 'node_modules/prettier': pkg,
  } };
  const before = serialize(lock);
  pkg.version = '3.8.5';
  pkg.integrity = `sha512-${'B'.repeat(86)}==`;
  pkg.resolved = pkg.resolved.replace('3.8.4', '3.8.5');
  const after = serialize(lock);
  assert.deepEqual(reviewPatch(lockfile, before, after), { name: 'prettier', from: '3.8.4', to: '3.8.5' });
  for (const change of [
    after.replace('registry.npmjs.org', 'example.org'), after.replace('^3.8.0', '*'),
    after.replace('"dev": true', '"dev": false'), after.replace('"dev": true', '"hasInstallScript": true, "dev": true'),
    after.replace('sha512-', 'sha1-'), after.replace('3.8.5', '3.9.0'),
  ]) assert.equal(reviewPatch(lockfile, before, change), undefined);
  lock.packages['node_modules/react'] = { version: '19.0.1' };
  assert.equal(reviewPatch(lockfile, before, serialize(lock)), undefined);
});

function scenario() {
  const actor = { login: 'dependabot[bot]', id: 49699333 };
  const repository = { id: 1 };
  const branch = 'dependabot/pip/ai-service/black-24.10.1';
  const run = {
    actor, head_branch: branch, head_repository: repository, head_sha: 'head',
    event: 'pull_request', conclusion: 'success', status: 'completed',
    pull_requests: [{ number: 42, base: { ref: 'dev', sha: 'base' } }],
  };
  const pr = {
    user: actor, state: 'open', draft: false, labels: [], mergeable_state: 'clean',
    base: { ref: 'dev', sha: 'base', repo: repository }, head: { ref: branch, sha: 'head', repo: repository },
    commits: 1, changed_files: 1,
  };
  const dep = { name: 'black', scope: 'development', manifest: requirements, vulnerabilities: [] };
  const responses = {
    'pulls/42': pr,
    'commits/head': {
      author: actor, commit: { verification: { verified: true } },
      parents: [{ sha: 'base' }], files: [{ filename: requirements, status: 'modified' }],
    },
    [`contents/${requirements}?ref=base`]: 'black==24.10.0\n',
    [`contents/${requirements}?ref=head`]: 'black==24.10.1\n',
    'dependency-graph/compare/base...head': [
      { ...dep, change_type: 'removed', version: '24.10.0' },
      { ...dep, change_type: 'added', version: '24.10.1' },
    ],
    'actions/workflows/ci.yml/runs?event=pull_request&head_sha=head': { workflow_runs: [{ ...run, id: 1 }] },
    'actions/workflows/docs.yml/runs?event=pull_request&head_sha=head': { workflow_runs: [{ ...run, id: 2 }] },
    'actions/runs/1/jobs': { jobs: ['Backend Build & Test', 'Frontend Build & Test', 'AI Service Build & Test',
      'Security Scan'].map(name => ({ name, conclusion: 'success' })) },
    'actions/runs/2/jobs': { jobs: [{ name: 'documentation-version', conclusion: 'success' }] },
    'pulls/42/reviews?per_page=100': [],
  };
  const writes = [];
  function request(path, method = 'GET', data) {
    if (method === 'GET') {
      assert.ok(path in responses, path);
      return structuredClone(responses[path]);
    }
    writes.push({ path, method, data });
    return { merged: true };
  }
  return { event: { workflow_run: run, repository }, pr, responses, writes, request };
}

test('approval and squash are both bound to the verified head', () => {
  const { event, request, writes } = scenario();
  review(event, request);
  assert.equal(writes.length, 2);
  assert.equal(writes[0].path, 'pulls/42/reviews');
  assert.equal(writes[0].method, 'POST');
  assert.equal(writes[0].data.event, 'APPROVE');
  assert.equal(writes[0].data.commit_id, 'head');
  assert.deepEqual(writes[1], { path: 'pulls/42/merge', method: 'PUT', data: { sha: 'head', merge_method: 'squash' } });
});

for (const [reason, change] of Object.entries({
  'unknown actor': s => s.event.workflow_run.actor = { id: 2, login: 'dependabot[bot]' },
  'missing PR association': s => s.event.workflow_run.pull_requests = [],
  'fork': s => s.pr.head.repo = { id: 2 },
  'main target': s => s.pr.base.ref = 'main',
  'changed head': s => s.pr.head.sha = 'new',
  'multiple files': s => s.pr.changed_files++,
  'hold label': s => s.pr.labels.push({ name: 'hold' }),
  'unsigned commit': s => s.responses['commits/head'].commit.verification.verified = false,
  'stale base': s => s.responses['commits/head'].parents[0].sha = 'old',
  'missing graph': s => s.responses['dependency-graph/compare/base...head'] = [],
  'runtime scope': s => s.responses['dependency-graph/compare/base...head'][1].scope = 'runtime',
  'known advisory': s => s.responses['dependency-graph/compare/base...head'][1].vulnerabilities.push({ severity: 'low' }),
  'failed build': s => s.responses['actions/runs/1/jobs'].jobs[0].conclusion = 'failure',
  'skipped scan': s => s.responses['actions/runs/1/jobs'].jobs[3].conclusion = 'skipped',
  'missing docs': s => s.responses['actions/runs/2/jobs'].jobs = [],
  'requested changes': s => s.responses['pulls/42/reviews?per_page=100'].push({ state: 'CHANGES_REQUESTED' }),
})) {
  test(`no approval or merge: ${reason}`, () => {
    const s = scenario();
    change(s);
    review(s.event, s.request);
    assert.deepEqual(s.writes, []);
  });
}

test('a base change after approval stops the merge', () => {
  const s = scenario();
  review(s.event, (path, method, data) => {
    if (method === 'POST') s.pr.base.sha = 'new';
    return s.request(path, method, data);
  });
  assert.deepEqual(s.writes.map(w => w.method), ['POST']);
});

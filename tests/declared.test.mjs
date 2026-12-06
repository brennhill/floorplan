// A repository that declares its parts (a generated index, docs/floorplan/index.json or the folder
// .aether-docs.json names, with a page per part) gets a first map started from them: their names, jobs,
// folders and uses, instead of parts the agent invents. Floorplan only reads the index, never writes to it,
// and a repository without one works as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { REPO, SKILL, run, readJson, readGraph, cleanup, allFiles } from './helpers.mjs';

const FIXTURES = path.join(REPO, 'tests', 'fixtures');
function ordersApp({ declared = true, out } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'floorplan-test-'));
  fs.cpSync(path.join(FIXTURES, 'connections-app'), root, { recursive: true });
  if (declared) fs.cpSync(path.join(FIXTURES, 'declared-parts'), root, { recursive: true });
  if (out) {
    // the index somewhere else, named by .aether-docs.json
    fs.renameSync(path.join(root, 'api', 'docs', 'floorplan'), path.join(root, 'api', out));
    fs.writeFileSync(path.join(root, 'api', '.aether-docs.json'), JSON.stringify({ floorplan: { name: 'orders-api', out } }));
  }
  for (const r of ['api', 'web']) execFileSync('git', ['init', '-q', path.join(root, r)]);
  return root;
}
const arch = (root) => readJson(path.join(root, 'floorplan', 'architecture.json'));
/** A fingerprint of every declared file: the index, its pages and .aether-docs.json. */
const declaredFiles = (root) => allFiles(path.join(root, 'api')).filter((f) => /docs\/|map\/|\.aether-docs\.json$/.test(f.path.replace(/\\/g, '/')))
  .map((f) => `${path.relative(root, f.path)} ${crypto.createHash('sha256').update(f.text).digest('hex')} ${fs.statSync(f.path).mtimeMs}`).sort();

test('a declared index seeds the parts: names, jobs, areas, folders, uses and outside services', () => {
  const root = ordersApp();
  try {
    const out = run('scan.mjs', root);
    assert.match(out, /DECLARED PARTS {2}3 part\(s\) from api\/docs\/floorplan\/index\.json: wrote floorplan\/architecture\.json/);
    const a = arch(root);
    assert.equal(a.project.name, 'orders-api');
    const byLabel = Object.fromEntries(a.nodes.map((n) => [n.label, n]));
    assert.deepEqual(a.nodes.map((n) => n.id).sort(), ['ext.stripe', 'money', 'money.payments', 'selling', 'selling.orders', 'selling.server']);
    assert.equal(byLabel.orders.summary, "Takes and lists customers' orders.");
    assert.equal(byLabel.orders.parent, 'selling');
    assert.deepEqual(byLabel.orders.paths, ['api/routes'], 'the folder, from the repo\'s top');
    assert.deepEqual(byLabel.payments.paths, ['api/payments.js']);
    assert.equal(byLabel.stripe.kind, 'external');
    assert.ok(a.nodes.every((n) => n.tags?.includes('declared')));
    assert.deepEqual(a.edges.map((e) => `${e.from} -> ${e.to}`).sort(), ['money.payments -> ext.stripe', 'selling.orders -> money.payments', 'selling.server -> selling.orders']);
    // it builds as it is: every API file is in its declared part
    const build = run('build.mjs', root, '--agent', 'none');
    assert.match(build, /✓ wrote floorplan\/index\.html/);
    const g = readGraph(root);
    for (const [file, node] of [['api/routes/orders.js', 'selling.orders'], ['api/payments.js', 'money.payments'], ['api/server.js', 'selling.server']]) {
      assert.equal(g.files.find((f) => f.p === file)?.n, node, file);
    }
  } finally { cleanup(root); }
});

test('the index can live where .aether-docs.json says', () => {
  const root = ordersApp({ out: 'map' });
  try {
    assert.match(run('scan.mjs', root), /DECLARED PARTS {2}3 part\(s\) from api\/map\/index\.json/);
    assert.equal(arch(root).nodes.length, 6);
  } finally { cleanup(root); }
});

test('without an index nothing changes: no architecture.json is written and the scan says nothing about parts', () => {
  const root = ordersApp({ declared: false });
  try {
    const out = run('scan.mjs', root);
    assert.doesNotMatch(out, /DECLARED PARTS/);
    assert.ok(!fs.existsSync(path.join(root, 'floorplan', 'architecture.json')));
    const r = JSON.parse(execFileSync(process.execPath, [path.join(SKILL, 'scripts', 'scan.mjs'), root, '--json'], { encoding: 'utf8' }));
    assert.deepEqual(r.declared, { seeded: false, sources: [], parts: 0, problems: [] });
  } finally { cleanup(root); }
});

test('Floorplan never writes to the declared index, its pages or .aether-docs.json', () => {
  const root = ordersApp();
  try {
    const before = declaredFiles(root);
    assert.ok(before.length >= 5, 'found the declared files');
    run('scan.mjs', root);
    run('build.mjs', root, '--agent', 'none');
    run('refresh.mjs', root);
    assert.deepEqual(declaredFiles(root), before);
  } finally { cleanup(root); }
});

test('an architecture.json that exists is left as it is, and a broken index is reported and ignored', () => {
  const root = ordersApp();
  try {
    const own = { project: { name: 'mine' }, nodes: [{ id: 'all', label: 'Everything', kind: 'service', summary: 'All of it.', paths: ['**'] }] };
    fs.mkdirSync(path.join(root, 'floorplan'), { recursive: true });
    fs.writeFileSync(path.join(root, 'floorplan', 'architecture.json'), JSON.stringify(own));
    assert.match(run('scan.mjs', root), /architecture\.json already exists, so it was left as it is/);
    assert.deepEqual(arch(root), own);
  } finally { cleanup(root); }
  const broken = ordersApp();
  try {
    fs.writeFileSync(path.join(broken, 'api', 'docs', 'floorplan', 'index.json'), '{ not json');
    assert.match(run('scan.mjs', broken), /DECLARED PARTS {2}! api\/docs\/floorplan\/index\.json isn't valid JSON/);
    assert.ok(!fs.existsSync(path.join(broken, 'floorplan', 'architecture.json')));
  } finally { cleanup(broken); }
});

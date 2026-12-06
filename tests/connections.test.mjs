// The scan's connections as deterministic data (scan.mjs --connections <file>, floorplan/connections@1):
// imports, web requests matched to endpoints across repos, endpoints, outside packages and hosts. Another
// tool compares its declared connections against it, so it must be the scan alone: byte-identical for the
// same code, and the same whether or not the repository declares its parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { REPO, SKILL, run, cleanup } from './helpers.mjs';

const FIXTURES = path.join(REPO, 'tests', 'fixtures');
/** The connections fixture (a web app and its API, side by side), optionally with the API's declared parts. */
function ordersApp({ declared = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'floorplan-test-'));
  fs.cpSync(path.join(FIXTURES, 'connections-app'), root, { recursive: true });
  if (declared) fs.cpSync(path.join(FIXTURES, 'declared-parts'), root, { recursive: true });
  for (const r of ['api', 'web']) execFileSync('git', ['init', '-q', path.join(root, r)]);
  return root;
}
const connections = (root, file = path.join(root, 'out', 'connections.json')) => { run('scan.mjs', root, '--connections', file); return fs.readFileSync(file, 'utf8'); };

test('a fixture with known imports, requests and outside services gives exactly the expected JSON', () => {
  const root = ordersApp();
  try {
    assert.equal(connections(root), fs.readFileSync(path.join(FIXTURES, 'connections-expected.json'), 'utf8'));
  } finally { cleanup(root); }
});

test('the same code gives byte-identical output, in another folder and on a second run', () => {
  const a = ordersApp(), b = ordersApp();
  try {
    const first = connections(a);
    assert.equal(connections(a), first, 'a second run');
    assert.equal(connections(b), first, 'another folder');
    assert.doesNotMatch(first, new RegExp(a.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')), 'no absolute paths');
    assert.doesNotMatch(first, /generatedAt|\d{4}-\d\d-\d\dT/, 'no times');
  } finally { cleanup(a); cleanup(b); }
});

test('declared parts change nothing: the export is the independent scan, with or without an index', () => {
  const plain = ordersApp(), declared = ordersApp({ declared: true });
  try {
    const without = connections(plain);
    const withIndex = connections(declared);
    assert.ok(fs.existsSync(path.join(declared, 'floorplan', 'architecture.json')), 'the declared run did seed the map');
    assert.equal(withIndex, without);
    // and after a build, a map with parts and descriptions doesn't leak in either
    run('build.mjs', declared, '--agent', 'none');
    assert.equal(connections(declared), without);
  } finally { cleanup(plain); cleanup(declared); }
});

test('--connections needs a file, and the JSON result names the file it wrote', () => {
  const root = ordersApp();
  try {
    assert.throws(() => run('scan.mjs', root, '--connections'), /--connections needs a file/);
    const r = JSON.parse(execFileSync(process.execPath, [path.join(SKILL, 'scripts', 'scan.mjs'), root, '--json', '--connections', path.join(root, 'floorplan', 'connections.json')], { encoding: 'utf8' }));
    assert.equal(r.connectionsFile, 'floorplan/connections.json');
    assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'floorplan', 'connections.json'), 'utf8')).schema, 'floorplan/connections@1');
  } finally { cleanup(root); }
});

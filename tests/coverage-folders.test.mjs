// Outside git, the folder walk skips coverage reports but never a source folder that happens to be called
// "coverage": a Python package `coverage/` (say, a film's shot coverage) is code and must be scanned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeProject, run, cleanup, readJson, lib } from './helpers.mjs';

const scanned = (root) => {
  const file = path.join(root, 'out', 'connections.json');
  run('scan.mjs', root, '--connections', file);
  return readJson(file).files.map((f) => f.path);
};

test('a source folder called coverage is scanned; coverage reports are skipped', () => {
  const root = makeProject({
    'src/app/__init__.py': '',
    'src/app/main.py': 'from app.coverage.shots import plan\n',
    'src/app/coverage/__init__.py': '',
    'src/app/coverage/shots.py': 'def plan():\n    return 1\n',
    'web/src/coverage/meter.js': 'export const meter = 1;\n',
    'coverage/lcov-report/sorter.js': 'var sorter = 1;\n',
    'htmlcov/coverage_html.js': 'var html = 1;\n',
    'web/reports/lcov.info': 'TN:\n',
    'web/reports/prettify.js': 'var prettify = 1;\n',
    'web/build-cov/coverage/coverage-final.json': '{}\n',
    'web/build-cov/coverage/block-navigation.js': 'var nav = 1;\n',
  });
  try {
    const files = scanned(root);
    assert.ok(files.includes('src/app/coverage/shots.py'), 'a Python package called coverage');
    assert.ok(files.includes('web/src/coverage/meter.js'), 'a nested coverage folder with no report in it');
    assert.ok(!files.some((f) => f.startsWith('coverage/')), 'the root coverage/ report');
    assert.ok(!files.some((f) => f.startsWith('htmlcov/')), 'the root htmlcov/ report');
    assert.ok(!files.some((f) => f.startsWith('web/reports/')), 'a folder holding lcov.info');
    assert.ok(!files.some((f) => f.startsWith('web/build-cov/coverage/')), 'a nested folder holding coverage-final.json');
  } finally { cleanup(root); }
});

test('isCoverageOutput: artifacts mark a report, source markers always win', async () => {
  const { isCoverageOutput } = await lib('common.mjs');
  const root = makeProject({
    'coverage/index.html': '',
    'pkg/coverage/__init__.py': '',
    'pkg/coverage/lcov.info': '',
    'deep/coverage/notes.txt': '',
    'deep/out/.coverage': '',
  });
  try {
    assert.equal(isCoverageOutput(path.join(root, 'coverage'), { atRoot: true }), true);
    assert.equal(isCoverageOutput(path.join(root, 'pkg', 'coverage')), false);
    assert.equal(isCoverageOutput(path.join(root, 'deep', 'coverage')), false);
    assert.equal(isCoverageOutput(path.join(root, 'deep', 'out')), true);
    assert.equal(isCoverageOutput(path.join(root, 'missing')), false);
    assert.ok(fs.existsSync(root));
  } finally { cleanup(root); }
});

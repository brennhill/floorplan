// Which agent made the map: the skill notices Claude Code and Codex, and records any other agent as
// unnamed, and the map remembers, so its Ask bar and "Fix with …" prompts name the right one, or none.
// Only Claude Code gets the CLAUDE.local.md note.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { lib, shopApp, run, readGraph, readJson, cleanup, SKILL } from './helpers.mjs';

const { detectAgent, cliLabel } = await lib('agent.mjs');

test('Codex is recognised by the variables it sets for every command', () => {
  assert.equal(detectAgent({}, { CODEX_THREAD_ID: 'abc' }), 'codex');
  assert.equal(detectAgent({}, { CODEX_SESSION_ID: 'abc' }), 'codex');
});

test('Claude Code is recognised by the variables it sets for every command', () => {
  assert.equal(detectAgent({}, { CLAUDECODE: '1' }), 'claude');
  assert.equal(detectAgent({}, { CLAUDE_CODE_ENTRYPOINT: 'cli' }), 'claude');
  // Codex's own variables are the more specific sign when both are set (one agent started inside the other)
  assert.equal(detectAgent({}, { CLAUDECODE: '1', CODEX_THREAD_ID: 'abc' }), 'codex');
});

test('any other agent is recorded as unnamed, so the map names no particular agent', () => {
  assert.equal(detectAgent({}, {}), 'none');
  assert.equal(detectAgent({}, { TERM_PROGRAM: 'vscode', SOME_OTHER_AGENT: '1' }), 'none');
});

test('--agent and FLOORPLAN_AGENT override the guess, and nonsense is ignored', () => {
  assert.equal(detectAgent({ agent: 'codex' }, {}), 'codex');
  assert.equal(detectAgent({ agent: 'Claude' }, { CODEX_THREAD_ID: 'abc' }), 'claude');
  assert.equal(detectAgent({}, { FLOORPLAN_AGENT: 'codex' }), 'codex');
  assert.equal(detectAgent({ agent: 'gpt' }, { CODEX_THREAD_ID: 'abc' }), 'codex');
});

test('a map built under Codex records it, and leaves the project notes alone', () => {
  const root = shopApp();
  try {
    run('scan.mjs', root);
    const out = run('build.mjs', root, '--agent', 'codex');
    assert.equal(readGraph(root).meta.agent, 'codex');
    assert.match(out, /AGENT {2}Codex/);
    assert.ok(!fs.existsSync(path.join(root, 'CLAUDE.local.md')), 'no CLAUDE.local.md');
    assert.ok(!fs.existsSync(path.join(root, 'AGENTS.md')), 'no AGENTS.md');
  } finally { cleanup(root); }
});

test('a map built by an agent Floorplan doesn\'t recognise names none, and leaves the project notes alone', () => {
  const root = shopApp();
  // as if run by any other agent: no variables from Claude Code or Codex, and nothing named
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|CODEX|FLOORPLAN_)/.test(k)));
  try {
    run('scan.mjs', root);
    const out = execFileSync(process.execPath, [path.join(SKILL, 'scripts', 'build.mjs'), root], { encoding: 'utf8', env });
    assert.equal(readGraph(root).meta.agent, 'none');
    assert.match(out, /AGENT {2}none named: not an agent Floorplan recognises/);
    assert.doesNotMatch(out, /CLAUDE\.LOCAL\.MD/);
    for (const f of ['CLAUDE.local.md', 'AGENTS.md', 'GEMINI.md']) assert.ok(!fs.existsSync(path.join(root, f)), `no ${f}`);
  } finally { cleanup(root); }
});

test('a map built under Claude Code records it, and adds the CLAUDE.local.md note only when asked', () => {
  const root = shopApp();
  const notes = path.join(root, 'CLAUDE.local.md');
  try {
    run('scan.mjs', root);
    assert.match(run('build.mjs', root, '--agent', 'claude'), /CLAUDE\.LOCAL\.MD {2}not added/);
    assert.equal(readGraph(root).meta.agent, 'claude');
    assert.ok(!fs.existsSync(notes), 'no CLAUDE.local.md until the user says yes');
    run('build.mjs', root, '--agent', 'claude', '--claude-md');
    assert.match(fs.readFileSync(notes, 'utf8'), /floorplan\/query\.mjs/);
  } finally { cleanup(root); }
});

test('a CLAUDE.local.md note that already exists is kept current, and the opt-out marker still wins', () => {
  const root = shopApp();
  const notes = path.join(root, 'CLAUDE.local.md');
  try {
    run('scan.mjs', root);
    fs.writeFileSync(notes, 'my notes\n\n<!-- floorplan:start -->\nold\n<!-- floorplan:end -->\n');
    run('build.mjs', root, '--agent', 'claude');
    const text = fs.readFileSync(notes, 'utf8');
    assert.match(text, /^my notes/);
    assert.match(text, /floorplan\/query\.mjs/);
    assert.doesNotMatch(text, /\nold\n/);
    fs.writeFileSync(notes, 'my notes\n<!-- floorplan:off -->\n');
    assert.match(run('build.mjs', root, '--agent', 'claude', '--claude-md'), /CLAUDE\.LOCAL\.MD {2}skipped \(opted out\)/);
    assert.equal(fs.readFileSync(notes, 'utf8'), 'my notes\n<!-- floorplan:off -->\n');
  } finally { cleanup(root); }
});

test('the copy for the Claude app always says Claude, whoever built the map', () => {
  const root = shopApp();
  try {
    run('scan.mjs', root);
    run('build.mjs', root, '--agent', 'codex', '--artifact', '--no-claude-md');
    const html = fs.readFileSync(path.join(root, 'floorplan', 'artifact.html'), 'utf8');
    assert.match(html, /"agent":"claude"/);
    assert.equal(readJson(path.join(root, 'floorplan', 'graph.json')).meta.agent, 'codex');
  } finally { cleanup(root); }
});

test("open.mjs names the program that answers questions, even when another one answers to the claude command (#95)", () => {
  assert.equal(cliLabel('claude', '2.0.14 (Claude Code)'), 'the Claude Code CLI');
  assert.equal(cliLabel('claude', ''), 'the Claude Code CLI');
  assert.equal(cliLabel('codex', 'codex-cli 0.46.0'), 'Codex');
  // a wrapper installed as `claude` says what it is in its --version
  assert.equal(cliLabel('claude', 'devin 3000.11.238'), 'devin, found as the claude command');
  assert.equal(cliLabel('codex', 'othertool v1.2.0'), 'othertool, found as the codex command');
  // text that isn't a program and its version leaves the usual name
  assert.equal(cliLabel('claude', 'unknown'), 'the Claude Code CLI');
});

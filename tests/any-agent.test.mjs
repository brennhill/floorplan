// Floorplan works in any coding agent that can run commands and read files. INSTRUCTIONS.md is that
// host-neutral entry point; SKILL.md adapts it to Claude Code and Codex. These tests keep the core free of
// any one agent, model or vendor, and keep the adapter thin and pointing at it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SKILL } from './helpers.mjs';

const read = (f) => fs.readFileSync(path.join(SKILL, f), 'utf8').replace(/\r\n/g, '\n');
const core = read('INSTRUCTIONS.md');
const skill = read('SKILL.md');

test('the instructions name no agent, model or vendor, and use no host-only syntax', () => {
  const hostWords = /\b(claude|codex|anthropic|openai|chatgpt|gemini|cursor|copilot|opencode|aider|sonnet|opus|haiku|gpt-?\d)\b/gi;
  assert.deepEqual([...core.matchAll(hostWords)].map((m) => m[0]), [], 'host names belong in the host adapters (SKILL.md)');
  // Claude Code's skill variables and its command-output substitution, which other agents leave unfilled
  assert.doesNotMatch(core, /\$\{CLAUDE_SKILL_DIR\}|\$ARGUMENTS|!`node /);
  assert.match(core, /`<skill>` in every command below means the folder holding this file/);
});

test('every file and script the instructions point to exists', () => {
  const refs = [...core.matchAll(/\]\((references\/[\w.-]+\.md)/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4, 'found the references');
  for (const ref of refs) assert.ok(fs.existsSync(path.join(SKILL, ref)), ref);
  const scripts = [...new Set([...core.matchAll(/node <skill>\/scripts\/(\w+\.mjs)/g)].map((m) => m[1]))].sort();
  // the same scripts the Claude Code adapter pre-approves, so the generic path needs nothing more
  assert.deepEqual(scripts, ['build.mjs', 'describe.mjs', 'open.mjs', 'plan.mjs', 'recent.mjs', 'refresh.mjs', 'scan.mjs', 'status.mjs']);
});

test('the instructions cover the whole workflow: status, blueprint, refresh, first run, show and report', () => {
  for (const heading of ['## Start: is there a map already?', '## Nothing built yet? Draw a blueprint', '## A map already exists? Refresh it instead', '## Workflow (first run)', '## 9. Opening the map and asking questions', '### Sharing a copy']) {
    assert.ok(core.includes(heading), heading);
  }
});

test('SKILL.md is a thin adapter: it sends the agent to the instructions and keeps only host specifics', () => {
  assert.match(skill, /read \[INSTRUCTIONS\.md\]\(INSTRUCTIONS\.md\) in full and follow it/);
  assert.match(skill, /`<skill>` means `\$\{CLAUDE_SKILL_DIR\}`/);
  assert.ok(skill.includes('## In Claude Code') && skill.includes('## In Codex'));
  // the workflow lives in one place: the adapter doesn't repeat its steps
  for (const step of ['## Workflow (first run)', 'Describe every file and route', 'Mark recent work']) assert.ok(!skill.includes(step), `SKILL.md repeats "${step}"`);
  // what only one host has stays in that host's section
  const claude = skill.slice(skill.indexOf('## In Claude Code'), skill.indexOf('## In Codex'));
  const codex = skill.slice(skill.indexOf('## In Codex'));
  for (const s of ['CLAUDE.local.md', '--claude-md', '--artifact', '/floorplan:floorplan']) assert.ok(claude.includes(s), `Claude Code section: ${s}`);
  for (const s of ['$floorplan', 'escalated permissions']) assert.ok(codex.includes(s), `Codex section: ${s}`);
});

---
name: floorplan
description: "Draw a floorplan of an app's codebase (one repo or several side by side), an interactive node-graph map where every subsystem, module, file and HTTP route has a human-readable name and a one-line description, connected by the imports and HTTP calls between them, at several zoom levels. It is saved as a self-contained floorplan/index.html in the codebase. Use whenever the user wants to visualize, map, diagram, document or get an architectural overview of a codebase, repo or monorepo, understand how their app works or is connected under the hood, onboard onto unfamiliar code, see how the frontend talks to the backend, or update an existing floorplan, even if they don't say \"visualize\". Also use it before any code exists: when the user shares a PRD, a spec or a description of something they want to build and asks what pieces it needs or how they'd fit together, it draws a blueprint, the same map planned from the document."
argument-hint: "[path-to-codebase-root] [--refresh]"
allowed-tools:
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/build.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/describe.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/open.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/plan.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/recent.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/refresh.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/scan.mjs *)
  - Bash(node ${CLAUDE_SKILL_DIR}/scripts/status.mjs *)
---

# Floorplan

This file adapts Floorplan to Claude Code and Codex. The workflow itself is the same for every agent and lives in [INSTRUCTIONS.md](INSTRUCTIONS.md), next to this file.

**First, read [INSTRUCTIONS.md](INSTRUCTIONS.md) in full and follow it.** In it, `<skill>` means `${CLAUDE_SKILL_DIR}`, the folder holding this SKILL.md: run its commands as `node ${CLAUDE_SKILL_DIR}/scripts/<script>.mjs <root>`. Then apply the notes below for the agent you're running in.

Existing map: !`node ${CLAUDE_SKILL_DIR}/scripts/status.mjs || true`
Arguments: $ARGUMENTS

If the two lines above were filled in, you already have status.mjs's answer and the user's arguments, so skip running status.mjs yourself. If they weren't (as in Codex), `${CLAUDE_SKILL_DIR}` means this skill's folder, so use its path; run status.mjs as INSTRUCTIONS.md says, and take the path and `--refresh` from the user's request.

## In Claude Code

- **Calling it by name.** In your report, the plugin's command is `/floorplan:floorplan` (`/floorplan` as a personal skill). Still give the user plain words ("update the floorplan") first.
- **A note for future sessions, only if the user wants one.** The build can keep a short marked block in the project's `CLAUDE.local.md`, Claude Code's personal, uncommitted project notes, which load at session start like CLAUDE.md. The block tells future Claude Code sessions here that the map exists and how to look things up in it with `floorplan/query.mjs`, so they start from the map instead of searching the code from scratch. Because it changes how later sessions work, the build never adds it on its own: it reports `CLAUDE.LOCAL.MD  not added`. When it does, end your report by asking once whether future Claude Code sessions in this project should use the map: you'd add a short note to their personal, uncommitted CLAUDE.local.md. Only when the user says yes, run `node ${CLAUDE_SKILL_DIR}/scripts/build.mjs <root> --claude-md`, and don't ask again on later updates if they said no. Once the block exists, every build keeps it current. The build adds `CLAUDE.local.md` to the repo's local ignore list (`.git/info/exclude`, not `.gitignore`), rewrites only its own block, and moves the block out of `CLAUDE.md` if an older version put it there. To remove it, the user deletes the block, or puts `<!-- floorplan:off -->` in CLAUDE.local.md to keep it from coming back. A blueprint adds no note.
- **The map's Ask bar** runs `claude -p` with the map (via `floorplan/query.mjs`) plus Read/Grep/Glob on the source, on the user's own sign-in. The server finds `claude` on PATH or in `~/.local/bin`; `--claude <path>` points at an unusual install, and `--engine claude|codex` forces one. Its buttons say **Fix with Claude** and **Build this with Claude**.
- **The Claude app.** If you're running in the Claude app (the Artifact tool is available), or the user can't reach 127.0.0.1 on this machine, offer to publish the map so they can open it there and ask questions on their own Claude account. Answers then come from the map only (names, descriptions, connections, endpoints), not the source, and the Ask bar shows a hint to install the CLI for a better experience. To publish:
  1. `node ${CLAUDE_SKILL_DIR}/scripts/build.mjs <root> --artifact`. This writes `floorplan/artifact.html` without the machine's absolute path.
  2. Publish that file with the Artifact tool, `capabilities: {"sample": {}}`, and keep the same file path for later publishes so the URL stays stable.
  3. After each refresh, rebuild with `--artifact` and republish.

  Publishing uploads the map (paths, names, descriptions, structure), not the source code, to their private claude.ai account. Say that before you do it.

## In Codex

- **Calling it by name.** In your report, the skill's command is `$floorplan`. Still give the user plain words ("update the floorplan") first.
- **Opening the map.** Run open.mjs outside the sandbox (ask for escalated permissions): the server has to keep running after the command ends, and Ask needs the network to reach Codex. If that isn't allowed, give the user `node floorplan/serve.mjs` to run in their own terminal from the codebase root.
- **No notes file.** Codex has no personal, uncommitted notes file (AGENTS.md is shared with the team), so the build leaves the project's notes alone. Don't add one.
- **The map's Ask bar** runs `codex exec` in Codex's read-only sandbox, with nothing saved to the user's Codex history. The server finds `codex` on PATH, or the CLI that comes with the Codex app; `--codex <path>` points at an unusual install. The scripts notice they're running under Codex, so its buttons say **Fix with Codex** and **Build this with Codex**.

# Floorplan in any coding agent

Floorplan works in any coding agent that can run shell commands and read and write files: Cursor, Gemini CLI, GitHub Copilot, OpenCode, Aider and others, as well as Claude Code and Codex. The steps are the same everywhere. They live in one plain file, [`skills/floorplan/INSTRUCTIONS.md`](../skills/floorplan/INSTRUCTIONS.md), which names no agent, model or vendor. Your agent reads it and runs Floorplan's scripts with Node.

Claude Code and Codex also have plugins that add a few extras on top of the same file: see [Getting started](getting-started.md) and [Floorplan in Codex](codex.md).

## What you need

- A coding agent that can run commands in a terminal and read and write files in your project.
- [Node.js](https://nodejs.org) 18 or newer. Check with `node --version`.
- Git, to get Floorplan and keep it up to date.

## Install

1. **Get Floorplan** once, anywhere you like. This guide uses `~/.floorplan`:

   ```bash
   git clone https://github.com/haydenschmitty/floorplan.git ~/.floorplan
   ```

   There's nothing to install after that: no dependencies, no build step.

2. **Tell your agent where it is.** Add this line to your agent's instructions, with the folder you chose:

   > When I ask for a floorplan of this codebase, or to update it, read `~/.floorplan/skills/floorplan/INSTRUCTIONS.md` and follow it.

   Put it in your agent's **personal** instructions, so your team's shared files stay as they are. Each agent keeps these in its own place, for example user rules in Cursor's settings, `~/.gemini/GEMINI.md` for Gemini CLI, or a global `AGENTS.md` where your agent reads one; check your agent's documentation. If you'd rather not change any settings, paste the line into the chat when you want a map.

   Agents that load skills in the `SKILL.md` format can use `~/.floorplan/skills/floorplan` as a skill instead. Its `SKILL.md` sends the agent to `INSTRUCTIONS.md` in the same folder.

## Make your first map

Open your project in your agent and ask:

> Make me a floorplan of this app.

The agent runs Floorplan's scan, decides what the parts of your app are, describes every file and web request, builds the map and opens it in your browser. Later, "update the floorplan" re-reads only what changed. Everything in [Getting started](getting-started.md#make-your-first-map) after installing applies here too.

If your agent runs commands in a sandbox, it may ask to run the map's server outside it: the server keeps running after the command ends. If you'd rather not allow that, run the server yourself from the project folder:

```bash
node floorplan/serve.mjs
```

## What works everywhere, and what needs more

Everything Floorplan draws works in any agent: the map at every zoom, Health, Screens, flows, the tour, Recent work, blueprints, and Export.

**The map's Ask bar** answers questions on the map by running a command-line agent on your computer, read-only, on your own sign-in. Today it can use two: the [Claude Code CLI](https://code.claude.com/docs/en/overview) and the [Codex CLI](https://developers.openai.com/codex/cli). If either is installed, the Ask bar uses it, whichever agent made the map. If neither is, the Ask bar says what it needs, and you can still ask your own agent: it can look things up in the map with `node floorplan/query.mjs` (`find`, `show`, `path`, `overview`).

**Buttons that write a request for you**, like **Fix with AI** in Health and **Build this with AI** on a blueprint, tell you to paste the request into your AI coding agent, and it works in any of them. When the Ask bar is using the Claude Code CLI or Codex, they name that one instead.

**A note for future sessions** is a Claude Code extra (its personal `CLAUDE.local.md`). In other agents Floorplan never writes to your instruction files. If you want future sessions to know about the map, add a line like this to your personal instructions yourself:

> This project may have a map in `floorplan/`. To find where something is or what uses it, run `node floorplan/query.mjs find "<words>"` or `node floorplan/query.mjs show <file>` before searching the code.

## Update or remove it

```bash
git -C ~/.floorplan pull
```

To remove Floorplan, delete `~/.floorplan` and the line you added to your agent's instructions. Your maps stay in each project's `floorplan/` folder until you delete them.

## Making it name your agent

The map records which agent made it, so its prompts can name that agent. Floorplan recognises Claude Code and Codex on its own and records any other agent as unnamed. To add yours by name, see [Adding an agent](development.md#adding-an-agent).

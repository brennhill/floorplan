# Floorplan: instructions for any coding agent

These instructions work in any coding agent that can run shell commands and read and write files. Nothing here depends on a particular agent, model or vendor.

**`<skill>` in every command below means the folder holding this file** (the one with `scripts/`, `references/` and `assets/`); use its absolute path. Run the commands from the codebase root, with Node.js 18 or newer.

If a host-specific file sent you here (such as a `SKILL.md`), it may add steps for that host. Follow both.

## What you're making

You produce `floorplan/` at the codebase root: a floorplan of the app that someone new can read like a system diagram. Every card shows a human name and a one-line description, with the real path in small type underneath.

- **You write:** `architecture.json` (subsystems, modules, flows) and `descriptions/*.json` (a name and description for every file and route).
- **Generated:** `graph.json` and `index.html`.

The scripts do the mechanical work: finding repos, parsing imports and routes, matching HTTP calls to endpoints, layout and rendering. Your job is the part only a reader of the code can do: deciding what things *are* and saying so plainly.

## Start: is there a map already?

The codebase root is the path the user gave, otherwise the current directory. Take `--refresh` (update rather than redraw) from the user's request too. Then run:

`node <skill>/scripts/status.mjs <root>`

It prints whether a map exists and how stale it is, and never fails. Then follow the matching section: no code yet, only a plan or a PRD, means [a blueprint](#nothing-built-yet-draw-a-blueprint); an existing map means [a refresh](#a-map-already-exists-refresh-it-instead); anything else means [the first run](#workflow-first-run).

## Nothing built yet? Draw a blueprint

If the user wants to plan something they haven't built ("here's my PRD", "I want to build an app that…", a long description of a system), make a **blueprint**: the same map, planned from their document instead of scanned from code. Use this path when there's no code for the system yet, even if the folder holds other things. If the code exists, make a normal map.

1. **Read the input.** A PRD file, a pasted message, or a document they point you at. Ask 2–3 questions only if something fundamental is open (who uses it, web or mobile, does anyone sign in, does money change hands); otherwise decide and record it as an assumption.
2. **Read [references/blueprint.md](references/blueprint.md)**, then [references/schema.md](references/schema.md) for architecture.json.
3. **Write `floorplan/plan.json`**: every planned file and endpoint, what each screen calls, which outside services and data each part uses, who may use each endpoint, your assumptions and the open questions. If the PRD is only in the chat, save it as `docs/prd.md` and use that as `source`, so the map and later questions can refer back to it.
4. **Write `floorplan/architecture.json`** as for a code map (parts, external nodes for the services and data plan.json names, 1–3 flows for the PRD's main user stories, a tour), with globs covering the planned paths. Plain language for everyone, as in step 4 below.
5. **Run `node <skill>/scripts/plan.mjs <root>`, then build.mjs** (step 5 below). Fix what they report until both are clean. Skip describe.mjs and recent.mjs: names and descriptions come from plan.json. A blueprint adds no notes for future sessions, since there's no code to look up yet.
6. **Show it** with open.mjs (step 8).
7. **Report** (instead of step 8's report): the URL; the shape of the system in 3–5 lines; the stack you chose; your main assumptions; and the design review's questions and warnings. Tell them each part has a **Build this with …** button (it names the agent that answers on the map) for a ready request to build just that part; that they can switch the map's Ask bar to **Change** and ask for additions or changes ("also plan out refunds"), and the map redraws with what changed highlighted (the design review's **Resolve on the map** fills in such a request, so open questions just need their answer); that plan.json and architecture.json are theirs to edit or to ask you to change; and that the map stays out of git.

To change a blueprint, edit plan.json and architecture.json and run `refresh.mjs`, which redraws it from plan.json. Once the code exists and the user wants a map of it, run `refresh.mjs <root> --from-code`, then carry on as for a refresh. plan.json stays where it is.

## A map already exists? Refresh it instead

If status.mjs shows an existing map, don't start over. Run:

`node <skill>/scripts/refresh.mjs <root>`

It re-scans, compares content fingerprints against the last build, and does the bookkeeping without spending tokens:
- carries descriptions over to moved or renamed files and endpoints;
- drops entries for deleted files;
- flags entries whose exports or routes changed with a `review` note (edits inside function bodies don't count);
- rebuilds;
- prints what changed and a short NEXT list.

Do only what NEXT asks:
- add globs for new directories that landed in "unassigned";
- run describe.mjs (step 6), which now only produces worksheets for the new and flagged items;
- check module summaries and flows if the change was large.

A typical refresh after a few hours of work is a handful of worksheet entries. Then mark recent work (step 7), and show it and report (step 8). Always show it, even when nothing changed: the user asked to see their floorplan.

## Workflow (first run)

The codebase root may be a single repo, or a plain folder holding several repos (frontend + backend + infra, and so on). The scanner finds every git repo under it and skips duplicate worktrees.

1. **Scan.**
   `node <skill>/scripts/scan.mjs <root>`
   It writes `floorplan/.cache/scan.json` and prints a summary: repos, a code tree with LOC, entrypoints, the heaviest directory→directory import edges, HTTP call→route matches across repos, external packages and hosts. Work from the summary. Don't read scan.json, which is large.

   **Declared parts.** Some repositories keep a generated index of their own parts (`docs/floorplan/index.json`, or the folder named by `floorplan.out` in `.aether-docs.json`). When the summary says `DECLARED PARTS … wrote floorplan/architecture.json from them`, the map starts from those parts: their names, their jobs as summaries, their folders as paths, and their declared uses as edges, all tagged `declared`. Keep them as they are; don't redesign, rename or regroup them. Skip choosing-boundaries.md and most of step 3: read schema.md, build (step 5), add paths only where a part has no folder or files are unassigned (new nodes for code no part claims are fine), and write `project.summary`, flows and a tour. Then describe the files and endpoints (step 6) as usual. Floorplan only reads the index and its part pages; never edit them, or what they're generated from.

2. **Read the contract.** Read [references/schema.md](references/schema.md) (the architecture.json format) and [references/choosing-boundaries.md](references/choosing-boundaries.md) (how to carve a codebase into a good map).

3. **Explore just enough.** Read READMEs, manifests (package.json, pyproject, go.mod, docker-compose, deploy configs) and entrypoints, then skim 1–2 files per candidate subsystem until you can write a one-sentence summary for each. You're after the shape of the system, not a code review.

4. **Write `floorplan/architecture.json`.** Aim for:
   - 3–9 top-level nodes;
   - 3–12 children under each big one;
   - globs covering more than 90% of code files;
   - external nodes for the databases and third-party services the code really talks to;
   - edges only for what the scan can't see (queues, cron, webhooks, cross-service calls through env-configured URLs);
   - 1–3 flows that explain the system's main jobs;
   - a `tour`: 3–8 narrated stops for the "Start here" tour (see below).

   Every node needs a `summary`.

   **Audience.** The people opening this map are usually the app's owners, often non-technical builders who made it with AI. Unless the user asks for a developer-facing map, leave `"audience"` unset or set it to `"everyone"`, and write every `project.summary`, node `label`/`summary`, and file/route description in plain language (see "Plain language" in references/writing-descriptions.md). Use short labels like "Main server" rather than "Shop API (Flask)". Paths and method/URL stay visible on the cards, so descriptions only need to say what the thing is for. And say what the code does today, not what its names suggest: when a part is mostly placeholders, its summary says so ("Say what it does today" in references/writing-descriptions.md).

   **Tour.** Add `"tour": [{ "node": "<node id or file path>", "title": "…", "note": "…" }]`, with stops in the order a newcomer should see them: what the app is, the apps people use, the main server, outside services, and ending on an important screen's file. Write titles and notes in plain words for someone who has never read the code. The first guided flow is added at the end automatically as "watch a real request". Without a tour, one is built from node summaries and the first flow, so good summaries and at least one flow matter.

5. **Build and fix.**
   `node <skill>/scripts/build.mjs <root>`
   It validates everything and names each problem ("did you mean …", files unassigned by directory, ambiguous globs). Fix and rebuild until it's clean and unassigned is under ~10%. Two warnings are worth one more pass: `plain language:` names a part whose label or summary uses developer words (reword it as suggested), and a part that "holds N files and no smaller parts" lists the folders it could be split along.

   **Nothing Floorplan makes is committed.** `floorplan/` holds its own `.gitignore` that ignores the whole folder, so the project's tracked files aren't touched. If git already tracks files there, the build prints the `git rm -r --cached` command to untrack them; pass it on to the user rather than running it.

   **Notes for future sessions.** The build never writes to the project's shared instruction files. Some hosts have a personal, uncommitted notes file the build can keep a pointer to the map in; where one exists, the host-specific file that sent you here explains it and when to offer it. Otherwise leave the project's notes alone.

6. **Describe every file and route.**
   `node <skill>/scripts/describe.mjs <root>`
   This writes one worksheet per module (`floorplan/.cache/worksheets/<key>.md`) and a skeleton to fill in (`floorplan/descriptions/<key>.json`). Each worksheet holds a digest of every file (docstrings, definitions, what it uses, and the files that import it, send it web requests or name it) and every route (handler, docstring), and quotes the code of each route it lists and the whole of very short files (secrets masked). That's enough to describe most files without opening them.
   - Read [references/writing-descriptions.md](references/writing-descriptions.md) first, especially "Say what it does today": describe what the quoted code does, say so plainly when it's a placeholder, and don't claim who runs or uses something unless the worksheet or the code shows it.
   - **More than ~150 files:** split the worksheets across parallel subagents if you have them, ~100–150 files each, grouped by area (backend routes, services, scripts, tests, UI). Give each one its worksheet keys, the codebase root and the writing guide, and tell it to edit only its own `descriptions/<key>.json` files and keep the keys unchanged.
   - **Smaller codebases, or no subagents:** do it yourself.

   Then rebuild. The build reports `DESCRIPTIONS files X/Y · routes X/Y`. Get both to 100%: re-run describe.mjs and it lists only what's still missing.

7. **Mark recent work.** The map highlights what was just worked on: those cards get a green "Changed"/"New" tag, the parts containing them show "N changed", hovering shows your note, and a **Recent work** button lays them out on one board. Do this on every make and every update, because it replaces the previous highlights.
   `node <skill>/scripts/recent.mjs <root>`
   It lists what changed since the previous map, uncommitted changes and recent commits, each matched to the card it appears as. The *why* comes from you:
   - **What counts.** Work done in this conversation, by you or your subagents, is the main source. Lean on what you know about it. If you did nothing here (a fresh session), use what recent.mjs shows that is clearly in flight: uncommitted changes and the latest commits. If there's nothing, write `{ "tasks": [] }` so old highlights clear.
   - **Write `floorplan/recent-work.json`.** Use one task per thing the user asked for: `title` (2–5 words), `request` (what they asked, in their words, shortened; leave it `""` when nobody asked here, as when working from commits, because the map shows it as "You asked: …"), `summary` (1–2 sentences on what was done toward it and where it stands, including anything deleted, since deleted files can't be highlighted). Then add `items`: the cards that changed, as a file path, node id or `"METHOD /path"`, with `change` (`"new"` or `"changed"`) and a `note`.
   - **Every note answers "how does this relate to what they asked for?"** In one or two plain sentences, say what changed on this card and why the request needed it. For example, write "Now catches web requests whose address is built up in a variable first, which is why the orders and inventory screens were showing no server calls." Not "Added flattenTemplates and variableUse helpers".
   - **Highlight what mattered.** Pick the files and endpoints whose behaviour changed for this request, usually 3–15. Skip tests and drive-by edits unless they're the point. A file with a changed endpoint can list both the file and the endpoint.
   - **Keep the code's words out unless the audience is developers.** Never put secrets in notes, and never invent example values: say only what the code shows.

   Format: [references/schema.md#recent-work](references/schema.md#recent-work). Then run build.mjs. It reports `RECENT WORK  N card(s) highlighted` and warns about refs that aren't on the map.

8. **Show it, then report.** Whenever you make or update a floorplan, finish by putting it in front of the user:
   `node <skill>/scripts/open.mjs <root>`
   - It starts the map's server in the background (or reuses the one already running for this map) and opens it in their browser. Tabs that are already open reload in place instead of a new one opening.
   - It prints the URL, whether the map's Ask bar works (section 9), and how to stop the server. The server also stops on its own a couple of hours after the last tab closes.
   - **If your commands run in a sandbox**, run open.mjs with permission to leave a process running after the command ends and to reach the network (ask for it, if your agent can): the server has to keep running, and Ask needs the network to reach the agent that answers. If that isn't allowed, give the user `node floorplan/serve.mjs` to run in their own terminal from the codebase root.
   - If you have an in-app browser or preview tool, pass `--no-open` and open the printed URL there instead, so the map appears right beside the conversation.
   - If this is a remote or headless machine where the user can't reach 127.0.0.1, skip open.mjs and tell them to run `node floorplan/serve.mjs` on their own machine.

   Then **report.** Give the URL, then describe the architecture you mapped in 3–5 lines, in the user's language, including anything surprising: cycles, god-files, dead areas, coupled subsystems. Always mention the **high-severity Health items** (`graph.health`; the build output and graph.json list them). Hard-coded passwords/keys and endpoints anyone can change data through are things the owner needs to hear about. Also pass on any check the build marks with `!` under `what was checked` (like no endpoints found in code that runs a server): that check had nothing to look at, so a short Health list there isn't a clean bill of health. Never repeat a secret's value. When the build's `NOT MAPPED` line shows many docs or config files, say in one line that the map shows only the kinds of file it names (code, unless `include` says otherwise), so a small map isn't taken for a scan that missed things, and that you can add them. Say that `architecture.json` and `descriptions/` are theirs to edit, and that after more work they can just ask to "update the floorplan", which re-reads only what changed. Give them those plain words rather than a command. On a first run, mention in one line that the map stays out of git. On an update, start with what changed for what they asked (it's highlighted under **Recent work**).

## 9. Opening the map and asking questions

The map has a floating Ask bar. The user types a question, and an agent answers with text plus an answer board: the relevant cards, the connections among them, a note on each card, and an optional step-by-step walkthrough.

- **Through the map's server (best).** The map's server (`floorplan/serve.mjs`, started by open.mjs in step 8) serves it at http://127.0.0.1:4378, or the next free port. It answers each question through a command-line coding agent installed on this computer, on the user's own sign-in, in the codebase, read-only, so answers can cite real code. It prefers the agent that built the map when that one is supported, and otherwise uses whichever supported one is installed; open.mjs prints which one it found, or what it needs. `--engine <name>` forces one, `--<engine> <path>` points at an unusual install, `--model <name>` picks the model, and `--editor <name or link>` the editor **Open in editor** opens, over architecture.json's `editor` (open.mjs passes all of these through). Users can also run `node floorplan/serve.mjs` themselves at any time, and stop a background one with `node floorplan/serve.mjs --stop`.
- **No supported command-line agent:** the map, Health, Screens, flows, the tour and Export all still work, and `floorplan/index.html` opens directly in a browser. The Ask bar explains what it needs. You can still answer questions in this conversation from the map: `node floorplan/query.mjs find "<words>"`, `show <file | module id | "GET /path">`, `path <from> <to>` and `overview` look things up in it.

### Sharing a copy

When the user wants to send the map to someone (a teammate, a client, someone without a coding agent), export it. An export is the same single HTML file without the Ask bar, prompts for an agent, editor links, this machine's folder path or git remotes. The map's **Export** button does this from the browser; from here, run:

```
node floorplan/serve.mjs --export [<file>] [--include flows,notes,recent,health]
```

It writes `floorplan/<project>-map.html` unless given a file. `--include` defaults to `flows,notes` (flows and the tour, notes pinned to files); `recent` adds recent work and `health` adds the health check, or the design review on a blueprint. Leave health out unless the user asks for it, and if they do, say that it lists the endpoints anyone can use and where secrets sit in the code (never their values), so they should only send it to people they trust. Any export shows how the app fits together (every part, file and endpoint, with names and descriptions), but not the source code.

### What else the map gives them (automatic)

- **Health.** A header button, with a count of important issues, opens a plain-language list of problems the scan found:
  - passwords and API keys written into the code or a committed `.env`;
  - secret keys in variables the browser gets (`NEXT_PUBLIC_`, `VITE_` and the like);
  - Supabase tables without row-level security, and policies that let anyone change a table (from the SQL migrations);
  - Firebase rules (Firestore, Storage, Realtime Database) that let anyone in, including test mode and its expiry;
  - Stripe webhooks that act on events without checking Stripe's signature;
  - CORS that allows every website (worth fixing when credentials go along);
  - endpoints that let anyone change or read data without signing in (including a sign-in check placed above the route line);
  - files nothing uses;
  - files over ~1,000 lines, which AI struggles to edit safely.

  Each issue has **Show on map** (highlights the affected files and endpoints with notes) and **Fix with …** (a ready-to-paste prompt naming the exact files and lines and the safe fix, for the agent the user works in). It's computed by `scripts/lib/health.mjs` during scan and build, and it never stores secret values, only the file, line and a masked hint. Treat it as a quick automatic check, not a security audit.
- **Screens.** The build detects the app's screens (Next.js, React Router, Vue, SvelteKit, Remix, Nuxt, Astro, Expo, Angular, TanStack, Shopify theme templates) with `scripts/lib/screens.mjs`. It also works out what sits behind each one: its components, the requests it makes, the server code and data that answer them, and outside services. A **Screens** button lets people start from the page they know.
- **Start here.** A one-minute tour runs on first open and can be replayed from the header. It uses your `tour`, or builds one automatically.
- **Plain words by default.** Connection types read "Uses", "Web requests", "Background jobs". Common technical terms are underlined and explained on hover. **Filters → Show technical detail** switches to developer terms and shows exports.

People can also use **Flows → Request a new flow** to have the agent trace something ("how does a refund get back to the customer's card?") into a step-by-step flow. With serve.mjs these are saved to `floorplan/custom-flows.json`, and every build folds them into the map (steps pointing at deleted code are dropped with a warning). Treat that file as user content: keep it on refresh, and don't edit it unless asked.

## Notes

- Paths are relative to the codebase root and use forward slashes. In a multi-repo root they start with the repo folder, e.g. `api-service/src/**`.
- Route keys in descriptions are `"METHOD /full/path"` exactly as the worksheet prints them.
- The map makes no outside requests: the build inlines the layout engine (ELK) and fonts from `<skill>/assets/vendor/`, so it works offline.
- HTTP edges come from matching URL strings at call sites (including URLs kept in a variable first, nested template strings, and small same-file helpers that add a path prefix) to route definitions (Flask, FastAPI, Express, Fastify, Next.js, Spring, ASP.NET Core, Go and others), with blueprint/router/plugin prefixes resolved, nested mounts included. Firebase callables are matched by name (`CALL /<name>`, from `httpsCallable`) and `onRequest` functions by URL; Supabase Edge Functions are endpoints at `/functions/v1/<name>` reached by `supabase.functions.invoke('<name>')` (the summary's SUPABASE EDGE FUNCTIONS line counts them); the summary's FIREBASE FUNCTIONS section lists scheduled and trigger functions, which belong in a `worker` node. Laravel routes (`Route::get`, `resource`, groups, and route files loaded inside groups or by `withRouting`) are placed in the controller method that answers them, and Laravel Wayfinder calls and Inertia pages are linked by route name, controller method and the page each method renders; the summary's LARAVEL section counts them and names route files nothing loads (their addresses may be missing a prefix: mention it in your report). Serverless Framework endpoints come from the `http` and `httpApi` events in `serverless*.yml` (and the files they include with `${file(...)}`), placed in the handler's file, or in the function a handler only passes the request on to; the summary's SERVERLESS section counts them, names functions whose handler file wasn't found, and lists scheduled, queue, stream and other background functions, which belong in a `worker` node. Treat them as strong hints. If an important service-to-service link is missing, add it as an explicit edge.
- Shopify themes (a folder with `layout/theme.liquid`): templates use sections, which render snippets and load assets, all linked by name. Apps added as app blocks or embeds appear in EXTERNAL PACKAGES as `shopify-app:<app>`, so give each app that matters an external node with that package. Requests made through Shopify's `routes` object (the cart and search APIs) aren't seen; add an explicit edge to a Shopify external node where they matter.
- Don't hand-edit graph.json or index.html; they're regenerated on every build.
- The map records which agent built it, so its prompts can name that agent. The scripts recognise some agents on their own and record any other as unnamed, so the map says "your AI coding agent". `--agent <name>` on build.mjs (or `FLOORPLAN_AGENT`) sets it.

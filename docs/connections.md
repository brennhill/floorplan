# Connections: the scan as data

`scan.mjs --connections <file>` writes the connections Floorplan's scan finds in the code, as JSON another tool can read: which files import which, which web requests reach which endpoints (across repos too), the endpoints themselves, and the outside packages and hosts each file uses.

It's for comparing. A repository that declares how its parts connect (what each part uses, and the outside services it talks to) can check that against an independent reading of the code: map each file to its declared part, then compare the declared uses with the imports and requests found here.

## Run it

```bash
node skills/floorplan/scripts/scan.mjs <root> --connections <file>
```

`<root>` is the codebase root (one repo, or a folder holding several side by side), and `<file>` is where to write the JSON, relative to the current folder. The scan does everything it always does as well (it writes `floorplan/.cache/scan.json` and prints its summary); add `--json` for its result as data, which then includes `connectionsFile`. Add `--unattended` (or set `FLOORPLAN_UNATTENDED=1`) to keep it from writing anything outside `floorplan/` and the file you name ([Running without an agent session](unattended.md)).

It needs Node 18 or newer and nothing else: no model, no agent, no network.

## What it promises

- **The scan alone.** Nothing in it is written by a model: no names, descriptions, parts or flows. It doesn't read `architecture.json`, `floorplan/descriptions/` or a declared parts index, so it's the same whether or not the repository declares its parts, and whether or not a map was ever built.
- **Deterministic.** The same code gives byte-identical output, in any folder, on any run: no times, absolute paths, commit ids or line numbers; every list is sorted by plain string comparison; 2-space JSON with a final newline.
- **Versioned.** `schema` names the format. A change that could break a reader gets a new version (`floorplan/connections@2`); new fields may be added within a version, so ignore fields you don't know.

## Format: `floorplan/connections@1`

Paths are relative to the codebase root with forward slashes; in a folder holding several repos they start with the repo's folder.

| Field | What it is |
|---|---|
| `schema` | `"floorplan/connections@1"` |
| `repos` | each repo's folder (`"."` for a single repo at the root), sorted |
| `files[]` | every code file the scan read: `path`, `repo` (its repo's folder) and `lang`. Docs and config files are left out. Sorted by `path` |
| `imports[]` | file-to-file imports: `from` (the importing file), `to` (the imported file) and `count`. Imports of outside packages are under `outside.packages`. Sorted by `from`, then `to` |
| `endpoints[]` | the endpoints the code defines: `file` (the file that answers it), `method` (`GET`, `POST`…, or `CALL` for a callable function) and `path` (the full address, with mounts and prefixes resolved, parameters as `:name`), and `count` (how many definitions share them) |
| `requests[]` | web requests matched to the endpoint that answers them: `from` (the file making the request), `to` (the file of the endpoint), `method`, `path` (the endpoint's address), `crossRepo` (true when the two files are in different repos) and `count` (how many requests in that file reach it). Requests that match no endpoint are left out. Sorted by `from`, `to`, `method`, `path` |
| `outside.packages[]` | outside packages each file imports: `from`, `package` (`<ecosystem>:<name>`, e.g. `npm:stripe`, `pypi:sqlalchemy`) and `count` |
| `outside.hosts[]` | outside hosts each file calls by address: `from`, `host` (e.g. `api.stripe.com`) and `count` |

Every row in a list is unique; `count` is how many times the scan saw it.

## Example

A web app (`web/`) and its API (`api/`) side by side, the fixture in `tests/fixtures/connections-app/`. The web app's `api.js` lists and places orders through the API; the API's order routes use its payments file, which calls Stripe:

```json
{
  "schema": "floorplan/connections@1",
  "repos": [
    "api",
    "web"
  ],
  "files": [
    {
      "path": "api/payments.js",
      "repo": "api",
      "lang": "javascript"
    },
    {
      "path": "api/routes/orders.js",
      "repo": "api",
      "lang": "javascript"
    },
    {
      "path": "api/server.js",
      "repo": "api",
      "lang": "javascript"
    },
    {
      "path": "web/src/api.js",
      "repo": "web",
      "lang": "javascript"
    },
    {
      "path": "web/src/main.js",
      "repo": "web",
      "lang": "javascript"
    }
  ],
  "imports": [
    {
      "from": "api/routes/orders.js",
      "to": "api/payments.js",
      "count": 1
    },
    {
      "from": "api/server.js",
      "to": "api/routes/orders.js",
      "count": 1
    },
    {
      "from": "web/src/main.js",
      "to": "web/src/api.js",
      "count": 1
    }
  ],
  "endpoints": [
    {
      "file": "api/routes/orders.js",
      "method": "GET",
      "path": "/api/orders",
      "count": 1
    },
    {
      "file": "api/routes/orders.js",
      "method": "POST",
      "path": "/api/orders",
      "count": 1
    }
  ],
  "requests": [
    {
      "from": "web/src/api.js",
      "to": "api/routes/orders.js",
      "method": "GET",
      "path": "/api/orders",
      "crossRepo": true,
      "count": 1
    },
    {
      "from": "web/src/api.js",
      "to": "api/routes/orders.js",
      "method": "POST",
      "path": "/api/orders",
      "crossRepo": true,
      "count": 1
    }
  ],
  "outside": {
    "packages": [
      {
        "from": "api/payments.js",
        "package": "npm:stripe",
        "count": 1
      },
      {
        "from": "api/routes/orders.js",
        "package": "npm:express",
        "count": 1
      },
      {
        "from": "api/server.js",
        "package": "npm:express",
        "count": 1
      }
    ],
    "hosts": [
      {
        "from": "api/payments.js",
        "host": "api.stripe.com",
        "count": 1
      }
    ]
  }
}
```

`tests/connections.test.mjs` checks that this fixture gives exactly this output, that two runs are byte-identical, and that a declared parts index changes nothing.

## How good is it?

As good as the scan: imports are resolved per language, and requests are matched by their address, including addresses built in a variable or a small helper. Treat a missing connection as "the scan didn't see it", not "it doesn't exist": a request to an address made at run time, or a call through a framework the scan doesn't know, won't appear. [How it works](how-it-works.md#2-connecting-requests-to-endpoints) explains the matching.

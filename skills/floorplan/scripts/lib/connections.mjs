// The connections the scan finds, as deterministic data for other tools: file-to-file imports, web
// requests matched to the endpoints that answer them (across repos too), the endpoints themselves, and
// the outside packages and hosts each file uses. Nothing here is written by a model or comes from
// architecture.json, descriptions or a declared parts index: it's the scan alone, so another tool can
// compare its own declared connections against an independent reading of the code.
// Deterministic: the same code gives byte-identical output. No times, absolute paths, commit ids or line
// numbers, and every list is sorted with a locale-independent comparison.
export const CONNECTIONS_SCHEMA = 'floorplan/connections@1';

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Sorts rows by the given keys in order, comparing as plain strings. */
const sortBy = (rows, keys) => rows.sort((x, y) => {
  for (const k of keys) { const c = cmp(String(x[k] ?? ''), String(y[k] ?? '')); if (c) return c; }
  return 0;
});
/** Merges identical rows (same values for keys), summing their counts. */
function tally(rows, keys) {
  const m = new Map();
  for (const r of rows) {
    const k = JSON.stringify(keys.map((key) => r[key] ?? null));
    const prev = m.get(k);
    if (prev) prev.count += r.count || 1;
    else m.set(k, { ...Object.fromEntries(keys.map((key) => [key, r[key] ?? null])), count: r.count || 1 });
  }
  return sortBy([...m.values()], keys);
}

/** The connections of a scan (the object scan.mjs writes to .cache/scan.json), as floorplan/connections@1. */
export function connectionsOf(scan) {
  const repoOf = new Map(scan.files.map((f) => [f.path, f.repo]));
  return {
    schema: CONNECTIONS_SCHEMA,
    repos: scan.repos.map((r) => r.path).sort(cmp),
    // code files only: docs and config (a declared parts index among them) don't change what the code connects
    files: sortBy(scan.files.filter((f) => f.category === 'code').map((f) => ({ path: f.path, repo: f.repo, lang: f.lang || null })), ['path']),
    imports: tally(scan.edges.map((e) => ({ from: e.from, to: e.to, count: e.count })), ['from', 'to']),
    endpoints: tally(scan.routes.map((r) => ({ file: r.file, method: r.method, path: r.path })), ['file', 'method', 'path']),
    requests: tally(scan.http.filter((h) => h.from && h.to).map((h) => ({
      from: h.from, to: h.to, method: h.method || null, path: h.path || null,
      crossRepo: repoOf.has(h.from) && repoOf.has(h.to) ? repoOf.get(h.from) !== repoOf.get(h.to) : false,
    })), ['from', 'to', 'method', 'path', 'crossRepo']),
    outside: {
      packages: tally(scan.extEdges.map((e) => ({ from: e.from, package: e.pkg, count: e.count })), ['from', 'package']),
      hosts: tally(scan.hosts.map((h) => ({ from: h.from, host: h.host })), ['from', 'host']),
    },
  };
}

/** The file's text: 2-space JSON with a final newline. */
export const connectionsText = (scan) => JSON.stringify(connectionsOf(scan), null, 2) + '\n';

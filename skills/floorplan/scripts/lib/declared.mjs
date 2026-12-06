// A repository's declared parts, when it keeps them: a generated index of its parts (name, job, area) with
// one page per part (what it uses, what uses it, the outside services it owns, its folder). When one exists
// and there's no architecture.json yet, the scan starts the map from those parts instead of having the agent
// invent them; the agent then only describes the files and endpoints inside each part.
//
// Read only, and only these files: nothing here ever writes to the index, its pages or what they were
// generated from. A plain file read with no tool behind it: a repository without an index works as before.
//
// Where it's looked for, at the codebase root and then at the top of each repo under it:
//   1. .aether-docs.json's floorplan.out folder, if set: <out>/index.json
//   2. docs/floorplan/index.json
// The index: { name?, parts: { <part>: { responsibility, area?, business_area?, uses?, folder?,
// outside_services? } }, outside_services?: [...] }. Pages: <index folder>/parts/<part>.md, with "## Uses"
// and "## Used by" lists of [part](part.md) links, "- external systems: a, b" under "## Owns", and
// "- Folder: <path from the repo's top>". Fields in the index win over the page.
import fs from 'node:fs';
import path from 'node:path';
import { toPosix } from './common.mjs';

const MAX_BYTES = 2 * 1024 * 1024;
const NAME = /^[A-Za-z0-9_][\w.-]{0,80}$/;
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []);

/** A file's text when it's a regular file under root and not too big, else null. */
function readInside(root, rel) {
  const abs = path.resolve(root, rel);
  const back = path.relative(root, abs);
  if (back.startsWith('..') || path.isAbsolute(back)) return null;
  try {
    const st = fs.statSync(abs);
    if (!st.isFile() || st.size > MAX_BYTES) return null;
    return fs.readFileSync(abs, 'utf8').replace(/^﻿/, '');
  } catch { return null; }
}

/** Where a repo keeps its index, relative to the codebase root, or null. */
function indexPath(root, base) {
  const at = (p) => toPosix(path.posix.join(base, p));
  let out = null;
  try {
    const text = readInside(root, at('.aether-docs.json'));
    const o = text ? JSON.parse(text)?.floorplan?.out : null;
    if (typeof o === 'string' && o.trim() && !path.isAbsolute(o)) out = o.trim().replace(/\/+$/, '');
  } catch {}
  for (const rel of [out && at(`${out}/index.json`), at('docs/floorplan/index.json')].filter(Boolean)) {
    if (readInside(root, rel) !== null) return rel;
  }
  return null;
}

/** The facts on a part's page: uses, used by, outside services and folder. */
function readPage(text) {
  const facts = { uses: [], usedBy: [], outside: [], folder: null };
  if (!text) return facts;
  let section = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) { section = h[1].toLowerCase(); continue; }
    const item = /^\s*-\s+(.*)$/.exec(line)?.[1];
    if (!item) continue;
    const link = /^\[([^\]]+)\]\([^)]*\)/.exec(item)?.[1];
    if (section === 'uses' && link) facts.uses.push(link);
    else if (section === 'used by' && link) facts.usedBy.push(link);
    else if (section === 'owns') { const m = /^external systems:\s*(.+)$/i.exec(item); if (m) facts.outside.push(...m[1].split(',').map((s) => s.trim()).filter(Boolean)); }
    else if (section === 'for engineers') { const m = /^Folder:\s*(.+)$/i.exec(item); if (m) facts.folder = m[1].trim(); }
  }
  return facts;
}

/** One repo's declared parts, or { problem } when its index can't be used. */
function readIndex(root, base, rel) {
  let index;
  try { index = JSON.parse(readInside(root, rel)); } catch (e) { return { source: rel, problem: `isn't valid JSON (${e.message})` }; }
  if (!index || typeof index.parts !== 'object' || Array.isArray(index.parts) || !Object.keys(index.parts).length) return { source: rel, problem: 'has no "parts"' };
  const dir = path.posix.dirname(rel);
  const parts = [];
  for (const name of Object.keys(index.parts).sort()) {
    const p = index.parts[name];
    if (!NAME.test(name) || !p || typeof p.responsibility !== 'string' || !p.responsibility.trim()) continue;
    const page = readPage(readInside(root, `${dir}/parts/${name}.md`));
    const folder = typeof p.folder === 'string' ? p.folder : typeof p.path === 'string' ? p.path : page.folder;
    parts.push({
      name,
      job: p.responsibility.trim(),
      area: typeof p.area === 'string' && p.area.trim() ? p.area.trim() : null,
      uses: [...new Set(Array.isArray(p.uses) ? strings(p.uses) : page.uses)].sort(),
      usedBy: [...new Set(Array.isArray(p.used_by) ? strings(p.used_by) : page.usedBy)].sort(),
      outside: [...new Set(Array.isArray(p.outside_services) ? strings(p.outside_services) : page.outside)].sort(),
      // a folder relative to the repo's top, and never outside it
      folder: folder && !path.isAbsolute(folder) && !folder.split(/[\\/]/).includes('..') ? toPosix(path.posix.join(base, folder.replace(/\/+$/, ''))) : null,
    });
  }
  if (!parts.length) return { source: rel, problem: 'has no parts with a name and a responsibility' };
  const outside = [...new Set([...strings(index.outside_services), ...parts.flatMap((p) => p.outside)])].sort();
  return { source: rel, base, name: typeof index.name === 'string' ? index.name : null, parts, outside };
}

/**
 * The declared parts under a codebase root: { indexes: [...], problems: [...] }, where each index is
 * { source, base, name, parts, outside }. `repos` are the scan's repos ({ path }), relative to root.
 */
export function readDeclared(root, repos = []) {
  const bases = [...new Set(['.', ...repos.map((r) => r.path)])];
  const indexes = [], problems = [];
  for (const base of bases) {
    const rel = indexPath(root, base);
    if (!rel || indexes.some((i) => i.source === rel)) continue;
    const r = readIndex(root, base, rel);
    (r.problem ? problems : indexes).push(r);
  }
  return { indexes, problems };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9_.-]+/g, '-').replace(/^-+|-+$/g, '') || 'part';

/**
 * A starting architecture.json from declared parts: one node per part (its name as the label, its job as
 * the summary, its folder as its paths), grouped under one node per area, an external node per outside
 * service, and an edge for every declared use. Tagged "declared" so they can be told apart on the map.
 */
export function seedArchitecture(declared, rootName) {
  const many = declared.indexes.length > 1;
  const nodes = [], edges = [];
  const external = new Map();
  for (const ix of declared.indexes) {
    const prefix = many ? `${slug(ix.base === '.' ? ix.name || rootName : ix.base)}.` : '';
    const top = many ? `${prefix.slice(0, -1)}` : null;
    if (top) nodes.push({ id: top, label: ix.name || ix.base, kind: 'service', summary: `The parts ${ix.name || ix.base} declares in ${ix.source}.`, tags: ['declared'] });
    const areas = [...new Set(ix.parts.map((p) => p.area).filter(Boolean))].sort();
    const grouped = areas.length > 1;
    const idOf = new Map();
    for (const area of grouped ? areas : []) {
      const names = ix.parts.filter((p) => p.area === area).map((p) => p.name);
      nodes.push({ id: `${prefix}${slug(area)}`, label: area, kind: 'feature', ...(top ? { parent: top } : {}), summary: `The ${area} area: ${names.join(', ')}.`, tags: ['declared'] });
    }
    for (const p of ix.parts) {
      const parent = grouped && p.area ? `${prefix}${slug(p.area)}` : top;
      const id = parent ? `${parent}.${slug(p.name)}` : `${prefix}${slug(p.name)}`;
      idOf.set(p.name, id);
      nodes.push({ id, label: p.name, kind: 'feature', ...(parent ? { parent } : {}), summary: p.job, ...(p.folder ? { paths: [p.folder] } : {}), tags: ['declared'] });
    }
    for (const p of ix.parts) {
      for (const u of p.uses) if (idOf.has(u)) edges.push({ from: idOf.get(p.name), to: idOf.get(u), kind: 'import', label: 'uses (declared)' });
      for (const s of p.outside) {
        if (!external.has(s)) external.set(s, `ext.${slug(s)}`);
        edges.push({ from: idOf.get(p.name), to: external.get(s), kind: 'call', label: 'uses (declared)' });
      }
    }
    for (const s of ix.outside) if (!external.has(s)) external.set(s, `ext.${slug(s)}`);
  }
  for (const [name, id] of [...external.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    nodes.push({ id, label: name, kind: 'external', summary: `An outside service the declared parts use (${name}).`, tags: ['declared'] });
  }
  const name = declared.indexes.length === 1 && declared.indexes[0].name ? declared.indexes[0].name : rootName;
  return { $schema: 'floorplan/architecture@1', project: { name }, nodes, edges };
}

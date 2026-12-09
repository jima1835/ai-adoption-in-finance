// Is the committed homepage and sitemap what a fresh build produces?
//
// GitHub Pages serves the committed docs/. CI rebuilds into docs/ and compares:
// the institution pages, the 404 page and docs/data/ byte for byte (git status,
// in the workflow), and here the two files a rebuild always touches. A rebuild
// legitimately changes only the build stamp, so that is all this ignores:
//   - the script's file name (the bundle bakes in the build date and commit),
//   - "site built <date>" and the Dataset's dateModified on the homepage,
//   - the dashboard's own <lastmod> in the sitemap.
// Anything else that differs means docs/ was not rebuilt after a change.
//
//   node tools/check_docs_fresh.mjs          committed docs/ against docs/ on disk
//   node tools/check_docs_fresh.mjs <dir>    committed docs/ against a build in <dir>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const normalise = {
  'index.html': (s) =>
    s
      .replace(/\/assets\/index-[\w-]+\.js/g, '/assets/index.js')
      .replace(/\(site built [^)]*\)/g, '(site built)')
      .replace(/"dateModified": "[^"]*"/g, '"dateModified": ""'),
  'sitemap.xml': (s) =>
    s.replace(
      /(<loc>https:\/\/ai-adoption-in-finance\.org\/<\/loc><lastmod>)[^<]*/,
      '$1',
    ),
}

// The first line that differs, so the failure says what went stale.
export function firstDifference(a, b) {
  const x = a.split('\n')
  const y = b.split('\n')
  const i = x.findIndex((line, n) => line !== y[n])
  const n = i === -1 ? Math.min(x.length, y.length) : i
  return { line: n + 1, committed: x[n] ?? '', fresh: y[n] ?? '' }
}

export function staleFiles(committed, fresh) {
  return Object.keys(normalise)
    .filter((f) => normalise[f](committed[f]) !== normalise[f](fresh[f]))
    .map((f) => ({
      file: f,
      ...firstDifference(normalise[f](committed[f]), normalise[f](fresh[f])),
    }))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'docs'
  const files = Object.keys(normalise)
  const committed = Object.fromEntries(
    files.map((f) => [
      f,
      execFileSync('git', ['show', `HEAD:docs/${f}`], {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    ]),
  )
  const fresh = Object.fromEntries(
    files.map((f) => [f, readFileSync(join(dir, f), 'utf8')]),
  )
  const stale = staleFiles(committed, fresh)
  for (const s of stale) {
    const clip = (t) => (t.length > 200 ? `${t.slice(0, 200)}…` : t)
    console.error(
      `docs/${s.file} is stale at line ${s.line}:\n  committed: ${clip(s.committed)}\n  fresh:     ${clip(s.fresh)}`,
    )
  }
  if (stale.length) {
    console.error('Run npm run build and commit docs/.')
    process.exit(1)
  }
  console.log('docs/index.html and docs/sitemap.xml match a fresh build.')
}

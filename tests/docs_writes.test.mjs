// Two guards on the deployed directory.
//
// 1. Only a production build may write docs/. Vite fires `closeBundle` when a
//    DEV server closes too, and the plugins used to write the data copy, the
//    institution pages, the 404 page and the sitemap from that hook, beside a
//    homepage and bundle that a dev server never rewrites. page_parity and
//    timeline open and close such a server, so the test suite itself did it.
// 2. tools/check_docs_fresh.mjs ignores the build stamp and nothing else.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

import { normalise, staleFiles } from '../tools/check_docs_fresh.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

function snapshot(dir) {
  const out = {}
  for (const d of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!d.isFile()) continue
    const p = join(d.parentPath, d.name)
    const s = statSync(p)
    out[p] = `${s.size}:${s.mtimeMs}`
  }
  return out
}

test('opening and closing a dev server writes nothing under docs/', async () => {
  const docs = join(root, 'docs')
  const before = snapshot(docs)
  const { createServer } = await import('vite')
  const server = await createServer({
    root,
    logLevel: 'silent',
    server: {
      middlewareMode: true,
      watch: null,
      hmr: { server: createHttpServer() },
    },
    appType: 'custom',
  })
  await server.close()
  assert.deepEqual(snapshot(docs), before)
})

const home = (js, built, extra = '') =>
  `<script type="module" crossorigin src="/assets/index-${js}.js"></script>
<link rel="stylesheet" crossorigin href="/assets/index-C4FZa8qC.css">
  "dateModified": "${built}",
<p>At release 1.4.0 (site built ${built}): 111 institutions${extra}</p>`
const sitemap = (built, reviewed = '2026-11-23') =>
  `<urlset>
  <url><loc>https://ai-adoption-in-finance.org/</loc><lastmod>${built}</lastmod></url>
  <url><loc>https://ai-adoption-in-finance.org/institutions/</loc><lastmod>${reviewed}</lastmod></url>
</urlset>`

test('a rebuild that changes only the build stamp is not stale', () => {
  const committed = {
    'index.html': home('BqEBo39G', '5 December 2026'),
    'sitemap.xml': sitemap('2026-12-05'),
  }
  const fresh = {
    'index.html': home('Zx_9-abc', '9 December 2026'),
    'sitemap.xml': sitemap('2026-12-09'),
  }
  assert.deepEqual(staleFiles(committed, fresh), [])
})

test('a changed count, stylesheet or review date is stale, and the line is named', () => {
  const committed = {
    'index.html': home('BqEBo39G', '5 December 2026'),
    'sitemap.xml': sitemap('2026-12-05'),
  }
  const counts = staleFiles(committed, {
    ...committed,
    'index.html': home('BqEBo39G', '5 December 2026', ', 20 exploring'),
  })
  assert.equal(counts.length, 1)
  assert.equal(counts[0].file, 'index.html')
  assert.equal(counts[0].line, 4)

  const css = staleFiles(committed, {
    ...committed,
    'index.html': committed['index.html'].replace('C4FZa8qC', 'D5GAb9rD'),
  })
  assert.equal(css[0]?.line, 2)

  const reviewed = staleFiles(committed, {
    ...committed,
    'sitemap.xml': sitemap('2026-12-05', '2026-12-08'),
  })
  assert.equal(reviewed[0]?.file, 'sitemap.xml')
  assert.equal(reviewed[0]?.line, 3)
})

test('the normaliser leaves the stylesheet name and every other date alone', () => {
  const h = normalise['index.html'](home('BqEBo39G', '5 December 2026'))
  assert.ok(h.includes('/assets/index-C4FZa8qC.css'))
  assert.ok(h.includes('/assets/index.js'))
  assert.ok(!h.includes('5 December 2026'))
  const s = normalise['sitemap.xml'](sitemap('2026-12-05'))
  assert.ok(s.includes('<lastmod>2026-11-23</lastmod>'))
  assert.ok(!s.includes('2026-12-05'))
})

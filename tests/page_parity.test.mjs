// The static institution page and the dashboard's drill-down are one record
// shown twice: same ground truth (institutions.json and the reviewed
// presentation files), same sections, same markup classes, same text.
// This renders the REAL drill-down (src/components/DrillDown.jsx, through Vite
// SSR, its data loaded by the dashboard's own loaders) next to the page
// (vite.institutions.js) for every row, and compares them section by section.
// No build needed.
//   node --test tests/page_parity.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { fileURLToPath } from 'node:url'

import { institutionPage, loadPresentation } from '../vite.institutions.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const rows = JSON.parse(
  await readFile(new URL('../data/institutions.json', import.meta.url), 'utf8'),
)

// The element(s) whose class list holds `cls`, as raw HTML, in document order.
// Walks matching open/close tags of the same name, so nesting is respected.
function elements(html, cls) {
  const out = []
  const open = /<([a-z][a-z0-9]*)\b[^>]*\bclass="([^"]*)"[^>]*>/g
  for (let m; (m = open.exec(html));) {
    if (!m[2].split(/\s+/).includes(cls)) continue
    const tag = m[1]
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g')
    re.lastIndex = m.index + m[0].length
    let depth = 1
    let end = html.length
    for (let t; depth && (t = re.exec(html));) {
      depth += t[1] ? -1 : 1
      if (!depth) end = t.index + t[0].length
    }
    out.push(html.slice(m.index, end))
    open.lastIndex = end
  }
  return out
}

const text = (h) =>
  String(h ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    // A tag boundary counts as a space on both sides: line breaks between list
    // items in the page's source are formatting, not content.
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
const texts = (html, cls) => elements(html, cls).map(text)
// The markup skeleton of a section: every class attribute, in order.
const classes = (h) =>
  [...String(h).matchAll(/class="([^"]*)"/g)].map((m) => m[1])
const openTags = (h, cls) =>
  [...String(h).matchAll(new RegExp(`<[a-z]+ class="${cls}"[^>]*>`, 'g'))].map(
    (m) => m[0].replace(/^<[a-z]+ /, ''),
  )

test('every institution page matches its dashboard drill-down, section by section', async () => {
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
  const previousFetch = globalThis.fetch
  try {
    // The dashboard's loaders fetch data/*.json; serve them from the repo.
    globalThis.fetch = async (url) => {
      const file = String(url).split('/data/')[1]
      const body = await readFile(
        new URL(`../data/${file}`, import.meta.url),
        'utf8',
      )
      return { ok: true, json: async () => JSON.parse(body) }
    }
    const data = await server.ssrLoadModule('/src/data.js')
    await Promise.all([
      data.loadTranslations(),
      data.loadSummaries(),
      data.loadTimelineSummaries(),
      data.loadJobPostings(),
      data.loadHomepages(),
      data.loadDescriptions(),
      data.loadHighlights(),
      data.loadPublishers(),
    ])
    const { default: DrillDown } = await server.ssrLoadModule(
      '/src/components/DrillDown.jsx',
    )
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const p = loadPresentation(root)

    let events = 0
    for (const row of rows) {
      const pop = renderToStaticMarkup(
        createElement(DrillDown, { inst: row, onClose() {} }),
      )
      const pg = institutionPage(row, p).html
      const n = row.name

      // Head: stage badge, the reviewed intro, the tag line. The tag lines
      // differ only in their links: the drill-down links to the page, the page
      // links to the dashboard and to the official website.
      assert.deepEqual(texts(pg, 'badge'), texts(pop, 'badge'), `${n}: badge`)
      assert.deepEqual(
        texts(pg, 'modal-intro'),
        texts(pop, 'modal-intro'),
        `${n}: intro`,
      )
      const tagLine = (h) =>
        text(elements(h, 'modal-tags')[0]?.replace(/<a [\s\S]*?<\/a>/g, ''))
          .replace(/(\s*·)+$/, '')
          .replace(/·(\s*·)+/g, '·')
      assert.equal(tagLine(pg), tagLine(pop), `${n}: tag line`)

      // Use cases, timeline, job postings and why-this-stage: identical text
      // and identical markup skeleton.
      for (const cls of ['use-cases', 'timeline', 'job-list', 'why-bullets']) {
        const a = elements(pg, cls)
        const b = elements(pop, cls)
        assert.deepEqual(a.map(text), b.map(text), `${n}: ${cls} text`)
        assert.deepEqual(
          a.map(classes),
          b.map(classes),
          `${n}: ${cls} structure`,
        )
      }
      assert.deepEqual(
        openTags(pg, 'tl-item'),
        openTags(pop, 'tl-item'),
        `${n}: latest / highlight / digest markers`,
      )
      for (const cls of ['modal-rationale', 'why-limit', 'key-jumps'])
        assert.deepEqual(texts(pg, cls), texts(pop, cls), `${n}: ${cls}`)
      // The one allowed difference: the row's footnote (its scope calls). The
      // dashboard does not show it (maintainer's ruling, 13 Dec 2026: readers
      // were overloaded); the static page keeps it, folded, so the scope calls
      // stay public and checkable. Nothing else may differ.
      assert.deepEqual(texts(pop, 'modal-footnote'), [], `${n}: footnote shown`)
      assert.equal(
        texts(pg, 'modal-footnote').filter(Boolean).length,
        row.footnote?.trim() ? 1 : 0,
        `${n}: page footnote`,
      )
      // The section headings, in order (the counts sit inside them).
      assert.deepEqual(
        texts(pg, 'modal-label'),
        texts(pop, 'modal-label'),
        `${n}: sections`,
      )
      events += elements(pop, 'tl-item').length
    }
    assert.ok(events > 0)
  } finally {
    globalThis.fetch = previousFetch
    await server.close()
  }
})

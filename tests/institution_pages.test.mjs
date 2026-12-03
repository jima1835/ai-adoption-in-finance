// Acceptance tests for the per-institution pages (v1.4.0). They read the BUILT
// site, so run `npm run build` first: node --test tests/institution_pages.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { institutionSlug } from '../src/slug.js'
import {
  closestInstitutions,
  institutionPage,
  loadPresentation,
} from '../vite.institutions.js'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const json = (p) => JSON.parse(read(p))
const rows = json('data/institutions.json')
const descriptions = json('data/descriptions.json').descriptions
const summaries = json('data/summaries.json').summaries
const excluded = json('data/excluded.json')
const notClassified = json('data/not_classified.json')
const SITE = 'https://ai-adoption-in-finance.org'
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const pageOf = (name) =>
  read(`docs/institutions/${institutionSlug(name)}/index.html`)
const bodyOf = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .split('<body>')[1]
const visible = (html) =>
  bodyOf(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
const words = (s) =>
  String(s ?? '')
    .split(/\s+/)
    .filter(Boolean).length
// U+30FB (katakana middle dot) is punctuation, as segmentCjk() treats it.
const CJK = /[぀-ヺー-ヿ㐀-䶿一-鿿가-힯]/

test('A. one page per classified row plus the index, and no others', () => {
  const dirs = readdirSync(new URL('../docs/institutions/', import.meta.url), {
    withFileTypes: true,
  })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
  assert.equal(dirs.length, rows.length)
  assert.ok(
    existsSync(new URL('../docs/institutions/index.html', import.meta.url)),
  )
  const pageNames = new Set(rows.map((r) => institutionSlug(r.name)))
  const others = [
    ...(Array.isArray(excluded) ? excluded : (excluded.excluded ?? [])),
    ...notClassified,
  ].map((e) => institutionSlug(e.name ?? e))
  for (const slug of others) {
    if (pageNames.has(slug)) continue // a classified row may share a name
    assert.ok(!dirs.includes(slug), `${slug} has a page but is not classified`)
  }
})

test('B. title, heading, canonical and description carry "<name> AI adoption"', () => {
  for (const r of rows) {
    const h = pageOf(r.name)
    const url = `${SITE}/institutions/${institutionSlug(r.name)}/`
    assert.equal((h.match(/<h1[\s>]/g) ?? []).length, 1, r.name)
    const h1 = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '')
    assert.equal(h1, `${esc(r.name)} AI adoption`, `${r.name} h1`)
    assert.ok(
      h.includes(`<title>${esc(r.name)} AI adoption:`),
      `${r.name} title`,
    )
    assert.ok(h.includes(`<link rel="canonical" href="${url}" />`), r.name)
    const d = h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''
    assert.ok(d.startsWith(`${esc(r.name)} AI adoption:`), `${r.name} desc`)
    assert.ok(d.includes(esc(descriptions[r.name].text)), `${r.name} desc text`)
  }
})

test('C. every event has its source link; no nofollow', () => {
  let total = 0
  for (const r of rows) {
    const h = bodyOf(pageOf(r.name))
    const links = [...h.matchAll(/<a class="tl-source" href="([^"]+)"/g)]
    assert.equal(links.length, r.events.length, r.name)
    for (const [, href] of links) assert.match(href, /^https?:\/\//)
    assert.ok(!/nofollow/.test(h), `${r.name} has nofollow`)
    total += links.length
  }
  assert.equal(
    total,
    rows.reduce((n, r) => n + r.events.length, 0),
  )
})

test('D. auto fields written by monitor.py never change a page', () => {
  // Differential: render each row as published and again with sentinel values
  // in the three auto fields; the HTML must be byte-identical.
  const p = loadPresentation(fileURLToPath(new URL('..', import.meta.url)))
  for (const r of rows) {
    const real = institutionPage(r, p).html
    const fake = institutionPage(
      {
        ...r,
        latest_signal: 'SENTINEL-SIGNAL',
        latest_date: '1999-01-01',
        source_url: 'https://sentinel.invalid/',
      },
      p,
    ).html
    assert.equal(fake, real, `${r.name}: an auto field reaches the page`)
  }
})

test('E. every CJK character sits inside an element with a lang', () => {
  for (const r of rows) {
    const outside = bodyOf(pageOf(r.name)).replace(
      /<span(?: class="orig")? lang="[a-z-]+"[^>]*>[^<]*<\/span>/g,
      '',
    )
    const stray = outside.replace(/<[^>]+>/g, '').match(CJK)
    assert.ok(
      !stray,
      `${r.name}: CJK outside a lang element near "${stray?.[0]}"`,
    )
  }
})

test('F. JSON-LD parses and says nothing the page does not show', () => {
  for (const r of rows) {
    const h = pageOf(r.name)
    const blocks = [
      ...h.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
      ),
    ]
    assert.equal(blocks.length, 1, r.name)
    const ld = JSON.parse(blocks[0][1])
    assert.equal(ld['@type'], 'WebPage')
    assert.equal(ld.about.name, r.name)
    const text = visible(h)
    for (const a of ld.about.alternateName ?? [])
      assert.ok(text.includes(a), `${r.name}: alternateName ${a} not visible`)
    assert.ok(text.includes(ld.dateModified), `${r.name}: dateModified`)
    for (const bad of ['Review', 'AggregateRating', 'FAQPage', 'Rating'])
      assert.ok(!blocks[0][1].includes(`"${bad}"`), `${r.name}: ${bad}`)
  }
})

test('G. slugs match the published fixture', () => {
  const pinned = json('tests/fixtures/institution_slugs.json')
  const unpinned = rows.filter((r) => !(r.name in pinned)).map((r) => r.name)
  assert.deepEqual(unpinned, [], 'new rows: pin their slugs in the fixture')
  for (const [name, slug] of Object.entries(pinned)) {
    const row = rows.find((r) => r.name === name)
    assert.ok(
      row,
      `pinned row "${name}" is gone: add a redirect page at /institutions/${slug}/`,
    )
    assert.equal(institutionSlug(name), slug, name)
  }
  const slugs = rows.map((r) => institutionSlug(r.name))
  assert.equal(new Set(slugs).size, slugs.length, 'slug collision')
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/)
})

test('H. the built page carries its reviewed text, which outweighs the template', () => {
  const thin = []
  for (const r of rows) {
    const n =
      words(descriptions[r.name]?.text) +
      words((summaries[r.name] ?? []).join(' ')) +
      words(r.rationale) +
      words(r.footnote) +
      words(r.events.map((e) => e.event).join(' '))
    const main = pageOf(r.name).match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
    const shown = words(visible(`<body>${main}`))
    // Translations only add words, so a page showing fewer words than its
    // reviewed fields hold has dropped one of them.
    assert.ok(shown >= n, `${r.name}: page shows ${shown} words, data has ${n}`)
    assert.ok(n >= 170, `${r.name}: ${n} reviewed words, under the template`)
    if (n < 340) thin.push(`${r.name} (${n})`)
  }
  if (thin.length)
    console.log(`# thin pages, queue for review: ${thin.join(', ')}`)
})

test('index page links every row; sitemap lists every page', () => {
  const index = read('docs/institutions/index.html')
  const sitemap = read('docs/sitemap.xml')
  for (const r of rows) {
    const path = `/institutions/${institutionSlug(r.name)}/`
    assert.ok(index.includes(`href="${path}"`), `index misses ${r.name}`)
    assert.ok(
      sitemap.includes(`<loc>${SITE}${path}</loc>`),
      `sitemap misses ${r.name}`,
    )
  }
  assert.equal((sitemap.match(/<loc>/g) ?? []).length, rows.length + 2)
  for (const [, d] of sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g))
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/)
})

test('404 page: noindex, no canonical or JSON-LD, not in the sitemap, safe script', () => {
  const h = read('docs/404.html')
  assert.ok(h.includes('<meta name="robots" content="noindex" />'))
  assert.ok(!h.includes('rel="canonical"'))
  assert.ok(!h.includes('application/ld+json'))
  assert.ok(!h.includes('og:url'))
  assert.ok(!read('docs/sitemap.xml').includes('404'))
  for (const href of ['/', '/institutions/', '/data/institutions.json'])
    assert.ok(h.includes(`href="${href}"`), `404 links ${href}`)
  // The requested address must never reach the page as markup.
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(h))
  assert.equal((h.match(/<h1[\s>]/g) ?? []).length, 1)
})

test('404 suggestions: typos find the institution, noise finds nothing', () => {
  const entries = rows.map((r) => [institutionSlug(r.name), r.name])
  const top = (q) => closestInstitutions(q, entries)[0]?.name
  assert.equal(top('calstr'), 'CalSTRS')
  assert.equal(top('daiwa'), 'Daiwa Asset Management')
  assert.equal(top('norges-bank'), 'NBIM (Norges Bank Investment Management)')
  assert.deepEqual(closestInstitutions('zzzzqqq', entries), [])
  assert.deepEqual(closestInstitutions('', entries), [])
  assert.ok(closestInstitutions('calstrs', entries).length <= 3)
})

test('two-way link: each page links to its own dashboard detail view, and back', () => {
  for (const r of rows) {
    const slug = institutionSlug(r.name)
    const html = bodyOf(pageOf(r.name))
    const dash = [...html.matchAll(/href="(\/#\/institutions\/[^"]*)"/g)].map(
      (m) => m[1],
    )
    assert.deepEqual(dash, [`/#/institutions/${slug}/`], r.name)
  }
  // The other direction: the dashboard's detail view links to the page.
  assert.match(
    read('src/components/DrillDown.jsx'),
    /href=\{institutionPath\(inst\.name\)\}/,
  )
})

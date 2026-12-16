// Additions to tests/institution_pages.test.mjs (v1.4.0) that kill the mutants
// the acceptance suite let survive (see the release-readiness report). They read
// the BUILT site, like the acceptance suite: run `npm run build` first.
//   node --test tests/institution_pages_extra.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

import { dateSortKey, jobPostingIn } from '../src/data.js'
import { institutionSlug } from '../src/slug.js'
import {
  esc,
  institutionIndex,
  institutionPage,
  loadPresentation,
  nameHtml,
  notFoundPage,
} from '../vite.institutions.js'
import { withSecurityMeta } from '../vite.seo.js'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const json = (p) => JSON.parse(read(p))
const rows = json('data/institutions.json')
// fileURLToPath, not URL.pathname: pathname keeps %20 for a space in the path.
// The pages link the dashboard's stylesheet by its built (hashed) name.
const css = read('docs/index.html').match(
  /<link rel="stylesheet"[^>]*href="(\/assets\/[\w.-]+\.css)"/,
)[1]
const p = {
  ...loadPresentation(fileURLToPath(new URL('..', import.meta.url))),
  css,
}
const SITE = 'https://ai-adoption-in-finance.org'
const CONF = { high: 'high', med: 'medium', low: 'low' }
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const pageOf = (r) =>
  read(`docs/institutions/${institutionSlug(r.name)}/index.html`)
const mainOf = (h) => h.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
const enOf = (run) => {
  const hit = p.translations[run]
  return typeof hit === 'string' ? hit : hit?.en
}
const sitemap = read('docs/sitemap.xml')

test('freshness: every built page is byte-identical to what the current code renders', () => {
  // Guards against a stale docs/ (tests run without a rebuild) and any
  // build-step drift between vite.seo.js and the pure renderers. The build adds
  // the security <meta> lines (tests/csp.test.mjs checks the policy itself).
  const policy = read('docs/index.html').match(
    /http-equiv="Content-Security-Policy" content="([^"]*)"/,
  )[1]
  const secured = (html) => withSecurityMeta(html, policy)
  for (const r of rows)
    assert.equal(pageOf(r), secured(institutionPage(r, p).html), r.name)
  // The 404 script embeds closestInstitutions.toString(); at build time that is
  // esbuild's transform of vite.institutions.js (Vite bundles the config), so
  // only the markup outside <script> is compared byte for byte.
  const noScript = (h) => h.replace(/<script>[\s\S]*?<\/script>/, '<script/>')
  assert.equal(
    noScript(read('docs/404.html')),
    noScript(secured(notFoundPage(rows, css).html)),
  )
  const built = sitemap.match(
    /<loc>[^<]*\/institutions\/<\/loc><lastmod>([^<]+)/,
  )[1]
  assert.equal(
    read('docs/institutions/index.html'),
    secured(institutionIndex(rows, built, css).html),
  )
})

test('og:url equals the canonical on every row page and the index', () => {
  for (const h of [...rows.map(pageOf), read('docs/institutions/index.html')]) {
    const canon = h.match(/<link rel="canonical" href="([^"]+)"/)[1]
    assert.ok(
      h.includes(`<meta property="og:url" content="${canon}" />`),
      canon,
    )
  }
})

test('sitemap: each row page is dated by its review, not by the build', () => {
  for (const r of rows) {
    const loc = `${SITE}/institutions/${institutionSlug(r.name)}/`
    assert.ok(
      sitemap.includes(
        `<url><loc>${loc}</loc><lastmod>${r.as_of_reviewed}</lastmod></url>`,
      ),
      r.name,
    )
  }
})

test('no keyword stuffing: title and meta description are exactly the template', () => {
  for (const r of rows) {
    const h = pageOf(r)
    const base = `${r.name} AI adoption: ${cap(r.stage)} stage`
    const title = base.length <= 45 ? `${base} | AI Adoption in Finance` : base
    assert.ok(h.includes(`<title>${esc(title)}</title>`), `${r.name} title`)
    assert.ok(
      h.includes(`<meta property="og:title" content="${esc(title)}" />`),
    )
    const desc =
      `${r.name} AI adoption: ${r.stage} stage, ${CONF[r.confidence]} confidence. ${p.descriptions[r.name]?.text ?? ''}`.trim()
    assert.ok(
      h.includes(`<meta name="description" content="${esc(desc)}" />`),
      `${r.name} description`,
    )
  }
})

test('lede states the stage, humanised confidence and review date', () => {
  for (const r of rows) {
    const h = pageOf(r)
    assert.ok(
      h.includes(
        `at the <strong>${cap(r.stage)}</strong> stage of four, with ${CONF[r.confidence]} confidence`,
      ),
      r.name,
    )
    assert.ok(
      h.includes(`reviewed this classification on ${r.as_of_reviewed}.`),
      r.name,
    )
  }
})

test('every reviewed block renders: summary bullets, use cases, stage definition', () => {
  for (const r of rows) {
    const h = mainOf(pageOf(r))
    const bullets = p.summaries[r.name] ?? []
    // Every summary bullet renders: in the Findings list, or (the "stops short
    // of" bullet) as the boxed limit under it.
    const summary = h.match(/<ul class="why-bullets">\n([\s\S]*?)\n<\/ul>/)
    assert.equal(
      (summary ? (summary[1].match(/<li>/g) ?? []).length : 0) +
        (h.match(/<p class="why-limit">/g) ?? []).length,
      bullets.length,
      `${r.name} bullets`,
    )
    assert.equal(
      /<ul class="use-cases">/.test(h),
      Boolean(r.use_cases?.length),
      `${r.name} use cases`,
    )
    const def = p.stageDefs[r.stage]
    if (def)
      assert.ok(
        h.includes(
          `${cap(r.stage)}, as this classification defines it: ${esc(def)}</p>`,
        ),
        `${r.name} def`,
      )
  }
})

test('official-website link appears exactly when the homepage is verified', () => {
  for (const r of rows) {
    const hp = p.homepages[r.name]
    const ok =
      hp?.url &&
      !hp.uncertain &&
      (hp.derived_from || p.manuallyVerified.has(r.name))
    const h = pageOf(r)
    if (ok)
      assert.ok(
        h.includes(
          `<a class="firm-link" href="${esc(hp.url)}" target="_blank" rel="noreferrer">Official website<`,
        ),
        r.name,
      )
    else assert.ok(!h.includes('Official website'), r.name)
  }
})

test('every link on a row page is https or site-relative', () => {
  for (const r of rows) {
    const h = pageOf(r)
    for (const [, href] of h.matchAll(/href="([^"]*)"/g)) {
      // The Findings' key-event links jump within the page: allowed only
      // when the event they name is on it.
      const jump = href.match(/^#(tl-ev-\d+)$/)
      if (jump) assert.ok(h.includes(`id="${jump[1]}"`), `${r.name}: ${href}`)
      else assert.match(href, /^(https:\/\/|\/|#main$)/, `${r.name}: ${href}`)
    }
  }
})

test('events are listed newest first, with dates verbatim', () => {
  for (const r of rows) {
    const shown = [
      ...pageOf(r).matchAll(/<span class="tl-date">([^<]*)<\/span>/g),
    ].map((m) => m[1])
    const want = r.events
      .filter((e) => !jobPostingIn(p.jobPostings, r.name, e))
      .map((e) => e.date)
      .sort((a, b) => dateSortKey(b) - dateSortKey(a))
    assert.deepEqual(shown, want, r.name)
  }
})

test('translated originals are aria-hidden; untranslated runs are not', () => {
  for (const r of rows) {
    let h = mainOf(pageOf(r))
    // Names and native aliases are marked with lang but never translated.
    h = h
      .split(nameHtml(r.name))
      .join('')
      .replace(/<p class="modal-note aka">[\s\S]*?<\/p>/g, '')
      // Publisher labels are names, shown as the dashboard shows them.
      .replace(/<a class="tl-source"[\s\S]*?<\/a>/g, '')
    for (const [, hidden, inner] of h.matchAll(
      /<span(?: class="orig")? lang="[a-z-]+"( aria-hidden="true")?>([^<]*)<\/span>/g,
    )) {
      const run = inner
        .replace(/^\((.*)\)$/, '$1')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
      assert.equal(Boolean(hidden), Boolean(enOf(run)), `${r.name}: ${inner}`)
    }
  }
})

test('the nesting rule never doubles parentheses the source does not have', () => {
  for (const r of rows) {
    const src = [
      r.rationale,
      r.footnote,
      ...(r.use_cases ?? []),
      ...r.events.map((e) => e.event),
      ...(p.summaries[r.name] ?? []),
      p.descriptions[r.name]?.text,
    ].join(' ')
    const vis = mainOf(pageOf(r)).replace(/<[^>]+>/g, '')
    for (const pair of ['))', '）)'])
      if (!src.includes(pair))
        assert.ok(!vis.includes(pair), `${r.name}: ${pair}`)
  }
})

test('homepage static summary links every row to its page', () => {
  const home = read('docs/index.html')
  for (const r of rows)
    assert.ok(
      home.includes(`<a href="/institutions/${institutionSlug(r.name)}/">`),
      r.name,
    )
})

test('the BUILT 404 script (esbuild-transformed) runs and suggests pages', () => {
  const src = read('docs/404.html').match(/<script>([\s\S]*?)<\/script>/)[1]
  const items = []
  const box = {
    hidden: true,
    querySelector: () => ({ appendChild: (li) => items.push(li) }),
  }
  const document = {
    getElementById: () => box,
    createElement: () => ({
      kids: [],
      appendChild(c) {
        this.kids.push(c)
      },
    }),
  }
  vm.runInNewContext(src, {
    location: { pathname: '/institutions/calstr/' },
    document,
  })
  assert.equal(box.hidden, false)
  assert.equal(items[0].kids[0].href, '/institutions/calstrs/')
  assert.equal(items[0].kids[0].textContent, 'CalSTRS')
})

// Unit tests for closestInstitutions() and the 404 page's inline script
// (v1.4.0). The script is executed in a node:vm sandbox with a minimal fake DOM,
// so the shipped code path (decodeURIComponent → closestInstitutions → DOM) is
// exercised without a browser. No build needed.
//   node --test tests/not_found_unit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

import { institutionSlug } from '../src/slug.js'
import { closestInstitutions, notFoundPage } from '../vite.institutions.js'

const rows = JSON.parse(
  readFileSync(new URL('../data/institutions.json', import.meta.url), 'utf8'),
)
const E = rows.map((r) => [institutionSlug(r.name), r.name])
const slugs = (q, e = E, n) => closestInstitutions(q, e, n).map((h) => h.slug)

test('closest: empty, whitespace, punctuation, emoji and CJK find nothing', () => {
  for (const q of ['', ' ', '-', '🚀', '幻方量化', 'zzzzqqq'])
    assert.deepEqual(closestInstitutions(q, E), [], JSON.stringify(q))
})

test('closest: empty entry list and limit 0', () => {
  assert.deepEqual(closestInstitutions('calstrs', []), [])
  assert.deepEqual(closestInstitutions('calstrs', E, 0), [])
})

test('closest: case-insensitive; exact slug scores 1', () => {
  const [hit] = closestInstitutions('CALSTRS', E)
  assert.equal(hit.slug, 'calstrs')
  assert.equal(hit.score, 1)
})

test('closest: at most `limit`, sorted by score desc', () => {
  const hits = closestInstitutions('calpers', E)
  assert.ok(hits.length <= 3)
  for (let i = 1; i < hits.length; i++)
    assert.ok(hits[i - 1].score >= hits[i].score)
  assert.equal(closestInstitutions('pension', E, 10).length <= 10, true)
})

test('closest: ties are broken by slug, deterministically', () => {
  const entries = [
    ['ab-z', 'Z'],
    ['ab-a', 'A'],
    ['ab-m', 'M'],
  ]
  assert.deepEqual(slugs('ab-', entries), ['ab-a', 'ab-m', 'ab-z'])
  assert.deepEqual(slugs('ab-', entries.slice().reverse()), [
    'ab-a',
    'ab-m',
    'ab-z',
  ])
})

test('closest: threshold 0.3 is inclusive, below it nothing', () => {
  // " ab " vs " abcdefghij ": 2 shared bigrams of 3 + 11 → 2·2/14 ≈ 0.286
  assert.deepEqual(closestInstitutions('ab', [['abcdefghij', 'x']]), [])
  // " abc " vs " abcdefghij ": 3 of 4 + 11 → 0.4
  assert.equal(closestInstitutions('abc', [['abcdefghij', 'x']])[0].score, 0.4)
})

test('closest: percent-encoded or path-like noise still finds the row', () => {
  assert.equal(slugs('blackrock/extra')[0], 'blackrock')
})

test('closest: very long input stays fast and finds nothing', () => {
  const t = performance.now()
  assert.deepEqual(closestInstitutions('x'.repeat(200_000), E), [])
  assert.ok(performance.now() - t < 2000)
})

test('closest: typed text is slugified first, so a native spelling finds its row', () => {
  assert.equal(
    slugs(institutionSlug('Tillægspension'))[0],
    'atp-arbejdsmarkedets-tillaegspension',
  )
  assert.equal(
    slugs('Tillægspension')[0],
    'atp-arbejdsmarkedets-tillaegspension',
  )
})

// ---- the shipped 404 script ------------------------------------------------
const html = notFoundPage(rows).html
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
function at(pathname, src = script) {
  const items = []
  const box = {
    hidden: true,
    querySelector: () => ({ appendChild: (li) => items.push(li) }),
  }
  const document = {
    getElementById: (id) => (id === 'suggest' ? box : null),
    createElement: (tag) => ({
      tag,
      kids: [],
      appendChild(c) {
        this.kids.push(c)
      },
    }),
  }
  vm.runInNewContext(src, { location: { pathname }, document })
  return {
    hidden: box.hidden,
    hits: items.map((li) => [li.kids[0].href, li.kids[0].textContent]),
  }
}

test('404 script: a typo suggests the right page, as text, with a relative href', () => {
  const r = at('/institutions/calstr/')
  assert.equal(r.hidden, false)
  assert.deepEqual(r.hits[0], ['/institutions/calstrs/', 'CalSTRS'])
  assert.ok(r.hits.length <= 3)
})

test('404 script: percent-encoded address is decoded', () => {
  assert.equal(
    at('/institutions/Black%20Rock/').hits[0][0],
    '/institutions/blackrock/',
  )
})

test('404 script: noise and non-institution paths leave the box hidden', () => {
  for (const p of [
    '/nope',
    '/institutions/',
    '/institutions/%3Cscript%3E/',
    '/',
  ])
    assert.equal(at(p).hidden, true, p)
})

test('404 script: a malformed percent sequence does not throw', () => {
  assert.doesNotThrow(() => at('/institutions/%E0%A4%A/'))
})

test('404 page: names that could close the script are escaped in the embedded data', () => {
  const evil = notFoundPage([
    { name: '</script><script>alert(1)</script>' },
    { name: 'Line Sep ' },
    { name: `O'Brien "Fund"` },
  ]).html
  assert.equal((evil.match(/<script>/g) ?? []).length, 1)
  assert.equal((evil.match(/<\/script>/g) ?? []).length, 1)
  const src = evil.match(/<script>([\s\S]*?)<\/script>/)[1]
  assert.doesNotThrow(() => new vm.Script(src))
  assert.ok(!src.includes('</script'))
})

test('404 page: noindex, no canonical/og:url/JSON-LD, safe DOM APIs only', () => {
  assert.ok(html.includes('<meta name="robots" content="noindex" />'))
  assert.ok(!html.includes('rel="canonical"'))
  assert.ok(!html.includes('og:url'))
  assert.ok(!html.includes('application/ld+json'))
  assert.ok(
    !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(html),
  )
})

test('404 page: embedded entries are every row, sorted by slug', () => {
  const data = JSON.parse(
    script.match(/closestInstitutions\(typed, (\[[\s\S]*?\])\)\n/)[1],
  )
  assert.equal(data.length, rows.length)
  const s = data.map((d) => d[0])
  assert.deepEqual(
    s,
    s.slice().sort((a, b) => a.localeCompare(b)),
  )
})

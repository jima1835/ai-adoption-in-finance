// The built 404 page's suggestion script, run as shipped (docs/404.html) in a stub
// DOM: realistic typos must suggest the intended institution, junk must suggest
// nothing, and no requested address may make the script throw.
// Run after `npm run build`:  node --test tests/site_404.test.mjs
// No dependencies (node:test, node:vm).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const html = readFileSync(new URL('../docs/404.html', import.meta.url), 'utf8')
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1])
  .join('\n')

// Runs the page script for `pathname`; returns [names suggested, box shown].
function suggest(pathname) {
  const items = []
  const box = {
    hidden: true,
    querySelector: () => ({ appendChild: (li) => items.push(li.child) }),
  }
  const document = {
    getElementById: (id) => (id === 'suggest' ? box : null),
    createElement: (tag) =>
      tag === 'li'
        ? {
            appendChild(a) {
              this.child = a
            },
          }
        : { href: '', textContent: '' },
  }
  vm.runInNewContext(script, {
    location: { pathname },
    document,
    decodeURIComponent,
  })
  return [
    items.map((a) => a.textContent),
    !box.hidden,
    items.map((a) => a.href),
  ]
}

const TYPOS = {
  calstr: 'CalSTRS',
  calper: 'CalPERS',
  blackrok: 'BlackRock',
  vangaurd: 'Vanguard',
  bridgewater: 'Bridgewater Associates',
  'two-sigma-investments': 'Two Sigma',
  'temasek-holdings': 'Temasek',
  'ontario-teachers': "Ontario Teachers' Pension Plan",
  'norges-bank': 'NBIM (Norges Bank Investment Management)',
  nbim: 'NBIM (Norges Bank Investment Management)',
  massprim:
    'MassPRIM (Massachusetts Pension Reserves Investment Management Board)',
  cdpq: 'CDPQ (Caisse de dépôt et placement du Québec)',
  adia: 'ADIA (Abu Dhabi Investment Authority)',
  hoopp: 'HOOPP (Healthcare of Ontario Pension Plan)',
  'gic-private-limited': 'GIC',
  'jpmorgan-asset-management': 'J.P. Morgan Asset Management',
  'legal-general': 'Legal & General',
  'high-flyer-quant': 'High-Flyer (幻方量化)',
  Calstrs: 'CalSTRS',
}

for (const [typo, want] of Object.entries(TYPOS)) {
  test(`404 suggests ${want} for /institutions/${typo}/`, () => {
    const [names, shown, hrefs] = suggest(`/institutions/${typo}/`)
    assert.ok(shown && names.includes(want), `got ${JSON.stringify(names)}`)
    for (const h of hrefs) assert.match(h, /^\/institutions\/[a-z0-9-]+\/$/)
  })
}

test('404 suggests nothing for junk or for paths outside /institutions/', () => {
  for (const p of [
    '/institutions/zzzzqqq/',
    '/institutions/xkcd-9999/',
    '/institutions/12345/',
    '/nope',
    '/about/',
  ])
    assert.deepEqual(suggest(p).slice(0, 2), [[], false], p)
})

test('404 script survives malformed percent-escapes and markup in the path', () => {
  for (const p of [
    '/institutions/%E0%A4%A/',
    '/institutions/%/',
    '/institutions/%3Cimg%20src%3Dx%3E/',
  ])
    assert.doesNotThrow(() => suggest(p), p)
})

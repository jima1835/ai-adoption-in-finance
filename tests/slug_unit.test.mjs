// Unit tests for src/slug.js (v1.4.0). Pure; no build needed.
//   node --test tests/slug_unit.test.mjs
// Tests marked `todo: 'BUG …'` deliberately expose a finding in the v1.4.0
// release-readiness report. node:test runs them and prints the failure but does
// not fail the suite; drop the `todo` once the fix lands.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  dashboardPath,
  institutionPath,
  institutionSlug,
  slugFromHash,
} from '../src/slug.js'
import { checkRows } from '../vite.institutions.js'

// A row that passes every build check, to vary one field at a time.
const okRow = {
  name: 'Ok Fund',
  stage: 'piloting',
  as_of_reviewed: '2026-01-01',
  events: [{ date: '2025', event: 'e', source_url: 'https://example.org/a' }],
}

const rows = JSON.parse(
  readFileSync(new URL('../data/institutions.json', import.meta.url), 'utf8'),
)
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

test('slug: accents are stripped by NFKD', () => {
  assert.equal(institutionSlug('Crédit Agricole'), 'credit-agricole')
  assert.equal(
    institutionSlug('CDPQ (Caisse de dépôt et placement du Québec)'),
    'cdpq-caisse-de-depot-et-placement-du-quebec',
  )
  assert.equal(institutionSlug('Työeläkeyhtiö Elo'), 'tyoelakeyhtio-elo')
  assert.equal(institutionSlug('Nikkō'), 'nikko')
})

test('slug: letters NFKD cannot split are spelled out, both cases', () => {
  const cases = {
    Tillægspension: 'tillaegspension',
    Ørsted: 'orsted',
    Straße: 'strasse',
    Œuvre: 'oeuvre',
    Łódź: 'lodz',
    Đorđe: 'dorde',
    Þór: 'thor',
    Æ: 'ae',
    ÆØÅ: 'aeoa',
  }
  for (const [name, slug] of Object.entries(cases))
    assert.equal(institutionSlug(name), slug, name)
})

test('slug: compatibility forms fold to ASCII', () => {
  assert.equal(institutionSlug('ﬁnance'), 'finance') // ligature
  assert.equal(institutionSlug('Ａｂｃ'), 'abc') // full-width
  assert.equal(institutionSlug('İstanbul'), 'istanbul')
})

test('slug: ampersand, apostrophes, punctuation', () => {
  assert.equal(institutionSlug('M&G'), 'm-and-g')
  assert.equal(institutionSlug('M & G'), 'm-and-g')
  assert.equal(institutionSlug('Legal & General'), 'legal-and-general')
  assert.equal(
    institutionSlug("Ontario Teachers' Pension Plan"),
    'ontario-teachers-pension-plan',
  )
  // A mid-word apostrophe splits the word (documented, not ideal).
  assert.equal(institutionSlug("Moody's"), 'moody-s')
  assert.equal(institutionSlug('Moody’s'), 'moody-s')
  assert.equal(institutionSlug('J.P. Morgan'), 'j-p-morgan')
  assert.equal(institutionSlug('T. Rowe Price'), 't-rowe-price')
})

test('slug: leading/trailing punctuation and whitespace are trimmed', () => {
  assert.equal(institutionSlug('  --Hello, World!--  '), 'hello-world')
  assert.equal(institutionSlug('"Quoted"'), 'quoted')
  assert.equal(institutionSlug('(Fund)'), 'fund')
  assert.equal(institutionSlug('🚀 Rocket Fund'), 'rocket-fund')
})

test('slug: names differing only by punctuation collide', () => {
  // The build writes both rows to one directory, the second overwriting the
  // first; only test G of institution_pages.test.mjs catches it, after build.
  assert.equal(institutionSlug('J.P. Morgan'), institutionSlug('J P Morgan'))
  assert.equal(institutionSlug('M&G'), institutionSlug('M and G'))
  assert.notEqual(institutionSlug('JP Morgan'), institutionSlug('J.P. Morgan'))
})

test('slug: names with no Latin letters or digits give an empty slug', () => {
  for (const name of [
    '幻方量化',
    '삼성자산운용',
    '🚀',
    'ΑΒΓ',
    'Москва',
    '',
    '---',
  ])
    assert.equal(institutionSlug(name), '', name)
})

test('slug: a name with no slug fails the build check (it would overwrite the index)', () => {
  for (const name of ['幻方量化', 'Москва', '🚀'])
    assert.throws(
      () => checkRows([{ ...okRow, name }]),
      /no Latin letters/,
      name,
    )
})

test('slug: no length cap (a filesystem limit is 255 bytes)', () => {
  assert.equal(institutionSlug('x'.repeat(300)).length, 300)
})

test('slug: an over-long or colliding slug fails the build check', () => {
  assert.throws(
    () => checkRows([{ ...okRow, name: 'x'.repeat(300) }]),
    /over 100/,
  )
  assert.throws(
    () =>
      checkRows([
        { ...okRow, name: 'J.P. Morgan' },
        { ...okRow, name: 'J P Morgan' },
      ]),
    /same slug/,
  )
})

test('slug: non-string input is stringified (null → "null")', () => {
  assert.equal(institutionSlug(null), 'null')
  assert.equal(institutionSlug(undefined), 'undefined')
  assert.equal(institutionSlug(42), '42')
})

test('slug: idempotent on its own output', () => {
  for (const r of rows) {
    const s = institutionSlug(r.name)
    assert.equal(institutionSlug(s), s, r.name)
  }
})

test('path: /institutions/<slug>/ with a trailing slash', () => {
  assert.equal(institutionPath('CalSTRS'), '/institutions/calstrs/')
  assert.equal(institutionPath('M&G'), '/institutions/m-and-g/')
})

test('real data: every slug is well formed, unique and under 100 chars', () => {
  const slugs = rows.map((r) => institutionSlug(r.name))
  for (const s of slugs) {
    assert.match(s, SLUG)
    assert.ok(s.length < 100, s)
  }
  assert.equal(new Set(slugs).size, slugs.length)
})

test('dashboard link: every row round-trips page → dashboard hash → slug', () => {
  for (const r of rows) {
    const dash = dashboardPath(r.name)
    assert.equal(dash, `/#${institutionPath(r.name)}`)
    assert.equal(
      slugFromHash(new URL(dash, 'https://x.test').hash),
      institutionSlug(r.name),
    )
  }
})

test('slugFromHash: accepts the dashboard forms, rejects everything else', () => {
  assert.equal(slugFromHash('#/institutions/calstrs/'), 'calstrs')
  assert.equal(slugFromHash('#/institutions/calstrs'), 'calstrs')
  assert.equal(slugFromHash('#institutions/calstrs/'), 'calstrs')
  for (const bad of [
    '',
    '#',
    '#/',
    '#/methodology',
    '#/institutions/',
    '#/institutions/CalSTRS/',
    '#/institutions/calstrs/extra/',
    '#/institutions/-calstrs/',
    '#/institutions/cal--strs/',
    '#/institutions/<script>/',
    '#/institutions/calstrs/?x=1',
    null,
    undefined,
  ]) {
    assert.equal(slugFromHash(bad), null, String(bad))
  }
})

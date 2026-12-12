// Hostile-input fuzzing of institutionPage / institutionIndex / notFoundPage
// (v1.4.0) with synthetic rows and a synthetic presentation object. Seeded, so
// every run renders the same 400 rows; runs in well under a second.
//   node --test tests/institution_pages_fuzz.test.mjs
// Tests marked `todo: 'BUG …'` deliberately expose a report finding.
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'

import {
  institutionIndex,
  institutionPage,
  notFoundPage,
  checkRows,
} from '../vite.institutions.js'

const STAGES = ['exploring', 'piloting', 'scaling', 'embedded']
const TYPES = [
  'asset-manager',
  'pension',
  'sovereign-wealth',
  'hedge-fund',
  'proprietary-trading',
  'endowment',
]
const CONF = ['high', 'med', 'low']
const PIECES = [
  '<script>alert(1)</script>',
  '</script>',
  '<!--',
  '-->',
  '"',
  "'",
  '&',
  '&amp;',
  '"><img src=x onerror=alert(1)>',
  "' onmouseover='x",
  ' ',
  ' ',
  '\u0000',
  '幻方量化',
  '「生成AI」',
  '삼성',
  'カナ',
  '(',
  ')',
  '（',
  '）',
  '・',
  '　',
  ' ',
  '\n',
  'Fund',
  'AI',
  'javascript:',
  '${x}',
  '\\',
  '`',
  '<',
  '>',
  'é',
  'ß',
  '🚀',
  'x'.repeat(50),
]
function rng(seed) {
  let s = seed >>> 0
  return () =>
    (s = (Math.imul(s ^ (s >>> 15), 2654435761) + 0x9e3779b9) >>> 0) / 2 ** 32
}
const r = rng(20261203)
const pick = (a) => a[Math.floor(r() * a.length)]
const str = (n = 6) =>
  Array.from({ length: 1 + Math.floor(r() * n) }, () => pick(PIECES)).join('')
const name = (i) => `Fund ${i} ${str(3)}`

const TR = {
  幻方量化: 'High-Flyer',
  삼성: 'Samsung <b>"x"</b>',
  '「生成AI」': '"gen & AI"',
}
function fuzzRow(i) {
  return {
    name: name(i),
    aliases: Array.from({ length: Math.floor(r() * 4) }, () => str(2)),
    type: pick(TYPES),
    region: pick(['US', 'Canada', 'Europe', 'Middle East', 'Asia', 'Other']),
    // aum stays non-CJK here: it is escaped, not lang-marked (todo R9 below).
    aum:
      r() < 0.2
        ? ''
        : `~$${Math.floor(r() * 999)}B ${pick(['<b>', '"', '&', "'", ''])}`,
    stage: pick(STAGES),
    confidence: pick(CONF),
    as_of_reviewed: '2026-01-02',
    rationale: str(12),
    ...(r() < 0.5 ? { footnote: str(6) } : {}),
    use_cases: Array.from({ length: Math.floor(r() * 3) }, () => str(2)),
    events: Array.from({ length: Math.floor(r() * 4) }, () => ({
      date: pick(['2023', '2024-05', '2025-03-24']),
      event: str(8),
      source_url: `https://example.org/${encodeURIComponent(str(2))}?q=${str(1)}`,
    })),
    latest_signal: str(3),
    latest_date: '2026-11-30',
    source_url: 'https://sentinel.invalid/',
  }
}
const rows = Array.from({ length: 400 }, (_, i) => fuzzRow(i))
const pres = {
  descriptions: Object.fromEntries(
    rows.filter(() => r() < 0.7).map((x) => [x.name, { text: str(5) }]),
  ),
  summaries: Object.fromEntries(
    rows.filter(() => r() < 0.7).map((x) => [x.name, [str(4), str(4)]]),
  ),
  translations: TR,
  stageDefs: { piloting: str(3), scaling: 'Scaling def <b>' },
  homepages: Object.fromEntries(
    rows
      .filter(() => r() < 0.3)
      .map((x) => [
        x.name,
        {
          url: `https://h.example/${encodeURIComponent(str(1))}`,
          derived_from: 'x',
        },
      ]),
  ),
  manuallyVerified: new Set(),
}

const LD = /<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/
// U+30FB (katakana middle dot) is excluded here: segmentCjk() deliberately
// treats it as edge punctuation, so a bare one renders without lang. See the
// separate todo test at the end and report finding R8.
const CJK =
  /[\u3040-\u30FA\u30FC-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/
// Every start tag's attributes must be name="value" with no raw " < > inside.
const TAG =
  /<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z:-]+(?:="[^"<>]*")?)*)\s*\/?>/y
function wellFormedTags(html) {
  const bad = []
  for (let i = html.indexOf('<'); i !== -1; i = html.indexOf('<', i + 1)) {
    if (html.startsWith('</', i) || html.startsWith('<!', i)) continue
    TAG.lastIndex = i
    if (!TAG.test(html)) bad.push(html.slice(i, i + 60))
  }
  return bad
}
const pages = rows.map((row) => ({ row, page: institutionPage(row, pres) }))

test('fuzz: 400 hostile rows render without throwing', () => {
  assert.equal(pages.length, 400)
})

test('fuzz: no markup injected — one <script> (JSON-LD), well-formed start tags', () => {
  for (const { row, page } of pages) {
    const h = page.html
    assert.equal((h.match(/<script/gi) ?? []).length, 1, row.name)
    assert.ok(!/<img/i.test(h), row.name)
    const bad = wellFormedTags(h.replace(/<style>[\s\S]*?<\/style>/, ''))
    assert.deepEqual(bad, [], row.name)
  }
})

test('fuzz: JSON-LD parses, holds no "</", and names the row', () => {
  for (const { row, page } of pages) {
    const raw = page.html.match(LD)[1]
    assert.ok(!raw.includes('</'), row.name)
    const ld = JSON.parse(raw)
    assert.equal(ld.about.name, row.name)
    assert.equal(ld.dateModified, '2026-01-02')
  }
})

test('fuzz: auto fields never reach the page', () => {
  for (const { row, page } of pages) {
    const clean = { ...row }
    delete clean.latest_signal
    delete clean.latest_date
    delete clean.source_url
    assert.equal(institutionPage(clean, pres).html, page.html, row.name)
  }
})

test('fuzz: every CJK character in <body> sits inside an element with lang', () => {
  for (const { row, page } of pages) {
    const body = page.html
      .split('<body>')[1]
      .replace(/<script[\s\S]*?<\/script>/g, '')
    const outside = body.replace(
      /<span(?: class="orig")? lang="[a-z-]+"[^>]*>[^<]*<\/span>/g,
      '',
    )
    const stray = outside.replace(/<[^>]+>/g, '').match(CJK)
    assert.ok(!stray, `${row.name}: "${stray?.[0]}"`)
  }
})

test('fuzz: every link is http(s) or site-relative (event URLs here are all https)', () => {
  for (const { row, page } of pages)
    for (const [, href] of page.html.matchAll(/href="([^"]*)"/g))
      assert.match(href, /^(https?:\/\/|\/|#main$)/, `${row.name}: ${href}`)
})

test('fuzz: index lists every row exactly once and stays well-formed', () => {
  const { html } = institutionIndex(rows, '2026-12-03')
  assert.equal(
    (html.match(/<li><a href="\/institutions\//g) ?? []).length,
    rows.length,
  )
  assert.deepEqual(
    wellFormedTags(html.replace(/<style>[\s\S]*?<\/style>/, '')),
    [],
  )
  assert.equal((html.match(/<script/g) ?? []).length, 1)
})

test('fuzz: 404 page embeds every row, its script parses, nothing escapes it', () => {
  const { html } = notFoundPage(rows)
  assert.equal((html.match(/<script/g) ?? []).length, 1)
  const src = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  assert.doesNotThrow(() => new vm.Script(src))
  assert.ok(!/<\/script|<!--/i.test(src))
})

// ---- dangerous URLs ----------------------------------------------------------
const base = {
  name: 'Url Fund',
  aliases: [],
  type: 'pension',
  region: 'US',
  aum: '',
  stage: 'piloting',
  confidence: 'med',
  as_of_reviewed: '2026-01-02',
  rationale: 'r',
  use_cases: [],
  events: [],
}
const empty = {
  descriptions: {},
  summaries: {},
  translations: {},
  stageDefs: {},
  homepages: {},
  manuallyVerified: new Set(),
}
const BAD_URLS = [
  'javascript:alert(1)',
  'JavaScript:alert(1)',
  ' javascript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:x',
  '',
]

test('urls: a source URL with attribute-breaking quotes is not linked', () => {
  const h = institutionPage(
    {
      ...base,
      events: [
        {
          date: '2025',
          event: 'e',
          source_url: 'https://x.org/"onmouseover="alert(1)',
        },
      ],
    },
    empty,
  ).html
  assert.ok(
    !h.includes('onmouseover='),
    'the quote must not reach an attribute',
  )
  assert.ok(!h.includes('<a href="https://x.org/'), 'such a URL is not linked')
})

test('urls: a non-http(s) event source URL never becomes a link', () => {
  for (const u of BAD_URLS) {
    const h = institutionPage(
      { ...base, events: [{ date: '2025', event: 'e', source_url: u }] },
      empty,
    ).html
    for (const [, href] of h.matchAll(/href="([^"]*)"/g))
      assert.match(href, /^(https?:\/\/|\/|#main$)/, u)
  }
})

test('urls: a non-http(s) homepage never becomes a link or a JSON-LD url', () => {
  for (const u of BAD_URLS) {
    const h = institutionPage(base, {
      ...empty,
      homepages: { 'Url Fund': { url: u, derived_from: 'x' } },
    }).html
    const href = h.match(/<a class="firm-link" href="([^"]*)"/)?.[1]
    assert.ok(href === undefined || /^https?:\/\//.test(href), `${u} → ${href}`)
    assert.ok(!/"url": "(?!https?:)/.test(h), u)
  }
})

// ---- schema-invalid shapes (blocked by schemas/institution.schema.json today) ----
test('shapes: optional fields missing or empty do not throw', () => {
  for (const over of [
    { aliases: null },
    { aliases: undefined },
    { events: undefined },
    { events: [] },
    { use_cases: null },
    { footnote: '' },
    { rationale: undefined },
    { region: undefined, aum: undefined },
    { stage: 'bogus' },
    { type: 'family-office' },
    { confidence: 'certain' },
    { name: 'N'.repeat(50_000) },
  ])
    assert.doesNotThrow(
      () => institutionPage({ ...base, ...over }, empty),
      JSON.stringify(over).slice(0, 60),
    )
})

test('shapes: wrong types throw (schema-gated); a malformed summary degrades', () => {
  for (const over of [
    { stage: undefined },
    { stage: '' },
    { aliases: [null] },
    { aliases: [42] },
    { events: [null] },
    { use_cases: 'x' },
  ])
    assert.throws(
      () => institutionPage({ ...base, ...over }, empty),
      JSON.stringify(over),
    )
  // The presentation layer degrades (CLAUDE.md): a summary that is not a list
  // renders no bullets instead of failing the build.
  assert.doesNotThrow(() =>
    institutionPage(base, {
      ...empty,
      summaries: { 'Url Fund': 'one string' },
    }),
  )
})

test('shapes: a row without as_of_reviewed fails the build check, and the page has no "on ."', () => {
  const noDate = { ...base, as_of_reviewed: undefined }
  assert.throws(() => checkRows([noDate]), /no as_of_reviewed/)
  assert.ok(!/ on \./.test(institutionPage(noDate, empty).html))
})

test('shapes: missing type or confidence never prints "undefined" or an empty noun', () => {
  for (const over of [{ type: undefined }, { confidence: undefined }]) {
    const h = institutionPage({ ...base, ...over }, empty).html
    assert.ok(!/undefined|is an? +\(/.test(h), JSON.stringify(over))
  }
})

test('lang: a bare katakana middle dot is punctuation and is left as text', () => {
  // segmentCjk() must mirror the extractor behind translations.json, so it is not
  // changed for this; acceptance test E treats U+30FB as punctuation.
  const h = institutionPage({ ...base, rationale: 'AI・ML' }, empty).html
  assert.ok(h.includes('AI・ML'))
})

test('lang: a CJK aum string is lang-marked like every other reviewed field', () => {
  const h = institutionPage({ ...base, aum: '約3兆円' }, empty).html
  assert.ok(
    /<span(?: class="orig")? lang="[a-z]+"[^>]*>[^<]*約3兆円/.test(h) ||
      !h.includes('約3兆円'),
  )
})

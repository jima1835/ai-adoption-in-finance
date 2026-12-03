// Unit tests for the pure renderers in vite.institutions.js (v1.4.0), on
// synthetic rows and a synthetic presentation object. No build needed.
//   node --test tests/institution_render_unit.test.mjs
// langHtml and aliasesOf are not exported, so they are reached through the
// slots that call them: the full reviewed rationale (langHtml with the
// translation map), nameHtml (langHtml with none) and the alias lines.
// Tests marked `todo: 'BUG …'` deliberately expose a report finding.
import test from 'node:test'
import assert from 'node:assert/strict'

import { dateSortKey } from '../src/data.js'
import {
  esc,
  institutionIndex,
  institutionPage,
  nameHtml,
  checkRows,
} from '../vite.institutions.js'

const SITE = 'https://ai-adoption-in-finance.org'
const pres = (over = {}) => ({
  descriptions: {},
  summaries: {},
  translations: {},
  stageDefs: { piloting: 'Named pilots.' },
  homepages: {},
  manuallyVerified: new Set(),
  ...over,
})
const row = (over = {}) => ({
  name: 'Test Fund',
  aliases: ['Test Fund'],
  type: 'pension',
  region: 'US',
  aum: '~$1B',
  stage: 'piloting',
  confidence: 'med',
  as_of_reviewed: '2026-01-01',
  rationale: 'Plain rationale.',
  use_cases: [],
  events: [],
  ...over,
})
const T = {
  審査: 'review',
  システム: 'system',
  幻方量化: 'High-Flyer Quant',
  天弘智能研究及決策系統: 'Tianhong system',
  '「生成AI」': '"generative AI"',
  삼성: 'Samsung',
  추진단: 'task force',
  obj: { en: 'object form' },
}
T['対象'] = { en: 'target' }
// langHtml(text, T), read back from the rationale paragraph.
const lang = (text, tr = T) =>
  institutionPage(
    row({ rationale: text }),
    pres({ translations: tr }),
  ).html.match(/<p class="modal-rationale">([\s\S]*?)<\/p><\/details>/)[1]
const ldOf = (html) =>
  JSON.parse(
    html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  )

// ---- esc -------------------------------------------------------------------
test('esc: the four characters it escapes, & first', () => {
  assert.equal(esc('&<>"'), '&amp;&lt;&gt;&quot;')
  assert.equal(esc('&amp;'), '&amp;amp;') // no double-unescape
  assert.equal(esc('a < b > c'), 'a &lt; b &gt; c')
})

test('esc: single quote is escaped, and no attribute is single-quoted', () => {
  assert.equal(esc("O'Brien"), 'O&#39;Brien')
  const html = institutionPage(row(), pres()).html
  assert.ok(!/\s[a-z-]+='/i.test(html), 'a single-quoted attribute appeared')
})

test('esc: null/undefined → empty, other values stringified', () => {
  assert.equal(esc(null), '')
  assert.equal(esc(undefined), '')
  assert.equal(esc(0), '0')
  assert.equal(esc(false), 'false')
})

// ---- langHtml --------------------------------------------------------------
test('langHtml: empty, null and undefined render nothing', () => {
  assert.equal(lang(''), '')
  assert.equal(lang(null), '')
  assert.equal(lang(undefined), '')
  assert.equal(nameHtml(null), '')
})

test('langHtml: Latin-only text is escaped, no wrapper', () => {
  assert.equal(
    lang('<b>"x" & y</b>'),
    '&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;',
  )
})

test('langHtml: translated run → English, original in parens, lang + aria-hidden', () => {
  assert.equal(
    lang('幻方量化'),
    '<span>High-Flyer Quant <span class="orig" lang="zh" aria-hidden="true">(幻方量化)</span></span>',
  )
})

test('langHtml: untranslated run keeps its script with a lang, no aria-hidden', () => {
  assert.equal(lang('未翻訳 run'), '<span lang="zh">未翻訳</span> run')
  assert.equal(
    nameHtml('High-Flyer (幻方量化)'),
    'High-Flyer (<span lang="zh">幻方量化</span>)',
  )
})

test('langHtml: run at string start and end', () => {
  assert.match(
    lang('幻方量化 starts'),
    /^<span>High-Flyer Quant <span[^>]*>\(幻方量化\)<\/span><\/span> starts$/,
  )
  assert.match(
    lang('ends 幻方量化'),
    /^ends <span>High-Flyer Quant <span[^>]*>\(幻方量化\)<\/span><\/span>$/,
  )
})

test('langHtml: Korean is tagged ko; Japanese (kana) ja; kanji-only zh', () => {
  assert.equal(
    lang('삼성 and 한국투자'),
    '<span>Samsung <span class="orig" lang="ko" aria-hidden="true">(삼성)</span></span> and <span lang="ko">한국투자</span>',
  )
  assert.match(lang('カナ'), /lang="ja"/)
  assert.match(lang('漢字'), /lang="zh"/)
})

test('langHtml: object-form translation entries ({en}) are used', () => {
  assert.equal(
    lang('対象'),
    '<span>target <span class="orig" lang="zh" aria-hidden="true">(対象)</span></span>',
  )
  assert.equal(lang('未', { 未: { en: '' } }), '<span lang="zh">未</span>')
  assert.equal(lang('未', { 未: '' }), '<span lang="zh">未</span>')
})

test('langHtml: glue spaces between Latin and an English rendering', () => {
  assert.equal(
    lang('審査AIシステム'),
    '<span>review <span class="orig" lang="zh" aria-hidden="true">(審査)</span></span> AI<span> system <span class="orig" lang="ja" aria-hidden="true">(システム)</span></span>',
  )
})

test('langHtml: adjacent CJK runs with no separator stay one run', () => {
  assert.equal(lang('幻方量化審査'), '<span lang="zh">幻方量化審査</span>')
})

test('langHtml: quoted 「…」 span is one run even with Latin inside', () => {
  assert.equal(
    lang('「生成AI」 tool'),
    '<span>&quot;generative AI&quot; <span class="orig" lang="zh" aria-hidden="true">(「生成AI」)</span></span> tool',
  )
})

test('langHtml: ASCII and full-width parens — no double wrapping when nested', () => {
  assert.equal(
    lang('(TIRD / 天弘智能研究及決策系統)'),
    '(TIRD / <span>Tianhong system <span class="orig" lang="zh" aria-hidden="true">天弘智能研究及決策系統</span></span>)',
  )
  assert.equal(
    lang('（天弘智能研究及決策系統）'),
    '（<span>Tianhong system <span class="orig" lang="zh" aria-hidden="true">天弘智能研究及決策系統</span></span>）',
  )
  assert.equal(
    lang('((幻方量化))'),
    '((<span>High-Flyer Quant <span class="orig" lang="zh" aria-hidden="true">幻方量化</span></span>))',
  )
  // Balanced parens before the run close again, so the run is wrapped.
  assert.match(
    lang('(a) 幻方量化 (b)'),
    /\(a\) <span>High-Flyer Quant <span[^>]*>\(幻方量化\)<\/span><\/span> \(b\)/,
  )
})

test('langHtml: unbalanced parens — a stray close never makes depth negative', () => {
  assert.match(lang('x ) 幻方量化'), /<span[^>]*>\(幻方量化\)<\/span><\/span>$/)
  assert.match(
    lang('x ） 幻方量化'),
    /<span[^>]*>\(幻方量化\)<\/span><\/span>$/,
  )
  // An unclosed open paren suppresses the wrap for the rest of the string.
  assert.match(lang('x ( 幻方量化'), /<span[^>]*>幻方量化<\/span><\/span>$/)
})

test('langHtml: markup in the source is escaped around CJK runs', () => {
  const out = lang('<script>alert(1)</script> 幻方量化 & "q"')
  assert.ok(!out.includes('<script>'))
  assert.ok(out.includes('&lt;script&gt;'))
  assert.ok(out.endsWith('&amp; &quot;q&quot;'))
})

test('langHtml: no space is inserted before a closing quote', () => {
  const out = lang('an "AI 추진단" (AI Task Force)')
  assert.ok(!/<\/span> &quot;/.test(out), out)
})

// ---- aliases ---------------------------------------------------------------
test('aliases: deduped case-insensitively, trimmed, name repeats dropped', () => {
  const h = institutionPage(
    row({ aliases: ['Test Fund', 'test fund', 'TF', 'TF ', ' tf', 'Other'] }),
    pres(),
  ).html
  assert.match(h, /Also known as: TF · Other</)
  assert.deepEqual(ldOf(h).about.alternateName, ['TF', 'Other'])
})

test('aliases: native-script names get their own line with a lang', () => {
  const h = institutionPage(
    row({
      name: 'Samsung AM',
      aliases: ['Samsung AM', '삼성자산운용', '三星'],
    }),
    pres(),
  ).html
  assert.ok(
    h.includes(
      '<p class="modal-note aka"><span lang="ko">삼성자산운용</span> · <span lang="zh">三星</span></p>',
    ),
  )
  assert.ok(!h.includes('Also known as'))
})

test('aliases: null, empty and whitespace-only lists render no alias line', () => {
  for (const aliases of [null, undefined, [], ['  ']]) {
    const h = institutionPage(row({ aliases }), pres()).html
    assert.ok(!h.includes('class="aka'), JSON.stringify(aliases))
    assert.equal(ldOf(h).about.alternateName, undefined)
  }
})

test('aliases: a shorter alias inside the name is kept; one the name shows in parentheses is not', () => {
  // "PRIM" is a different search term from "MassPRIM (…)", so it stays.
  const h = institutionPage(
    row({ name: 'MassPRIM (Board)', aliases: ['PRIM', 'Board'] }),
    pres(),
  ).html
  assert.ok(h.includes('Also known as: PRIM'))
  assert.ok(!h.includes('PRIM · Board'))
})

// ---- events and dateSortKey ------------------------------------------------
test('dateSortKey: mixed precision sorts newest first, year-only last in its year', () => {
  const dates = [
    '2025',
    '2025-03',
    '2025-03-24',
    '2024-12-31',
    '2026',
    '2025-01',
  ]
  const sorted = dates.slice().sort((a, b) => dateSortKey(b) - dateSortKey(a))
  assert.deepEqual(sorted, [
    '2026',
    '2025-03-24',
    '2025-03',
    '2025-01',
    '2025',
    '2024-12-31',
  ])
  assert.equal(dateSortKey(''), 0)
  assert.equal(dateSortKey(undefined), 0)
})

test('events: rendered newest first, dates verbatim, ties keep source order', () => {
  const events = [
    { date: '2025', event: 'A-year', source_url: 'https://a.example/1' },
    { date: '2025-03-24', event: 'B-day', source_url: 'https://b.example/2' },
    { date: '2025-03', event: 'C-month', source_url: 'https://c.example/3' },
    { date: '2023', event: 'D-old', source_url: 'https://d.example/4' },
    { date: '2025-03', event: 'E-month2', source_url: 'https://e.example/5' },
  ]
  const h = institutionPage(row({ events }), pres()).html
  const order = [
    ...h.matchAll(
      /<span class="tl-date">([^<]*)<\/span>[\s\S]*?<ul class="tl-points"><li>([A-Z]-\w+)<\/li>/g,
    ),
  ].map((m) => `${m[1]} ${m[2]}`)
  assert.deepEqual(order, [
    '2025-03-24 B-day',
    '2025-03 C-month',
    '2025-03 E-month2',
    '2025 A-year',
    '2023 D-old',
  ])
  assert.match(h, /from 2023 onward/)
  assert.match(h, /Timeline <span class="modal-label-count">5<\/span>/)
  // No publishers table: the link is labelled with the bare host, as on the
  // dashboard.
  assert.ok(h.includes('rel="noreferrer">a.example <'))
  assert.ok(h.includes('5 dated public sources'))
})

test('events: one source is singular; none omits "from … onward"', () => {
  const one = institutionPage(
    row({
      events: [
        { date: '2024-05', event: 'x', source_url: 'https://www.x.example/' },
      ],
    }),
    pres(),
  ).html
  assert.ok(one.includes('1 dated public source from 2024 onward'))
  assert.ok(one.includes('rel="noreferrer">x.example <'), 'www. stripped')
  const none = institutionPage(row({ events: [] }), pres()).html
  assert.ok(none.includes('0 dated public sources, listed below'))
})

// ---- page invariants on synthetic rows -------------------------------------
test('page: monitor.py auto fields never render, on a synthetic row', () => {
  const r = row({
    events: [{ date: '2025', event: 'e', source_url: 'https://e.example/' }],
  })
  const clean = institutionPage(r, pres()).html
  const dirty = institutionPage(
    {
      ...r,
      latest_signal: 'SENTINEL',
      latest_date: '1999-09-09',
      source_url: 'https://sentinel.invalid/',
    },
    pres(),
  ).html
  assert.equal(dirty, clean)
})

test('page: self-canonical, og:url and JSON-LD url agree', () => {
  const h = institutionPage(row({ name: 'M&G' }), pres()).html
  const url = `${SITE}/institutions/m-and-g/`
  assert.ok(h.includes(`<link rel="canonical" href="${url}" />`))
  assert.ok(h.includes(`<meta property="og:url" content="${url}" />`))
  assert.equal(ldOf(h).url, url)
  assert.equal(ldOf(h)['@id'], `${url}#page`)
})

test('page: the title carries the site name only when the base is short', () => {
  const short = institutionPage(row({ name: 'GIC' }), pres()).html
  assert.match(
    short,
    /<title>GIC AI adoption: Piloting stage \| AI Adoption in Finance<\/title>/,
  )
  const long = institutionPage(
    row({ name: 'A Very Long Institution Name Here' }),
    pres(),
  ).html
  assert.match(
    long,
    /<title>A Very Long Institution Name Here AI adoption: Piloting stage<\/title>/,
  )
})

test('page: no alias or name is repeated in title or meta description', () => {
  const h = institutionPage(
    row({ aliases: ['TF', 'Test Fund Ltd'] }),
    pres({ descriptions: { 'Test Fund': { text: 'A fund.' } } }),
  ).html
  const title = h.match(/<title>([^<]*)<\/title>/)[1]
  const desc = h.match(/<meta name="description" content="([^"]*)"/)[1]
  assert.equal(title.split('Test Fund').length - 1, 1)
  assert.equal(desc.split('Test Fund').length - 1, 1)
  assert.ok(!title.includes('TF') && !desc.includes('TF'))
})

test('page: homepage link only when verified (derived_from or manually verified) and not uncertain', () => {
  const link = (hp, mv = []) =>
    /Official website/.test(
      institutionPage(
        row(),
        pres({ homepages: { 'Test Fund': hp }, manuallyVerified: new Set(mv) }),
      ).html,
    )
  assert.equal(link({ url: 'https://t.example/', derived_from: 'x' }), true)
  assert.equal(link({ url: 'https://t.example/' }), false)
  assert.equal(link({ url: 'https://t.example/' }, ['Test Fund']), true)
  assert.equal(
    link({ url: 'https://t.example/', derived_from: 'x', uncertain: true }),
    false,
  )
  assert.equal(link({ derived_from: 'x' }), false)
})

test('page: JSON-LD has only what the page shows', () => {
  const h = institutionPage(
    row({ aliases: ['TF'], latest_signal: 'S', latest_date: '2026-09-09' }),
    pres({
      homepages: {
        'Test Fund': { url: 'https://t.example/', derived_from: 'x' },
      },
    }),
  ).html
  const ld = ldOf(h)
  assert.deepEqual(Object.keys(ld).sort(), [
    '@context',
    '@id',
    '@type',
    'about',
    'dateModified',
    'inLanguage',
    'isPartOf',
    'name',
    'url',
  ])
  assert.deepEqual(Object.keys(ld.about).sort(), [
    '@type',
    'alternateName',
    'name',
    'url',
  ])
  assert.equal(ld.dateModified, '2026-01-01')
  assert.ok(
    h.includes(
      '<a class="firm-link" href="https://t.example/" target="_blank" rel="noreferrer">Official website<',
    ),
  )
  assert.equal(ld.name, h.match(/<title>([^<]*)<\/title>/)[1])
})

test('page: exactly one h1, one JSON-LD block, lang="en" root', () => {
  const h = institutionPage(row(), pres()).html
  assert.equal((h.match(/<h1[\s>]/g) ?? []).length, 1)
  assert.equal((h.match(/application\/ld\+json/g) ?? []).length, 1)
  assert.ok(h.includes('<html lang="en">'))
})

test('page: lastmod is the review date', () => {
  assert.equal(institutionPage(row(), pres()).lastmod, '2026-01-01')
})

// ---- index -----------------------------------------------------------------
test('index: groups by stage, furthest along first, sorted by name, counts right', () => {
  const rows = [
    row({ name: 'Zeta', stage: 'exploring' }),
    row({ name: 'Alpha', stage: 'scaling' }),
    row({ name: 'Beta', stage: 'scaling' }),
    row({ name: 'Ældre', stage: 'piloting' }),
  ]
  const { html, path, lastmod } = institutionIndex(rows, '2026-12-03')
  assert.equal(path, '/institutions/')
  assert.equal(lastmod, '2026-01-01') // the newest as_of_reviewed, not the build day
  const heads = [...html.matchAll(/<h2>(\w+) \((\d+)\)<\/h2>/g)].map(
    (m) => `${m[1]}:${m[2]}`,
  )
  assert.deepEqual(heads, ['Scaling:2', 'Piloting:1', 'Exploring:1'])
  assert.ok(
    html.indexOf('/institutions/alpha/') < html.indexOf('/institutions/beta/'),
  )
  assert.ok(html.includes('href="/institutions/aeldre/"'))
  assert.ok(!html.includes('Embedded ('), 'empty stage has no heading')
  assert.ok(
    html.includes(`<link rel="canonical" href="${SITE}/institutions/" />`),
  )
})

test('index: a row with an unknown stage fails the build check instead of being orphaned', () => {
  assert.throws(
    () => checkRows([row({ name: 'Odd', stage: 'bogus' })]),
    /unknown stage/,
  )
})

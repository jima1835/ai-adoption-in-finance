// Key events in the card and detail view (v1.6.0): the `basis` marker kind, the
// timeline that keeps every key event in view, the Findings split and the
// bolding rule. Synthetic rows and in-memory highlight lists only: nothing under
// data/ is read for the fixtures or written.
//   node --test tests/key_events_unit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { fileURLToPath } from 'node:url'

import {
  HIGHLIGHT_LABELS,
  emphasisSpan,
  highlightsIn,
  keyEventsLabel,
  splitFindings,
  timelineInView,
} from '../src/data.js'
import { institutionPage } from '../vite.institutions.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const ev = (date, n) => ({
  date,
  event: `Event ${n}`,
  source_url: `https://example.org/${n}`,
})
const ROW = {
  name: 'Test Fund',
  aliases: ['Test Fund'],
  type: 'pension',
  region: 'US',
  aum: '~$1B',
  stage: 'piloting',
  confidence: 'med',
  as_of_reviewed: '2026-01-01',
  rationale: 'Plain rationale.',
  footnote: 'Seen but not counted.',
  use_cases: ['research assistant (Helper)'],
  events: [
    ev('2026-05', 1),
    ev('2026-04', 2),
    ev('2026-03', 3),
    ev('2025-02', 4),
    ev('2024', 5),
  ],
}
// One basis marker on an event that is NOT among the newest three.
const BASIS = [
  {
    institution: 'Test Fund',
    date: '2025-02',
    source_url: 'https://example.org/4',
    kind: 'basis',
    label: 'Event four',
  },
]
// Two markers on one event (no such event in the data today).
const TWO = [
  { ...BASIS[0], kind: 'basis', label: 'Basis label' },
  { ...BASIS[0], kind: 'metric', label: 'Metric label' },
]
const SUMMARY = [
  'Helper rolled out to 120 staff',
  'Stops short of scaling: no firm-wide use',
]
const pres = (highlights) => ({
  descriptions: {},
  summaries: { 'Test Fund': SUMMARY },
  translations: {},
  stageDefs: {},
  homepages: {},
  manuallyVerified: new Set(),
  highlights,
  publishers: { rules: [], publishers: {} },
  jobPostings: [],
  eventSummaries: new Map(),
})

test('basis is a declared label like the other kinds', () => {
  assert.equal(HIGHLIGHT_LABELS.basis, 'Key evidence · stage basis')
  assert.equal(keyEventsLabel(1), '1 key event')
  assert.equal(keyEventsLabel(3), '3 key events')
})

test('the newest three plus every key event are in view, in order', () => {
  assert.deepEqual(timelineInView([null, null, null, { k: 1 }, null]), [
    true,
    true,
    true,
    true,
    false,
  ])
  assert.deepEqual(timelineInView([]), [])
})

test('Findings keep every bullet; the first "stops short" one is the limit', () => {
  const { items, limit } = splitFindings(SUMMARY)
  assert.deepEqual(items, [SUMMARY[0]])
  assert.equal(limit, SUMMARY[1])
  assert.deepEqual(splitFindings(null), { items: [], limit: null })
})

test('bolding rule: the first figure only; never a name, date or year', () => {
  const pick = (t) => {
    const s = emphasisSpan(t)
    return s && t.slice(...s)
  }
  assert.equal(pick(SUMMARY[0]), '120')
  assert.equal(pick('Runs on CoreWeave GPUs'), null)
  assert.equal(pick('On 24 September 2026 the board met'), null)
  assert.equal(pick('Report 2025/26: pipeline of 25 cases'), '25')
  assert.equal(pick('AUM ~$415B at year end'), '$415B')
  assert.equal(pick('名单 25 家'), null) // CJK lines are never split
})

test('static page: a basis marker renders, stays in view and is linked from Findings', () => {
  const html = institutionPage(ROW, pres(BASIS)).html
  assert.match(html, /data-highlight="basis"/)
  assert.ok(html.includes('Key evidence · stage basis'))
  assert.ok(html.includes('1 key event'))
  assert.match(html, /<a class="key-jump" href="#tl-ev-3">/)
  // The key event (index 3) is in view; the oldest (index 4) is held back.
  assert.doesNotMatch(html, /id="tl-ev-3"[^>]*data-more/)
  assert.match(html, /id="tl-ev-4"[^>]*data-more="true"/)
  assert.ok(html.includes('Show all 5 events'))
  // The footnote stays on the page, folded.
  assert.match(html, /<summary>What was seen but not counted<\/summary>/)
  assert.ok(html.includes('<p class="why-limit">'))
})

test('markers on one event come back in kind order; the label leads the box and the jump link', () => {
  const evt = ROW.events[3]
  assert.deepEqual(
    highlightsIn(TWO, 'Test Fund', evt).map((h) => h.kind),
    ['metric', 'basis'],
  )
  const html = institutionPage(ROW, pres(TWO)).html
  assert.match(html, /data-highlight="metric"/)
  assert.ok(
    html.indexOf('Key evidence · numbers disclosed') <
      html.indexOf('Key evidence · stage basis'),
  )
  assert.match(html, /<p class="tl-label">Metric label<\/p>/)
  assert.match(html, /<p class="tl-label">Basis label<\/p>/)
  assert.match(html, /<span class="key-jump-title">Metric label<\/span>/)
  assert.ok(html.includes('1 key event'))
})

test('static page: a row with no marker renders without key-event parts', () => {
  const html = institutionPage(ROW, pres([])).html
  assert.doesNotMatch(html, /data-highlight=/)
  assert.doesNotMatch(html, /key-jumps|key-count/)
  assert.match(html, /id="tl-ev-3"[^>]*data-more="true"/)
})

test('drill-down: basis renders the same, and no footnote is shown', async () => {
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
    globalThis.fetch = async (url) => {
      const file = String(url).split('/data/')[1]
      const body = {
        'highlights.json': { highlights: BASIS },
        'summaries.json': { summaries: { 'Test Fund': SUMMARY } },
      }[file]
      return { ok: Boolean(body), json: async () => body }
    }
    const data = await server.ssrLoadModule('/src/data.js')
    await Promise.all([data.loadHighlights(), data.loadSummaries()])
    const { default: DrillDown } = await server.ssrLoadModule(
      '/src/components/DrillDown.jsx',
    )
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const html = renderToStaticMarkup(
      createElement(DrillDown, { inst: ROW, onClose() {} }),
    )
    assert.match(html, /data-highlight="basis"/)
    assert.ok(html.includes('Key evidence · stage basis'))
    assert.match(html, /class="key-jump"/)
    assert.match(html, /id="tl-ev-4"[^>]*data-more="true"/)
    assert.ok(!html.includes('Seen but not counted.'), 'footnote shown')
    assert.ok(!html.includes('proposed'))
    assert.match(html, /<p class="tl-label">Event four<\/p>/)
    assert.match(html, /<span class="key-jump-title">Event four<\/span>/)
  } finally {
    globalThis.fetch = previousFetch
    await server.close()
  }
})

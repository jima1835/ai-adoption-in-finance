// Shared constants + pure helpers for the dashboard.
import { indexTimelineSummaries, timelineSummary } from './timeline.js'
import { cleanTools } from './tools.js'

// The classification bar, in adoption order. Order matters: the grid renders
// columns left→right in this sequence and the table sorts stages by index.
export const STAGES = ['exploring', 'piloting', 'scaling', 'embedded']

export const STAGE_LABELS = {
  exploring: 'Exploring',
  piloting: 'Piloting',
  scaling: 'Scaling',
  embedded: 'Embedded',
}

// One-line definitions (shown as column subtitles + in methodology).
export const STAGE_DEFS = {
  exploring:
    'Stated intent, hiring, task forces, "evaluating" — no shipped use case.',
  piloting:
    'Named pilots/POCs, limited deployment, governance build-out — not yet firm-wide production.',
  scaling:
    'Multiple use cases in production, firm-wide rollout, AI as a strategic pillar.',
  embedded: 'AI is core infrastructure across the business.',
}

// Plain-language glosses, 35 characters at most, shown under a stage name
// wherever the full one-line definition does not fit (readout band, stage
// strip). Each one compresses the definition above; none adds to it.
export const STAGE_GLOSS = {
  exploring: 'Talk and plans, nothing in use',
  piloting: 'A pilot or two, small scale',
  scaling: 'In use across the firm',
  embedded: 'Core work; AI acts alone',
}

// Glosses under filter-group labels, for the criteria whose name alone
// can be misread.
export const FILTER_GLOSS = {
  region: 'HQ of the managing entity',
  confidence: 'Strength of the public evidence',
  aum: 'Approx. USD at static FX',
}

// Fallback for the empty Embedded column. It reports a measured result — the bar
// was applied and nothing met it — not a decision to hold the column empty.
export const EMBEDDED_EMPTY_NOTE =
  'No institution in this corpus meets the Embedded bar on the public record. For the institutions furthest along, the record shows humans still deciding or verifying, and none shows an organisation redesigned around AI.'

// Type filter groups. Allocators put capital to work via managers; managers
// run the money. Proprietary trading firms run only their own capital, as
// principal, and manage no one else's money, so they are a group of their own
// (ruled 2026-12-11, matching the SSRN paper's three categories).
export const TYPE_GROUPS = {
  all: { label: 'All', types: null },
  allocators: {
    label: 'Allocators',
    types: ['pension', 'sovereign-wealth', 'endowment'],
  },
  managers: {
    label: 'Managers',
    types: ['asset-manager', 'hedge-fund'],
  },
  trading: {
    label: 'Proprietary Trading',
    types: ['proprietary-trading'],
  },
}

export const TYPE_LABELS = {
  pension: 'Pension',
  'sovereign-wealth': 'Sovereign Wealth',
  endowment: 'Endowment',
  'asset-manager': 'Asset Manager',
  'hedge-fund': 'Hedge Fund',
  'proprietary-trading': 'Proprietary Trading',
}

// Region filter — matches the hand-curated `region` field on each row.
export const REGION_GROUPS = {
  all: { label: 'All', regions: null },
  us: { label: 'US', regions: ['US'] },
  canada: { label: 'Canada', regions: ['Canada'] },
  europe: { label: 'Europe', regions: ['Europe'] },
  'middle-east': { label: 'Middle East', regions: ['Middle East'] },
  asia: { label: 'Asia', regions: ['Asia'] },
  other: { label: 'Other', regions: ['Other'] },
}

// Confidence filter — strength of the public evidence behind the stage call.
export const CONFIDENCE_GROUPS = {
  all: { label: 'All', levels: null },
  high: { label: 'High', levels: ['high'] },
  med: { label: 'Med', levels: ['med'] },
  low: { label: 'Low', levels: ['low'] },
}

// Rough FX to USD for SORTING/BANDING ONLY — the aum string is always
// displayed verbatim. Longest symbols first: 'RMB' must win over 'RM'
// (ringgit) and 'C$'/'A$'/'S$' over '$'. In this dataset '¥' is JPY only —
// Chinese yuan rows use the 'RMB' prefix (see the aum convention in CLAUDE.md).
const AUM_FX = [
  ['RMB', 0.14],
  ['CNY', 0.14],
  ['DKK', 0.15],
  ['NOK', 0.099],
  ['SEK', 0.1],
  ['C$', 0.73],
  ['A$', 0.65],
  ['S$', 0.77],
  ['RM', 0.24],
  ['₩', 0.00072],
  ['£', 1.3],
  ['€', 1.1],
  ['¥', 0.0067],
  ['$', 1],
]

// Parse "~$390B" / "~£868.7B" / "~₩1,849T" / "~DKK 694bn" → approximate USD.
export function aumUsd(aum) {
  if (!aum) return 0
  const s = String(aum).replace(/,/g, '')
  const m = s.match(/([\d.]+)\s*(T|BN|B|M)?/i)
  if (!m) return 0
  const mult = { T: 1e12, BN: 1e9, B: 1e9, M: 1e6 }[(m[2] || 'B').toUpperCase()]
  const fx = (AUM_FX.find(([sym]) => s.includes(sym)) || ['$', 1])[1]
  return Number(m[1]) * mult * fx
}

// "≈$1.3T" companion label for non-USD aum strings. The verbatim disclosure
// stays the displayed ground truth; this is a rough static-FX translation for
// cross-row comparison only. Returns '' for USD rows and unparseable strings.
export function aumUsdApprox(aum) {
  if (!aum) return ''
  const t = String(aum).replace(/^~\s*/, '')
  if (t.startsWith('$')) return '' // already USD (C$/A$ don't start with $)
  const v = aumUsd(aum)
  if (!v) return ''
  if (v >= 1e12) return `≈$${(v / 1e12).toFixed(1).replace(/\.0$/, '')}T`
  if (v >= 1e9) return `≈$${Math.round(v / 1e9)}B`
  return `≈$${Math.round(v / 1e6)}M`
}

// AUM size bands (approximate USD, see aumUsd).
export const AUM_BANDS = {
  all: { label: 'All', min: 0, max: Infinity },
  sub100: { label: '<$100B', min: 0, max: 100e9 },
  b100_500: { label: '$100–500B', min: 100e9, max: 500e9 },
  b500_1t: { label: '$500B–1T', min: 500e9, max: 1e12 },
  t1plus: { label: '>$1T', min: 1e12, max: Infinity },
}

// Variable-precision date string → comparable number, for SORTING ONLY.
// "2024" → 20240000, "2025-07" → 20250700, "2026-03-24" → 20260324.
// The raw string is always displayed verbatim; this never mutates it.
export function dateSortKey(raw) {
  if (!raw) return 0
  const [y = '0', m = '0', d = '0'] = String(raw).split('-')
  return Number(y) * 10000 + Number(m) * 100 + Number(d)
}

// Newest event/latest_date wins. Empty treated as oldest.
export function maxDate(dates) {
  return (
    dates.filter(Boolean).sort((a, b) => dateSortKey(b) - dateSortKey(a))[0] ||
    ''
  )
}

// Newest dated public item for a row: the pipeline's latest_date, or — when
// the pipeline hasn't matched anything yet (auto fields start empty on new
// rows) — the newest curated event date. Returns { date, fromPipeline } or
// null when the row has neither.
export function latestActivity(inst) {
  const pipe = inst.latest_date || ''
  const ev = maxDate((inst.events || []).map((e) => e.date))
  if (!pipe && !ev) return null
  return dateSortKey(pipe) >= dateSortKey(ev)
    ? { date: pipe, fromPipeline: true }
    : { date: ev, fromPipeline: false }
}

// A short text initial badge — no external logos are ever fetched.
export function initials(name) {
  const cleaned = name.replace(/\(.*?\)/g, '').trim()
  const words = cleaned.split(/[\s—-]+/).filter(Boolean)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

// Fetch the dashboard state. BASE_URL keeps the path correct under any
// GitHub Pages base; data/ is same-origin via the public/data symlink.
export async function loadInstitutions() {
  const res = await fetch(`${import.meta.env.BASE_URL}data/institutions.json`, {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data)) throw new Error('Malformed data: expected an array')
  return data
}

// Shared stage-classification reference (data/stage_definitions.json): the four
// detailed definitions plus _scope_note and _embedded_empty_note. Returns null
// on any failure so the UI degrades to the built-in STAGE_DEFS / EMBEDDED_EMPTY_NOTE.
export async function loadStageDefinitions() {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/stage_definitions.json`,
      { cache: 'no-store' },
    )
    if (!res.ok) return null
    const data = await res.json()
    return data && typeof data === 'object' && !Array.isArray(data)
      ? data
      : null
  } catch {
    return null
  }
}

// "Assessed, not classified" appendix (data/not_classified.json): institutions
// worked against the methodology whose public record didn't support a stage.
// Defaults to [] on failure; coverage totals request null to distinguish an
// unavailable appendix from a successfully loaded, empty one.
export async function loadNotClassified({ fallback = [] } = {}) {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/not_classified.json`,
      { cache: 'no-store' },
    )
    if (!res.ok) return fallback
    const data = await res.json()
    return Array.isArray(data) ? data : fallback
  } catch {
    return fallback
  }
}

// Two outcomes only: evidence that never supported a stage (scope failures
// and sourcing-bar failures both collapse here — the reason text carries the
// nuance), vs. rows that were listed and then withdrawn on human review.
export const OUTCOME_LABELS = {
  'no-qualifying-evidence': 'No qualifying evidence',
  'withdrawn-on-review': 'Withdrawn on review',
}

// Resolve helpers that prefer the loaded reference and fall back to constants.
export function stageDefinition(defs, stage) {
  return defs?.[stage] || STAGE_DEFS[stage] || ''
}
export function embeddedNote(defs) {
  return defs?._embedded_empty_note || EMBEDDED_EMPTY_NOTE
}
export function scopeNote(defs) {
  return defs?._scope_note || ''
}

// ---------------------------------------------------------------------------
// Multilingual rendering.
//
// The dataset quotes Japanese, Chinese and Korean sources verbatim, because a
// verbatim original is part of this project's sourcing discipline. On the page
// that created two problems: the document is lang="en", so a screen reader
// pronounced every CJK run with an English voice (WCAG 3.1.2), and a reader who
// does not read the script got nothing at all.
//
// Both are solved at the PRESENTATION layer. institutions.json is human-reviewed
// evidence and is never rewritten. data/translations.json maps each exact CJK run
// to an English rendering; <Lang> shows the English, keeps the original beside it
// in parentheses for the record, and marks that parenthetical aria-hidden so it is
// shown but never spoken. A run with no entry in the map falls back to the original
// carrying a correct `lang`, which is still better than an English voice reading it.
//
// segmentCjk() must mirror the extractor that built the map exactly, or the keys
// will not line up: quoted spans first (they may contain Latin product names that
// must not split the run), then CJK runs in what is left.
// ---------------------------------------------------------------------------
const CJK_CHAR = /[぀-ヿ㐀-䶿一-鿿가-힯]/
const KANA = /[぀-ヿ]/
const HANGUL = /[가-힯]/
// 「…」 and 『…』, non-nesting, capped so a stray opening bracket cannot swallow
// the rest of a long rationale. \u3000 is the ideographic space, written as an
// escape so the character is visible in the source.
const QUOTE_SPAN = /[「『][^」』]{1,400}[」』]/g
const CJK_RUN = /[\u3000-〻぀-ヿ㐀-䶿一-鿿가-힯]+/g
const EDGE = /^[\u3000 ・]+|[\u3000 ・]+$/g

export function cjkLang(run) {
  if (KANA.test(run)) return 'ja'
  if (HANGUL.test(run)) return 'ko'
  if (CJK_CHAR.test(run)) return 'zh'
  return null
}

let TRANSLATIONS = {}

// Returns the English rendering for an exact run, or undefined.
export function translationFor(run) {
  const hit = TRANSLATIONS[run]
  if (typeof hit === 'string') return hit || undefined
  return hit && hit.en ? hit.en : undefined
}

export async function loadTranslations() {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/translations.json`,
      {
        cache: 'no-store',
      },
    )
    if (!res.ok) return {}
    const json = await res.json()
    TRANSLATIONS = json && json.runs ? json.runs : {}
  } catch {
    TRANSLATIONS = {} // absent or malformed → fall back to showing originals
  }
  return TRANSLATIONS
}

// Splits a string into { text, lang } segments. lang is null for Latin runs.
export function segmentCjk(text) {
  const str = String(text ?? '')
  if (!str || !CJK_CHAR.test(str)) return [{ text: str, lang: null }]

  // Pass 1 — quoted spans, recorded by index so pass 2 can skip them.
  const marks = []
  QUOTE_SPAN.lastIndex = 0
  for (const m of str.matchAll(QUOTE_SPAN)) {
    if (CJK_CHAR.test(m[0])) marks.push([m.index, m.index + m[0].length, m[0]])
  }

  // Pass 2 — CJK runs in the remainder, with the quoted spans blanked out so
  // indices still line up.
  let masked = str
  for (const [a, b] of marks)
    masked = masked.slice(0, a) + ' '.repeat(b - a) + masked.slice(b)
  CJK_RUN.lastIndex = 0
  for (const m of masked.matchAll(CJK_RUN)) {
    const raw = m[0]
    const lead = raw.length - raw.replace(/^[\u3000 ・]+/, '').length
    const key = raw.replace(EDGE, '')
    if (key && CJK_CHAR.test(key))
      marks.push([m.index + lead, m.index + lead + key.length, key])
  }

  marks.sort((x, y) => x[0] - y[0])
  const out = []
  let cursor = 0
  for (const [a, b, run] of marks) {
    if (a < cursor) continue // defensive: never emit overlapping segments
    if (a > cursor) out.push({ text: str.slice(cursor, a), lang: null })
    out.push({ text: run, lang: cjkLang(run) })
    cursor = b
  }
  if (cursor < str.length) out.push({ text: str.slice(cursor), lang: null })
  return out.length ? out : [{ text: str, lang: null }]
}

// One rendering plan for a possibly-multilingual string, shared by <Lang> and
// the static institution pages (vite.institutions.js), so the two never show
// the same reviewed text differently. Each segment is Latin text, or a CJK run
// with its English rendering from `lookup` (or none). `nested`: the run already
// sits inside parentheses in the source, so it is not wrapped again. `space`: a
// space goes before this segment because CJK needs none against Latin, but the
// English does ("審査AIシステム" → "review (審査) AI system").
export function langSegments(text, lookup) {
  const parts = segmentCjk(text)
  let depth = 0
  const nested = parts.map((seg) => {
    const before = depth
    if (!seg.lang)
      for (const ch of seg.text) {
        if (ch === '(' || ch === '（') depth++
        else if ((ch === ')' || ch === '）') && depth > 0) depth--
      }
    return before > 0
  })
  return parts.map((p, i) => {
    const prev = parts[i - 1]
    if (!p.lang) {
      const space = Boolean(
        prev?.lang && lookup(prev.text) && /^[A-Za-z0-9(“]/.test(p.text),
      )
      return { text: p.text, lang: null, space }
    }
    const en = lookup(p.text)
    if (!en) return { text: p.text, lang: p.lang, space: false }
    const space = Boolean(
      prev &&
      !prev.lang &&
      /[A-Za-z0-9)\]]$/.test(prev.text) &&
      /^[A-Za-z0-9"“(]/.test(en),
    )
    return { text: p.text, lang: p.lang, en, nested: nested[i], space }
  })
}

// ---------------------------------------------------------------------------
// Presentation-layer lookups. None of these files modifies institutions.json.
//   summaries.json    — bulleted digests of each row's reviewed rationale
//   homepages.json    — firm homepages derived from own-domain evidence URLs
//                       that already passed human review. A firm with no
//                       own-domain evidence gets no link rather than a guessed one.
//   descriptions.json — a one-line intro per row: who the firm is, read before
//                       what it does with AI
//   highlights.json   — the timeline entries that disclose something concrete
//   publishers.json   — who is behind each evidence URL, so a source link can
//                       say more than "source"
// All degrade the same way: absent or malformed → the lookup answers null / []
// and the feature simply does not render.
// ---------------------------------------------------------------------------
let SUMMARIES = {}
let TIMELINE_SUMMARIES = new Map()
let HOMEPAGES = {}
let MANUALLY_VERIFIED_HOMEPAGES = new Set()
let JOB_POSTINGS = []

export function summaryFor(name) {
  const s = SUMMARIES[name]
  return Array.isArray(s) && s.length ? s : null
}

export function timelineSummaryFor(institution, event) {
  return timelineSummary(TIMELINE_SUMMARIES, institution, event)
}

export async function loadTimelineSummaries() {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/event_summaries.json`,
      {
        cache: 'no-store',
      },
    )
    const data = res.ok ? await res.json() : null
    TIMELINE_SUMMARIES = indexTimelineSummaries(
      Array.isArray(data?.entries) ? data.entries : [],
    )
  } catch {
    TIMELINE_SUMMARIES = new Map()
  }
  return TIMELINE_SUMMARIES
}

// Every rationale digest uses one explicit evidence label followed by the full
// reviewed bullet. Keeping the original text intact makes the context auditable;
// the small, fixed label set gives all 111 institutions the same scan pattern.
export function summaryParts(text) {
  const value = String(text || '').trim()
  const lower = value.toLowerCase()
  const rules = [
    [/^(stops short|strongest evidence)/, 'Stage boundary'],
    [/^(confidence|evidence confidence)/, 'Evidence confidence'],
    [
      /(no public|no source|not publicly|absence|unconfirmed|only confirmed)/,
      'Evidence limit',
    ],
    [
      /(policy|governance|governed|oversight|human in the loop|human oversight)/,
      'Governance',
    ],
    [
      /(\b\d+%|percent|users|employees|staff|colleagues|firm-wide|enterprise-wide|daily use|adoption)/,
      'Adoption scale',
    ],
    [
      /(production|went live|launched|rolled out|deployed|shipped|in live use)/,
      'Production use',
    ],
    [
      /(pilot|explor|experiment|testing|proof of concept|poc)/,
      'Pilot activity',
    ],
    [
      /(chief ai|ai team|ai lab|task force|centre of excellence|center of excellence)/,
      'AI organization',
    ],
    [/(investment|portfolio|trading|research|deal|capital)/, 'Investment use'],
    [/(operations|workflow|client|legal|hr|customer service)/, 'Operating use'],
  ]
  const match = rules.find(([pattern]) => pattern.test(lower))
  return { title: match?.[1] || 'Adoption evidence', context: value }
}

export function jobPostingFor(institution, event) {
  return jobPostingIn(JOB_POSTINGS, institution, event)
}

// The pure lookups behind jobPostingFor / highlightFor / publisherFor take the
// data as an argument, so the static institution pages (vite.institutions.js)
// resolve every event exactly as the dashboard's drill-down does.
export function jobPostingIn(postings, institution, event) {
  return (
    postings.find(
      (posting) =>
        posting.institution === institution &&
        posting.date === event?.date &&
        posting.source_url === event?.source_url,
    ) || null
  )
}
export function homepageFor(name) {
  const h = HOMEPAGES[name]
  if (!h?.url) return null
  const manuallyVerified = MANUALLY_VERIFIED_HOMEPAGES.has(name)
  return {
    ...h,
    manually_verified: manuallyVerified,
    uncertain: Boolean(h.uncertain || (!h.derived_from && !manuallyVerified)),
    audit_note: manuallyVerified
      ? h.audit_note || ''
      : h.audit_note ||
        h.basis ||
        (!h.derived_from
          ? 'Homepage mapping is not supported by a reviewed evidence URL.'
          : ''),
  }
}

export async function loadSummaries() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/summaries.json`, {
      cache: 'no-store',
    })
    if (res.ok) {
      const j = await res.json()
      SUMMARIES = j && j.summaries ? j.summaries : {}
    }
  } catch {
    SUMMARIES = {}
  }
  return SUMMARIES
}

export async function loadJobPostings() {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/job_postings.json`,
      {
        cache: 'no-store',
      },
    )
    if (res.ok) {
      const j = await res.json()
      JOB_POSTINGS = Array.isArray(j?.postings) ? j.postings : []
    }
  } catch {
    JOB_POSTINGS = []
  }
  return JOB_POSTINGS
}

export async function loadHomepages() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/homepages.json`, {
      cache: 'no-store',
    })
    if (res.ok) {
      const j = await res.json()
      HOMEPAGES = j && j.homepages ? j.homepages : {}
      MANUALLY_VERIFIED_HOMEPAGES = new Set(
        Array.isArray(j?.manually_verified) ? j.manually_verified : [],
      )
    }
  } catch {
    HOMEPAGES = {}
    MANUALLY_VERIFIED_HOMEPAGES = new Set()
  }
  return HOMEPAGES
}

let DESCRIPTIONS = {}

// The intro text for a row, or null. `basis` and `source_url` travel in the same
// entry as the maintainer's audit trail and are never rendered.
export function descriptionFor(name) {
  const d = DESCRIPTIONS[name]
  return d && typeof d.text === 'string' && d.text.trim() ? d.text : null
}

export async function loadDescriptions() {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}data/descriptions.json`,
      { cache: 'no-store' },
    )
    if (res.ok) {
      const j = await res.json()
      DESCRIPTIONS = j && j.descriptions ? j.descriptions : {}
    }
  } catch {
    DESCRIPTIONS = {}
  }
  return DESCRIPTIONS
}

// Highlights: the entries in a timeline a reader should notice — a named tool in
// production, hard numbers, live capital, or (basis) an event the row's reviewed
// rationale names as a ground for its stage where none of the other three
// applies. An entry is keyed by the event's own identity (row name + verbatim
// date + verbatim source_url), so the file never needs an event id that
// institutions.json does not have; event_prefix disambiguates only when a row
// cites one source twice on one date. "Key evidence" is not a new judgement: it
// is exactly the events flagged in highlights.json, a reviewed file.
export const HIGHLIGHT_LABELS = {
  tool: 'Key evidence · new tool',
  metric: 'Key evidence · numbers disclosed',
  capital: 'Key evidence · live capital',
  basis: 'Key evidence · stage basis',
}

// "2 key events", shared by the stage-grid card, the drill-down's tag line and
// the static page so the three cannot drift.
export function keyEventsLabel(n) {
  return `${n} key event${n === 1 ? '' : 's'}`
}

// The timeline opens on the newest TIMELINE_PREVIEW events plus every key event,
// in date order; the rest wait behind one "Show all N" control. Takes the
// highlight lookup per event (newest first) and answers, per event, whether it
// is in view as the view opens. No key event is ever hidden.
export const TIMELINE_PREVIEW = 3
export function timelineInView(highlights, preview = TIMELINE_PREVIEW) {
  return highlights.map((h, i) => i < preview || Boolean(h))
}

// The summary bullets as Findings: every bullet in order, except the first
// "Stage boundary" bullet ("Stops short of …"), which is set apart as the limit.
export function splitFindings(bullets) {
  const list = Array.isArray(bullets) ? bullets : []
  const at = list.findIndex((b) => summaryParts(b).title === 'Stage boundary')
  return {
    items: list.filter((_, i) => i !== at),
    limit: at < 0 ? null : list[at],
  }
}

// The bolding rule. Headings carry their own weight; inside running text at most
// ONE span per line is bold: the first figure (a number with its currency or
// unit, "25", "$415B", "50-plus"). Dates, years, names and evidence labels are
// never bold — a name in a line cannot be told apart from a vendor's or a
// company's by text alone, so names are not emphasised. A line with CJK text
// gets no bold, so a translated run is never split.
const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December'
const MONTH_AFTER = new RegExp(`^\\s+(${MONTHS})\\b`)
const MONTH_BEFORE = new RegExp(`\\b(${MONTHS})\\s+$`)

// [start, end) of the one span to bold in `text`, or null.
export function emphasisSpan(text) {
  const s = String(text ?? '')
  if (!s || cjkLang(s)) return null
  const fig =
    /(?:US\$|[$£€])?\d[\d,.]*(?:[/–-]\d+)?(?:%|x\b|-plus|\+|[BMTK]\b| (?:billion|million|trillion)\b)?/g
  for (let m; (m = fig.exec(s));) {
    if (/[\w§/–-]/.test(s[m.index - 1] || '')) continue // inside a word or code
    const tok = m[0].replace(/[.,]+$/, '')
    if (/^(19|20)\d\d([/–-]\d+)?$/.test(tok)) continue // a year or financial year
    if (MONTH_AFTER.test(s.slice(m.index + tok.length))) continue // "24 September"
    if (MONTH_BEFORE.test(s.slice(0, m.index))) continue // "September 24"
    return [m.index, m.index + tok.length]
  }
  return null
}

let HIGHLIGHTS = []

// The highlight for one event of one row, or null.
export function highlightFor(instName, ev) {
  return highlightIn(HIGHLIGHTS, instName, ev)
}

// Key events of a row as the drill-down counts them: highlighted timeline events
// (job postings sit in their own section and are not counted).
export function keyEventCount(inst) {
  return (inst?.events || []).filter(
    (ev) => !jobPostingFor(inst.name, ev) && highlightFor(inst.name, ev),
  ).length
}

// Every marker on one event, in the order of HIGHLIGHT_LABELS (tool, metric,
// capital, basis; an unknown kind last). One event can carry more than one
// marker; the first is its primary kind (the box's data-highlight), and each
// marker shows its own kind and label.
const KIND_ORDER = Object.keys(HIGHLIGHT_LABELS)
export function highlightsIn(highlights, instName, ev) {
  if (!ev) return []
  const rank = (k) => {
    const i = KIND_ORDER.indexOf(k)
    return i < 0 ? KIND_ORDER.length : i
  }
  return highlights
    .filter(
      (h) =>
        h.institution === instName &&
        h.date === ev.date &&
        h.source_url === ev.source_url &&
        (!h.event_prefix || String(ev.event || '').startsWith(h.event_prefix)),
    )
    .sort((a, b) => rank(a.kind) - rank(b.kind))
}

export function highlightsFor(instName, ev) {
  return highlightsIn(HIGHLIGHTS, instName, ev)
}

// The primary marker of one event, or null.
export function highlightIn(highlights, instName, ev) {
  return highlightsIn(highlights, instName, ev)[0] || null
}

// An entry missing one of its match keys could only ever match by accident
// (undefined === undefined), and one without a kind has no label to show, so
// both are dropped at the door rather than rendered half-formed.
export function cleanHighlights(j) {
  return (j && Array.isArray(j.highlights) ? j.highlights : []).filter(
    (h) =>
      h &&
      typeof h.institution === 'string' &&
      typeof h.date === 'string' &&
      typeof h.source_url === 'string' &&
      typeof h.kind === 'string',
  )
}

export async function loadHighlights() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/highlights.json`, {
      cache: 'no-store',
    })
    if (res.ok) {
      const j = await res.json()
      HIGHLIGHTS = cleanHighlights(j)
    }
  } catch {
    HIGHLIGHTS = [] // absent or malformed → nothing is boxed
  }
  return HIGHLIGHTS
}

// Publishers: who is behind an evidence URL. A source link used to say only
// "source"; naming the publisher — and, off the press, the medium — lets a
// reader weigh an item before opening it. `press` carries no medium tag because
// the outlet's name is the whole story.
export const MEDIUM_LABELS = {
  firm: 'firm site',
  vendor: 'vendor',
  press: null,
  wire: 'wire',
  transcript: 'transcript',
  filing: 'filing',
  podcast: 'podcast',
}

// Display tag for a medium, or null. A medium outside the table renders verbatim
// rather than vanishing — the same fallback the type and outcome labels use.
// hasOwnProperty, not `in`: a medium must never resolve to Object.prototype.
export function mediumLabel(medium) {
  if (!medium) return null
  return Object.prototype.hasOwnProperty.call(MEDIUM_LABELS, medium)
    ? MEDIUM_LABELS[medium]
    : medium
}

let PUBLISHERS = { rules: [], publishers: {} }

// { name, medium } for a URL, or null when it does not parse. Path rules go
// first (investing.com/news/transcripts/ is a transcript; the rest of the site
// is press), then the host table, walking up one label at a time so
// news.microsoft.com resolves through microsoft.com. An unknown host still
// answers with its bare hostname — honest, if not pretty.
export function publisherFor(url) {
  return publisherIn(PUBLISHERS, url)
}

export function publisherIn(table, url) {
  let u
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '')
  const rule = table.rules.find(
    (r) => r && r.host === host && u.pathname.startsWith(r.path_prefix || ''),
  )
  if (rule) return { name: rule.name || host, medium: rule.medium || null }
  for (let h = host; ;) {
    const hit = table.publishers[h]
    if (hit) return { name: hit.name || host, medium: hit.medium || null }
    const cut = h.indexOf('.')
    if (cut < 0 || !h.includes('.', cut + 1)) break // fewer than two dots left
    h = h.slice(cut + 1)
  }
  return { name: host, medium: null }
}

export function cleanPublishers(j) {
  return {
    rules: j && Array.isArray(j.rules) ? j.rules : [],
    publishers:
      j && j.publishers && typeof j.publishers === 'object' ? j.publishers : {},
  }
}

export async function loadPublishers() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/publishers.json`, {
      cache: 'no-store',
    })
    if (res.ok) {
      const j = await res.json()
      PUBLISHERS = cleanPublishers(j)
    }
  } catch {
    PUBLISHERS = { rules: [], publishers: {} } // → bare hostnames, no tags
  }
  return PUBLISHERS
}

// The region filter is keyed by group id ('middle-east'), while the map and its
// legend work in region labels ('Middle East'). These two translate between them
// so neither side has to know the other's vocabulary.
export function regionGroupKey(label) {
  const hit = Object.entries(REGION_GROUPS).find(
    ([, g]) => g.regions && g.regions.length === 1 && g.regions[0] === label,
  )
  return hit ? hit[0] : 'all'
}
export function regionLabelFromKey(key) {
  const g = REGION_GROUPS[key]
  return g && g.regions && g.regions.length === 1 ? g.regions[0] : null
}

// The six region buckets, in a fixed order. Both the map and the region pills
// read this, so a colour always means the same region wherever it appears.
export const REGION_LABELS = [
  'US',
  'Canada',
  'Europe',
  'Asia',
  'Middle East',
  'Other',
]

// Categorical palette — identity, not magnitude, so one hue per region rather
// than steps of one hue. Chosen by search against the dataviz validator on the
// dark surface with the ALL-PAIRS pairlist (a map shows all six at once, so
// adjacent-only would be the wrong test) and it passes every check: lightness
// band, chroma floor, all-pairs CVD ΔE 10.1 (target 8), normal-vision ΔE 21.0
// (hard floor 15), and 3:1 contrast against the surface. US keeps the site's
// amber so the dashboard's own identity survives.
export const REGION_COLORS = {
  US: '#ce7e2c',
  Canada: '#586800',
  Europe: '#0066a4',
  Asia: '#a03a6a',
  'Middle East': '#a07ee0',
  Other: '#00ac94',
}

// Text on a region-coloured fill (the active region pill). Three of the six fills
// are too dark for the page's near-black text (Canada 3.18:1, Europe 3.22:1, Asia
// 3.10:1) and three too light for white, so each takes whichever clears 4.5:1:
// dark ≥ 6.15:1 on US / Middle East / Other, white ≥ 6.11:1 on the rest.
export const REGION_INK = {
  US: '#0a0b0d',
  Canada: '#ffffff',
  Europe: '#ffffff',
  Asia: '#ffffff',
  'Middle East': '#0a0b0d',
  Other: '#0a0b0d',
}

// A link target from the data files, only if it is a plain https URL;
// anything else (javascript:, data:, http:) gives null and renders as no link
// or plain text. The same rule as safeHref() in vite.institutions.js, so the
// dashboard and the static pages link exactly the same URLs.
export const safeHref = (u) =>
  /^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? u : null

// The tools chart on the home page reads data/tools.json, an optional
// presentation file written only after human approval. Absent or malformed →
// null, and the chart does not render. Fetched once per visit.
let toolsPromise = null
export function loadTools() {
  toolsPromise ??= fetch(`${import.meta.env.BASE_URL}data/tools.json`, {
    cache: 'no-store',
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((j) => cleanTools(j))
    .catch(() => null)
  return toolsPromise
}

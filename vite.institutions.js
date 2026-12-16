// One static page per classified institution, plus an index page, written at
// build time into docs/institutions/. They exist for readers that arrive from a
// search for a named institution ("<name> AI adoption") and for readers that do
// not run JavaScript: React never mounts here. Every word on a page comes from a
// human-reviewed field of institutions.json or from the reviewed presentation
// layer (descriptions, summaries, translations, homepages, stage definitions).
// The auto fields written by monitor.py (latest_signal, latest_date and the
// top-level source_url) are never rendered: they are not reviewed.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  HIGHLIGHT_LABELS,
  STAGES,
  STAGE_GLOSS,
  STAGE_LABELS,
  TYPE_LABELS,
  aumUsdApprox,
  cjkLang,
  cleanHighlights,
  cleanPublishers,
  dateSortKey,
  emphasisSpan,
  highlightsIn,
  jobPostingIn,
  keyEventsLabel,
  langSegments,
  mediumLabel,
  publisherIn,
  splitFindings,
  summaryParts,
  timelineInView,
} from './src/data.js'
import { indexTimelineSummaries, timelineSummary } from './src/timeline.js'
import { dashboardPath, institutionPath, institutionSlug } from './src/slug.js'

const SITE = 'https://ai-adoption-in-finance.org'
const DOI = 'https://doi.org/10.5281/zenodo.22247885'
const REPO = 'https://github.com/jima1835/ai-adoption-in-finance'
const TYPE_NOUN = {
  pension: 'pension fund',
  'sovereign-wealth': 'sovereign wealth fund',
  endowment: 'endowment',
  'asset-manager': 'asset manager',
  'hedge-fund': 'hedge fund',
  'proprietary-trading': 'proprietary trading firm',
}
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const CONFIDENCE = { high: 'high', med: 'medium', low: 'low' }
const article = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a')

// The presentation layer degrades the way the dashboard's does (CLAUDE.md): a
// missing or malformed file reads as empty, the feature it feeds does not
// render, and the build says so instead of failing.
export function loadPresentation(rootDir) {
  const read = (f) => {
    const path = join(rootDir, 'data', f)
    try {
      const j = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
      if (j && typeof j === 'object') return j
    } catch {
      // fall through to the warning
    }
    console.warn(
      `[institutions] data/${f} missing or malformed: rendering without it`,
    )
    return {}
  }
  const obj = (v) => (v && typeof v === 'object' ? v : {})
  const list = (v) => (Array.isArray(v) ? v : [])
  const homepages = read('homepages.json')
  const digests = read('event_summaries.json')
  return {
    descriptions: obj(read('descriptions.json').descriptions),
    summaries: obj(read('summaries.json').summaries),
    translations: obj(read('translations.json').runs),
    stageDefs: obj(read('stage_definitions.json')),
    homepages: obj(homepages.homepages),
    eventSummaries: indexTimelineSummaries(list(digests.entries)),
    highlights: cleanHighlights(read('highlights.json')),
    publishers: cleanPublishers(read('publishers.json')),
    jobPostings: list(read('job_postings.json').postings),
    manuallyVerified: new Set(
      Array.isArray(homepages.manually_verified)
        ? homepages.manually_verified
        : [],
    ),
  }
}

// Only https links are rendered; anything else (javascript:, data:, http:)
// shows as text. checkRows() fails the build on such a source URL first.
const safeHref = (u) =>
  /^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? u : null

// The dashboard's <Lang> (src/components/Lang.jsx) as static HTML, from the
// same langSegments() plan: a CJK run with a reviewed English rendering shows
// the English, then the original for the record; a run without one shows the
// original. Either way the original carries its lang.
export function langHtml(text, translations) {
  const lookup = (run) => {
    const hit = translations[run]
    return (typeof hit === 'string' ? hit : hit?.en) || undefined
  }
  return langSegments(text, lookup)
    .map((g) => {
      const glue = g.space ? ' ' : ''
      if (!g.lang) return glue + esc(g.text)
      if (!g.en) return `<span lang="${g.lang}">${esc(g.text)}</span>`
      // The same elements <Lang> renders: a wrapper, the English, and the
      // original in a dimmed, unvoiced span.
      const orig = g.nested ? esc(g.text) : `(${esc(g.text)})`
      return `<span>${glue}${esc(g.en)} <span class="orig" lang="${g.lang}" aria-hidden="true">${orig}</span></span>`
    })
    .join('')
}

// A row's name can itself carry CJK ("High-Flyer (幻方量化)"): mark it the same way.
export const nameHtml = (name) => langHtml(name, {})

function verifiedHomepage(p, name) {
  const h = p.homepages[name]
  if (!h?.url || h.uncertain || !safeHref(h.url)) return null
  return h.derived_from || p.manuallyVerified.has(name) ? h.url : null
}

// Names a reader might search for: the reviewed aliases, minus the name itself,
// an alias the name already shows in parentheses ("High-Flyer (幻方量化)"), and
// case-insensitive repeats. A shorter alias inside the name ("PRIM" in
// "MassPRIM", 幻方 in 幻方量化) is a different search term and stays.
// Native-script names are kept apart so they can carry their lang.
export function aliasesOf(row) {
  const name = row.name.toLowerCase()
  const seen = new Set([name])
  const native = []
  const latin = []
  for (const a of row.aliases ?? []) {
    const key = a.trim().toLowerCase()
    if (!key || seen.has(key) || name.includes(`(${key})`)) continue
    seen.add(key)
    ;(cjkLang(a) ? native : latin).push(a.trim())
  }
  return { native, latin }
}

// The pages wear the dashboard's own stylesheet (the hashed CSS asset the build
// just wrote, passed in as `css`), so the header, the panel, the stage badge and
// the timeline look the same on both by construction. This inline block only lays
// out what the dashboard has no equivalent for: the page column, the breadcrumb,
// the prose on the index and 404 pages, and the closing "About" block.
const PAGE_CSS = `
.page-main{max-width:780px;margin:0 auto;padding:20px 20px 48px}
.page-crumbs{font-family:var(--mono);font-size:var(--fs-small);color:var(--text-faint);margin:4px 0 16px}
.page-crumbs a{color:var(--text-dim)}
.brand-title a{color:inherit;text-decoration:none}
.page-panel{box-shadow:none}
.page-lede{max-width:var(--measure);color:var(--text);font-size:var(--fs-body);line-height:1.55;margin:14px 0 0}
.page-panel .aka{margin:4px 0 0}
.page-prose h1{font-family:var(--mono);font-size:var(--fs-title);letter-spacing:-.01em;margin:8px 0 12px}
.page-prose h2{font-family:var(--mono);font-size:var(--fs-small);font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--text-dim);margin:28px 0 8px}
.page-prose p,.page-prose li{color:var(--text-dim)}
.page-prose a,.page-about a,.page-lede a{text-decoration:underline}
.page-about{max-width:780px;margin:0 auto;padding:0 20px 24px;font-size:var(--fs-small);color:var(--text-dim)}
.page-about h2{font-family:var(--mono);font-size:var(--fs-small);font-weight:600;text-transform:uppercase;letter-spacing:.06em;margin:0 0 8px}
`.trim()

const NAV = [
  ['Home', '/'],
  ['Dashboard', '/#/dashboard'],
  ['Institutions', '/institutions/'],
  ['Methodology', '/#/methodology'],
  ['Releases', '/#/releases'],
  ['About', '/#/about'],
]

// The dashboard's header (src/components/Header.jsx) as links: the same brand
// and nav, without the live timestamps. The brand is not a heading here, so each
// page keeps one h1, its own.
const header = (path) => `<header class="site-header">
<div class="header-top">
<div class="brand">
<span class="brand-mark" aria-hidden="true">◢</span>
<div>
<p class="brand-title"><a href="/">AI Adoption in Finance</a></p>
<p class="brand-sub">Where institutional investors sit on AI adoption — by stage, from public sources.</p>
</div>
</div>
<nav class="nav" aria-label="Site">
${NAV.map(([label, href]) => `<a class="nav-link" href="${href}"${href === path ? ' aria-current="page" data-active="true"' : ''}>${label}</a>`).join('\n')}
</nav>
</div>
</header>`

// notFound: the 404 page. It is served at any missing address, so it carries
// no canonical, no og:url and no JSON-LD, and asks not to be indexed.
function page({
  title,
  description,
  path,
  jsonLd,
  body,
  css,
  notFound = false,
  script = '',
}) {
  const url = `${SITE}${path}`
  const ld = notFound
    ? ''
    : `<script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c')}\n</script>`
  const sheet = /^\/assets\/[\w.-]+\.css$/.test(css ?? '')
    ? `<link rel="stylesheet" href="${css}" />\n`
    : ''
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
${notFound ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`}
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<meta name="color-scheme" content="dark" />
<meta name="theme-color" content="#0a0b0d" />
<meta name="author" content="Jiajun Ma" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="AI Adoption in Finance" />
${notFound ? '' : `<meta property="og:url" content="${url}" />\n`}<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${SITE}/og.png" />
<meta name="twitter:card" content="summary_large_image" />
${sheet}<style>${PAGE_CSS}</style>
${ld}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${header(path)}
<main id="main" class="page-main">
<nav class="page-crumbs" aria-label="Breadcrumb"><a href="/">AI Adoption in Finance</a> › <a href="/institutions/">Institutions</a></nav>
${body}
</main>
<section class="page-about" aria-labelledby="about-record">
<h2 id="about-record">About this record</h2>
<p>Part of <a href="/">AI Adoption in Finance</a>, a public, human-reviewed classification of how institutional investors use AI internally, on a four-stage bar (exploring, piloting, scaling, embedded) built from public sources only. An AI research agent drafts each row; a human checks it against its cited sources before it publishes. The stage describes the public record, not everything the institution does.</p>
<p><a href="${REPO}/blob/main/METHODOLOGY.md">Methodology</a> · <a href="/data/institutions.json">institutions.json</a> · <a href="${DOI}">Zenodo archive (DOI 10.5281/zenodo.22247885)</a> · <a href="${REPO}">Source on GitHub</a></p>
<p>Code MIT, data CC BY 4.0. Not investment, legal or other professional advice.</p>
</section>
<footer class="site-footer">
<span>Built by <a class="footer-name" href="https://jiajunma.com/">Jiajun Ma</a> (<a href="https://orcid.org/0009-0003-7641-7443">ORCID</a>)</span>
<span class="footer-sep" aria-hidden="true">·</span>
<a class="footer-link" href="${REPO}">Source on GitHub</a>
<span class="footer-sep" aria-hidden="true">·</span>
<span class="footer-muted">A personal, non-commercial, open-source project. Classifications rest only on public sources.</span>
<span class="footer-sep" aria-hidden="true">·</span>
<span class="footer-muted">Questions: <span class="contact-address">info[at]ai-adoption-in-finance.org</span></span>
</footer>
${script}</body>
</html>
`
}

// A source link, as the drill-down's SourceLink renders it: the publisher's
// name and, off the press, the medium.
function sourceLink(href, context, p) {
  const pub = publisherIn(cleanPublishers(p.publishers), href)
  const tag = mediumLabel(pub?.medium)
  return `<a class="tl-source" href="${esc(href)}" target="_blank" rel="noreferrer">${nameHtml(pub?.name || 'source')}${tag ? `<span class="tl-medium" aria-hidden="true"> · ${esc(tag)}</span>` : ''} <span aria-hidden="true">↗</span><span class="sr-only">${tag ? `, ${esc(tag)}` : ''}, for ${esc(context)} — opens in a new tab</span></a>`
}

const latestBadge =
  '<span class="tl-badge"><span aria-hidden="true">⚡</span> latest<span class="sr-only"> signal</span></span>'

// The dashboard's Emph (DrillDown.jsx) as HTML: the bolding rule, at most one
// bold span per line (emphasisSpan in src/data.js).
function emphHtml(text, L) {
  const span = emphasisSpan(text)
  if (!span) return L(text)
  const [a, b] = span
  return `${L(text.slice(0, a))}<b>${esc(text.slice(a, b))}</b>${L(text.slice(b))}`
}

// One page per row. Below the head, the sections are the drill-down's
// (src/components/DrillDown.jsx), in its order, with its classes and from the
// same lookups: Findings (labelled summary bullets, the boxed limit, links to the
// key events), use cases, timeline (key events in full, the rest one line each,
// "Show all N"), job postings, the full rationale folded.
// tests/page_parity.test.mjs renders both and requires the same text, section by
// section. What the page adds is for readers who arrive from search: a sentence
// that states the stage in words, the names the institution is also known as,
// the stage definition, and the row's footnote (the scope calls), folded — the
// dashboard does not show it, so this page is where it stays public.
// Everything is in the HTML; "Show all N" works without JavaScript.
export function institutionPage(row, p) {
  const path = institutionPath(row.name)
  const stage = cap(row.stage)
  const all = (row.events ?? [])
    .slice()
    .sort((a, b) => dateSortKey(b.date) - dateSortKey(a.date))
  const postingOf = (e) => jobPostingIn(p.jobPostings ?? [], row.name, e)
  const events = all.filter((e) => !postingOf(e))
  const postings = all.filter(postingOf)
  const latest = all[0]
  const isLatest = (e) =>
    e === latest ||
    (e?.date === latest?.date && e?.source_url === latest?.source_url)
  // All markers per event (kind order); the first is the event's primary kind.
  const markers = events.map((e) =>
    highlightsIn(p.highlights ?? [], row.name, e),
  )
  const highlights = markers.map((m) => m[0] || null)
  const inView = timelineInView(highlights)
  const nKey = highlights.filter(Boolean).length
  const years = all
    .map((e) => String(e.date).slice(0, 4))
    .filter((y) => /^\d{4}$/.test(y))
    .sort()
  const since = years[0]
  const noun = TYPE_NOUN[row.type] ?? 'institutional investor'
  const { native, latin } = aliasesOf(row)
  const desc = p.descriptions[row.name]?.text ?? ''
  const home = verifiedHomepage(p, row.name)
  const def = p.stageDefs[row.stage]
  const where = [row.region, row.aum && `AUM ${row.aum}`]
    .filter(Boolean)
    .join(', ')
  const L = (t) => langHtml(t, p.translations)

  // The site name goes only where the title stays short enough to show whole.
  const base = `${row.name} AI adoption: ${stage} stage`
  const title = base.length <= 45 ? `${base} | AI Adoption in Finance` : base
  const conf = CONFIDENCE[row.confidence] ?? 'unstated'
  const description =
    `${row.name} AI adoption: ${row.stage} stage, ${conf} confidence. ${desc}`.trim()
  const sources = `${all.length} dated public source${all.length === 1 ? '' : 's'}`

  const lede = `${nameHtml(row.name)} is ${article(noun)} ${esc(noun)}${where ? ` (${L(where)})` : ''}. On the public record, its internal adoption of artificial intelligence (AI) sits at the <strong>${esc(stage)}</strong> stage of four, with ${esc(conf)} confidence in the evidence. ${row.as_of_reviewed ? `A human last reviewed this classification on ${esc(row.as_of_reviewed)}. ` : ''}The evidence is ${sources}${since ? ` from ${since} onward` : ''}, listed below with links.`

  const dot = '<span class="card-dot" aria-hidden="true">·</span>'
  const approx = aumUsdApprox(row.aum)
  const tags = [
    `<span>${esc(TYPE_LABELS[row.type] || row.type || '')}</span>`,
    row.region ? `<span>${esc(row.region)}</span>` : '',
    row.aum
      ? `<span>AUM ${L(row.aum)}${approx ? `<span class="aum-approx"> ${esc(approx)}<span class="sr-only"> approximate USD at static FX</span></span>` : ''}</span>`
      : '',
    row.confidence
      ? `<span><span class="conf-dot" data-conf="${esc(row.confidence)}" aria-hidden="true"></span> ${esc(row.confidence)} evidence confidence<span class="sr-only"> in the public evidence for this stage</span></span>`
      : '',
    `<span>Reviewed ${esc(row.as_of_reviewed || '—')}<span class="sr-only"> — date a human last reviewed this classification</span></span>`,
    nKey
      ? `<span class="key-count"><span class="key-mark" aria-hidden="true"></span>${esc(keyEventsLabel(nKey))}</span>`
      : '',
    home
      ? `<a class="firm-link" href="${esc(home)}" target="_blank" rel="noreferrer">Official website<span class="firm-link-mark" aria-hidden="true">↗</span><span class="sr-only"> — opens in a new tab</span></a>`
      : '',
    `<a href="${dashboardPath(row.name)}">Read more on the interactive dashboard</a>`,
  ]
    .filter(Boolean)
    .join(dot)

  const head = [
    '<div class="modal-head">',
    `<div class="modal-title-row"><h1 class="modal-name">${nameHtml(row.name)} AI adoption</h1><span class="badge" data-stage="${esc(row.stage)}" data-size="lg">${esc(STAGE_LABELS[row.stage] || row.stage)}</span>${STAGE_GLOSS[row.stage] ? `<span class="modal-gloss">${esc(STAGE_GLOSS[row.stage])}</span>` : ''}</div>`,
    native.length
      ? `<p class="modal-note aka">${native.map((n) => `<span lang="${cjkLang(n)}">${esc(n)}</span>`).join(' · ')}</p>`
      : '',
    latin.length
      ? `<p class="modal-note aka">Also known as: ${latin.map(esc).join(' · ')}</p>`
      : '',
    desc ? `<p class="modal-intro">${L(desc)}</p>` : '',
    `<div class="modal-tags">${tags}</div>`,
    `<p class="page-lede">${lede}</p>`,
    '</div>',
  ]

  const useCases = row.use_cases?.length
    ? `<section class="modal-section use-cases-section">
<h2 class="modal-label">Use cases</h2>
<ul class="use-cases">
${row.use_cases.map((u) => `<li>${L(u)}</li>`).join('\n')}
</ul>
</section>`
    : ''

  // A key event in full; every other event one line whose title opens the
  // digest and the full note. Held-back events carry data-more and show when
  // the "Show all" disclosure after the list is open (CSS :has, no script).
  const renderItem = (e, i) => {
    const hl = highlights[i]
    const d = timelineSummary(p.eventSummaries ?? new Map(), row.name, e)
    const href = safeHref(e.source_url)
    const points = `<ul class="tl-points">${d.bullets.map((b) => `<li>${emphHtml(b, L)}</li>`).join('')}</ul>`
    const source = href ? sourceLink(href, e.date, p) : ''
    const note = d.summarized ? `<p>${L(e.event)}</p>` : ''
    const content = hl
      ? [
          '<div class="tl-content">',
          ...markers[i].map(
            (m) =>
              `<span class="tl-tags"><span class="tl-kind">${esc(HIGHLIGHT_LABELS[m.kind] || m.kind)}</span></span>${m.label ? `<p class="tl-label">${L(m.label)}</p>` : ''}`,
          ),
          `<h3 class="tl-title">${L(d.title)}</h3>`,
          points,
          `<div class="tl-links">${source}${d.summarized ? `<details class="tl-full"><summary>Full source note</summary>${note}</details>` : ''}</div>`,
          '</div>',
        ]
      : [
          '<div class="tl-content">',
          `<details class="tl-full"><summary><span class="tl-title">${L(d.title)}</span></summary>${points}${note}</details>`,
          source,
          '</div>',
        ]
    return [
      `<li class="tl-item" id="tl-ev-${i}" tabindex="-1"${isLatest(e) ? ' data-latest="true"' : ''}${hl ? ` data-highlight="${esc(hl.kind)}"` : ' data-line="true"'}${inView[i] ? '' : ' data-more="true"'} data-summarized="${d.summarized}">`,
      `<span class="tl-when"><span class="tl-date">${esc(e.date)}</span>${isLatest(e) ? latestBadge : ''}</span>`,
      '<span class="tl-rail" aria-hidden="true"><span class="tl-dot"></span></span>',
      ...content,
      '</li>',
    ]
      .filter(Boolean)
      .join('\n')
  }
  const nMore = inView.filter((v) => !v).length
  const more = nMore
    ? `\n<details class="tl-more"><summary>Show all ${events.length} events<span class="sr-only"> (${nMore} more)</span></summary></details>`
    : ''
  const timeline = `<section class="modal-section timeline-section">
<h2 class="modal-label">Timeline <span class="modal-label-count">${events.length}</span></h2>
${events.length ? `<ol class="timeline">\n${events.map(renderItem).join('\n')}\n</ol>${more}` : '<p class="td-empty">No dated public events recorded yet.</p>'}
</section>`

  const jobs = postings.length
    ? `<section class="modal-section">
<h2 class="modal-label">Job postings <span class="modal-label-count">${postings.length}</span></h2>
<p class="modal-note">Advertised roles are hiring signals. They do not prove the work has shipped or that a candidate was hired.</p>
<ul class="job-list">
${postings
  .map((e) => {
    const job = postingOf(e)
    const href = safeHref(e.source_url)
    return `<li class="job-item"${isLatest(e) ? ' data-latest="true"' : ''}><span class="job-date">${esc(e.date)}${isLatest(e) ? latestBadge : ''}</span><div class="job-body"><strong class="job-title">${esc(job.role)}</strong><ul class="tl-points job-wording"><li>${L(job.ai_wording)}</li></ul>${href ? sourceLink(href, `the ${e.date} job posting`, p) : ''}</div></li>`
  })
  .join('\n')}
</ul>
</section>`
    : ''

  const summary = p.summaries[row.name]
  const bullets = Array.isArray(summary) ? summary : []
  const { items: findingItems, limit } = splitFindings(bullets)
  const keyLinks = events
    .map((e, i) => ({ e, i }))
    .filter(({ i }) => highlights[i])
    .map(
      ({ e, i }) =>
        `<li><a class="key-jump" href="#tl-ev-${i}"><span class="key-mark" aria-hidden="true"></span><span class="key-jump-date">${esc(e.date)}</span> <span class="key-jump-title">${L(highlights[i].label || timelineSummary(p.eventSummaries ?? new Map(), row.name, e).title)}</span></a></li>`,
    )
    .join('')
  const findings = bullets.length
    ? `<section class="modal-section findings-section">
<h2 class="modal-label">Findings <span class="modal-label-count">${bullets.length}</span></h2>
<ul class="why-bullets">
${findingItems.map((b) => `<li><span class="why-label">${esc(summaryParts(b).title)}</span> <span>${emphHtml(summaryParts(b).context, L)}</span></li>`).join('\n')}
</ul>
${limit ? `<p class="why-limit"><span class="why-label">${esc(summaryParts(limit).title)}</span> <span>${L(limit)}</span></p>\n` : ''}${keyLinks ? `<nav class="key-jumps" aria-label="Key events"><span class="key-jumps-label" aria-hidden="true">Key events</span><ul>${keyLinks}</ul></nav>\n` : ''}</section>`
    : ''
  const why = `<section class="modal-section why-section">
<details class="why-full"><summary>Why this stage</summary><p class="modal-rationale">${L(row.rationale)}</p></details>
${row.footnote ? `<details class="why-full scope-full"><summary>What was seen but not counted</summary><div class="modal-footnote"><p>${L(row.footnote)}</p></div></details>\n` : ''}${def ? `<p class="modal-note">${esc(stage)}, as this classification defines it: ${esc(def)}</p>\n` : ''}</section>`

  const body = [
    '<article class="modal page-panel">',
    ...head,
    findings,
    useCases,
    timeline,
    jobs,
    why,
    '</article>',
  ]
    .filter(Boolean)
    .join('\n')

  const shownNames = [...native, ...latin]
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${SITE}${path}#page`,
    url: `${SITE}${path}`,
    name: title,
    inLanguage: 'en',
    dateModified: row.as_of_reviewed,
    isPartOf: { '@id': `${SITE}/#dataset` },
    about: {
      '@type': 'Organization',
      name: row.name,
      ...(shownNames.length ? { alternateName: shownNames } : {}),
      ...(home ? { url: home } : {}),
    },
  }

  return {
    path,
    lastmod: row.as_of_reviewed,
    html: page({ title, description, path, jsonLd, body, css: p.css }),
  }
}

export function institutionIndex(rows, built, css) {
  const byStage = Object.fromEntries(STAGES.map((s) => [s, []]))
  for (const r of rows) byStage[r.stage]?.push(r.name)
  const lists = STAGES.slice()
    .reverse()
    .filter((s) => byStage[s].length)
    .map((s) => {
      const items = byStage[s]
        .sort((a, b) => a.localeCompare(b, 'en'))
        .map(
          (n) => `<li><a href="${institutionPath(n)}">${nameHtml(n)}</a></li>`,
        )
        .join('\n')
      return `<h2>${cap(s)} (${byStage[s].length})</h2>\n<ul>\n${items}\n</ul>`
    })
    .join('\n')
  const path = '/institutions/'
  const title = 'AI adoption by institution | AI Adoption in Finance'
  const description = `AI adoption at ${rows.length} named institutional investors (pension funds, sovereign wealth funds, endowments, asset managers, hedge funds and proprietary trading firms), each on its own page with its stage and public sources.`
  const body = `<div class="page-prose">
<h1>AI adoption by institution</h1>
<p>${rows.length} institutional investors, each with a page giving its stage of internal AI adoption, the confidence in the evidence, the date a human last reviewed it, and every dated public source behind it. Grouped by stage, furthest along first.</p>
${lists}
</div>`
  return {
    path,
    // The index changes only when a row does: date it by the newest review.
    lastmod:
      rows
        .map((r) => r.as_of_reviewed)
        .filter(Boolean)
        .sort()
        .at(-1) ?? built,
    html: page({
      title,
      description,
      path,
      body,
      css,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${SITE}${path}#page`,
        url: `${SITE}${path}`,
        name: title,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE}/#dataset` },
      },
    }),
  }
}

// For a mistyped /institutions/<slug>/ address, the three institutions whose
// slugs are closest, by bigram overlap (Dice coefficient). A short request
// ("nbim", "cdpq") is also scored against the slug cut to the same number of
// words, so an acronym-first slug is found from its acronym, and a request with
// extra words ("gic-private-limited") against its own first words. Pure, so the
// test suite runs it in Node; the 404 page embeds its source as is.
export function closestInstitutions(requested, entries, limit = 3) {
  // Typed text is slugified the way src/slug.js does it, so "Tillægspension"
  // and "CalSTRS" compare like the slugs they are meant to match.
  const spell = { æ: 'ae', ø: 'o', ß: 'ss', œ: 'oe', ł: 'l', đ: 'd' }
  const q = String(requested)
    .toLowerCase()
    .replace(/[æøßœłđ]/g, (c) => spell[c])
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200) // no slug is this long; keeps a hostile address cheap
  if (!q) return []
  const grams = (s) => {
    const out = new Map()
    const t = ` ${s} `
    for (let i = 0; i < t.length - 1; i++) {
      const g = t.slice(i, i + 2)
      out.set(g, (out.get(g) || 0) + 1)
    }
    return out
  }
  const size = (m) => [...m.values()].reduce((n, v) => n + v, 0)
  const dice = (x, y) => {
    const a = grams(x)
    const b = grams(y)
    let shared = 0
    for (const [g, n] of a) shared += Math.min(n, b.get(g) || 0)
    return (2 * shared) / (size(a) + size(b))
  }
  const words = (s) => s.split('-').length
  const cut = (s, n) => s.split('-').slice(0, n).join('-')
  return entries
    .map(([slug, name]) => {
      let score = 0
      for (const cand of [slug, cut(slug, words(q))])
        for (const req of [q, cut(q, words(slug))])
          score = Math.max(score, dice(req, cand))
      return { slug, name, score }
    })
    .filter((e) => e.score >= 0.3)
    .sort((x, y) => y.score - x.score || x.slug.localeCompare(y.slug))
    .slice(0, limit)
}

export function notFoundPage(rows, css) {
  const entries = rows
    .map((r) => [institutionSlug(r.name), r.name])
    .sort((x, y) => x[0].localeCompare(y[0]))
  const data = JSON.stringify(entries).replace(/</g, '\\u003c')
  // The requested address is read with location.pathname and only ever written
  // with textContent, so nothing typed into the address bar becomes markup.
  const script = `<script>
${closestInstitutions.toString()}
;(function () {
  var m = location.pathname.match(/^\\/institutions\\/([^/]+)/)
  if (!m) return
  var typed = m[1]
  try {
    typed = decodeURIComponent(typed)
  } catch (e) {
    // a malformed % sequence: match on the raw text
  }
  var hits = closestInstitutions(typed, ${data})
  if (!hits.length) return
  var box = document.getElementById('suggest')
  var list = box.querySelector('ul')
  hits.forEach(function (h) {
    var li = document.createElement('li')
    var a = document.createElement('a')
    a.href = '/institutions/' + h.slug + '/'
    a.textContent = h.name
    li.appendChild(a)
    list.appendChild(li)
  })
  box.hidden = false
})()
</script>
`
  const body = `<div class="page-prose">
<h1>Page not found</h1>
<p>There is no page at this address. It may have been mistyped, or it may point to something this site does not publish.</p>
<div id="suggest" hidden>
<h2>Did you mean</h2>
<ul></ul>
</div>
<h2>Where to go instead</h2>
<ul>
<li><a href="/#/dashboard">The dashboard</a>: every classified institution on the four-stage bar</li>
<li><a href="/institutions/">AI adoption by institution</a>: one page per institution, grouped by stage</li>
<li><a href="/data/institutions.json">institutions.json</a>: the data, with every source</li>
<li><a href="${REPO}/blob/main/METHODOLOGY.md">Methodology</a></li>
</ul>
<p>To report a broken link, <a href="${REPO}/issues">open an issue on GitHub</a>.</p>
</div>`
  return {
    path: '/404.html',
    html: page({
      title: 'Page not found | AI Adoption in Finance',
      description:
        'There is no page at this address on AI Adoption in Finance.',
      path: '/404.html',
      body,
      css,
      notFound: true,
      script,
    }),
  }
}

// Fails the build on data the pages cannot publish safely. The schema already
// rules most of this out; these are the cases that would otherwise build quietly
// and break or overwrite a page.
export function checkRows(rows) {
  const problems = []
  const bySlug = new Map()
  for (const r of rows) {
    const slug = institutionSlug(r.name)
    if (!slug) problems.push(`${r.name}: no Latin letters or digits for a slug`)
    else if (slug.length > 100)
      problems.push(`${r.name}: slug over 100 characters`)
    else if (bySlug.has(slug))
      problems.push(`${r.name}: same slug as ${bySlug.get(slug)} (${slug})`)
    bySlug.set(slug, r.name)
    if (!STAGES.includes(r.stage))
      problems.push(`${r.name}: unknown stage "${r.stage}"`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.as_of_reviewed ?? ''))
      problems.push(`${r.name}: no as_of_reviewed date`)
    for (const e of r.events ?? [])
      if (!safeHref(e.source_url))
        problems.push(`${r.name}: event ${e.date} source is not an https URL`)
  }
  if (problems.length)
    throw new Error(
      `[institutions] cannot build the institution pages:\n  ${problems.join('\n  ')}`,
    )
}

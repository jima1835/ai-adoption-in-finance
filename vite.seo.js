// What a reader that does not run JavaScript sees. The site (home page and
// dashboard) is a React page, so without this its HTML is an empty <div id="root">: Bing, link
// previews and most AI assistants fetching the page would see nothing about the
// project or its author. At build this plugin writes, from data/ itself:
//   - a static summary inside #root (React replaces it on mount), with the
//     headline figures, every classified institution by stage, the data and
//     method links and the author line;
//   - a schema.org Dataset block (what Google Dataset Search reads);
//   - sitemap.xml in the output folder.
// Every figure is computed here, never written by hand, so none goes stale.
//   - one page per classified institution and an index page under
//     institutions/ (vite.institutions.js), listed in the sitemap.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { institutionPath } from './src/slug.js'
import {
  esc,
  checkRows,
  institutionIndex,
  institutionPage,
  loadPresentation,
  nameHtml,
  notFoundPage,
} from './vite.institutions.js'

const SITE = 'https://ai-adoption-in-finance.org/'
const REPO = 'https://github.com/jima1835/ai-adoption-in-finance'
const DOI = 'https://doi.org/10.5281/zenodo.22247885'
const PAPER_DOI = 'https://doi.org/10.1609/aaaiss.v10i1.43424'
const AUTHOR = {
  '@type': 'Person',
  '@id': 'https://jiajunma.com/#person',
  name: 'Jiajun Ma',
  url: 'https://jiajunma.com/',
  sameAs: ['https://orcid.org/0009-0003-7641-7443'],
}
const STAGES = ['exploring', 'piloting', 'scaling', 'embedded']
const SUMMARY =
  'A public, human-reviewed classification of where named institutional investors (pension funds, sovereign-wealth funds, endowments, asset managers, hedge funds and proprietary trading firms) sit on their own internal use of AI. Each institution is placed on a four-stage bar (exploring, piloting, scaling, embedded) from public sources only. An AI research agent drafts every row; a human checks every row against its cited sources before it publishes.'

const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

function corpus(rootDir) {
  const read = (f) => JSON.parse(readFileSync(join(rootDir, f), 'utf8'))
  const rows = read('data/institutions.json')
  const byStage = Object.fromEntries(STAGES.map((s) => [s, []]))
  for (const r of rows) {
    if (Object.hasOwn(byStage, r.stage)) byStage[r.stage].push(r.name)
  }
  for (const s of STAGES) byStage[s].sort((a, b) => a.localeCompare(b, 'en'))
  return {
    rows,
    byStage,
    events: rows.reduce((n, r) => n + (r.events?.length ?? 0), 0),
    notClassified: read('data/not_classified.json').length,
    version: read('package.json').version,
    zenodo: read('.zenodo.json'),
  }
}

function shell(c, built) {
  const counts = STAGES.map((s) => `${c.byStage[s].length} ${s}`).join(', ')
  const lists = STAGES.filter((s) => c.byStage[s].length)
    .slice()
    .reverse()
    .map(
      (s) =>
        `<h3>${s[0].toUpperCase()}${s.slice(1)} (${c.byStage[s].length})</h3>\n<p>${c.byStage[s].map((n) => `<a href="${institutionPath(n)}">${nameHtml(n)}</a>`).join(' · ')}</p>`,
    )
    .join('\n')
  const link = (href, text) => `<a href="${href}">${text}</a>`
  return `<main class="static-shell">
<h1>AI Adoption in Finance</h1>
<p>${esc(SUMMARY)}</p>
<p>At release ${esc(c.version)} (site built ${longDate(built)}): ${c.rows.length} institutions, ${counts}, backed by ${c.events} dated public events from 2023 onward. A further ${c.notClassified} institutions were assessed and not classified; they are published by name, with the reason. These figures describe this corpus. It is not a random sample, and none of them is an industry adoption rate.${c.byStage.embedded.length ? '' : ' No institution meets the embedded bar on the public record.'}</p>
<p>It measures internal, operational use: tools staff use, and AI in a firm's own investment and operations work. It does not measure AI products sold to clients, AI as an investment theme, or AI in portfolio companies. Each row carries a confidence flag for the strength of its evidence and the date a human last confirmed it.</p>
<h2>Classified institutions, by stage</h2>
${lists}
<h2>Data and method</h2>
<ul>
<li>${link('/institutions/', 'AI adoption by institution')}: one page per institution, with its stage and every public source</li>
<li>${link('/data/institutions.json', 'institutions.json')}: every classified row, with its rationale and dated events with source links</li>
<li>${link('/data/not_classified.json', 'not_classified.json')}: the institutions assessed and not classified</li>
<li>${link(`${REPO}/blob/main/METHODOLOGY.md`, 'Methodology')} and ${link(`${REPO}/blob/main/SOURCES.md`, 'source tiers')}</li>
<li>${link(DOI, 'Versioned archive on Zenodo')} (DOI 10.5281/zenodo.22247885) · ${link(REPO, 'Source on GitHub')} · ${link('/llms.txt', 'llms.txt')}</li>
</ul>
<p>By ${link('https://jiajunma.com/', 'Jiajun Ma')} (${link('https://orcid.org/0009-0003-7641-7443', 'ORCID 0009-0003-7641-7443')}). A personal, non-commercial, open-source project. Code MIT, data CC BY 4.0. Nothing here is investment, legal or other professional advice.</p>
</main>`
}

function dataset(c, built) {
  const file = (name, format, description) => ({
    '@type': 'DataDownload',
    name,
    description,
    encodingFormat: format,
    contentUrl: `${SITE}data/${name}`,
  })
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${SITE}#dataset`,
    name: c.zenodo.title,
    alternateName: 'AI Adoption in Finance',
    description: `${SUMMARY} Institutions assessed whose public record did not support a stage are published by name with the reason. Coverage is not a sample of any defined population, so every figure describes this corpus and none is an industry rate.`,
    url: SITE,
    identifier: DOI,
    sameAs: [DOI, REPO],
    version: c.version,
    dateModified: built,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    keywords: c.zenodo.keywords,
    creator: AUTHOR,
    temporalCoverage: '2023-01-01/..',
    variableMeasured: [
      'AI adoption stage (exploring, piloting, scaling, embedded)',
      'Confidence in the public evidence (high, med, low)',
      'Dated public AI-adoption events, each with one source URL',
    ],
    measurementTechnique:
      'An AI research agent drafts each row from public sources against a published methodology; a human reviews every row against its cited sources before it publishes.',
    citation: PAPER_DOI,
    distribution: [
      file(
        'institutions.json',
        'application/json',
        'The classified institutions.',
      ),
      file(
        'not_classified.json',
        'application/json',
        'Institutions assessed and not classified, with the reason.',
      ),
      file(
        'transitions.jsonl',
        'application/jsonl',
        'Stage moves after first review, each dated by its evidence.',
      ),
    ],
  }
}

// Content-Security-Policy for the BUILT site. GitHub Pages sets no headers, so
// it is a <meta>, placed straight after <meta charset> so it governs every
// script and link that follows. The dev server needs inline scripts and a
// websocket, so the source index.html never carries it: closeBundle adds it to
// every HTML file the build writes, after they exist, and the policy is the
// same in each. Nothing is loaded from another origin, there are no fonts,
// manifest, forms, frames or <base>, so all of that stays at 'none'. Inline
// code is allowed by hash, computed from the exact bytes written: the 404
// page's script and the pages' <style> block. A JSON-LD block is data, never
// executed, so CSP does not apply to it. React sets styles through the CSSOM,
// which CSP does not govern; a style or on* ATTRIBUTE in the static HTML would
// be blocked, so the build refuses one.
const sha256 = (s) =>
  `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`
const runs = (attrs = '') => {
  if (/\ssrc=/.test(attrs)) return false
  const type = attrs.match(/\stype="([^"]*)"/)?.[1]
  return (
    !type || type === 'module' || /^(text|application)\/javascript$/.test(type)
  )
}

export function contentSecurityPolicy(htmls) {
  const scripts = new Set()
  const styles = new Set()
  for (const html of htmls) {
    for (const [, attrs, body] of html.matchAll(
      /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g,
    ))
      if (runs(attrs)) scripts.add(sha256(body))
    for (const [, body] of html.matchAll(
      /<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g,
    ))
      styles.add(sha256(body))
    const bad = html
      .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
      .match(/<[a-z][^>]*\s(style|on[a-z]+)=/i)
    if (bad)
      throw new Error(
        `[csp] inline ${bad[1]} attribute: ${bad[0].slice(0, 80)}`,
      )
  }
  return [
    "default-src 'none'",
    ["script-src 'self'", ...[...scripts].sort()].join(' '),
    ["style-src 'self'", ...[...styles].sort()].join(' '),
    "img-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ')
}

// The policy and the referrer policy, as the two lines after <meta charset>.
export function withSecurityMeta(html, policy) {
  const charset = /^([ \t]*)<meta charset="UTF-8" \/>\n/m
  if (!charset.test(html)) throw new Error('[csp] no <meta charset> line')
  return html.replace(
    charset,
    (line, pad) =>
      `${line}${pad}<meta http-equiv="Content-Security-Policy" content="${policy}" />\n${pad}<meta name="referrer" content="strict-origin-when-cross-origin" />\n`,
  )
}

export default function seo(rootDir, built) {
  let outDir
  let isBuild = false
  return {
    name: 'seo',
    configResolved(config) {
      outDir = resolve(rootDir, config.build.outDir)
      isBuild = config.command === 'build'
    },
    buildStart() {
      // Before Vite empties the out dir: a row the pages cannot publish must
      // stop the build while the last good docs/ is still whole.
      if (isBuild) checkRows(corpus(rootDir).rows)
    },
    transformIndexHtml(html) {
      const c = corpus(rootDir)
      // `<` escaped so no string in the data can close the script element.
      const ld = JSON.stringify(dataset(c, built), null, 2).replace(
        /</g,
        '\\u003c',
      )
      return html
        .replace(
          '<div id="root"></div>',
          `<div id="root">${shell(c, built)}</div>`,
        )
        .replace(
          '</head>',
          `<script type="application/ld+json">\n${ld}\n</script>\n</head>`,
        )
    },
    closeBundle() {
      // Vite fires this hook when a dev server closes as well. Only a
      // production build may write the pages, the 404 page and the sitemap.
      if (!isBuild) return
      // Hash routes are not separate pages to a crawler, so the home page and
      // the dashboard are one URL. The institution pages are real files: each is dated by the
      // day a human last reviewed its row, the home page and index by the build.
      const c = corpus(rootDir)
      const home = readFileSync(join(outDir, 'index.html'), 'utf8')
      // The dashboard's stylesheet, as the build just named it: the pages wear
      // the same CSS file, so the two cannot drift apart in look.
      const css = home.match(
        /<link rel="stylesheet"[^>]*href="(\/assets\/[\w.-]+\.css)"/,
      )?.[1]
      if (!css)
        throw new Error('[institutions] no stylesheet in the built index.html')
      const p = { ...loadPresentation(rootDir), css }
      const pages = [
        institutionIndex(c.rows, built, css),
        ...c.rows.map((r) => institutionPage(r, p)),
      ]
      // GitHub Pages serves 404.html for any missing address. Not in the sitemap.
      const files = [
        ['index.html', home],
        ...pages.map((pg) => [join(pg.path, 'index.html'), pg.html]),
        ['404.html', notFoundPage(c.rows, css).html],
      ]
      const policy = contentSecurityPolicy(files.map(([, html]) => html))
      for (const [file, html] of files) {
        mkdirSync(dirname(join(outDir, file)), { recursive: true })
        writeFileSync(join(outDir, file), withSecurityMeta(html, policy))
      }
      const urls = [
        `  <url><loc>${SITE}</loc><lastmod>${built}</lastmod></url>`,
        ...pages.map(
          (pg) =>
            `  <url><loc>${SITE}${pg.path.slice(1)}</loc><lastmod>${pg.lastmod}</lastmod></url>`,
        ),
      ]
      writeFileSync(
        join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`,
      )
    },
  }
}

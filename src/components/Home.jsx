// The home page (#/): the headline and three findings, the stage strip and the
// region map with a panel that answers for the reader's selection, and the
// island. Short by design; the dashboard (#/dashboard) holds everything else,
// and the one door to it is "Read the full record" (plus the nav).
//
// Two kinds of number, never mixed: the findings are pinned to the paper's
// release (src/findings.js); every other count is live, from data/, and reads
// as one statement: N placed on a stage, of M assessed (M − N with no stage).
// The strip and the map are the dashboard's own components, so they look and
// move as they do there; here a click selects instead of leaving the page.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FINDINGS, FINDINGS_RELEASE, FINDINGS_SOURCE } from '../findings.js'
import {
  REGION_COLORS,
  REGION_LABELS,
  STAGES,
  STAGE_LABELS,
  loadTools,
} from '../data.js'
import { routeHash } from '../routes.js'
import StageStrip from './StageStrip.jsx'
import RegionMap from './RegionMap.jsx'
import AboutMap from './AboutMap.jsx'
import ToolsChart, { ToolsFinding } from './ToolsChart.jsx'
import './home.css'

// Set by the "Back to home" link (App.jsx) when the reader left from the
// island: the page then opens at the island instead of its top.
let toIsland = false
export const returnToIsland = () => {
  toIsland = true
}

// The three groups the paper compares. Never stage colours: the first two
// are the findings' pair (home.css), the third a neutral grey.
const GROUPS = [
  {
    key: 'owners',
    label: 'Asset owners',
    types: ['pension', 'endowment', 'sovereign-wealth'],
    color: 'var(--home-a)',
  },
  {
    key: 'managers',
    label: 'Managers',
    types: ['asset-manager', 'hedge-fund'],
    color: 'var(--home-b)',
  },
  {
    key: 'trading',
    label: 'Proprietary trading firms',
    types: ['proprietary-trading'],
    color: 'var(--home-c)',
  },
]

// The first screen's ground is the evening sky and sea above the island
// (home.css, .home-sky). Its texture: survey contours, irregular rings round a
// shoal off the lower right, like soundings on a chart. Computed once here,
// so no image file (the CSP allows images from 'self' only).
const CONTOURS = Array.from({ length: 9 }, (_, k) => {
  const r = 90 + k * 64
  const pts = Array.from({ length: 96 }, (_, j) => {
    const a = (j / 96) * 2 * Math.PI
    const w =
      1 + 0.08 * Math.sin(3 * a + k * 0.55) + 0.045 * Math.sin(5 * a - k * 0.4)
    const x = 1240 + 1.7 * r * w * Math.cos(a)
    const y = 700 + r * w * Math.sin(a)
    return `${x.toFixed(0)} ${y.toFixed(0)}`
  })
  return `M${pts.join('L')}Z`
})

function Sky() {
  return (
    <div className="home-sky" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        {CONTOURS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </div>
  )
}

const reducedMotion = () =>
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Finding({ f, caveat }) {
  return (
    <li className="hf" data-tone={f.tone} data-figures={f.figures.length}>
      <div className="hf-figs">
        {f.figures.map((g, k) => (
          <p key={g.label} className="hf-fig" data-side={k}>
            <span className="hf-n">{g.n}</span>
            <span className="hf-of"> of {g.of}</span>{' '}
            <span className="hf-label">{g.label}</span>
            {f.bars && (
              <span className="hf-bar" aria-hidden="true">
                <span style={{ width: `${(100 * g.n) / g.of}%` }} />
              </span>
            )}
          </p>
        ))}
      </div>
      <p className="hf-text">{f.text}</p>
      {f.secondary && (
        <p className="hf-second" data-tone={f.secondary.tone}>
          <b>{f.secondary.n}</b> of {f.secondary.of} {f.secondary.text}
        </p>
      )}
      {caveat}
    </li>
  )
}

// One split of the selection: a label, a bar (share of the selection) and a
// count per row. The bars are decoration; the counts are the text.
function Split({ title, rows, total }) {
  return (
    <div className="hp-split">
      <h4 className="hp-title">{title}</h4>
      <ul className="hp-rows">
        {rows.map((r) => (
          <li key={r.key} className="hp-row">
            <span className="hp-label">{r.label}</span>
            <span className="hp-bar" aria-hidden="true">
              <span
                style={{
                  width: total ? `${(100 * r.n) / total}%` : 0,
                  background: r.color,
                }}
              />
            </span>
            <span className="hp-n">{r.n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SelectionPanel({ rows, staged, stage, regions, onClear }) {
  // "Clear selection" removes itself, so focus moves to the panel's heading
  // instead of falling back to the top of the document.
  const headRef = useRef(null)
  const n = rows.length
  const any = Boolean(stage) || regions.length > 0
  const what = any
    ? [stage && STAGE_LABELS[stage], regions.join(' + ')]
        .filter(Boolean)
        .join(' · ')
    : 'all stages and regions'
  const count = (pred) => rows.filter(pred).length
  return (
    <section className="home-pick" aria-labelledby="home-pick-h">
      <div className="hp-head">
        <h3 className="hp-kicker" id="home-pick-h" tabIndex={-1} ref={headRef}>
          Selection
        </h3>
        <p className="hp-count" aria-live="polite">
          <b>{n}</b> of the {staged} staged · {what}
        </p>
        {any && (
          <button
            type="button"
            className="hp-clear"
            onClick={() => {
              onClear()
              headRef.current?.focus()
            }}
          >
            Clear selection
          </button>
        )}
      </div>
      <div className="hp-splits">
        {regions.length > 0 && (
          <Split
            title="By stage"
            total={n}
            rows={STAGES.map((s) => ({
              key: s,
              label: STAGE_LABELS[s],
              n: count((i) => i.stage === s),
              color: `var(--stage-${s})`,
            }))}
          />
        )}
        {stage && (
          <Split
            title="By region"
            total={n}
            rows={REGION_LABELS.map((r) => ({
              key: r,
              label: r,
              n: count((i) => i.region === r),
              color: REGION_COLORS[r],
            }))}
          />
        )}
        <Split
          title="By group"
          total={n}
          rows={GROUPS.map((g) => ({
            key: g.key,
            label: g.label,
            n: count((i) => g.types.includes(i.type)),
            color: g.color,
          }))}
        />
      </div>
    </section>
  )
}

export default function Home({
  institutions,
  status,
  notClassified,
  onDashboard,
  onAbout,
}) {
  // One stage and any number of regions, as on the dashboard.
  const [stage, setStage] = useState(null)
  const [regions, setRegions] = useState([])
  // data/tools.json, optional: null (absent, malformed or not loaded yet)
  // leaves the two paper findings on their own.
  const [tools, setTools] = useState(null)
  useEffect(() => {
    let live = true
    loadTools().then((t) => live && setTools(t))
    return () => {
      live = false
    }
  }, [])

  useLayoutEffect(() => {
    if (!toIsland) return
    toIsland = false
    document.getElementById('home-about')?.scrollIntoView({ block: 'start' })
  }, [])

  const ready = status !== 'loading' && status !== 'error'
  const staged = ready ? institutions.length : null
  const unstaged = ready && notClassified !== null ? notClassified.length : null
  const assessed = unstaged !== null ? staged + unstaged : null

  // Each control answers for every selection except its own, as on the
  // dashboard; the panel answers for both.
  const inRegion = (i) => regions.length === 0 || regions.includes(i.region)
  const inStage = (i) => !stage || i.stage === stage
  const stripRows = ready ? institutions.filter(inRegion) : []
  const mapRows = ready ? institutions.filter(inStage) : []
  const picked = ready
    ? institutions.filter((i) => inRegion(i) && inStage(i))
    : []

  const selection = {
    ...(stage ? { stage } : {}),
    ...(regions.length ? { region: regions } : {}),
  }

  // Down to a section, focus on its heading: the top button to the stages
  // and the map, the tools finding's button to the full chart.
  const toSection = (id) => () => {
    const h = document.getElementById(id)
    if (!h) return
    h.scrollIntoView({
      behavior: reducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
    h.focus({ preventScroll: true })
  }

  // A plain link, so it also works in a new tab; the handler only routes
  // through the app for the page change.
  const toDashboard = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return
    e.preventDefault()
    onDashboard(Object.keys(selection).length ? selection : null)
  }

  return (
    <div className="home">
      <section className="home-screen home-lead" aria-labelledby="home-title">
        <Sky />
        <div className="home-hero">
          <h1 className="home-h1" id="home-title">
            AI adoption in finance, on the public record.
          </h1>
          <p className="home-sub">
            How institutional investors use AI in their own work, from public
            sources only
            {assessed !== null
              ? `: ${staged} placed on a stage, of ${assessed} assessed (${unstaged} with no stage). `
              : '. '}
            Not a ranking.
          </p>
          <p className="home-cta">
            <button
              type="button"
              className="home-btn"
              onClick={toSection('home-status-h')}
            >
              See where they sit <span aria-hidden="true">↓</span>
            </button>
          </p>
        </div>

        <section className="home-findings" aria-labelledby="home-findings-h">
          <h2 className="home-kicker" id="home-findings-h">
            Findings
          </h2>
          <ol className="hf-list">
            {FINDINGS.map((f) => (
              <Finding
                key={f.id}
                f={f}
                caveat={
                  <p className="home-caveat">
                    Counts within this corpus at release {FINDINGS_RELEASE}. Not
                    industry rates. From the working paper{' '}
                    <cite>{FINDINGS_SOURCE.title}</cite> ({FINDINGS_SOURCE.date}
                    ).
                  </p>
                }
              />
            ))}
            {ready && tools && (
              <li>
                <ToolsFinding
                  file={tools}
                  institutions={institutions}
                  onMore={toSection('home-tools-h')}
                />
              </li>
            )}
          </ol>
        </section>
      </section>

      <section className="home-status" aria-labelledby="home-status-h">
        <h2 className="home-h2" id="home-status-h" tabIndex={-1}>
          {!ready
            ? 'Where they sit'
            : assessed !== null
              ? `${staged} placed on a stage, of ${assessed} assessed`
              : `${staged} placed on a stage`}
        </h2>
        <p className="home-note">
          {unstaged !== null ? `${unstaged} with no stage. ` : ''}Not industry
          rates.
        </p>
        {status === 'loading' ? (
          <p className="state-msg" role="status">
            <span className="spinner" aria-hidden="true" /> Loading
            classification data…
          </p>
        ) : status === 'error' ? (
          <p className="state-msg state-error" role="alert">
            <strong>Couldn’t load the data.</strong>
          </p>
        ) : (
          <>
            <div className="exec-band home-band">
              <StageStrip
                institutions={stripRows}
                total={staged}
                active={stage}
                onToggle={(s) => setStage((cur) => (cur === s ? null : s))}
              />
              <RegionMap
                institutions={mapRows}
                selected={regions}
                onToggle={(r) =>
                  setRegions((cur) =>
                    r === null
                      ? []
                      : cur.includes(r)
                        ? cur.filter((x) => x !== r)
                        : [...cur, r],
                  )
                }
              />
            </div>
            <SelectionPanel
              rows={picked}
              staged={staged}
              stage={stage}
              regions={regions}
              onClear={() => {
                setStage(null)
                setRegions([])
              }}
            />
          </>
        )}
        <p className="home-cta">
          <a
            className="home-btn"
            href={routeHash('dashboard', selection)}
            onClick={toDashboard}
          >
            Read the full record
          </a>
        </p>
      </section>

      {ready && tools && (
        <section className="home-tools" aria-labelledby="home-tools-h">
          <h2 className="home-h2" id="home-tools-h" tabIndex={-1}>
            AI tools named on the public record
          </h2>
          <ToolsChart file={tools} institutions={institutions} />
        </section>
      )}

      <section
        className="home-island"
        id="home-about"
        aria-labelledby="home-about-h"
      >
        <h2 className="home-h2" id="home-about-h">
          About this project
        </h2>
        <AboutMap onSelect={(key) => key && onAbout(key)} />
      </section>
    </div>
  )
}

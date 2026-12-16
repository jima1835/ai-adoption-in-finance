import { useEffect, useState } from 'react'
import {
  STAGES,
  STAGE_LABELS,
  STAGE_DEFS,
  TYPE_LABELS,
  aumUsd,
  aumUsdApprox,
  dateSortKey,
  latestActivity,
  keyEventCount,
  keyEventsLabel,
  stageDefinition,
  embeddedNote,
} from '../data.js'
import Lang from './Lang.jsx'

// A card: name; type · assets · confidence; the newest dated item and the number
// of key events (highlights.json). The stage is the column it sits in.
function Card({ inst, onSelect }) {
  const activity = latestActivity(inst)
  const approx = aumUsdApprox(inst.aum)
  const nKey = keyEventCount(inst)
  return (
    <button
      type="button"
      className="inst-card"
      data-stage={inst.stage}
      onClick={(e) => onSelect(inst, e.currentTarget)}
    >
      {/* No aria-label: it would replace the card's text, and with it the type,
          AUM, confidence and date that sighted readers see. The content is the
          name; the stage and the action are added at the end. */}
      <span className="card-body">
        <span className="card-name">
          <Lang>{inst.name}</Lang>
        </span>
        <span className="card-meta">
          <span>{TYPE_LABELS[inst.type] || inst.type}</span>
          <span className="card-dot" aria-hidden="true">
            ·
          </span>
          <span className="card-aum">{inst.aum}</span>
          {approx && (
            <span className="aum-approx">
              {approx}
              <span className="sr-only">
                {' '}
                approximate USD at static FX; the original disclosure is the
                ground truth
              </span>
            </span>
          )}
          {inst.confidence && (
            <>
              <span
                className="conf-dot"
                data-conf={inst.confidence}
                aria-hidden="true"
              />
              <span className="sr-only">
                , {inst.confidence} evidence confidence
              </span>
            </>
          )}
        </span>
      </span>
      {/* One date per card: the newest dated public item; a row with none
          falls back to the review date. Both dates stay in the table and the
          drill-down. */}
      {(activity || inst.as_of_reviewed || nKey > 0) && (
        <span className="card-dates">
          {activity ? (
            <span className="card-date card-news">
              <span aria-hidden="true">⚡</span>
              <span className="sr-only">Latest evidence </span>
              {activity.date}
            </span>
          ) : inst.as_of_reviewed ? (
            <span className="card-date card-reviewed">
              <span aria-hidden="true">✓</span>
              <span className="sr-only">Last reviewed </span>
              {inst.as_of_reviewed}
            </span>
          ) : null}
          {nKey > 0 && (
            <span className="card-key">
              <span className="key-mark" aria-hidden="true" />
              {keyEventsLabel(nKey)}
            </span>
          )}
        </span>
      )}
      <span className="sr-only">
        , {STAGE_LABELS[inst.stage] || inst.stage}. Open detail.
      </span>
    </button>
  )
}

// Four columns left→right: EXPLORING | PILOTING | SCALING | EMBEDDED.
// EMBEDDED is empty as an OBSERVATION, not an editorial choice: the bar was
// applied to every row and none met it. The column reports that count.
// Layout contract: while every column is collapsed the four stand equally tall
// and each divides its card area into five equal slots — a column with one or
// two rows (an embedded firm, a narrow filter) uses the same slots. Every column
// renders the same parts (preview line, sort toggles, show-all button), hidden
// as placeholders where they do not apply, so the heights match by construction.
// Expanding one column must not change any other: the grid stops stretching
// (`data-expanded`) and the others keep their collapsed layout as it was.
// Column headers expose the full stage definition (from stage_definitions.json,
// falling back to the built-in one-liners) on hover/focus.
// Each column has its own sort toggles — AUM and ⚡ last-news date — cycling
// data order → ▼ → ▲. One sort key active per column at a time.
const SORT_NEXT = { desc: 'asc', asc: null }
const SORT_GLYPH = { desc: '▼', asc: '▲' }
const SORT_VALUE = {
  aum: (inst) => aumUsd(inst.aum),
  news: (inst) => dateSortKey(latestActivity(inst)?.date),
}
const PREVIEW_COUNT = 5

export default function PhaseGrid({ institutions, onSelect, defs }) {
  const [sorts, setSorts] = useState({}) // stage → {key:'aum'|'news', dir} | undefined
  const [expanded, setExpanded] = useState({})
  // WCAG 1.4.13: the stage definition can be dismissed with Escape without
  // moving focus or the pointer, whether it was opened by hover or by focus. It
  // returns when a header is entered or focused again.
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setDismissed(true)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const byStage = Object.fromEntries(STAGES.map((s) => [s, []]))
  for (const inst of institutions) {
    if (byStage[inst.stage]) byStage[inst.stage].push(inst)
  }

  const cycle = (stage, key) =>
    setSorts((s) => {
      const cur = s[stage]
      const next =
        cur?.key === key
          ? SORT_NEXT[cur.dir] && { key, dir: SORT_NEXT[cur.dir] }
          : { key, dir: 'desc' }
      return { ...s, [stage]: next || undefined }
    })

  // A column is open only while it is expanded AND has more than the preview
  // count — a filter can shrink an expanded column below the fold, and it then
  // shows as a plain preview again.
  const isOpen = (stage) =>
    !!expanded[stage] && byStage[stage].length > PREVIEW_COUNT
  const anyOpen = STAGES.some(isOpen)

  return (
    <div className="phase-grid" data-expanded={anyOpen || undefined}>
      {STAGES.map((stage, i) => {
        const isEmbedded = stage === 'embedded'
        const fullDef = stageDefinition(defs, stage)
        const sort = sorts[stage]
        const rows = sort
          ? [...byStage[stage]].sort((a, b) => {
              const va = SORT_VALUE[sort.key](a)
              const vb = SORT_VALUE[sort.key](b)
              return sort.dir === 'desc' ? vb - va : va - vb
            })
          : byStage[stage]
        const open = isOpen(stage)
        const shown = open ? rows.length : Math.min(PREVIEW_COUNT, rows.length)
        return (
          <section key={stage} className="phase-col" data-stage={stage}>
            <header
              className="phase-head"
              tabIndex={0}
              aria-describedby={fullDef ? `stagedef-${stage}` : undefined}
              data-dismissed={dismissed || undefined}
              onMouseEnter={() => setDismissed(false)}
              onFocus={() => setDismissed(false)}
            >
              <span className="phase-index" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h2 className="phase-title">{STAGE_LABELS[stage]}</h2>
              <span className="phase-count">
                {rows.length}
                <span className="sr-only"> institutions</span>
              </span>
              {fullDef && (
                <span
                  className="phase-tooltip"
                  role="tooltip"
                  id={`stagedef-${stage}`}
                >
                  {fullDef}
                </span>
              )}
            </header>
            <p className="phase-def">{STAGE_DEFS[stage]}</p>
            <p
              className="phase-preview"
              data-placeholder={rows.length === 0 || undefined}
            >
              Showing {shown} of {rows.length}
              <span>
                {sort
                  ? sort.key === 'aum'
                    ? `Approx. AUM · ${sort.dir === 'desc' ? 'largest' : 'smallest'} first`
                    : `Latest evidence · ${sort.dir === 'desc' ? 'newest' : 'oldest'} first`
                  : 'Dataset order · not a ranking'}
              </span>
            </p>
            <div
              className="phase-sorts"
              data-placeholder={rows.length < 2 || undefined}
            >
              <button
                type="button"
                className="phase-sort"
                data-active={sort?.key === 'aum'}
                aria-pressed={sort?.key === 'aum'}
                onClick={() => cycle(stage, 'aum')}
              >
                <span aria-hidden="true">
                  AUM {sort?.key === 'aum' ? SORT_GLYPH[sort.dir] : '↕'}
                </span>
                <span className="sr-only">
                  Sort {STAGE_LABELS[stage]} by approximate AUM in USD
                  {sort?.key === 'aum'
                    ? `, currently ${sort.dir === 'asc' ? 'ascending' : 'descending'}`
                    : ''}
                </span>
              </button>
              <button
                type="button"
                className="phase-sort"
                data-active={sort?.key === 'news'}
                aria-pressed={sort?.key === 'news'}
                onClick={() => cycle(stage, 'news')}
              >
                <span aria-hidden="true">
                  ⚡ {sort?.key === 'news' ? SORT_GLYPH[sort.dir] : '↕'}
                </span>
                <span className="sr-only">
                  Sort {STAGE_LABELS[stage]} by latest evidence date
                  {sort?.key === 'news'
                    ? `, currently ${sort.dir === 'asc' ? 'ascending' : 'descending'}`
                    : ''}
                </span>
              </button>
            </div>
            <div
              className="phase-cards"
              id={`phase-cards-${stage}`}
              data-view={open ? 'all' : rows.length > 0 ? 'preview' : 'empty'}
            >
              {isEmbedded && rows.length === 0 ? (
                <div className="embedded-note">
                  <span className="embedded-rule" />
                  <p>{embeddedNote(defs)}</p>
                  <span className="embedded-tag">
                    0 of {institutions.length} meet this bar
                  </span>
                </div>
              ) : rows.length === 0 ? (
                <p className="col-empty">
                  No institutions match this search and filters.
                </p>
              ) : (
                (open ? rows : rows.slice(0, PREVIEW_COUNT)).map((inst) => (
                  <Card key={inst.name} inst={inst} onSelect={onSelect} />
                ))
              )}
            </div>
            <button
              type="button"
              className="phase-expand"
              data-placeholder={rows.length <= PREVIEW_COUNT || undefined}
              aria-expanded={open}
              aria-controls={`phase-cards-${stage}`}
              onClick={() =>
                setExpanded((current) => ({
                  ...current,
                  [stage]: !current[stage],
                }))
              }
            >
              {open ? 'Show fewer' : `Show all ${rows.length}`}
              <span className="sr-only">
                {' '}
                {STAGE_LABELS[stage]} institutions
              </span>
              <span aria-hidden="true"> {open ? '−' : '+'}</span>
            </button>
          </section>
        )
      })}
    </div>
  )
}

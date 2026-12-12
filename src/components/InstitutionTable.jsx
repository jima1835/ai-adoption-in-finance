import { useEffect, useId, useRef, useState } from 'react'
import {
  STAGES,
  TYPE_LABELS,
  aumUsd,
  aumUsdApprox,
  dateSortKey,
  latestActivity,
} from '../data.js'
import StageBadge from './StageBadge.jsx'
import Lang from './Lang.jsx'
import FirmLink from './FirmLink.jsx'
import './table-filters.css'

// Rows shown before "Show all". The rest arrive on demand.
export const PREVIEW_ROWS = 10

// Default order: assets under management, largest first. Size is a fact about
// the firm, not a verdict on its AI adoption, so it is not a ranking. Uses the
// currency-aware aumUsd (C$, A$, € …); a row with no disclosed AUM sorts last
// in either direction.
export function byAum(a, b, dir = 'desc') {
  const va = aumUsd(a.aum)
  const vb = aumUsd(b.aum)
  if (!va !== !vb) return va ? -1 : 1
  const c = va - vb
  return (dir === 'asc' ? c : -c) || a.name.localeCompare(b.name)
}

// Shared by the table and the phone list: expanded state, the toggle button's
// ref, a short-lived reveal flag for the rise-in, and — on collapse — the
// button scrolled back into view so the reader is not stranded far below.
export function useShowMore() {
  const [expanded, setExpanded] = useState(false)
  const [revealing, setRevealing] = useState(false)
  const buttonRef = useRef(null)
  const collapsed = useRef(false)

  useEffect(() => {
    if (!collapsed.current) return
    collapsed.current = false
    const smooth = window.matchMedia?.(
      '(prefers-reduced-motion: no-preference)',
    ).matches
    buttonRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: smooth ? 'smooth' : 'auto',
    })
  }, [expanded])

  useEffect(() => {
    if (!revealing) return
    const t = setTimeout(() => setRevealing(false), 700)
    return () => clearTimeout(t)
  }, [revealing])

  function toggle() {
    if (expanded) collapsed.current = true
    else setRevealing(true)
    setExpanded(!expanded)
  }
  return { expanded, revealing, toggle, buttonRef }
}

export function ShowMoreButton({
  expanded,
  onToggle,
  buttonRef,
  total,
  controls,
  noun,
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="show-more"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
    >
      {expanded ? 'Show fewer' : `Show all ${total} ${noun}`}
    </button>
  )
}

export function ListCaption({ shown, total, children }) {
  return (
    <p className="list-caption">
      {total > shown && (
        <span>
          Showing <strong>{shown}</strong> of {total}
        </span>
      )}
      <span>{children}</span>
    </p>
  )
}

const COLUMNS = [
  { key: 'name', label: 'Institution', sortable: true, align: 'left' },
  { key: 'type', label: 'Type', sortable: true, align: 'left' },
  { key: 'region', label: 'Region', sortable: true, align: 'left' },
  { key: 'aum', label: 'AUM', sortable: true, align: 'right' },
  { key: 'stage', label: 'Stage', sortable: true, align: 'left' },
  {
    key: 'latest_signal',
    label: 'Latest signal',
    sortable: false,
    align: 'left',
  },
  {
    key: 'latest_date',
    label: 'Latest evidence',
    sortable: true,
    align: 'right',
  },
  {
    key: 'as_of_reviewed',
    label: 'Last reviewed',
    sortable: true,
    align: 'right',
  },
]

function compare(a, b, key) {
  switch (key) {
    case 'aum':
      return aumUsd(a.aum) - aumUsd(b.aum)
    case 'stage':
      return STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)
    case 'latest_date':
      // Sort on the same value the cell shows, not on the raw pipeline field —
      // 76 of 84 rows have no latest_date, so sorting by it bunched them at zero.
      return (
        dateSortKey(latestActivity(a)?.date) -
        dateSortKey(latestActivity(b)?.date)
      )
    default:
      return String(a[key] || '').localeCompare(String(b[key] || ''))
  }
}

export default function InstitutionTable({ institutions, onSelect }) {
  const [sort, setSort] = useState({ key: 'aum', dir: 'desc' })
  const { expanded, revealing, toggle: toggleMore, buttonRef } = useShowMore()
  const tableId = useId()

  const sorted = [...institutions].sort((a, b) => {
    if (sort.key === 'aum') return byAum(a, b, sort.dir)
    const c = compare(a, b, sort.key)
    return (sort.dir === 'asc' ? c : -c) || a.name.localeCompare(b.name)
  })
  const canToggle = sorted.length > PREVIEW_ROWS
  const rows = canToggle && !expanded ? sorted.slice(0, PREVIEW_ROWS) : sorted
  const sortLabel = COLUMNS.find((c) => c.key === sort.key)?.label

  function toggle(key) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' },
    )
  }

  return (
    <>
      <ListCaption shown={rows.length} total={sorted.length}>
        {sort.key === 'aum' && sort.dir === 'desc'
          ? 'Largest by assets first. Not a ranking.'
          : `Sorted by ${sortLabel}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}. Not a ranking.`}
      </ListCaption>
      {/* WCAG 2.1.1 / axe scrollable-region-focusable — this container scrolls
          horizontally, so it must be reachable and scrollable by keyboard. */}
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Classified institutions, scrollable table"
      >
        <table className="inst-table" id={tableId}>
          <thead>
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  data-align={col.align}
                  data-sortable={col.sortable}
                  aria-sort={
                    col.sortable
                      ? sort.key === col.key
                        ? sort.dir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined
                  }
                >
                  {col.sortable ? (
                    // WCAG 2.1.1 — a click handler on <th> is mouse-only. The
                    // label is a real button so the table can be sorted from the
                    // keyboard; aria-sort on the <th> announces the current state.
                    <button
                      type="button"
                      className="th-btn th-inner"
                      onClick={() => toggle(col.key)}
                    >
                      {col.label}
                      <span
                        className="th-arrow"
                        data-active={sort.key === col.key}
                        aria-hidden="true"
                      >
                        {sort.key === col.key
                          ? sort.dir === 'asc'
                            ? '▲'
                            : '▼'
                          : '↕'}
                      </span>
                      <span className="sr-only">
                        {sort.key === col.key
                          ? `, sorted ${sort.dir === 'asc' ? 'ascending' : 'descending'}. Activate to reverse.`
                          : ', not sorted. Activate to sort by this column.'}
                      </span>
                    </button>
                  ) : (
                    <span className="th-inner">{col.label}</span>
                  )}
                </th>
              ))}
              <th scope="col" data-align="right">
                <span className="sr-only">Detail</span>
              </th>
            </tr>
          </thead>
          <tbody data-reveal={revealing || undefined}>
            {rows.map((inst, i) => (
              // The row stays clickable for the mouse, but it is no longer
              // announced as a button: it contains a link now, and a button may
              // not contain interactive content. The keyboard path is the
              // explicit control in the last cell.
              <tr
                key={inst.name}
                className={i >= PREVIEW_ROWS ? 'row-extra' : undefined}
                onClick={() => onSelect(inst)}
              >
                <td className="td-name">
                  <FirmLink name={inst.name} />
                </td>
                <td className="td-muted td-type">
                  {TYPE_LABELS[inst.type] || inst.type}
                </td>
                <td className="td-muted">{inst.region || '—'}</td>
                <td data-align="right" className="td-num">
                  {inst.aum}
                  {aumUsdApprox(inst.aum) && (
                    <span
                      className="aum-approx"
                      title="Approximate USD at static FX; the original disclosure is the ground truth"
                    >
                      {' '}
                      {aumUsdApprox(inst.aum)}
                      <span className="sr-only">
                        {' '}
                        approximate USD at static FX; the original disclosure is
                        the ground truth
                      </span>
                    </span>
                  )}
                </td>
                <td>
                  <StageBadge stage={inst.stage} />
                </td>
                <td className="td-signal">
                  {inst.latest_signal ? (
                    // Two lines here; the full text is in the title and in the
                    // detail view.
                    <span className="signal-clamp" title={inst.latest_signal}>
                      <Lang>{inst.latest_signal}</Lang>
                    </span>
                  ) : (
                    <span className="td-empty">—</span>
                  )}
                </td>
                <td data-align="right" className="td-num td-muted">
                  {latestActivity(inst)?.date || '—'}
                  <span className="sr-only">
                    {latestActivity(inst)?.fromPipeline
                      ? ', newest automated signal for this row'
                      : ', newest dated source in this row’s curated timeline'}
                  </span>
                </td>
                <td data-align="right" className="td-num td-muted">
                  {inst.as_of_reviewed || '—'}
                </td>
                <td data-align="right" className="td-open">
                  <button
                    type="button"
                    className="row-open"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelect(inst)
                    }}
                  >
                    <span aria-hidden="true">›</span>
                    <span className="sr-only">Open {inst.name} detail</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canToggle && (
        <ShowMoreButton
          expanded={expanded}
          onToggle={toggleMore}
          buttonRef={buttonRef}
          total={sorted.length}
          controls={tableId}
          noun="institutions"
        />
      )}
    </>
  )
}

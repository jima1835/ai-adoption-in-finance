import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import './table-filters.css'

// Generic pill-group filter — one group per criterion (type, region,
// confidence, AUM band).
// Client-side, defaults to the group's 'all' key.
//
// `unit` names what is being counted, for the screen-reader label only: a pill
// that announces the wrong noun is worse than one that announces none.
// `gloss` is an optional 3-to-5-word explanation shown beside the label and
// tied to the group with aria-describedby.
export default function FilterPills({
  label,
  groups,
  value,
  onChange,
  counts = {},
  unit = 'institutions',
  gloss,
}) {
  const glossId = useId()
  return (
    <div
      className="filter-group"
      role="group"
      aria-label={`Filter by ${label}`}
      aria-describedby={gloss ? glossId : undefined}
    >
      <span className="filter-group-label">
        {label}
        {gloss && (
          <span className="filter-group-gloss" id={glossId}>
            {gloss}
          </span>
        )}
      </span>
      <div className="type-filter">
        {/* WCAG 4.1.2 — data-active is invisible to assistive tech; these are
            toggles within a group, so aria-pressed carries the state. */}
        {Object.entries(groups).map(([key, group]) => (
          <button
            key={key}
            type="button"
            className="filter-pill"
            data-active={value === key}
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {group.label}
            <span className="filter-count" aria-hidden="true">
              {counts[key] ?? 0}
            </span>
            <span className="sr-only">
              , {counts[key] ?? 0} {unit}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

// A help disclosure for the filter bar. The explanation drops down beneath its
// trigger as an overlay, so opening it never moves the filter groups around
// it. Esc or a click outside closes it; Esc returns focus to the trigger.
export function FilterHelp({ label, children }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const wrapRef = useRef(null)
  const triggerRef = useRef(null)
  const panelRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointer = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  // Keep the panel inside the viewport: shift it left (or right) by however
  // far it would overflow, with an 8px margin.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!open || !panel) return
    panel.style.setProperty('--shift', '0px')
    const r = panel.getBoundingClientRect()
    const vw = document.documentElement.clientWidth
    const shift =
      r.right > vw - 8 ? vw - 8 - r.right : r.left < 8 ? 8 - r.left : 0
    panel.style.setProperty('--shift', `${Math.round(shift)}px`)
  }, [open])

  return (
    <div className="filter-help" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="filter-help-trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </button>
      <div
        id={panelId}
        ref={panelRef}
        className="filter-help-panel"
        hidden={!open}
      >
        {children}
      </div>
    </div>
  )
}

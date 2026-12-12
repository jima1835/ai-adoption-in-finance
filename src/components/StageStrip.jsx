import { useEffect, useRef, useState } from 'react'
import { STAGES, STAGE_LABELS, STAGE_GLOSS, aumUsd } from '../data.js'
import './stage-strip.css'

// The executive summary: one card per stage of the adoption ramp, and the only
// place above the list where the stage counts are stated.
//
// Form note — the four stages are ORDERED, so this is a sequential encoding, not
// a categorical one. A pie would throw the ordering away, which is the only thing
// the framework actually asserts. Left-to-right cards keep it, and mirror the
// phase grid below.
//
// Colour cannot carry identity alone: the piloting and scaling ambers sit ΔE 8
// apart in normal vision, below the 15 that lets colour separate two marks on its
// own. So every card is directly labelled and each stage's dots sit inside its
// own card — position tells the stage, colour only reinforces it.
//
// Screen readers: a button's name is built from all of its text, so the visual
// fragments are aria-hidden and one sr-only sentence carries the name, gloss,
// count, share, AUM and the toggle state. Share and AUM are
// also in the card's tooltip; on screen a card shows only name, count, label
// and dots (Jiajun, 11 Dec: "still a little too much"). It starts with the visible stage name
// (WCAG 2.5.3, label in name).
function fmtAum(usd) {
  if (!usd) return '—'
  if (usd >= 1e12) return `$${(usd / 1e12).toFixed(1)}T`
  if (usd >= 1e9) return `$${Math.round(usd / 1e9)}B`
  return `$${Math.round(usd / 1e6)}M`
}

// No animation for a reader who asked for less motion, or outside a browser.
const still = () =>
  typeof window === 'undefined' ||
  typeof requestAnimationFrame === 'undefined' ||
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Counts to `target` over `ms` with an ease-out: from zero on mount, then from
// the figure on screen whenever a filter changes it. A reader who asked for less
// motion gets the final number at once.
function useCountUp(target, ms = 800) {
  const [n, setN] = useState(0)
  const shown = useRef(0)
  const fixed = still()
  useEffect(() => {
    if (fixed) return undefined
    let raf
    const from = shown.current
    const t0 = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms)
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)))
      shown.current = v
      setN(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms, fixed])
  return fixed ? target : n
}

// Screen readers get the final figure, never a number caught mid-count. The
// moving figure reserves the width of the final one, so the text after it does
// not shift as digits are added.
export function Count({ to }) {
  const n = useCountUp(to)
  return (
    <>
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          minWidth: `${String(to).length}ch`,
        }}
      >
        {n}
      </span>
      <span className="sr-only">{to}</span>
    </>
  )
}

// `institutions` are the rows matching the name and non-stage filters; `total`
// is the whole classified corpus, stated only when the two differ (the corpus
// total is already in the coverage line above).
export default function StageStrip({ institutions, total, active, onToggle }) {
  const matching = institutions.length
  const filtered = total != null && matching !== total
  // The stage whose selection animation should play: set by a click that turns
  // a stage ON, so the animation runs once per selection, never on load, on
  // hover, or when a filter elsewhere re-renders the card.
  const [burst, setBurst] = useState(null)
  const stats = STAGES.map((stage) => {
    const rows = institutions.filter((i) => i.stage === stage)
    return {
      stage,
      n: rows.length,
      share: matching ? rows.length / matching : 0,
      aum: rows.reduce((sum, i) => sum + (aumUsd(i.aum) || 0), 0),
    }
  })

  return (
    <section className="stage-strip" aria-label="Adoption stages overview">
      <div className="strip-head">
        <h2 className="strip-title">Stages</h2>
        {filtered && (
          <span className="strip-sub">
            <b>{matching}</b> of {total} match the filters
          </span>
        )}
      </div>

      <div className="stage-panels">
        {stats.map((s) => {
          const on = active === s.stage
          const pct = matching ? Math.round(s.share * 100) : 0
          return (
            <button
              key={s.stage}
              type="button"
              className="stage-panel"
              data-stage={s.stage}
              data-empty={s.n === 0}
              data-burst={(on && burst === s.stage) || undefined}
              aria-pressed={on}
              title={`${pct}% of ${matching} ${filtered ? 'matching' : 'classified'} institutions · ${fmtAum(s.aum)} combined AUM`}
              onClick={() => {
                setBurst(on ? null : s.stage)
                onToggle(s.stage)
              }}
            >
              <span className="sp-top" aria-hidden="true">
                <span className="sp-mark" />
                <span className="sp-name">{STAGE_LABELS[s.stage]}</span>
              </span>

              <span className="sp-n" aria-hidden="true">
                <Count to={s.n} />
              </span>

              <span className="sp-gloss" aria-hidden="true">
                {STAGE_GLOSS[s.stage]}
              </span>

              {/* One dot per institution in this stage. Decorative: the count
                  and the sr-only sentence carry the same number. */}
              <span className="sp-dots" aria-hidden="true">
                {Array.from({ length: s.n }, (_, k) => (
                  <i key={k} style={{ '--i': k, '--n': s.n }} />
                ))}
              </span>

              <span className="sr-only">
                {s.n === 0
                  ? `${STAGE_LABELS[s.stage]} (${STAGE_GLOSS[s.stage]}): no institutions. `
                  : `${STAGE_LABELS[s.stage]} (${STAGE_GLOSS[s.stage]}): ${s.n} institutions, ${pct} percent of ${matching} ${filtered ? 'matching' : 'classified'} institutions, ${fmtAum(s.aum)} combined AUM. `}
                {on
                  ? 'Filtering by this stage. Activate to clear.'
                  : 'Activate to filter by this stage.'}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

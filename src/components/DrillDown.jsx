import { Fragment, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  STAGE_GLOSS,
  TYPE_LABELS,
  HIGHLIGHT_LABELS,
  aumUsdApprox,
  dateSortKey,
  descriptionFor,
  emphasisSpan,
  highlightsFor,
  jobPostingFor,
  keyEventsLabel,
  mediumLabel,
  publisherFor,
  safeHref,
  splitFindings,
  summaryFor,
  summaryParts,
  timelineInView,
  timelineSummaryFor,
} from '../data.js'
import StageBadge from './StageBadge.jsx'
import Lang from './Lang.jsx'
import FirmLink from './FirmLink.jsx'
import { institutionPath } from '../slug.js'
import './key-evidence.css'

// `details > summary` is focusable natively. The dialog's last control is often
// a disclosure ("Why this stage"), so without it Tab from there left the dialog.
const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, details > summary, [tabindex]:not([tabindex="-1"])'

// A source link, labelled by who published it. "source ↗" said nothing about
// provenance; the publisher's name — and, off the press, the medium — lets a
// reader weigh an item before opening it. The visible tag is aria-hidden and the
// medium is spoken from the sr-only text instead, so a screen reader hears
// "CalSTRS, firm site, for 2024-07 — opens in a new tab" with a pause where the
// eye sees a dot, rather than the name and the tag run together. `context` names
// what the link is for ("2024-07", "the 2025-03 role event").
function SourceLink({ href: raw, context }) {
  // No link for a URL that is not plain https (as on the static pages).
  const href = safeHref(raw)
  if (!href) return null
  const pub = publisherFor(href)
  const name = pub?.name || 'source'
  const tag = mediumLabel(pub?.medium)
  return (
    <a className="tl-source" href={href} target="_blank" rel="noreferrer">
      <Lang translate={false}>{name}</Lang>
      {tag && (
        <span className="tl-medium" aria-hidden="true">
          {' · '}
          {tag}
        </span>
      )}{' '}
      <span aria-hidden="true">↗</span>
      <span className="sr-only">
        {tag ? `, ${tag}` : ''}, for {context} — opens in a new tab
      </span>
    </a>
  )
}

// Reviewed text with the bolding rule applied (emphasisSpan in data.js): at most
// one bold span, the first figure.
function Emph({ text }) {
  const span = emphasisSpan(text)
  if (!span) return <Lang>{text}</Lang>
  const [a, b] = span
  return (
    <>
      <Lang>{text.slice(0, a)}</Lang>
      <b>{text.slice(a, b)}</b>
      <Lang>{text.slice(b)}</Lang>
    </>
  )
}

// Use cases: one wrapping line of chips, capped at two rows with "+N more". The
// cap is measured in the browser; server-rendered and static markup carry every
// chip (the static page shows them all).
function UseCases({ items }) {
  const ref = useRef(null)
  const [cut, setCut] = useState(null) // index of the first chip held back
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ul = ref.current
    if (open || !ul || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const chips = [...ul.querySelectorAll(':scope > li:not(.uc-more)')]
      if (!chips.length) return
      const was = chips.map((li) => li.hidden)
      chips.forEach((li) => (li.hidden = false))
      const lineH = Math.min(...chips.map((li) => li.offsetHeight))
      const gap = parseFloat(getComputedStyle(ul).rowGap) || 0
      const limit = chips[0].offsetTop + 2 * lineH + gap + 1
      let j = chips.findIndex((li) => li.offsetTop + li.offsetHeight > limit)
      // Leave room on the second row for the "+N more" control (~7em).
      const room = 7 * parseFloat(getComputedStyle(ul).fontSize || '15')
      while (j > 1) {
        const prev = chips[j - 1]
        if (prev.offsetLeft + prev.offsetWidth + gap + room <= ul.clientWidth)
          break
        j -= 1
      }
      chips.forEach((li, i) => (li.hidden = was[i]))
      setCut(j < 0 ? null : Math.max(j, 1))
    }
    const ro = new ResizeObserver(measure)
    ro.observe(ul)
    return () => ro.disconnect()
  }, [open])
  const held = !open && cut !== null ? items.length - cut : 0
  return (
    <ul className="use-cases" ref={ref}>
      {items.map((u, i) => (
        <li key={u} hidden={held > 0 && i >= cut}>
          <Lang>{u}</Lang>
        </li>
      ))}
      {held > 0 && (
        <li className="uc-more">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Show ${held} more use ${held === 1 ? 'case' : 'cases'}`}
          >
            +{held} more
          </button>
        </li>
      )}
    </ul>
  )
}

// Modal panel, in reading order: the head (name, stage and its plain gloss, the
// tag line with the key-event count) → Findings (the reviewed summary bullets,
// open, with the "stops short of" bullet boxed as the limit, then a row of links
// to the key events) → use cases → timeline → job postings → the full reviewed
// rationale, folded → who the firm is.
//
// The timeline opens on the newest three events plus every key event, in date
// order (timelineInView in data.js). A key event opens in full: its kind, the
// digest title and bullets, the source and, one disclosure away, the full source
// note. Every other event is one line — date, digest title, source — whose title
// opens the digest and the full note. "Show all N" brings the rest into the same
// list, so date order holds.
//
// The row's footnote (the scope calls) is not shown here (ruled 13 Dec 2026, so
// readers are not overloaded). It stays on the institution's static page, folded,
// which the tag line links to.
export default function DrillDown({ inst, onClose }) {
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  // "Show all" belongs to one row: kept as that row's name, so opening another
  // institution in the same dialog starts collapsed again.
  const [allFor, setAllFor] = useState(null)

  // WCAG 2.4.3 Focus Order / 4.1.2. Without this the dialog is opened by a
  // click but focus stays behind it, so a keyboard or screen-reader user can
  // never reach the timeline, the sources or the rationale — the whole point
  // of the panel. Move focus in, keep it in, and put it back where it started.
  useEffect(() => {
    const opener = document.activeElement
    closeRef.current?.focus()
    document.body.classList.add('modal-open')

    const onKey = (e) => {
      if (e.key === 'Escape') return onClose()
      if (e.key !== 'Tab') return
      const nodes = [
        ...(panelRef.current?.querySelectorAll(FOCUSABLE) || []),
      ].filter((el) => el.offsetParent !== null)
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('modal-open')
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [onClose])

  if (!inst) return null

  const showAll = allFor === inst.name
  const bullets = summaryFor(inst.name)
  const findings = splitFindings(bullets)
  const intro = descriptionFor(inst.name)

  // Newest first: the reader meets the latest signal before the history behind
  // it. Sort by padded key; DISPLAY the raw date string verbatim.
  const allEvents = [...(inst.events || [])].sort(
    (a, b) => dateSortKey(b.date) - dateSortKey(a.date),
  )
  const postings = allEvents
    .map((event) => ({ event, posting: jobPostingFor(inst.name, event) }))
    .filter(({ posting }) => posting)
  const events = allEvents.filter((event) => !jobPostingFor(inst.name, event))

  // Looked up once per event so the count, the links and the rows cannot disagree.
  // An event can carry more than one marker: `markers` holds them all (kind
  // order), `highlights` the primary one.
  const markers = events.map((ev) => highlightsFor(inst.name, ev))
  const highlights = markers.map((m) => m[0] || null)
  const inView = timelineInView(highlights)
  const nMore = inView.filter((v) => !v).length
  const keys = events
    .map((ev, i) => ({ ev, i, hl: highlights[i] }))
    .filter(({ hl }) => hl)

  // The latest signal is the most recent dated event, full stop — exactly one per
  // timeline, and a claim that is always true. Newest-first puts it at index 0.
  // (The row's own source_url is not used: on two rows it names an older event.)
  const latestEvent = allEvents[0] || null
  const isLatest = (event) =>
    event === latestEvent ||
    (event?.date === latestEvent?.date &&
      event?.source_url === latestEvent?.source_url)

  // "Key events" links: scroll to the event, show it if it is held back, and
  // move focus to it (the row is focusable with tabindex -1).
  const jump = (i) => {
    const panel = panelRef.current
    let el = panel?.querySelector(`#tl-ev-${i}`)
    if (!el) return
    if (el.hasAttribute('data-more') && !showAll) {
      flushSync(() => setAllFor(inst.name))
      el = panel.querySelector(`#tl-ev-${i}`)
    }
    const reduce = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches
    el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }

  const renderEvent = (ev, i) => {
    const hl = highlights[i]
    const digest = timelineSummaryFor(inst.name, ev)
    const points = (
      <ul className="tl-points">
        {digest.bullets.map((bullet, j) => (
          <li key={j}>
            <Emph text={bullet} />
          </li>
        ))}
      </ul>
    )
    const source = ev.source_url && (
      <SourceLink href={ev.source_url} context={ev.date} />
    )
    return (
      <li
        key={i}
        className="tl-item"
        id={`tl-ev-${i}`}
        tabIndex={-1}
        data-latest={isLatest(ev) ? 'true' : undefined}
        data-highlight={hl ? hl.kind : undefined}
        data-line={hl ? undefined : 'true'}
        data-more={inView[i] ? undefined : 'true'}
        data-summarized={digest.summarized ? 'true' : 'false'}
      >
        {/* The date stands in its own column, left of the rail, so the eye
            can run straight down the record. */}
        <span className="tl-when">
          <span className="tl-date">{ev.date}</span>
          {isLatest(ev) && (
            <span className="tl-badge">
              <span aria-hidden="true">⚡</span> latest
              <span className="sr-only"> signal</span>
            </span>
          )}
        </span>
        <span className="tl-rail" aria-hidden="true">
          <span className="tl-dot" />
        </span>
        {hl ? (
          <div className="tl-content">
            {/* Per marker: the kind (text, never colour alone), then its
                reviewed label as the box's emphasised line. The digest title
                follows at normal weight. */}
            {markers[i].map((m, k) => (
              <Fragment key={k}>
                <span className="tl-tags">
                  <span className="tl-kind">
                    {HIGHLIGHT_LABELS[m.kind] || m.kind}
                  </span>
                </span>
                {m.label && (
                  <p className="tl-label">
                    <Lang>{m.label}</Lang>
                  </p>
                )}
              </Fragment>
            ))}
            <h4 className="tl-title">
              <Lang>{digest.title}</Lang>
            </h4>
            {points}
            <div className="tl-links">
              {source}
              {digest.summarized && (
                <details className="tl-full">
                  <summary>Full source note</summary>
                  <p>
                    <Lang>{ev.event}</Lang>
                  </p>
                </details>
              )}
            </div>
          </div>
        ) : (
          <div className="tl-content">
            <details className="tl-full">
              <summary>
                <span className="tl-title">
                  <Lang>{digest.title}</Lang>
                </span>
              </summary>
              {points}
              {digest.summarized && (
                <p>
                  <Lang>{ev.event}</Lang>
                </p>
              )}
            </details>
            {source}
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          ref={closeRef}
          aria-label={`Close ${inst.name} detail`}
        >
          <span aria-hidden="true">✕</span>
        </button>

        <div className="modal-head">
          <div className="modal-title-row">
            <h2 className="modal-name" id="modal-title">
              <FirmLink name={inst.name} />
            </h2>
            <StageBadge stage={inst.stage} size="lg" />
            {STAGE_GLOSS[inst.stage] && (
              <span className="modal-gloss">{STAGE_GLOSS[inst.stage]}</span>
            )}
          </div>
          <div className="modal-tags">
            <span>{TYPE_LABELS[inst.type] || inst.type}</span>
            {inst.region && (
              <>
                <span className="card-dot">·</span>
                <span>{inst.region}</span>
              </>
            )}
            {inst.aum && (
              <>
                <span className="card-dot">·</span>
                <span>
                  AUM {inst.aum}
                  {aumUsdApprox(inst.aum) && (
                    <span className="aum-approx">
                      {' '}
                      {aumUsdApprox(inst.aum)}
                      <span className="sr-only">
                        {' '}
                        approximate USD at static FX
                      </span>
                    </span>
                  )}
                </span>
              </>
            )}
            {inst.confidence && (
              <>
                <span className="card-dot">·</span>
                <span>
                  <span
                    className="conf-dot"
                    data-conf={inst.confidence}
                    aria-hidden="true"
                  />{' '}
                  {inst.confidence} evidence confidence
                  <span className="sr-only">
                    {' '}
                    in the public evidence for this stage
                  </span>
                </span>
              </>
            )}
            <span className="card-dot">·</span>
            <span>
              Reviewed {inst.as_of_reviewed || '—'}
              <span className="sr-only">
                {' '}
                — date a human last reviewed this classification
              </span>
            </span>
            {keys.length > 0 && (
              <>
                <span className="card-dot">·</span>
                <span className="key-count">
                  <span className="key-mark" aria-hidden="true" />
                  {keyEventsLabel(keys.length)}
                </span>
              </>
            )}
            <span className="card-dot">·</span>
            <a href={institutionPath(inst.name)}>
              Page for this institution
              <span className="sr-only">
                : <Lang>{inst.name}</Lang>
              </span>
            </a>
          </div>
        </div>

        {bullets && (
          <section className="modal-section findings-section">
            <h3 className="modal-label">
              Findings{' '}
              <span className="modal-label-count">{bullets.length}</span>
            </h3>
            <ul className="why-bullets">
              {findings.items.map((b, i) => {
                const { title, context } = summaryParts(b)
                return (
                  <li key={i}>
                    <span className="why-label">{title}</span>{' '}
                    <span>
                      <Emph text={context} />
                    </span>
                  </li>
                )
              })}
            </ul>
            {findings.limit && (
              <p className="why-limit">
                <span className="why-label">
                  {summaryParts(findings.limit).title}
                </span>{' '}
                <span>
                  <Lang>{findings.limit}</Lang>
                </span>
              </p>
            )}
            {keys.length > 0 && (
              <nav className="key-jumps" aria-label="Key events">
                <span className="key-jumps-label" aria-hidden="true">
                  Key events
                </span>
                <ul>
                  {keys.map(({ ev, i, hl }) => (
                    <li key={i}>
                      <button
                        type="button"
                        className="key-jump"
                        onClick={() => jump(i)}
                      >
                        <span className="key-mark" aria-hidden="true" />
                        <span className="key-jump-date">{ev.date}</span>{' '}
                        <span className="key-jump-title">
                          <Lang>
                            {hl.label ||
                              timelineSummaryFor(inst.name, ev).title}
                          </Lang>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </section>
        )}

        {inst.use_cases?.length > 0 && (
          <section className="modal-section use-cases-section">
            <h3 className="modal-label">Use cases</h3>
            <UseCases key={inst.name} items={inst.use_cases} />
          </section>
        )}

        <section className="modal-section timeline-section">
          <h3 className="modal-label">
            Timeline <span className="modal-label-count">{events.length}</span>
          </h3>
          {events.length === 0 ? (
            <p className="td-empty">No dated public events recorded yet.</p>
          ) : (
            <ol className="timeline" data-all={showAll ? 'true' : undefined}>
              {events.map(renderEvent)}
            </ol>
          )}
          {nMore > 0 && (
            <button
              type="button"
              className="tl-more"
              aria-expanded={showAll}
              onClick={() => setAllFor(showAll ? null : inst.name)}
            >
              Show all {events.length} events
              <span className="sr-only"> ({nMore} more)</span>
            </button>
          )}
        </section>

        {postings.length > 0 && (
          <section className="modal-section">
            <h3 className="modal-label">
              Job postings{' '}
              <span className="modal-label-count">{postings.length}</span>
            </h3>
            <p className="modal-note">
              Advertised roles are hiring signals. They do not prove the work
              has shipped or that a candidate was hired.
            </p>
            <ul className="job-list">
              {postings.map(({ event, posting }) => (
                <li
                  key={`${event.date}-${event.source_url}`}
                  className="job-item"
                  data-latest={isLatest(event) ? 'true' : undefined}
                >
                  <span className="job-date">
                    {event.date}
                    {isLatest(event) && (
                      <span className="tl-badge">
                        <span aria-hidden="true">⚡</span> latest
                        <span className="sr-only"> signal</span>
                      </span>
                    )}
                  </span>
                  <div className="job-body">
                    <strong className="job-title">{posting.role}</strong>
                    <ul className="tl-points job-wording">
                      <li>
                        <Lang>{posting.ai_wording}</Lang>
                      </li>
                    </ul>
                    <SourceLink
                      href={event.source_url}
                      context={`the ${event.date} job posting`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="modal-section why-section">
          <details className="why-full">
            <summary>Why this stage</summary>
            <p className="modal-rationale">
              <Lang>{inst.rationale}</Lang>
            </p>
          </details>
        </section>

        {intro && (
          <p className="modal-intro">
            <Lang>{intro}</Lang>
          </p>
        )}
      </div>
    </div>
  )
}

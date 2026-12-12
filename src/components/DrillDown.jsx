import { useEffect, useRef } from 'react'
import {
  TYPE_LABELS,
  HIGHLIGHT_LABELS,
  evidenceStripNote,
  aumUsdApprox,
  dateSortKey,
  descriptionFor,
  highlightFor,
  jobPostingFor,
  mediumLabel,
  publisherFor,
  safeHref,
  summaryFor,
  summaryParts,
  timelineSummaryFor,
} from '../data.js'
import StageBadge from './StageBadge.jsx'
import Lang from './Lang.jsx'
import FirmLink from './FirmLink.jsx'
import { institutionPath } from '../slug.js'
import './key-evidence.css'

// The timeline opens on the newest three events; the rest sit one disclosure
// away, in the same HTML (the static page renders the same list).
const TIMELINE_PREVIEW = 3

// `details > summary` is focusable natively. The dialog's last control is often
// a disclosure ("Scope note"), so without it Tab from there left the dialog.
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

// Modal panel. The head carries the name, the stage, a one-line intro (who the
// firm is) and the tags; below it, in reading order: use cases → timeline → why
// this stage.
//
// Use cases lead because they are the concrete, scannable answer to "what does
// this firm actually do with AI". The dated record follows, newest first. The
// stage argument comes last, once the reader has seen what it is arguing from —
// a short derived digest, with the complete human-reviewed rationale one
// disclosure away. The row's footnote — the scope call: what was seen but NOT
// counted toward the stage, and why — closes that section as a scope note, so
// the argument and its boundary are read together.
//
// There is no separate "latest signal" section. Across the corpus every row that
// has a latest_signal duplicates an event that is already in the timeline (all of
// them matched on source URL), so it was printing the same thing twice. Instead
// the timeline marks its most recent entry — preferring the one the latest_signal
// points at — as the latest signal.
export default function DrillDown({ inst, onClose }) {
  const panelRef = useRef(null)
  const closeRef = useRef(null)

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

  const bullets = summaryFor(inst.name)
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

  // Looked up once per event so the legend and the rows cannot disagree.
  const highlights = events.map((ev) => highlightFor(inst.name, ev))

  // The latest signal is the most recent dated event, full stop — exactly one per
  // timeline, and a claim that is always true. Newest-first puts it at index 0.
  //
  // The row's own source_url looked like a better pointer, but it is not: on two
  // rows it names an event that is not the newest (NBIM points at 2026-03-24 when
  // a reviewed 2026-04-28 event exists; GIC points at a 2023 item while its own
  // latest_date is 2026-03-17). Badging those as "latest" would have been wrong,
  // so the timeline's own ordering decides.
  const latestEvent = allEvents[0] || null
  const isLatest = (event) =>
    event === latestEvent ||
    (event?.date === latestEvent?.date &&
      event?.source_url === latestEvent?.source_url)

  const renderEvent = (ev, i) => {
    const hl = highlights[i]
    const digest = timelineSummaryFor(inst.name, ev)
    return (
      <li
        key={i}
        className="tl-item"
        data-latest={isLatest(ev) ? 'true' : undefined}
        data-highlight={hl ? hl.kind : undefined}
        data-summarized={digest.summarized ? 'true' : 'false'}
      >
        {/* The date stands in its own column, left of the rail,
            so the eye can run straight down the record; the
            content column stays clear for the callouts. Newest
            first, so the ⚡ badge always hangs under the top date. */}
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
        <div className="tl-content">
          {/* The kind is text, never colour alone: the box says
              "this matters", the pill says why. */}
          {hl && (
            <span className="tl-tags">
              <span className="tl-kind">
                {HIGHLIGHT_LABELS[hl.kind] || hl.kind}
              </span>
            </span>
          )}
          <h4 className="tl-title">
            <Lang>{digest.title}</Lang>
          </h4>
          {ev.source_url && (
            <SourceLink href={ev.source_url} context={ev.date} />
          )}
          {/* The event opens on its title and source; the two supporting
              bullets and the full note are one disclosure away. */}
          <details className="tl-full">
            <summary>
              {digest.summarized ? 'Summary and full source note' : 'Summary'}
            </summary>
            <ul className="tl-points">
              {digest.bullets.map((bullet, j) => (
                <li key={j}>
                  <Lang>{bullet}</Lang>
                </li>
              ))}
            </ul>
            {digest.summarized && (
              <p>
                <Lang>{ev.event}</Lang>
              </p>
            )}
          </details>
        </div>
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
          </div>
          {intro && (
            <p className="modal-intro">
              <Lang>{intro}</Lang>
            </p>
          )}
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
            <span className="card-dot">·</span>
            <a href={institutionPath(inst.name)}>
              Page for this institution
              <span className="sr-only">
                : <Lang>{inst.name}</Lang>
              </span>
            </a>
          </div>
        </div>

        {inst.use_cases?.length > 0 && (
          <section className="modal-section use-cases-section">
            <h3 className="modal-label">Use cases</h3>
            <ul className="use-cases">
              {inst.use_cases.map((u) => (
                <li key={u}>
                  <Lang>{u}</Lang>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="modal-section">
          <h3 className="modal-label">
            Timeline <span className="modal-label-count">{events.length}</span>
          </h3>
          {events.length > 0 && (
            <div className="tl-strip">
              {/* One dot per event, oldest first; key evidence is larger. The
                  sentence beside it says the same in words. */}
              <span className="tl-strip-dots" aria-hidden="true">
                {events.map((_, i) => (
                  <i
                    key={i}
                    data-key={
                      highlights[events.length - 1 - i] ? 'true' : undefined
                    }
                  />
                ))}
              </span>
              <p className="modal-note">
                {evidenceStripNote(
                  highlights.filter(Boolean).length,
                  events.length,
                )}
              </p>
            </div>
          )}
          {events.length === 0 ? (
            <p className="td-empty">No dated public events recorded yet.</p>
          ) : (
            <ol className="timeline">
              {events.slice(0, TIMELINE_PREVIEW).map(renderEvent)}
              {events.length > TIMELINE_PREVIEW && (
                <li className="tl-more">
                  <details>
                    <summary>
                      Show all {events.length} events
                      <span className="sr-only">
                        {' '}
                        ({events.length - TIMELINE_PREVIEW} older)
                      </span>
                    </summary>
                    <ol className="tl-older">
                      {events
                        .slice(TIMELINE_PREVIEW)
                        .map((ev, k) => renderEvent(ev, k + TIMELINE_PREVIEW))}
                    </ol>
                  </details>
                </li>
              )}
            </ol>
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

        <section className="modal-section">
          <h3 className="modal-label">Why this stage</h3>
          {bullets ? (
            <>
              <ul className="why-bullets">
                {bullets.map((b, i) => {
                  const { title, context } = summaryParts(b, i)
                  return (
                    <li key={i}>
                      <strong>{title}</strong>
                      <span>
                        <Lang>{context}</Lang>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}
          <details className="why-full">
            <summary>Full reviewed rationale</summary>
            <p className="modal-rationale">
              <Lang>{inst.rationale}</Lang>
            </p>
          </details>
          {inst.footnote && (
            <details className="why-full scope-full">
              <summary>Scope note</summary>
              <div className="modal-footnote">
                <p>
                  <Lang>{inst.footnote}</Lang>
                </p>
              </div>
            </details>
          )}
        </section>
      </div>
    </div>
  )
}

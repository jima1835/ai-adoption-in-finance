import { useId } from 'react'
import { TYPE_LABELS } from '../data.js'
import StageBadge from './StageBadge.jsx'
import Lang from './Lang.jsx'
import {
  ListCaption,
  PREVIEW_ROWS,
  ShowMoreButton,
  byAum,
  useShowMore,
} from './InstitutionTable.jsx'

export default function MobileInstitutions({ institutions, onSelect }) {
  const { expanded, revealing, toggle, buttonRef } = useShowMore()
  const listId = useId()
  const sorted = [...institutions].sort((a, b) => byAum(a, b))
  const canToggle = sorted.length > PREVIEW_ROWS
  const rows = canToggle && !expanded ? sorted.slice(0, PREVIEW_ROWS) : sorted
  return (
    <section
      className="mobile-institutions"
      aria-labelledby="mobile-institutions-title"
    >
      <h2 id="mobile-institutions-title" className="section-title">
        Classified institutions
      </h2>
      {rows.length === 0 ? (
        <p className="col-empty">
          No classified institutions match. Clear the name search or reset the
          filters.
        </p>
      ) : (
        <>
          <ListCaption shown={rows.length} total={sorted.length}>
            Largest by assets first. Not a ranking. Select a firm for its
            evidence.
          </ListCaption>
          <div
            className="mobile-institution-list"
            id={listId}
            data-reveal={revealing || undefined}
          >
            {rows.map((inst, i) => (
              <button
                type="button"
                className={
                  i >= PREVIEW_ROWS
                    ? 'mobile-institution row-extra'
                    : 'mobile-institution'
                }
                key={inst.name}
                onClick={() => onSelect(inst)}
              >
                <span>
                  <strong>
                    <Lang>{inst.name}</Lang>
                  </strong>
                  <span className="mobile-institution-meta">
                    {TYPE_LABELS[inst.type] || inst.type} · {inst.region}
                  </span>
                </span>
                <StageBadge stage={inst.stage} />
              </button>
            ))}
          </div>
          {canToggle && (
            <ShowMoreButton
              expanded={expanded}
              onToggle={toggle}
              buttonRef={buttonRef}
              total={sorted.length}
              controls={listId}
              noun="institutions"
            />
          )}
        </>
      )}
    </section>
  )
}

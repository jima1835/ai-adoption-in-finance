// The home page's tools chart: which AI tools institutions name on the public
// record, one column per tool group in data/tools.json's order. Counted from
// the live data (src/tools.js), not from the paper.
//
// Columns, not a pie: one institution can name several tools, so the parts are
// not shares of a whole. One colour for every column (the site accent): no
// vendor colours, no stage colours. Solid = institutions with the group in use
// or piloting; the dashed segment on top = institutions only evaluating it.
// The drawing is decoration; a visually hidden table carries the numbers.
//
// In-house examples follow a fixed rule (groupExamples in src/tools.js): the
// four largest institutions by stated assets with a named in-house tool in
// use, each with the first name on its first such tag.
import { aumUsd } from '../data.js'
import { groupExamples, leadingGroups, toolCounts } from '../tools.js'

const INHOUSE = 'inhouse'
const shortName = (name) => name.replace(/\s*\([^)]*\)\s*$/, '')

export default function ToolsChart({ file, institutions }) {
  const c = toolCounts(file, institutions)
  if (!c || !c.groups.length) return null
  const max = Math.max(1, ...c.groups.map((g) => g.solid + g.dotted))
  const examples = groupExamples(file, institutions, INHOUSE, aumUsd, 4)
  const inhouseLabel = file.groups[INHOUSE]

  return (
    <div className="ht">
      <div className="ht-body">
        <div
          className="ht-chart"
          style={{ '--cols': c.groups.length }}
          aria-hidden="true"
        >
          {c.groups.map((g) => (
            <div key={g.key} className="ht-col" data-group={g.key}>
              <div className="ht-stack">
                <span
                  className="ht-solid"
                  data-capped={g.dotted > 0 || undefined}
                  style={{ '--s': g.solid / max }}
                />
                {g.dotted > 0 && (
                  <span className="ht-dot" style={{ '--s': g.dotted / max }} />
                )}
                <span className="ht-n">
                  {g.solid}
                  {g.dotted > 0 && <small> +{g.dotted}</small>}
                </span>
              </div>
              <span className="ht-label">{g.label}</span>
            </div>
          ))}
        </div>
        <p className="ht-total">
          <span className="hf-n">{c.any}</span>
          <span className="hf-of"> of {c.total}</span>
          <span className="hf-label">
            name at least one tool in use or piloting
          </span>
        </p>
      </div>

      {inhouseLabel && examples.length > 0 && (
        <p className="ht-examples">
          <span className="ht-ex-k">In-house, for example:</span>{' '}
          {examples.map((x, k) => (
            <span key={x.institution}>
              {k > 0 && ' · '}
              <span className="ht-ex-name">{x.name}</span> (
              {shortName(x.institution)})
            </span>
          ))}
        </p>
      )}

      <p className="ht-key" aria-hidden="true">
        <span className="ht-sw" data-kind="solid" /> Solid: in use or piloting.{' '}
        <span className="ht-sw" data-kind="dot" /> Dotted: evaluating.
      </p>
      <p className="ht-caption">
        Institutions that name each tool on the public record. One institution
        can name several, so the counts do not add up to {c.total}. Counts
        within this corpus, not market shares; from the current data, not the
        paper.
      </p>
      <p className="ht-caption">
        Disclosure: this project uses Claude (Anthropic) and ChatGPT (OpenAI) in
        its own research and tooling.
      </p>

      {/* The numbers for screen readers. The wrapper, not the table, is
          visually hidden: a table ignores the 1px box and widened the page. */}
      <div className="sr-only">
        <table>
          <caption>
            AI tools named on the public record: institutions, of {c.total}
          </caption>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">In use or piloting</th>
              <th scope="col">Evaluating only</th>
            </tr>
          </thead>
          <tbody>
            {c.groups.map((g) => (
              <tr key={g.key}>
                <th scope="row">{g.label}</th>
                <td>{g.solid}</td>
                <td>{g.dotted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// The compact form for the home page's first screen: the total, one line for
// the leading groups, and a quiet button down to the full chart. Renders
// nothing without the file, so the paper finding then stands alone.
export function ToolsFinding({ file, institutions, onMore }) {
  const c = toolCounts(file, institutions)
  if (!c || !c.groups.length) return null
  const lead = leadingGroups(c, 3)
  return (
    <div className="hf hf-tools">
      <p className="hf-fig">
        <span className="hf-n">{c.any}</span>
        <span className="hf-of"> of {c.total}</span>{' '}
        <span className="hf-label">
          name at least one AI tool in use or piloting
        </span>
      </p>
      {lead.length > 0 && (
        <p className="ht-mini">
          {lead.map((g, k) => (
            <span key={g.key}>
              {k > 0 && <span aria-hidden="true"> · </span>}
              {g.label} <b>{g.solid}</b>
              {k < lead.length - 1 && <span className="sr-only">,</span>}
            </span>
          ))}
        </p>
      )}
      <button type="button" className="hf-more" onClick={onMore}>
        See the tools chart below
      </button>
    </div>
  )
}

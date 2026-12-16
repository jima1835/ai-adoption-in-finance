import { useEffect, useState } from 'react'
import {
  STAGES,
  STAGE_LABELS,
  STAGE_GLOSS,
  TYPE_LABELS,
  OUTCOME_LABELS,
  stageDefinition,
  embeddedNote,
  scopeNote,
  loadNotClassified,
} from '../data.js'
import './pages.css'

// The long sections fold into native <details>, so their text stays in the
// DOM (find-in-page opens a closed one in browsers that support it, and
// crawlers read it). Each gist is a sentence the section itself already
// carries; nothing in a section's text is reworded.
const SECTIONS = [
  {
    id: 'm-what',
    title: 'What this is',
    gist: 'Most coverage of “AI in finance” collapses intent and execution into a single headline.',
  },
  {
    id: 'm-measure',
    title: 'What we measure: operational adoption',
    gist: 'The stage measures operational, internal AI adoption — how a firm uses AI inside its own investment process and operations.',
  },
  {
    id: 'm-built',
    title: 'How a row is built',
    gist: 'An AI research agent drafts every row and proposes a stage; a human verifies every row before it publishes.',
  },
  {
    id: 'm-stages',
    title: 'The four stages',
    gist: 'Embedded is empty as observed, not by choice.',
  },
  {
    id: 'm-differs',
    title: 'How this differs from the alternatives',
    gist: 'A staged reading of AI adoption is not a new idea, and this project does not claim to have originated one.',
  },
  {
    id: 'm-sources',
    title: 'Sources & limits',
    gist: 'Classifications rest only on public sources.',
  },
]
const SECTION = Object.fromEntries(SECTIONS.map((x, i) => [x.id, { ...x, i }]))

function Fold({ id, children }) {
  const { title, gist, i } = SECTION[id]
  return (
    <details className="m-fold" id={id} open={i === 0}>
      <summary>
        <h3 className="prose-h2 m-fold-title">{title}</h3>
        <span className="m-fold-gist">{gist}</span>
      </summary>
      <div className="m-fold-body">{children}</div>
    </details>
  )
}

// Open a folded section and bring it into view. The site routes on the URL
// hash, so an in-page "#id" link would leave this page: the list scrolls
// instead, and moves focus to the section's summary.
function goTo(e, id) {
  e.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  if (el.tagName === 'DETAILS') el.open = true
  el.scrollIntoView({ block: 'start' })
  const target = el.querySelector('summary') || el
  target.focus({ preventScroll: true })
}

function Ladder({ defs }) {
  return (
    <section className="m-ladder-wrap" aria-labelledby="m-ladder-heading">
      <h3 className="prose-h2" id="m-ladder-heading">
        The stage ladder
      </h3>
      <ol className="m-ladder">
        {STAGES.map((stage, i) => (
          <li key={stage} className="m-rung" data-stage={stage}>
            <span className="m-rung-step">Stage {i + 1}</span>
            <span className="m-rung-name">{STAGE_LABELS[stage]}</span>
            <span className="m-rung-gloss">{STAGE_GLOSS[stage]}</span>
            <span className="m-rung-def">{stageDefinition(defs, stage)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

// Prose page — allowed to breathe more than the dense grid. Pulls the shared
// stage-classification reference (stage_definitions.json) when available, and
// falls back to the built-in constants if it's missing.
export default function Methodology({ defs }) {
  const scope = scopeNote(defs)
  const [notClassified, setNotClassified] = useState([])

  // Newest assessment first; ties by name. as_of is YYYY-MM-DD, so string
  // order is date order. The dashboard strip keeps the file's own order.
  const appendix = [...notClassified].sort(
    (a, b) =>
      String(b.as_of).localeCompare(String(a.as_of)) ||
      String(a.name).localeCompare(String(b.name)),
  )

  useEffect(() => {
    let live = true
    loadNotClassified().then((d) => live && setNotClassified(d))
    return () => {
      live = false
    }
  }, [])

  return (
    <div className="m-page">
      <div className="m-layout">
        <article className="prose pg-methodology">
          <h2 className="prose-h1">Methodology</h2>
          <p className="prose-lede">
            A public, sourced classification of AI adoption across institutional
            investors — pensions, sovereign-wealth funds, endowments, asset
            managers, hedge funds and proprietary trading firms — organized by
            the stage the public record supports for each, not the stage it
            markets.
          </p>

          <section className="tldr" aria-labelledby="tldr-heading">
            <h3 className="prose-h2" id="tldr-heading">
              TL;DR
            </h3>
            <p>
              Institutional investors are placed on four stages of{' '}
              <strong>internal</strong> AI adoption — exploring, piloting,
              scaling, embedded — from <strong>public evidence only</strong>. AI
              products sold to clients, AI as an investment thesis and AI pushed
              into portfolio companies do not count. A row needs two dated
              events, each from a first-party or staff-written source, with the
              wording that carries the call quoted verbatim. Between two stages
              the lower wins; absence of evidence caps a stage and never infers
              one. An AI agent drafts every row and proposes a stage; a human
              verifies, revises or removes it, and that decision is published as
              an anchored agreement rate — not a reliability coefficient.
              Institutions that could not be placed are published too, with the
              reason. Nothing here is an industry rate.
            </p>
          </section>

          <Ladder defs={defs} />

          <Fold id="m-what">
            <p>
              Most coverage of “AI in finance” collapses intent and execution
              into a single headline. This dashboard separates them. Every
              institution is placed in one of four stages based strictly on{' '}
              <strong>public evidence</strong> — news, official disclosures,
              board materials, position papers — and each placement carries a
              written rationale and a dated timeline back to its sources.
            </p>
            <p>
              It is deliberately narrow. It covers <strong>asset owners</strong>{' '}
              — pensions, sovereign-wealth funds, endowments — alongside
              managers, it publishes the institutions it assessed and could{' '}
              <em>not</em> place, and it shows its own error rate. Those three
              things are the point; the row count is not.
            </p>
          </Fold>

          <Fold id="m-measure">
            <p>
              The stage measures{' '}
              <strong>operational, internal AI adoption</strong> — how a firm
              uses AI inside its own investment process and operations. Two
              things that often get counted as “AI adoption” are deliberately{' '}
              <em>out of scope</em>: AI products a firm <strong>sells</strong>{' '}
              to clients, and AI as an <strong>investment thesis</strong> or
              portfolio holding. A firm can run a large AI business or hold
              every AI stock and still be early in how it operates internally —
              those are different questions, and this dashboard answers only the
              operational one.
            </p>
            {scope && <p className="prose-callout">{scope}</p>}
          </Fold>

          <Fold id="m-built">
            <p>
              Stated plainly, because the construction protocol is as much the
              contribution as the data:{' '}
              <strong>
                an AI research agent drafts every row and proposes a stage; a
                human verifies every row before it publishes.
              </strong>{' '}
              Neither half is decorative. Disclosure: this project uses Claude
              (Anthropic) and ChatGPT (OpenAI) in its own research and tooling.
            </p>
            <ol className="prose-list">
              <li>
                <strong>The agent researches and drafts.</strong> It searches
                the public record, fetches every URL it intends to cite, writes
                the rationale and the dated timeline, and proposes an adoption
                stage. It works under fixed sourcing rules: public sources only,
                no encyclopedias, evidence dated 2023 or later, and no citation
                to a page that was not actually retrieved.
              </li>
              <li>
                <strong>A human verifies, row by row.</strong> The reviewer
                opens the draft against its sources in a local review tool and{' '}
                <em>accepts, revises, or removes</em> it. No row reaches this
                site without that pass, and the reviewer works from the cited
                evidence rather than re-researching the firm.
              </li>
              <li>
                <strong>The decision is recorded.</strong> Each row keeps the
                stage the agent proposed alongside the stage the human settled
                on, and whether the label was accepted, revised, or written by
                the human outright. The full record — every acceptance,
                revision, later correction, evidence-dated transition and
                withdrawal, with the agreement rate computed from it — is
                published in the repository as{' '}
                <a
                  href="https://github.com/jima1835/ai-adoption-in-finance/blob/main/data/agreement.json"
                  target="_blank"
                  rel="noreferrer"
                >
                  data/agreement.json
                </a>
                , rebuilt from the two data files so it can be reproduced
                without trusting this page.
              </li>
            </ol>
            <p>
              Some fields are <strong>never</strong> written by an agent: the
              final <code>stage</code>, the review date, the provenance fields,
              the assessed-but-not-classified appendix, and the stage-transition
              log. Those are reviewer-only by construction, not by convention.
            </p>
            <p>
              Separately, a monitoring pass surfaces fresh public signals so
              each institution’s “latest signal” stays current. It is a{' '}
              <strong>notifier, not a classifier</strong>: it can put a possible
              re-classification in front of a person, and it can never move a
              stage itself.
            </p>
            <p className="prose-callout">
              The honest limitation: there is one reviewer, and he also wrote
              the classification rules. That is a real constraint on how far
              these labels should be trusted, and it is why the agreement
              figures are published rather than asserted. They are anchored, not
              blind — the reviewer saw the agent’s proposed stage before
              deciding — and are never a reliability coefficient.
            </p>
          </Fold>

          <Fold id="m-stages">
            <dl className="stage-defs">
              {STAGES.map((stage) => (
                <div key={stage} className="stage-def-row" data-stage={stage}>
                  <dt>
                    <span className="stage-swatch" data-stage={stage} />
                    {STAGE_LABELS[stage]}
                  </dt>
                  <dd>{stageDefinition(defs, stage)}</dd>
                </div>
              ))}
            </dl>
            <p className="prose-note">
              <strong>Embedded is empty as observed, not by choice.</strong>{' '}
              {embeddedNote(defs)}
            </p>
          </Fold>

          <Fold id="m-differs">
            <p>
              A staged reading of AI adoption is not a new idea, and this
              project does not claim to have originated one. What follows is
              where it sits against the work that already exists.
            </p>
            <ul className="prose-list">
              <li>
                <strong>Commercial AI indices</strong> — chiefly the{' '}
                <a
                  href="https://evidentinsights.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Evident AI Index
                </a>
                , which ranks banks, insurers and payments firms on 60+
                indicators and has announced an asset-management edition — score
                and rank large public <em>companies</em>. This is not a ranking
                and assigns no score: it places each institution on a stage, it
                covers <strong>asset owners</strong> that commercial benchmarks
                do not, and it publishes the assessments that failed.
              </li>
              <li>
                <strong>Staged self-assessment questionnaires</strong>,
                including the one shipped with the US financial-services AI risk
                framework published in 2026, ask a firm to place itself. This
                dashboard adapts the staged form for{' '}
                <em>external observation</em>: no institution is asked anything,
                and no institution can move its own row.
              </li>
              <li>
                <strong>Industry surveys</strong> report self-declared adoption
                in aggregate and anonymized. Every row here is named, dated and
                sourced, which makes it checkable and makes it wrong in public
                when it is wrong.
              </li>
            </ul>
          </Fold>

          <Fold id="m-sources">
            <p>
              Classifications rest only on public sources. Where an
              institution’s own claims (e.g. realized benefits “in the
              billions”) cannot be independently verified, they are labeled as
              company claims. Absence of a public signal is not proof of
              inaction — it is simply the limit of what can be sourced.
            </p>
            <p>
              Coverage is not a sample of any defined population. Institutions
              enter the corpus through research passes, not through a sampling
              frame, so the figures on this site describe{' '}
              <strong>this corpus</strong> and should not be read as rates
              across an industry.
            </p>
            <p>
              Evidence in Chinese, Japanese and Korean is quoted verbatim in the
              original, because the exact wording is what carries the
              classification. An English rendering is shown alongside it; the
              original is always the record.
            </p>
          </Fold>
        </article>
        <nav className="m-toc" aria-label="On this page">
          <p className="m-toc-title">On this page</p>
          <ol>
            {SECTIONS.map((x) => (
              <li key={x.id}>
                <a href="#/methodology" onClick={(e) => goTo(e, x.id)}>
                  {x.title}
                </a>
              </li>
            ))}
            {notClassified.length > 0 && (
              <li>
                <a href="#/methodology" onClick={(e) => goTo(e, 'm-appendix')}>
                  Appendix
                </a>
              </li>
            )}
          </ol>
        </nav>
      </div>
      {appendix.length > 0 && (
        <div className="prose pg-methodology m-appendix-wrap">
          <section className="prose-bleed" id="m-appendix">
            <h3 className="prose-h2">
              Appendix — insufficient public evidence
            </h3>
            <p>
              Institutions researched against this methodology whose public
              record did not support a stage. Absence from the dashboard is a
              finding, not an omission: each entry names why the record fell
              short. “No qualifying evidence” means the public record — after
              searching — contained nothing in scope that met the sourcing
              rules. “Withdrawn on review” entries were listed and then removed
              when human review found the evidence insufficient.
            </p>
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Insufficient public evidence, scrollable table"
            >
              <table className="inst-table nc-table">
                <thead>
                  <tr>
                    <th className="nc-col-name">Institution</th>
                    <th className="nc-col-type">Type</th>
                    <th>Region</th>
                    <th>Outcome</th>
                    <th>Why</th>
                    <th data-align="right" aria-sort="descending">
                      As of
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {appendix.map((n) => (
                    <tr key={n.name}>
                      <td className="td-name nc-col-name">{n.name}</td>
                      <td className="td-muted nc-col-type">
                        {TYPE_LABELS[n.type] || n.type}
                      </td>
                      <td className="td-muted">{n.region}</td>
                      <td>
                        <span className="nc-outcome" data-outcome={n.outcome}>
                          {OUTCOME_LABELS[n.outcome] || n.outcome}
                        </span>
                      </td>
                      <td className="nc-reason">{n.reason}</td>
                      <td data-align="right" className="td-num td-muted">
                        {n.as_of}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

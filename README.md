# AI Adoption in Finance

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.22247885.svg)](https://doi.org/10.5281/zenodo.22247885)

**A public, sourced classification of where major institutional investors sit on AI adoption right now** — pensions, sovereign-wealth funds, endowments, asset managers, hedge funds and proprietary trading firms. Every row is drafted by an AI research agent from public evidence, and **every row is verified by a human before it publishes**. The rate at which those two disagree is published too.

### → [**View the live dashboard**](https://ai-adoption-in-finance.org/#/dashboard) ←

The [home page](https://ai-adoption-in-finance.org/) gives the headline findings, the stages and region map, and a chart of the AI tools institutions name on the public record. The dashboard, at `#/dashboard`, holds every institution with its stage, timeline and sources.

---

## What it is

Most "AI in finance" coverage is vendor hype, listicles, or self-reported surveys. This project answers a sharper question for each named institution: **where does the public record place them on the adoption curve — exploring, piloting, scaling, or embedded?** Each placement carries a written rationale, a dated timeline, a confidence flag, and links to the public sources behind it.

Three things make it different from a bigger tracker:

1. **It covers asset owners.** Pensions, sovereign-wealth funds and endowments, not just the managers that commercial benchmarks rank.
2. **It publishes what it could not classify.** Institutions assessed against the methodology whose public record fell short are listed by name, with the reason. A tracker that publishes only its hits cannot be read as a rate of anything.
3. **It publishes its own error rate.** See [the disagreement record](#the-disagreement-record).

The whole thing runs on GitHub — no servers, no database, no backend.

## How a row is built

**An AI research agent drafts every row and proposes a stage. A human verifies every row before it publishes.** Neither half is decorative, and the division is enforced in code rather than promised in prose.

```
  ┌── agent ──────────────────┐   ┌── human ────────────┐   ┌── public ────────┐
  research the public record  │   │ read the row        │   │ institutions.json│
  fetch every cited URL       ├──►│ against its sources ├──►│ + not_classified │
  draft rationale + timeline  │   │ accept / revise /   │   │ + agreement.json │
  PROPOSE a stage             │   │ remove              │   │ → static React   │
  └───────────────────────────┘   └──────────┬──────────┘   └──────────────────┘
                                             │
                              every decision is logged: proposed stage,
                              final stage, and which of the three it was
```

The agent's standing constraints: public sources only, no encyclopedias or aggregators as evidence, nothing dated before 2023, and **no citation to a page it did not actually fetch** — a search-result snippet is not a source. Where the record does not support a stage, it says so rather than reaching.

The reviewer works from the cited evidence rather than re-researching the firm. That is deliberate: the agent's job is to find and assemble the record; the reviewer's job is to check that the record says what the draft claims and that the stage follows from it.

**Fields an agent may never write** — enforced in the review tool, not left to convention: the final `stage` once reviewed, the review date, the provenance fields, the assessed-but-not-classified appendix, and the stage-transition log. A reviewed stage is a published measurement; rewriting it would destroy the before/after pair that makes change observable.

Separately, a monitoring pass (`monitor.py`) screens public news and refreshes each institution's *latest signal*, emailing a human when something looks stage-relevant. It is a **notifier, not a classifier** — it writes only `latest_signal` / `latest_date` / `source_url` and can never move a stage.

## The disagreement record

Because every review decision is logged, the human-vs-agent disagreement rate is a measurement rather than an assurance. It is published in [`data/agreement.json`](data/agreement.json), rebuilt from `data/institutions.json` and `data/not_classified.json` (both in this repo, so the figures are reproducible from the data alone).

Two figures, because one alone would flatter the pipeline:

| | What it answers |
|---|---|
| **Stage agreement** | Of the reviewed rows carrying an agent proposal, how often did the proposed stage stand? |
| **Proposals accepted as-is** | Of every proposal adjudicated, how often was it taken unchanged — counting rows **withdrawn on review**, which are disagreements too? |

**This is anchored, non-independent agreement, and it should not be read as an inter-rater reliability estimate.** The reviewer saw the proposed stage and the agent's written reasoning before deciding, and there is one reviewer who also wrote the classification rules. No kappa is computed from this file and none should be quoted from it; establishing reliability needs a blind re-code against stripped evidence, which is a separate exercise. See [METHODOLOGY §6](METHODOLOGY.md#6-the-disagreement-record).

The expansion phase ran past its 100-row target: the corpus stands at 119
human-reviewed institutions. The maintainer declared the blind re-code freeze on 11
December 2026, at release 1.5.0 (`python3 tools/review.py --freeze`); no row count
triggers it. Until the re-code is published, the frozen fields do not change and public
approvals wait, while research continues locally.

## The classification

Four stages, applied as a strict bar — each higher stage requires everything the lower one does, plus more:

| Stage | Bar |
|---|---|
| **exploring** | Stated intent, hiring, task forces, "evaluating" — no shipped use case. |
| **piloting** | Named pilots/POCs, limited deployment, governance build-out — not yet firm-wide. |
| **scaling** | Multiple use cases in production, firm-wide rollout, AI as a strategic pillar with deployment evidence. |
| **embedded** | AI is core infrastructure across the business. **Empty as observed** — the bar was applied to every institution and none met it. Not a held position: the most advanced institutions tracked publicly state they keep humans in control of investment decisions. |

Institution types: `asset-manager` · `pension` · `sovereign-wealth` · `hedge-fund` · `proprietary-trading` · `endowment`. Regions: US · Canada · Europe · Middle East · Asia · Other.

Full rules — scope exclusions, the sourcing bar, decision discipline, and how this differs from commercial indices and self-assessment questionnaires — are in [METHODOLOGY.md](METHODOLOGY.md).

## What's published

Everything the dashboard runs on is tracked in this repo:

| File | What it holds |
|---|---|
| `data/institutions.json` | **The state.** One row per institution: stage, rationale, use cases, dated events, confidence, region, AUM — plus `as_of_reviewed`, `label_provenance` and `agent_proposed_stage`, the audit trail behind the disagreement record. |
| `data/not_classified.json` | **The negative record.** Assessed, not classified — with the reason and the outcome (`no-qualifying-evidence` or `withdrawn-on-review`). |
| `data/agreement.json` | **The disagreement record.** Derived; rebuild with `tools/build_agreement.py`. |
| `data/first_review.jsonl` | **The first review.** For every published row: what the agent proposed and what the reviewer set at first review — stage and confidence — with the review time and the agent prompt version in force. Filed by the reviewer. |
| `data/prompt_versions.jsonl` | **Agent prompt versions.** Each version's date and the SHA-256 of the private prompt file; the text itself is not published. |
| `data/rereads.jsonl` | **Re-read passes.** One record per re-check of reviewed rows against the evidence already on them: scope, direction checked, who drafted the change cards, and every decision. Filed by the reviewer; corrections, never transitions. |
| `data/stage_definitions.json` | The shared stage reference, so the site and the docs cannot drift apart. |
| `data/translations.json` | English renderings of the CJK evidence runs, consulted at render time. The stored evidence is never rewritten. |
| `data/summaries.json`, `data/event_summaries.json`, `data/descriptions.json`, `data/highlights.json`, `data/homepages.json`, `data/publishers.json` | Presentation-layer derivations, written after review and never rewriting the evidence: bulleted digests of reviewed rationales; a short title and bullets for every dated event, keyed on the exact event text; one-line intros; the key events per row worth a marker; firm homepages taken from own-domain evidence URLs; publisher labels behind source links. |
| `data/tools.json` | **AI tools named on the public record.** One tag per (event, tool) that a reviewed event names, with what the event says about the tool (in use, piloting, evaluating, restricted) and who says it, keyed on the exact event text and approved by the maintainer. Shape in `schemas/tools.schema.json`. The home-page chart counts institutions per tool group as "N of 119 name it on the public record": not a market share, and one institution can name several. |
| `data/feed.json`, `data/seen_urls.json` | The monitoring stream and its dedup ledger. |

Stage **transitions** are appended to `data/transitions.jsonl` when a reviewer approves a stage change — dated by the *triggering evidence*, never by the review date. The log starts empty and fills prospectively; a panel dated by review sessions would measure the reviewer's calendar rather than the sector.

Every classified row also has a static page at `/institutions/<name>/` (index at
[`/institutions/`](https://ai-adoption-in-finance.org/institutions/)), readable without
JavaScript and built from the reviewed fields only. It also carries the row's scope footnote, folded, which the
dashboard's detail view does not show.

The AI-leadership roles module shipped in v1.1.0 is withdrawn from this release and will return in a later one.

## A note on sourcing

Every classification rests **only on public information** — reported news, official disclosures, regulatory filings, board materials, earnings calls, and institutions' own published positions. Stages reflect a reading of the public record, not inside knowledge.

Absence of evidence **caps** a stage; it never infers one. A firm may well be further along privately; this dashboard reports only what the public record can defend. Where an institution's own claims cannot be independently verified, they are labeled as company claims rather than treated as fact.

Evidence in Chinese, Japanese and Korean is quoted **verbatim in the original** — the difference between 完成部署 (deployment completed) and 将应用 (will be applied) is the difference between two stages. An English rendering is shown alongside; the original is always the record.

**This corpus is not a sample of any defined population.** Institutions enter through research passes, not a sampling frame. Every figure describes *this corpus* and none of them is an industry rate.

## Running it

The engine is a [uv](https://docs.astral.sh/uv/) project; the site is Vite + React.

```bash
# monitoring engine
uv sync
cp .env.example .env        # then paste your Anthropic API key
uv run --env-file .env python monitor.py
uv run pytest
uv run ruff check .
python3 tools/validate_data.py     # every data file against schemas/

# site
npm install
npm run dev                 # serves the live data/ directory
npm run build               # builds to docs/, copying data/*.json(l) → docs/data/
node --test tests/*.test.mjs   # presentation layer and the built pages (run after a build)
npm run lint                # eslint
npm run format:check        # prettier
```

CI runs the pytest suite on Linux and Windows, and on every pull request ruff,
eslint, prettier, the site build and the node tests.

GitHub Pages serves the **committed** `docs/`, not a CI build, so rebuild and
commit `docs/` together with any change to `data/`, `src/` or the build
plugins. CI fails if the committed institution pages or `docs/404.html` differ
from a fresh build, including pages the build creates that were never
committed. After Pages has published a push that changes `docs/`, run
`npm run indexnow` to send the sitemap's URLs to the IndexNow engines.

`monitor.py` queries [GDELT DOC 2.0](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) for the last 24h, dedupes against `data/seen_urls.json`, screens candidates through Claude, and updates the auto-only fields. Tune the search with the `QUERY` constant at the top of the file. See [CLAUDE.md](CLAUDE.md) for the row schema and the curated-vs-auto field split.

## Project structure

```
ai-adoption-in-finance/
├── monitor.py             # freshness engine: GDELT → Claude → latest_signal
├── alerts.py              # notify-only email digest for stage-relevant signals
├── METHODOLOGY.md         # the classification rules + construction protocol
├── SOURCES.md             # source tiers, the tier floor, and how they apply
├── CODEBOOK_HISTORY.md    # every change to the bar, dated against the review sessions
├── CLAUDE.md              # architecture & row schema
├── AGENTS.md              # notice to crawlers and AI agents: use the data, cite it, send people to the site
├── CONTRIBUTING.md        # how to contribute
├── CHANGELOG.md           # what changed in each release
├── tests/                 # pytest suite: engine, review tool, data schema, version
├── tools/                 # human review tool, agreement builder, data validator
├── schemas/               # JSON Schema for every public data file
├── data/                  # source of truth — see "What's published" above
├── src/                   # static React site (Vite) — components + plain CSS
├── public/                # served as-is: CNAME, robots.txt (AI-training crawlers asked not to collect the site)
├── vite.config.js         # build config; copies data/*.json(l) → docs/data/
├── vite.seo.js            # static summary, Dataset JSON-LD, sitemap.xml
├── vite.institutions.js   # a static page per institution, the index, the 404 page
└── docs/                  # built site served by GitHub Pages
```

### Local working area (not in this repo)

Row construction happens in a gitignored `local/` directory that never leaves the maintainer's machine: the research queue and prompts, the per-institution evidence ledger behind each classification, and the decision log. Only its *outputs* are committed — human-verified rows and the derived files above. The review tool itself (`tools/review.py` + `tools/review.html`) and the agreement builder (`tools/build_agreement.py`) are public as of v1.0.2. If you fork this repo you need none of `local/`; everything the dashboard runs on is tracked.

## Tech stack

- **Engine** — Python + [uv](https://docs.astral.sh/uv/), [GDELT DOC 2.0](https://www.gdeltproject.org/), [Claude API](https://docs.claude.com/)
- **Research + review** — Claude Code agents for drafting; a local human review tool as the publish gate
- **Site** — Vite + React, plain CSS, static (built to `docs/`)
- **Infra** — [GitHub Pages](https://ai-adoption-in-finance.org/) + GitHub Actions CI (tests on Linux and Windows, linters, site build and page tests). One repo, no backend.

## Status

Maintained. Releases follow [Semantic Versioning](https://semver.org/), each is recorded in [CHANGELOG.md](CHANGELOG.md) and archived on Zenodo under the concept DOI above ([`CITATION.cff`](CITATION.cff) says how to cite it). Every public data file is validated against a JSON Schema in `schemas/`, and CI runs the test suite, the linters and a site build on every push to `main` and every pull request. The current release is **v1.6.0**: 119 institutions, every one reviewed by a human, unchanged from v1.5.0. The corpus is frozen for the blind re-code ([METHODOLOGY.md](METHODOLOGY.md), §6), so reviewer approvals of public changes are paused until the re-code is recorded. **Not built:** scheduled runs of the monitoring engine (`monitor.py` runs only by hand), and the "Recent Signals" panel in the UI (`data/feed.json` exists; it is not rendered).

## Independence

**(a) Independent research.** This project (the "Project") is an independent, open-source,
non-commercial research project by its author, Jiajun Ma (the "Author"), carried out in the
Author's individual capacity. The Author is the sole author and owner of its corpus and
methodology.

**(b) No institutional affiliation.** The Project is not affiliated with, sponsored by, or
funded by any employer or other institution, and it does not represent the views or
positions of any employer or institution. Every view and classification in it is the
Author's alone.

**(c) Not a business or a service.** The Project is not operated as a business or a service
and has not been carried out for or on behalf of any employer or client. To date it has
generated no revenue, has charged no fees, carried no advertising, accepted no sponsorship
and sold no access, and the Author has received no compensation in connection with it.

**(d) Open licences.** The code is licensed under the [MIT License](LICENSE) and the data
under [CC BY 4.0](data/LICENSE). Use of either by others is governed by those licences
alone; the Project charges nothing for such use, and the Author has derived no revenue or
compensation from it.

**(e) Public sources only.** Every classification rests on the public sources it cites and
can be checked against them. No non-public information from the Author's professional work
informs any classification. The Author's employer is excluded from coverage entirely. The
Author's work brings him into contact with other institutions, including some covered here;
nothing learned through that contact is used. The Project was built without the use of any
employer's resources or working time.

**(f) No advice, no ranking.** Nothing in the Project constitutes investment, legal or other
professional advice. The Project is not a ranking or rating of any institution; it describes
what the public record shows about each institution's own use of AI.

*Statement current as of 10 December 2026. It is updated whenever any fact in it changes.*

## Contributors

The corpus and its methodology are the author's; the code is not only his.

- **Haochen Jiang** ([@incisors](https://github.com/incisors)) — Windows portability
  of the monitoring engine and the review tool
  ([#3](https://github.com/jima1835/ai-adoption-in-finance/pull/3)).

See [CONTRIBUTING.md](CONTRIBUTING.md) to add to this list.

## License

**Code** — MIT, see [LICENSE](LICENSE).

**Data** — CC BY 4.0, see [data/LICENSE](data/LICENSE). Use the corpus for anything, including commercially; give credit and say what you changed. Please keep the assessed-but-not-classified appendix with it — the negative record is what makes the positive record readable as a rate rather than a highlight reel.

---

Built by Jiajun Ma — [github.com/jima1835](https://github.com/jima1835).

For questions and inquiries, please contact info[at]ai-adoption-in-finance.org.

## Publications
- **Forthcoming, December 2026** — Ma, J. *AI on the Public Record: What 132 institutional investors disclose about their own use of AI*. Working paper, to be posted on SSRN. Its figures are computed on release v1.5.0.
- **2026-11-06** — Ma, J. *Publish the Disagreement: Instrumented Human Verification in an Agentic Research Pipeline*. Proceedings of the AAAI Symposium Series 10(1): 339–343. Argues that an agentic research pipeline should publish its human–agent disagreement record, with this corpus as the worked example; its figures are those of release v1.1.0 ([doi:10.5281/zenodo.22847558](https://doi.org/10.5281/zenodo.22847558)). [doi:10.1609/aaaiss.v10i1.43424](https://doi.org/10.1609/aaaiss.v10i1.43424)

## Public comments and submissions
- **2026-09-19** — Comment on NIST AI 200-2 ipd, *The TEVV-Athlon Framework for Evaluating AI Systems*. Proposes a minimum reporting summary for §2.4 — which Blocks went unmeasured, what human judges were shown before judging, and the evaluator's relationship to the developer — and a declared adoption stage for §2.1, offering this corpus's four-stage classification as the scale. [PDF](comments/2026-09-19_NIST_AI_200-2_ipd_comment_Jiajun_Ma.pdf) · [doi:10.5281/zenodo.22853598](https://doi.org/10.5281/zenodo.22853598)
- **2026-09-10** — Comment on NIST AI 300-1 ipd, *Guidance and Templates for Public-Facing AI Documentation* (AI Standards Zero Draft). Proposes Annex A subfields 1.3.2.1 *Production Method* and 8.2.1.1 *Verification Condition* and a typed-absence convention, using this corpus's provenance record as the worked example. [PDF](comments/2026-09-10_NIST_AI_300-1_ipd_comment_Jiajun_Ma.pdf) · [doi:10.5281/zenodo.22701607](https://doi.org/10.5281/zenodo.22701607)
- **2026-07-22** — Response to the FSB consultation *Sound Practices for Responsible Adoption of AI*, published on [fsb.org](https://www.fsb.org/uploads/Jiajun-M-independent-response.pdf).

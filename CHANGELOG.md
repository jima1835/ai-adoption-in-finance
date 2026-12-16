# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Corpus counts and
agreement figures are those of the release they sit under, not industry rates.

## [Unreleased]

## [1.6.0] - 2026-12-15

Corpus at this release: unchanged from 1.5.0. 119 human-reviewed institutions, 547 dated
events, 13 assessed-but-not-classified entries. No institution, stage, rationale or event
changed; the corpus is still the snapshot frozen for the blind re-code. This release adds a
home page, redesigns the institution cards and detail view, adds one presentation file
and extends another.

### Added
- **A home page at `#/`.** A headline, then two findings. The first is from the forthcoming
  working paper, with figures computed on release v1.5.0: 17 of 44 asset owners and 9 of 82
  managers lack enough public evidence of an internal AI pilot or wider deployment, and 0 of
  119 staged institutions meet Embedded. The second is counted from the live data: 79 of
  119 name at least one AI tool in use or piloting. Below them sit the dashboard's stage
  strip and region map. A click selects in place, and a panel splits the selection by
  stage, region and group (asset owners, managers, trading firms); "Read the full record"
  opens the dashboard with the same selection. Then the full tools chart, and the island.
- **The island map moves to the home page and gains a seventh place, Limitations**: a
  windmill still being built, with builders paving the road to it. Its pop-up says what the
  figures are not and links to the Methodology page. Methodology and Releases open their
  pages; the other four places open the About page at their section, with a "Back to home"
  link.
- **AI tools named on the public record.** `data/tools.json` tags every AI tool a reviewed
  event names (in-house builds, Microsoft Copilot, ChatGPT, Claude, DeepSeek and others)
  with what the event says about it (in use, piloting, evaluating, restricted) and who says
  it, keyed on the exact event: 229 tags, 86 institutions, 32 tools, six chart groups.
  An AI agent drafted the tags and checked each against its event; the maintainer set the
  counting rules and approved the tags as a set. The home-page chart counts institutions per
  group, solid for in use or piloting and dotted for evaluating only, as "N of 119 name it
  on the public record". It is not a market share, and one institution can name several
  tools. `schemas/tools.schema.json` and `tools/validate_data.py` check the file's shape
  and that every tag still resolves to exactly one event.
- **A disclosure** under the tools chart and on the Methodology page: "Disclosure: this
  project uses Claude (Anthropic) and ChatGPT (OpenAI) in its own research and tooling."
- **Dashboard addresses can carry a selection**, as in `#/dashboard?stage=piloting&region=Europe`.

### Changed
- **The dashboard moves to `#/dashboard`**, its layout unchanged. `#/institutions/<slug>/`
  still opens it with that institution's detail view, and closing the view leaves the
  address on `#/dashboard`. The nav reads Home, Dashboard, Methodology, Releases, About;
  the static pages gain a Home link.
- **Institution cards** show the name; type, assets and confidence; the latest date; and
  the number of key events.
- **The detail view** opens on the stage with its plain-language label, then the findings,
  open, with the "stops short of" limit boxed and a row of links to the key events. Key
  events are shown in full under their reviewed label; every other event is one line whose
  title opens its digest and full source note. The timeline opens on the newest three
  events plus every key event. The rationale stays folded. The static institution pages
  match.
- **Key events for almost every institution.** `data/highlights.json` goes from 99 to 186
  markers (186 of the 547 events) and gains a fourth kind, `basis` ("Key evidence · stage
  basis"): a reviewed event that the row's own rationale names as a ground for its stage,
  where no tool, metric or capital marker applies. 116 of 119 institutions have at least
  one. The 99 earlier markers are unchanged. An AI agent proposed the new ones from each row's
  reviewed rationale; the maintainer approved them as a set, with corrections. A marker
  never feeds the stage.
- **The scope footnote is no longer shown in the dashboard's detail view.** It stays on
  each institution's static page, folded; `tests/page_parity.test.mjs` names it as the one
  allowed difference.
- **About is a text page**: Author, Independence statement, Publications, Public comments
  and submissions, and Corrections and contact, all open.
- **The working paper's title** is now *AI on the Public Record: What 132 institutional
  investors disclose about their own use of AI*. Still forthcoming, with no link; its
  figures are computed on release v1.5.0.
- **The Piloting and Scaling selection animations are swapped.**

### Fixed
- **Island sound in Safari** (on the home page): the music comes back after the tab
  returns, a tap wakes a paused audio context, and on iPhone it plays with the ringer
  switch on silent.

### Removed
- **The island map and its "View dashboard" button leave the About page.**
- **The dot strip above each timeline**, replaced by the row of key-event links.
- **The initials mark on stage-grid cards.**

## [1.5.0] - 2026-12-12

Corpus at this release: 119 human-reviewed institutions, 547 dated events, 13
assessed-but-not-classified entries. Anchored stage agreement at first review is 103 of
108; 103 of 114 proposals were accepted unchanged (anchored, not a reliability estimate:
see `data/agreement.json`). This release is the snapshot frozen for the blind re-code
(`data/recode_freeze.json`).

### Added
- **Eight institutions; 119 classified rows.** Six are entries from the "assessed, not
  classified" appendix that were re-researched and now meet the piloting bar: APG,
  Robeco, Baillie Gifford, D. E. Shaw & Co., IMC Trading and Apollo Global Management.
  The other two are new: Insight Partners and Australian Retirement Trust. The appendix
  goes from 19 entries to 13. Every new row was reviewed by the maintainer before
  publication.
- **December refresh of existing rows.** 47 reviewed rows gained dated events or revised
  text. Seven moved from exploring to piloting, each dated by its triggering evidence in
  `data/transitions.jsonl`: CalPERS, MassPRIM, UTIMCO, Wellcome Trust, NPS, Korea
  Teachers Pension and DWS Group. Confidence moved on Legal & General, DWS Group,
  Penghua Fund Management and Texas Teacher Retirement System.
- **Review tool: a sweep card can correct `type` and `aum`**, and the decision log
  records both the old and new values. `python3 tools/review.py --relabel-first-review`
  marks a first-review confidence that was inferred from today's value and later moved
  by a logged change. The approve paths now do this automatically, and
  `schemas/first_review.schema.json` gains the value `value_before_later_logged_change`.
- **The About page opens on an illustrated island map at dusk.** Six labelled places,
  Author, Independence statement, Publications, Contact, Methodology and Releases, each
  open a short pop-up (written in plain speech) that leads on to the matching section or
  page, and a "View dashboard" button sits directly below the map. Click a place to focus
  it: the map eases in on it and dims the rest; in focus, embers rise from the camp and
  the hall warms. On phones the places are numbered on the map and listed below it.
  Arriving at the Dashboard, Methodology or Releases page from the map adds a "Back to
  About" link. The other motion, a slow glow on the lighthouse lamp and the embers, stops
  with the Motion button; under reduced motion, or with motion paused, the focus changes
  without movement. Optional sound and quiet background music, generated in the browser,
  are off by default behind a Sound button and turn off after a minute without activity; with sound on, Releases and Methodology answer
  with a variation of their sound when you come back from their pages. Every sentence of
  the page is unchanged; its heading is now "About this project" and the independence
  section is titled "Independence statement".
- **"Not a ranking. A stage classification."** now sits beside the scope note.
- **A short animation when a stage is selected in the strip**, different for each stage
  and played once per selection. None plays under reduced motion.
- **A forthcoming working paper is listed under Publications** in the README and on the
  About page, above the AAAI paper: Ma, J., *AI on the Public Record: Asset Owners and
  Managers Compared*, to be posted on SSRN, with its figures computed on this release. It
  has no link yet. `public/llms.txt` lists it beside the AAAI paper.

### Changed
- **New institution type: `proprietary-trading`.** Firms that trade only their own
  capital as principal (market makers and proprietary trading firms) were filed as
  `hedge-fund` because the type list had nothing closer, though they take no outside
  money and carry no AUM. They now have their own type, shown as Proprietary Trading,
  with its own group in the Type filter beside Allocators and Managers.
  Six rows move to it: IMC Trading, XTX Markets, Hudson River Trading, Jane Street,
  Flow Traders and Optiver. No stage or confidence changes.
- **Design pass on the dashboard and institution pages.** Reading text that was grey is
  now white, and the two grey tones are lighter (the dimmer one goes from 4.2:1 to 5.9:1
  on the lightest surface it sits on). Small text is one step larger everywhere and a
  further step larger on phones. Stage-grid cards put the name on its own line with type,
  AUM and date beneath it. The header is slimmer. Figures count up on load and cards arrive in a short cascade. Where the browser supports
  view transitions, the detail view grows out of the card that opened it and folds back
  into it on close, and pages cross-fade while the header holds still; elsewhere the detail
  view fades and rises. None of it runs for a reader who has asked for reduced motion.
  Surfaces and the accent are unchanged.
- **The stage strip is the single stage summary.** Each stage card carries its count, a
  plain-language label and one dot per institution, coloured by stage. The separate
  summary band above it is removed, and the corpus total is stated once, in the coverage
  line. The strip shows "N of 119 match" only while a filter is active.
- **Plain-language labels under the stage names.** The line under each stage name in the
  strip now reads: Exploring "Talk and plans, nothing in use", Piloting "A pilot or two,
  small scale", Scaling "In use across the firm", Embedded "Core work; AI acts alone".
  Each compresses the stage's definition and adds nothing to it. The definitions in
  `METHODOLOGY.md` and `data/stage_definitions.json` are unchanged, and no stage moves.
- **Stage colours adjusted** for Exploring, Piloting and Scaling so the four stages can be
  told apart, including under common colour-vision deficiencies. Surfaces and the accent
  are unchanged.
- **The classified-institutions table and the phone list show the 10 largest
  institutions by assets**, with a "Show all N institutions" button. The default order
  is assets under management, largest first, captioned "Not a ranking". The
  latest-signal column is wider and stops at two lines (full text on hover and in the
  detail view). The "insufficient public evidence" strip sits below the table.
- **Releases page.** The newest release opens in a feature block with its headline
  figures; the table shows the three newest releases, with a button for the earlier ones. Release history notes are short bullet lists instead of
  one paragraph per release.
- **Methodology page.** A four-stage ladder sits under the TL;DR, every section folds
  under its heading with a one-line gist taken from its own text, and wide screens get an
  "On this page" list. The stage ladder is a 2×2 U-turn (1 → 2 across, down to 3, back to
  4) with arrow connectors and roomier definition text, and a single column on phones; its
  labels and names are enlarged (15–20px). No sentence of the method changed.
- **The appendix table gives more width to the reason** and less to the Institution and
  Type columns, and lists entries newest first by "As of".
- **Dependencies updated (December 2026).** Monthly update of the npm packages; npm now
  waits seven days before installing a newly published version, and install scripts are
  off.
- **v1.4.0 version DOI added** to the citation metadata.
- **Key evidence on each timeline.** A strip above every timeline shows one dot per dated
  event, oldest first, with a larger dot for each event flagged in the reviewed
  `data/highlights.json` (a named tool in production, hard numbers, or live capital), and
  one sentence giving the count. Those events' labels now read "Key evidence · new tool",
  "Key evidence · numbers disclosed" and "Key evidence · live capital". No new judgement
  is introduced: 99 of the 547 events carry the flag, as before. Those entries stand out
  more: a larger, bolder title, a bigger "Key evidence" label, a roomier box and a larger
  marker on the rail and in the evidence strip. Ordinary entries are unchanged.
- **iTnews counts as a reputable secondary source (T2).** A firm's own words relayed
  through it stay a company claim and the same voice as the firm's other sources.
  AustralianSuper and Colonial First State each gain one dated event that their
  footnotes had previously set aside. Neither row's stage or confidence changes.
- **Independence statement.** Clause (e) now says that no non-public information from
  the author's professional work informs any classification, that the author's employer
  is excluded from coverage, and that nothing learned through professional contact with
  covered institutions is used. Clause (f) adds that the project is not a ranking or
  rating of any institution. The statement is dated 10 December 2026 and is identical in
  the README, the About page and `.zenodo.json`. The footer and the Methodology lede
  carry the same "not a ranking or rating" line.
- **README Status rewritten.** It states what is stable (versioned releases archived on
  Zenodo, data validated against JSON Schemas, tests in CI), the state at this
  release (119 institutions, the corpus frozen for the blind re-code, reviewer approvals
  paused until the re-code is recorded) and what is not built: scheduled monitoring and
  the Recent Signals panel.
- **`npm run lint` and `npm run format:check` now cover the whole repository.**

### Security
- **cross-spawn 7.0.6 to 7.1.2** (advisory GHSA-ghv9-86vm-4v8m), a build-time
  dependency; the site was rebuilt afterwards. The December dependency update above also
  sets a seven-day install cooldown and turns install scripts off.
- **Content-Security-Policy on every built page:** scripts, styles, images and data load
  from this site only. The build fails if a page gains an inline style or event handler.
- **Dashboard source and homepage links render as links only when they are https**, the
  same rule the static pages already used.

### Fixed
- **On the Methodology page the "On this page" list no longer sits over the appendix
  table**; it stops where the text sections end.
- **On phones the site header no longer stays pinned** on the Methodology, Releases and
  About pages, where it wrapped to about half the screen; it scrolls away below 640px.
- **Stage names in the strip no longer truncate** on narrow cards.
- **"What does evidence confidence mean?" opens as a drop-down panel** that no longer
  moves the filter groups; Esc and a click outside close it.
- **The question-mark cursor is gone** from the date legend and the approximate-AUM
  figures.
- **AUM filled on four rows promoted from the appendix**, each from a source the row
  already cites or the firm's own page, with its basis in the footnote: APG ~€601B
  (end-2025), Robeco ~€228B (end-2025), Baillie Gifford ~£197B (30 September 2026),
  Apollo ~$1.07T (30 September 2026). IMC Trading stays blank, like the other
  proprietary trading firms.
- **AUM checked on every row.** Each figure was compared with the sources the row already
  cites or the firm's own filings and pages, and each change states its basis and date in
  the footnote. 33 rows take a newer figure and six empty fields are filled (China Europe,
  Guotai, Tianhong, Harvest, Penghua and Korea Teachers Pension). Where the measure
  changed, the footnote says so: Temasek now reports net portfolio value at market in S$,
  and Daiwa's figure counts investment trusts only. Figures a firm's page gives without a
  date are marked as undated. Form ADV regulatory AUM, which is gross of leverage, is not
  used.
- **The AUM sort and size bands read Singapore dollars.** "S$" was read as US dollars,
  which would have placed Temasek about 30% too high.
- **Robeco's rationale states the confidence its field carries (low).** It previously
  said "med".
- **Only a production build writes `docs/`.** Vite fires `closeBundle` when a dev
  server closes, and the data-copy and SEO plugins wrote the copied data files, the
  institution pages, the 404 page and the sitemap from that hook. Stopping `npm run dev`
  after a data change, or running the Node tests (two of them open and close a Vite
  server), left new data and pages beside the previous homepage and bundle. Both hooks
  now return unless the command is `build`; `tests/docs_writes.test.mjs` holds it.
- **A row the pages cannot publish stops the build before `docs/` is emptied.** The row
  check moved from `closeBundle` to `buildStart`, so a failed build leaves the last good
  site whole.
- **The review tool refuses a non-https event source on every edit path**, as new-row
  intake and the site build already did. An edit to an existing row could pass review
  and then fail `npm run build`.
- **CI compares more of the committed site with a fresh build.** The staleness check
  now covers `docs/data/`, and `tools/check_docs_fresh.mjs` compares the homepage and
  the sitemap with only the build stamp ignored. A change to the appendix, the agreement
  record or the Dataset metadata could previously pass with a stale homepage.
- The homepage's static summary says no institution meets the embedded bar only while
  the embedded count is zero, instead of always.
- **Stage badges keep their contrast on a hovered row.** The badge tint was mixed with
  whatever lay behind it, so the Exploring badge fell to 4.18:1 on hover; it is now 5.33:1
  on every surface (WCAG 1.4.3). A long unbreakable word in the Methodology callout no
  longer runs past a 320px screen under user text spacing (1.4.12).
- **Four record corrections before the freeze.** Investcorp's rationale and footnote are
  rebuilt from the facts already on the row (an earlier edit had spliced the old
  rationale into the footnote), its AUM basis reads about $65B, and its July 2026 video
  event now reads YouTube's auto-caption "chpt" as ChatGPT, with the caption kept. MassPRIM
  drops a 2024 event whose board package PRIM has removed from its site (no archived copy
  exists; the same point is carried by its February 2025 minutes). DWS Group's Q1 2026
  call is dated 29 April, not 30 April. MacArthur Foundation's use case names its AI
  committee AISC, the current name.

## [1.4.0] - 2026-12-02

Corpus at this release: unchanged from 1.3.0 (111 human-reviewed institutions, 431
dated events, 19 assessed-but-not-classified entries). No row, stage or data file
changed; this release is the site, its tests and its dependencies.

### Added
- **A page per institution.** `/institutions/<name>/` for each of the 111 classified
  rows, plus an index at `/institutions/`: static HTML written at build time
  (`vite.institutions.js`), readable without JavaScript. Each page is titled
  "<name> AI adoption" and carries the row's stage, confidence, review date, reviewed
  description and summary, rationale, scope note, use cases, every dated public source
  with its link, and the reviewed aliases, including native-script names with their
  `lang`. Nothing under `data/` changes; the auto fields written by `monitor.py` are
  never rendered. The sitemap now lists 113 URLs, each row page dated by its review.
  The dashboard's drill-down and the static summary link to the pages; `llms.txt`
  points to the index.
- **Linked both ways with the dashboard.** Each page links to
  `/#/institutions/<name>/`, which opens the dashboard with that institution's detail
  view; opening a detail view on the dashboard puts the same address in the URL bar
  (without a history entry), so an open view can be shared, and closing it clears it.
- **The pages are the drill-down, as a page.** Each wears the dashboard's own stylesheet
  and header and shows the drill-down's sections in its order, with its classes and from
  the same reviewed files: use cases, the timeline (digest title and bullets, highlight,
  publisher, full source note), job postings, and why this stage (labelled bullets, full
  rationale, scope note). `tests/page_parity.test.mjs` renders the real drill-down beside
  each page for all 111 rows and requires the same text and markup, section by section.
  The page adds only what a reader arriving from search needs: a sentence stating the
  stage, the other names the institution goes by, and the stage definition. Slugs are pinned in `tests/fixtures/institution_slugs.json`.
- **A 404 page** (`docs/404.html`, which GitHub Pages serves for any missing address):
  links back to the dashboard, the institution index, the data and the methodology, and
  for a mistyped `/institutions/` address suggests the closest institutions by name. It
  asks not to be indexed and is not in the sitemap.
- **Tests for the pages.** Acceptance tests over the built site
  (`tests/institution_pages.test.mjs`, `institution_pages_extra`, `site_404`), unit and
  hostile-input tests for the generator (`institution_render_unit`,
  `institution_pages_fuzz`, `not_found_unit`, `slug_unit`): 138 node tests, run in CI
  after the build. A mutation run planted 38 single-point bugs in the generator and the
  suite caught all of them. CI also fails when the committed `docs/institutions/` or
  `docs/404.html` differ from a fresh build.
- **Browser checks for a release** (`bash tests/run_site_checks.sh`, not in CI; needs
  Python Playwright, a Chrome and `axe-core`): SEO and sitemap rules, end-to-end
  dashboard and link checks, keyboard order, and an axe WCAG 2.1 AA sweep of every page
  in light and dark at desktop and mobile widths. Known dashboard findings that predate
  this release are listed in `tests/a11y_baseline.json` and reported without failing.
- **Build-time data checks** for the pages: an empty, colliding or over-long slug, an
  unknown stage, a missing review date or a non-https source URL fails the build
  instead of publishing a broken or overwritten page.
- **IndexNow.** A key file in `public/` (served at the site root) and
  `tools/indexnow.mjs`, which sends the URLs in `docs/sitemap.xml` to the IndexNow
  engines (Bing, Yandex, Naver, Seznam, Yep). Run `npm run indexnow` after GitHub
  Pages has published a push that changes `docs/`. Google does not take part; it
  reads the sitemap.

### Changed
- **One rendering for Japanese, Chinese and Korean text** (`langSegments()` in
  `src/data.js`), shared by the dashboard's `<Lang>` and the static pages. The dashboard
  now also puts a space after a translated term that runs into a Latin word
  ("(ドキュメント審査) AI system", was "(ドキュメント審査)AI system").
- **Meta description** now names the institution types (pension funds, sovereign-wealth
  funds, endowments, asset managers, hedge funds), in the share-card wording already
  live, instead of the generic one-liner.
- **Drill-down:** a row without an AUM no longer shows a bare "AUM"; publisher labels in
  Chinese or Japanese carry a `lang`; the medium tag on a source link ("firm site") meets
  WCAG contrast on the highlighted latest entry (was 4.3:1).
- **CI** builds and tests on Node 24 (Node 20 reached end of life on 2026-04-30), and the
  test workflow's token is read-only.

### Security
- Lockfiles updated within the current major versions so `npm audit` and `pip-audit`
  both report no known vulnerabilities: Vite 6.4.6 and its PostCSS, cross-spawn, zod,
  brace-expansion, browserslist and nanoid (all build and dev tools; nothing in the
  published site was affected), and anyio, certifi and urllib3 for the Python engine.

## [1.3.0] - 2026-12-01

Corpus at this release: 111 human-reviewed institutions, 431 dated events, 19
assessed-but-not-classified entries; stage agreement 95/100 at first review,
proposals accepted as-is 95/106 (both anchored, both unchanged: they measure the
first review). All figures describe this corpus, not an industry. The re-code freeze
is still not declared.

### Changed
- **First news review of the reviewed corpus since 1.2.0.** Public reporting from
  20 September to 23 November 2026 was screened for all 111 rows and the 19 appendix
  entries. A research agent drafted change cards; the reviewer ruled on each one. 24 rows
  gained dated evidence (16 asset managers, 5 hedge funds, 3 pensions; 11 US, 11 Asia,
  1 Europe, 1 Canada): 33 events, 398 → 431, with rationales updated to match. Three
  moved stage (below); the 21 same-stage refreshes are Ameriprise, Balyasny,
  Bridgewater, CalPERS, CalSTRS, Citadel, Franklin Templeton, Manulife Investment
  Management, Millennium, NPS, T. Rowe Price and ten Chinese fund managers. No appendix
  entry cleared the bar. The search was incomplete for most rows, so a row with no
  new event is not a finding that nothing happened.
- **Three stage moves on new evidence**, each appended to `data/transitions.jsonl`
  with the date of the evidence that triggered it:
  ExodusPoint Capital Management exploring → piloting (an internal platform used weekly
  by most staff, and a tool in service in operations);
  J.P. Morgan Asset Management piloting → scaling (several AI uses inside the
  investment process, with most of the relevant investment staff using the platform
  weekly); Amundi piloting → scaling (production uses at Amundi Intermediation and the
  Amundi Investment Institute, a platform reported in daily use, and a plan naming AI a
  pillar). Amundi's confidence moved high → med: its daily-use figure rests on one
  news-agency report of the chief executive's remark. Corpus by stage: 19 exploring
  (was 20), 58 piloting (59), 34 scaling (32), 0 embedded.
- **The review tool's change card shows the new evidence first.** The agent's reason,
  the citations and the proposed events, each with a tick box, now sit above the
  rationale preview instead of in a collapsed section. Removing an event asks for
  confirmation, and an event that shares a date with the one above it can be merged
  into that event, with the second link recorded in the footnote.

### Added
- **`llms.txt` at the site root**: a plain-text guide for answer engines and other
  automated readers. It says what the corpus measures and how to read it, links the
  data and method files, and gives a snapshot of the figures, pinned to this release.
- **The page carries its own text for readers that do not run JavaScript.** Search
  engines other than Google, link previews and most AI assistants read the HTML without
  running the dashboard, and until now found an empty page. The build now writes into it,
  from the data files: a summary of what the corpus measures, its headline figures with
  their limits, every classified institution by stage, the data and method links and an
  author line. The dashboard replaces this text when it loads. Every figure is computed
  at build, so none goes stale.
- **Dataset metadata and a sitemap.** A schema.org `Dataset` block in the page gives the
  concept DOI, licence, version, author and the data files, for dataset search. A
  `sitemap.xml` is built with the site and `robots.txt` points to it. Sharing tags (title,
  description, image) and a favicon are added, and the About page links the author's
  website and ORCID record.

### Fixed
- **`robots.txt` no longer lists PetalBot among AI-training crawlers.** PetalBot is the
  crawler of the Petal search engine, and the file's rule is that search stays open.


## [1.2.4] - 2026-11-14

Citation patch. No data file changed: no row, stage, confidence, rationale or event, and
no record under `data/`. The corpus stands as at v1.2.0 (111 human-reviewed
institutions). The re-code freeze is still not declared.

### Added
- **The paper that sets out the review record is cited from the corpus.** Ma, J. (2026),
  "Publish the Disagreement: Instrumented Human Verification in an Agentic Research
  Pipeline", *Proceedings of the AAAI Symposium Series* 10(1): 339–343,
  [doi:10.1609/aaaiss.v10i1.43424](https://doi.org/10.1609/aaaiss.v10i1.43424),
  published 2026-11-06. It is listed under "Publications" in the README and on the About page, as
  a `references` entry in `CITATION.cff` (the corpus remains the thing to cite), and as
  a related work on the Zenodo record. The paper's figures are those of release v1.1.0
  ([doi:10.5281/zenodo.22847558](https://doi.org/10.5281/zenodo.22847558)).
- **`.zenodo.json` states its related works**: the paper, and the GitHub release the
  record is archived from, named explicitly so that link does not depend on Zenodo
  adding it. `tests/test_version.py` holds that link to the release version.

## [1.2.3] - 2026-10-29

Data-record patch. No row, stage, confidence, rationale or event changed; the corpus
stands as at v1.2.0 (111 human-reviewed institutions). The re-code freeze is still not
declared.

### Added
- **`data/first_review.jsonl`: the first review, row by row.** For all 111 rows: when
  the row was first reviewed, the agent prompt version in force, how the row
  originated, and — for stage and for confidence — what the agent proposed and what
  the reviewer set at first review. Every value names its source: the review tool's
  decision log, the intake dossier, the current value where no later change was
  logged, a logged later change that was undone, or (for two rows) the reviewer's
  contemporaneous audit note. Nine rows that originated with the reviewer have no
  logged first review.
  - **Stage.** Revised up on 4 rows and down on 1 at first review.
  - **Confidence.** Recoverable for 101 rows. Raised on 31, lowered on none, unchanged
    on 70. The raise rate ran between 0% and 36% in six review sessions and was 56%
    (9 of 16) on 2026-09-24, under the same agent prompt (v3.6, in force from
    2026-09-01 to 2026-09-26). Since first review the field has been lowered on 19 of
    these rows and raised on none, all between the v1.1.0 (2026-09-19) and v1.2.0
    (2026-09-27) releases, the window of the 2026-09-26 pre-freeze audit; 13 of them
    are among the 15 confidence moves the v1.2.0 notes report. Each of the 19 was a
    first-review raise, returned to exactly the agent's proposal; 12 of the 31 raises
    stand.
  - Like the stage figures these are anchored: the reviewer saw the proposal.
    Confidence rates the public evidence for a stage, not the accuracy of a label.
- **`data/prompt_versions.jsonl`: agent prompt versions.** Twelve versions of the
  research agent's standing prompt (v1, 2026-08-25, to v3.8, 2026-09-26), each with its
  effective time, a short label and the SHA-256 of the private prompt file as of that version (none
  for v2, which has no surviving snapshot). The text stays private; the digests let it
  be verified if it is released.
- **`CODEBOOK_HISTORY.md`: how the bar changed.** 38 substantive changes to the stage
  definitions, decision rules, source tiers and scope, in 8 commits from 2026-06-07 to
  2026-09-27, each dated against the review sessions. 14 came before the first review,
  17 while rows were being first reviewed and 7 after the last. Among them:
  - The single-use-case route to `scaling` ("A single production use case that makes
    live investment decisions with material capital counts as scaling") was added at
    22:17 on 2026-08-25, 32 minutes after the first approval (AQR Capital Management,
    `scaling`) and before the next three `scaling` approvals that evening.
  - The first written evidence floor (two independent T2-or-better sources) arrived on
    2026-09-19, three weeks into review. On 2026-09-27, after the last first review,
    it became two dated events, each from a T2-or-better source, with independent
    corroboration sought rather than required, and the one-voice rule capped a
    single-voice row at `med` — the day after the 2026-09-26 pre-freeze audit.
  - "Pick the lower", "plans are not stages", the evidence-absence cap and the three
    conditions of the `embedded` bar are unchanged since first stated.
- **Two blocks in `data/agreement.json`**, built from `first_review.jsonl`:
  `confidence` (first-review counts, the proposed × first-review matrix, counts by
  review date, moves since first review, value sources) and `first_review_sessions`
  (per review date: rows, stage and confidence proposals, revisions up and down, and
  the prompt versions in force).
- **The review tool logs what the record lacked.** From this release `tools/review.py`
  writes, on every approval, the confidence the agent proposed, the confidence the
  reviewer set, and the proposal's `agent_model` and `prompt_version` stamp (`null`
  when the proposal carries none). Earlier log entries are unchanged.
- Schemas, validator coverage and tests for both data files and the new log fields.

### Changed
- **The empty `embedded` column is described as the record shows it.** METHODOLOGY §3,
  `data/stage_definitions.json` and the dashboard's fallback note said that NBIM, CPP
  Investments, BlackRock and GIC each "independently and publicly" state they keep humans
  in control of decisions. The rows support that in the firm's own terms for NBIM only. The
  text now says what each row records — NBIM, human oversight of investment decisions is
  non-negotiable; CPP Investments, humans frame and verify every output; BlackRock, the
  AI-default workflow "isn't quite here yet"; GIC, its virtual investment-committee member
  evaluates and challenges proposals — and that an empty column is weak evidence about
  what happens inside an institution, because the markers are rarely disclosed. The stage
  bars are unchanged.
- `agreement.json`'s `matrix_note` describes the v1.2.2 placement of corrected-back rows.
- METHODOLOGY §6, the README, CONTRIBUTING and CLAUDE.md name the new files. CLAUDE.md
  now requires that any edit changing the bar add a dated row to `CODEBOOK_HISTORY.md`
  in the same commit.

## [1.2.2] - 2026-10-27

Data-record patch. No row, stage, confidence, rationale or event changed; the corpus
stands as at v1.2.0 (111 human-reviewed institutions). The re-code freeze is still not
declared.

### Added
- **`data/rereads.jsonl`, the re-read record.** One record per re-read pass — a
  re-check of reviewed rows against the evidence already on them — with its scope, the
  direction it checked, who drafted the change cards and every decision. Filed by the
  reviewer; agents never write it; its moves are corrections, never transitions. A
  schema (`schemas/rereads.schema.json`) and validator coverage come with it.
- **The first record: the skeptic re-read of 2026-09-24.** Scope: the 34 rows at
  `scaling` when the pass began, as reconstructed by the reviewer from the review tool's
  decision log (no public file holds a snapshot between 2026-09-20 and 2026-09-27).
  Direction checked: down only, under METHODOLOGY §4 ("when between two stages, pick the
  lower") — a row could be held or moved lower; no row was checked for an upward move.
  The research agent drafted 11 change cards: seven proposed `piloting`, four proposed
  holding at `scaling` with other edits. The reviewer approved nine and rejected two
  (CSOP Asset Management, EQT). Five rows moved `scaling` → `piloting`, the moves
  already disclosed under 1.2.0; 23 rows in scope had no card.

### Changed
- **`data/agreement.json` places every first-review revision.** Daiwa Asset Management,
  E Fund Management and Quilter were revised `piloting` → `scaling` at first review, as
  `agreement.json` published from 1.0.2 through 1.1.0, and restored to the proposal on
  the 2026-09-24 re-read. The record now says so under `revisions[].later` instead of
  marking the first-review stage undetermined. The 1.2.0 note that this stage was "no
  longer in the public record" was wrong: it had been in every release since 1.0.2. A
  new `rereads` block summarises each pass. The rates do not move — stage agreement
  95/100 and proposals accepted as-is 95/106 at first review, current label 96/100, all
  anchored — while the matrix's `piloting` → `scaling` cell goes from 1 to 4 and
  `first_review_stage_undetermined` from 3 to 0.
- `CITATION.cff` and `.zenodo.json` describe the corpus as human-*reviewed*, the word the
  methodology and the changelog already use; the Zenodo keyword "inter-rater agreement"
  becomes "human-AI agreement (anchored)", as in `CITATION.cff` since 23cfddb, because
  the figures are not inter-rater agreement. The v1.2.1 version DOI leaves
  `CITATION.cff`; this release's DOI is added once Zenodo mints it.
- METHODOLOGY §6, the README data table, CONTRIBUTING and CLAUDE.md name the re-read
  record. The agent harness (`.claude/settings.json`) denies agents writes to the
  reviewer-only data files.

### Fixed
- The README's link text for the NIST AI 200-2 comment DOI carried a stray "N".

## [1.2.1] - 2026-09-27

Site and documentation patch. No row, stage or methodology change; the corpus stands
as at v1.2.0 (111 human-reviewed institutions).

### Added
- `robots.txt` on the site asks crawlers that collect pages to train AI models not
  to, while leaving search indexing and per-question assistant reads open, and
  `AGENTS.md` tells automated readers of the repository to take the licensed data
  files instead of scraping pages, cite the corpus, and send people to the live site.
- A contact address for questions and inquiries, written with a deliberate
  `[at]`, on the About page, in the site footer and in the README.

### Changed
- The dashboard moved to its own domain, <https://ai-adoption-in-finance.org/>: the
  site now builds at the root path with a `CNAME`, a canonical link and `og:url`
  tag, and the README and `CITATION.cff` point at the new address.
- The independence statement is now one dated, lettered text, identical in the
  README, on the About page and in the Zenodo record, with a one-line summary in
  the footer: an independent, open-source, non-commercial research project in the
  author's individual capacity, of whose corpus and methodology the author is the
  sole author and owner; not affiliated with, sponsored by or funded by any
  employer or institution, and representing no institution's views; not a
  business or a service, and not carried out for any employer or client; to date
  no revenue and no compensation; built without any employer's resources or
  working time; open licences govern reuse by others, from which the author has
  derived nothing. The word "endorsed" is gone — an expert's letter about the
  work is an endorsement, and the statement should not read as denying one.

### Fixed
- Expanding one stage column stretched the five preview cards in every other
  column to the expanded column's height. Columns are now equal only while all
  are collapsed; opening one leaves the others exactly as they were. Every
  collapsed column divides its card area into five equal slots — an embedded
  column with one firm, or a filter that leaves two, uses the same slots — and
  every column renders the same parts (preview line, sort toggles, show-all
  button, hidden where they do not apply) so the heights match by construction.
- The review tool reported an intake dossier's path with the host's separator, so
  the Windows leg of the test suite failed on the v1.2.0 commit; the path is now
  written with forward slashes on every platform.

## [1.2.0] - 2026-09-27

Corpus at this release: 111 human-reviewed institutions, 398 dated events, 19
assessed-but-not-classified entries; stage agreement 95/100 at first review,
proposals accepted as-is 95/106. All figures describe this corpus, not an industry.

### Added
- **27 institutions, 84 → 111**, every one human-reviewed: 13 asset managers, 9
  pensions and 5 endowments (14 US, 5 Europe, 4 Canada, 2 Asia, 2 Australia);
  16 placed at piloting, 6 at exploring, 5 at scaling — Amova (formerly Nikko),
  AustralianSuper, Aware Super, BNP Paribas AM, Blackstone, CDPQ, Capital Group,
  Carlyle, Gates Foundation, GitLab Foundation, Hamilton Lane, Houston Endowment,
  IMCO, KKR, Morgan Stanley IM, Nest, Neuberger, Northern Trust AM, Nuveen,
  Ontario Teachers', PSP Investments, Partners Group, Texas TRS, Tokio Marine AM,
  USS, UTIMCO and the Wellcome Trust. Dated events 276 → 398. Three more
  assessed-but-not-classified entries (Harvard Management Company, PRINCO, the
  Hewlett Foundation), 16 → 19.
- **Release history and About pages** on the site (`#/releases`, `#/about`),
  alongside the dashboard and the methodology. The release page is a table with
  one short account of each release; this file remains the full record. The
  author note moved out of the methodology page into its own, which also lists
  the public comments and submissions, the FSB consultation response among them.
- **Per-event timeline digests.** Every dated event in a drill-down now opens with
  a title of at most twelve words and one or two bullets, the full source note one
  disclosure below (`data/event_summaries.json`, `src/timeline.js`). A digest is
  keyed on the exact event text, so an edited event falls back to its full note
  until it is re-digested, and a test holds one digest per event.
- **Requisition events rendered as postings** (`data/job_postings.json`): the
  eight job-posting citations show the role and its AI wording in their own
  section of the drill-down instead of as timeline entries. Rationale summaries
  carry an evidence label per bullet, and a homepage link says whether it was
  derived from a reviewed evidence URL.

### Changed
- **METHODOLOGY.md is about half its former length** and opens with a short
  TL;DR. Section numbers, the four stage definitions (§3) and the decision rules
  (§4) are unchanged word for word; the prose around them was compressed and the
  corpus-lifecycle passage brought up to date.
- **The agreement panel is withdrawn from the methodology page.** A
  proposed-versus-final matrix that is nearly all diagonal reads as if the
  reviewer changed two rows, when the record holds revisions, later corrections,
  an evidence-dated transition, withdrawals and confidence re-tags. The page now
  describes the protocol and links `data/agreement.json`, where every
  intervention is named; no agreement figure is rendered on the site.
- **Six stage moves against 1.1.0, all disclosed.** Five are corrections from a
  skeptic re-read of the scaling rows against §4 on 2026-09-24 — Daiwa Asset
  Management, E Fund Management, Quilter, State Street Investment Management
  (SSGA) and Vanguard, each scaling → piloting on the evidence already on the
  row, so none entered `data/transitions.jsonl`; they are logged in the decision
  record and, where an agent proposal exists, in `data/agreement.json`. One is a
  transition on new evidence: Fullgoal Fund Management, exploring → piloting,
  effective 2026-09-06, the first record in `data/transitions.jsonl`. The
  confidence field moved on 15 rows, all downward (14 high → med, Investcorp
  high → low): three under the one-voice rule below, the rest where the field
  disagreed with the row's own confidence sentence. Stage agreement 69/74 →
  95/100 and proposals accepted as-is 69/80 → 95/106, both anchored.
- **Pre-freeze consistency audit (2026-09-26).** The confidence field was re-read
  against each row's own confidence sentence (the moves are counted above); GIC
  gained its FY2025/26
  report (an enterprise AI platform, an AI research assistant and a virtual
  investment-committee member, in the fund's own voice); Citadel is re-sourced to
  Reuters' original interview and its AUM updated from it; four footnotes were
  cleared of pipeline language; key order was normalised on every row. No stage
  moved.
- **The agreement record measures the first review.** `stage_agreement` in
  `data/agreement.json` is now read from `label_provenance`, which review.py sets
  once when a human first rules on the agent's proposal, instead of comparing the
  proposal with the row's stage today. The old comparison let a later correction
  that happened to restore the proposal count as agreement and let an evidence-dated
  transition count as disagreement. The record now lists those later changes under
  `since_first_review`, reports the proposal-versus-today figure as `current_label`,
  and marks a revision whose first-review stage is no longer in the public record as
  such rather than inventing a direction. The dashboard's panel renders that case.
- **What counts as a second publisher.** SOURCES.md §1 now states the test the
  reviewer applied on 2026-09-26: a publisher is independent when it reports a fact
  it established itself; several staff-written outlets that each carry the firm's
  own account, however independent of one another, are that one voice and hold the
  row at `med`. Three rows previously lifted to `high` on a count of outlets
  (Bosera, Fullgoal, China Europe) were re-tagged `med` under it; rows whose second
  publisher reported a fact of its own (Amundi, Franklin Templeton) keep `high`.
- **Own-voice evidence is admitted on the reviewer's corroboration, not held for
  a second publisher.** SOURCES.md §1 and METHODOLOGY §5.2 now say what the corpus
  has practised since its first own-domain rows (ADIA, ATP, EQT, Ilmarinen,
  Investcorp, Lynx, Optiver) and applied again to USS: a row whose every source is
  the institution's annual report, board material or filing is publishable at
  `med` or below once a person has opened each document and confirmed it is a
  governance or operational disclosure rather than a pitch to investors, a
  sponsored piece or an advertisement. Two independent publishers lift confidence
  to `high`; they were never a condition of publishing.
- **A reviewed row is re-queued by evidence, not by the calendar.** The reviewer
  used to card every row whose last human review was 30+ days old as "re-review
  due", so a batch approved on one night came back as a batch a month later
  regardless of whether anything had happened. That is rework without new evidence
  and a recipe for review fatigue. The queue now holds never-reviewed rows only; a
  reviewed row comes back for a ruling solely through the sweep-proposals panel,
  when a news pass has staged a proposal against it. The 30-day clock survives only
  in the local dispatcher that decides which rows get that news pass.
- **The blind-review freeze is declared, not inferred.** It used to switch on the
  moment `institutions.json` reached 100 rows, which closed the corpus mid-session:
  the hundredth row had to be right before it could be approved, and a typo caught a
  minute later needed an unfreeze record to fix. `python3 tools/review.py --freeze`
  now writes `data/recode_freeze.json` and prints the four digests to pin, captured
  from one corpus at one moment. The milestone is still tracked — the reviewer shows
  a standing notice once the target is reached — but it prompts a person rather than
  closing the corpus on its own.
- **A correction no longer enters the transitions panel.** A queue entry marked
  `"correction": true` may move a stage without a `date_effective`, and appends
  nothing to `data/transitions.jsonl`. Re-reading evidence already on a row against
  the bar is not the sector moving; dating such a change with today, or with the date
  of evidence that did not trigger it, would put a transition in the panel that never
  happened. It is logged in the decision record instead.
- The corpus lifecycle is stated in METHODOLOGY §6: the expansion phase ran past
  its 100-row target to 111 rows, and the blind-review freeze is declared by the
  maintainer (above) rather than by the row count.

### Fixed
- The review tool's sweep card merged two events that shared a date and a source
  URL into one, which dropped one of IMCO's two 2025 annual-report events on
  approval; events are now de-duplicated on date, URL and text, and the lost event
  is restored.

### Removed
- **The AI-leadership roles module (v1.1.0, METHODOLOGY §11) is withdrawn from
  this release**: the roles page, the empty JSONL records, their schemas, the
  screener prompt and the `--roles` modes of the monitor and the review tool. It
  shipped unpopulated and is withdrawn unpopulated; it is preserved outside the
  public tree and will return in a later release with its rules unchanged.
  SOURCES.md §3, which served only that module, is withdrawn with it.

## [1.1.0] - 2026-09-19

### Added
- **The AI-leadership roles record** ([METHODOLOGY §11](METHODOLOGY.md)) — a
  second record on a different unit of observation: the dated, publicly sourced
  *role event* (`created`, `hired`, `retitled`, `departed`, `expanded_remit`).
  It ships **published and empty**: the schema, the review gate, the collection
  sweep and the rules are all in place before any data is, so the first record
  enters against rules written in advance rather than rules fitted to it. A test
  enforces the emptiness.
  - A role event **never touches an adoption `stage`**, in either direction — a
    hire is an input to adoption, not evidence of it. A test enforces that too.
  - **Nothing LinkedIn-derived** enters the pipeline at any point: not as
    evidence, not as corroboration, not as a search surface. A person is named
    only from a firm press release, a firm leadership page, a regulatory filing
    or an accepted outlet; `person: null` is a complete record.
  - **A retitle is not a new role**, and no compensation or job-posting data is
    collected.
  - `data/roles_not_found.jsonl` publishes institutions searched with no
    qualifying result, so a firm searched and found empty is distinguishable
    from one nobody looked at. `data/excluded.json` is a recusal list and
    implies nothing about the institutions on it.
  - `monitor.py --roles` only *proposes*, into an untracked local queue;
    `tools/review.py --roles` is the sole writer of the two JSONL files.
- `schemas/` — a JSON Schema for each public data file, and
  `tools/validate_data.py` to check every one of them.
- [SOURCES.md](SOURCES.md) — the source tiers (T1/T2/T3) the not-classified
  appendix refers to, defined for the first time, with the tier floor (two
  independent T2-or-better sources; never T3 alone) and the ruling that a
  vendor's own announcement is T1 for that event without thereby being
  sufficient to classify. Tiers are criteria, not a roster of named outlets.
  METHODOLOGY §2 remains the classification bar.
- A roles view on the dashboard, and `prompts/roles_screen.md`.
- `.claude/settings.json` — the agent-harness rules that keep the drafting agent
  from publishing are now tracked, so they have a history and can be inspected:
  deny rules for `git commit`, `git push`, `gh` and the rest, and a network
  sandbox whose allowlist excludes the remote. They were previously only in the
  gitignored `settings.local.json`, which is unchanged. The commit rule matches
  the literal command only; the push block also holds at the network layer.

### Changed
- Wording: anchored agreement is no longer described as an "upper bound". The
  direction of the difference between anchored and independent agreement was
  never measured, so the claim is withdrawn (raised in peer review of the
  September 2026 paper). README, METHODOLOGY §6 and §11, the `_readme` and
  `limitation` strings in `data/agreement.json` (via `tools/build_agreement.py`),
  the dashboard's agreement panel, `.zenodo.json` and code comments now say
  "anchored, non-independent agreement" that "should not be read as an
  inter-rater reliability estimate". No figure changed.
- The corpus freeze (`tests/test_frozen_corpus.py`) pins `data/agreement.json` on
  its figures instead of its bytes: every key except the prose `_readme` and
  `limitation`. The file is derived and the blind re-code reads its counts, not
  its caveat wording, so a whole-file digest went red on a rewording in which no
  figure moved. The pinned digest is the one computed at the v1.0.3 tag and is
  byte-identical after the rewording — the narrowing re-froze nothing, and a
  changed figure still fails the suite. `not_classified.json` and
  `transitions.jsonl` keep their whole-file pins.

### Fixed
- `.gitattributes` pins `*.json` and `*.jsonl` to LF on checkout. The corpus freeze
  hashes `data/not_classified.json` byte for byte, and a Windows checkout with
  `core.autocrlf` rewrote it to CRLF, so the pin failed on the Windows CI job while
  passing on Linux. The tools already write LF on every platform (1.0.3); now the
  checkout matches. No file content changed.
- The GIC row carried an undocumented `as_of_latest_signal` key, deferred from
  1.0.3 as "left for a data release". It is removed. The strict xfail that held
  it in `tests/test_schemas.py` is retired with it, and `tools/validate_data.py`
  now reports every data file valid. No stage, confidence, review date, rationale
  or evidence changed on any row — the frozen re-code corpus hashes identically.
- The release version is carried in six files, not the four `tests/test_version.py`
  checks: `package-lock.json` (root and `packages[""]`) and `uv.lock` also hold it,
  and `npm ci` / `uv sync` leave them dirty in CI when they drift. All six are
  aligned at this release.

## [1.0.3] - 2026-09-12

Patch release: tooling, CI and presentation only. No rows added, no stage,
confidence, review date or evidence changed.

### Added
- CI runs the pytest suite on Windows as well as Linux, so the portability fix
  from [#3] by Haochen Jiang ([@incisors]) stays covered, and a `build` job runs the JavaScript
  linters and `npm run build`. Still no cron, secrets, deploy or auto-commit.
- Linting: ruff (`E`, `F`, `I`, `UP`; line length 100) for the Python engine,
  tools and tests; ESLint 9 flat config and Prettier for `src/`, exposed as
  `npm run lint` and `npm run format:check`. Only what the linters flagged was
  changed.
- `tests/test_schemas.py` checks every row of `data/institutions.json` and
  `data/not_classified.json` against the key allowlist in CONTRIBUTING and the
  documented vocabularies. One known deviation is recorded as a strict expected
  failure rather than fixed here: the GIC row carries an undocumented
  `as_of_latest_signal` key, left for a data release.
- `tests/test_version.py` asserts pyproject.toml, package.json, CITATION.cff and
  .zenodo.json carry the same version.
- Dashboard legend states how many rows the news monitor has matched
  ("monitoring covers N of M rows"), computed from non-empty `latest_date`, so
  the ⚡ date is not read as a pipeline signal on rows where it is the newest
  curated event.
- This changelog, and a **Contributors** section in the README crediting
  Haochen Jiang ([@incisors]) for the Windows portability work in [#3].

### Changed
- README: the project tree lists `tools/` (public since 1.0.2) and this
  changelog, "Running it" lists the lint commands CI enforces, and the tech-stack
  line says the suite runs on Linux and Windows.
- Version aligned to 1.0.3 in pyproject.toml, package.json (both had stayed at
  0.1.0), CITATION.cff (now with `date-released`) and .zenodo.json.

### Fixed
- The review tool writes `data/institutions.json`, `data/not_classified.json`
  and `data/transitions.jsonl` as UTF-8 with LF line endings on every platform,
  finishing the Windows work Haochen Jiang ([@incisors]) started in [#3] for
  `monitor.py`.
- A row's `footnote` — the scope call, what was seen but not counted toward the
  stage — is documented in CONTRIBUTING as shown in the drill-down but was not
  rendered. It now appears as a scope note under "Why this stage".

## [1.0.2] - 2026-09-08

Data patch. No new rows, no stage changes.

### Added
- The negative record's sixth withdrawn row: IMC Trading (hedge fund, Europe),
  pulled on review on 2026-08-31, filed so the published record matches a
  September 2026 paper's disclosure of it.
- The review tool (`tools/review.py`, `tools/review.html`) and the agreement
  builder (`tools/build_agreement.py`) published under MIT.
- Review guard: changing the stage of an already-reviewed row requires the
  evidence date and URL and writes a `data/transitions.jsonl` record
  (`tests/test_review.py`).

### Changed
- `data/agreement.json` rebuilt: 6 withdrawals; proposals accepted as-is
  69/80 (86.25%); stage agreement 69/74 (93.2%) unchanged.
- Public-field lint: internal notes and source-tier codes removed from row
  footnotes and rationales; no stage, confidence, review date or evidence
  changed.

## [1.0.1] - 2026-09-02

Citation and licensing metadata for the Zenodo record: `.zenodo.json` and
`CITATION.cff` (concept DOI 10.5281/zenodo.22247885), CC BY 4.0 for `data/`
and MIT for code, CONTRIBUTING aligned with the agent-drafts / human-verifies
protocol, and an empty `data/transitions.jsonl` to be filled prospectively.

## [1.0.0] - 2026-09-01

First release: 84 human-verified institutions across four adoption stages, the
assessed-but-not-classified appendix, and the published human-vs-agent
disagreement record (`data/agreement.json`).

[Unreleased]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.6.0...HEAD
[1.6.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.2.4...v1.3.0
[1.2.4]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/jima1835/ai-adoption-in-finance/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/jima1835/ai-adoption-in-finance/releases/tag/v1.0.1
[1.0.0]: https://github.com/jima1835/ai-adoption-in-finance/commit/12f7345
[#3]: https://github.com/jima1835/ai-adoption-in-finance/pull/3
[@incisors]: https://github.com/incisors

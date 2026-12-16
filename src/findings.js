// The home page's paper findings: the one place their figures live (HANDOFF §17.3
// fallback). Each is a count within the corpus at FINDINGS_RELEASE, copied from
// the working paper named in FINDINGS_SOURCE, never computed from the live data
// and never typed into JSX. Change one only when the paper changes.
// tests/findings.test.mjs checks the file is well formed.

export const FINDINGS_RELEASE = 'v1.5.0'

export const FINDINGS_SOURCE = {
  title:
    'AI on the Public Record: What 132 institutional investors disclose about their own use of AI',
  date: 'December 2026',
}

// The first finding on the home page, from the paper: a pair of figures with
// one sentence, and a smaller second line in the same block (`secondary`).
// `figures`: one or two, each a numerator `n` of a denominator `of`, with the
// group it counts. `bars`: draw a paired bar under the figures. `tone`:
// 'embedded' borrows the Embedded stage colour, the only line allowed a stage
// colour (it is about that stage); the pair uses the cool colours in home.css.
// `paper`: where the figure is in the paper, for whoever checks it.
// The second finding on the home page is the tools block (src/tools.js),
// counted from the live data, not a paper figure.
export const FINDINGS = [
  {
    id: 'below-piloting',
    text: 'Not enough public evidence of an internal AI pilot or wider deployment.',
    figures: [
      { label: 'asset owners', n: 17, of: 44 },
      { label: 'managers', n: 9, of: 82 },
    ],
    bars: true,
    paper: 'Section 3.1; Table 1; Table 3, Panel A',
    secondary: {
      id: 'no-embedded',
      n: 0,
      of: 119,
      text: 'staged institutions meet the top stage, Embedded.',
      tone: 'embedded',
      paper: 'Section 3.1; Figure 2',
    },
  },
]

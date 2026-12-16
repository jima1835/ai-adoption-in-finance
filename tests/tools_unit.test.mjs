// Unit tests for src/tools.js, the home page's tools chart. Fixture data only;
// never the preview or the published file.  node --test tests/tools_unit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  cleanTools,
  groupExamples,
  leadingGroups,
  resolvedTags,
  toolCounts,
} from '../src/tools.js'

const ev = (date, url, event) => ({ date, source_url: url, event })
const ROWS = [
  {
    name: 'A Fund',
    aum: '~$500B',
    events: [
      ev('2025', 'https://a/1', 'A uses X'),
      ev('2026', 'https://a/2', 'A builds Aster'),
    ],
  },
  {
    name: 'B Fund',
    aum: '~$900B',
    events: [
      ev('2025-01', 'https://b/1', 'B tries X and Y'),
      ev('2026', 'https://b/2', 'B builds Bolt'),
    ],
  },
  {
    name: 'C Fund',
    aum: '',
    events: [ev('2024', 'https://c/1', 'C builds Cog')],
  },
  {
    name: 'D Fund',
    aum: '~$100B',
    events: [ev('2024', 'https://d/1', 'D bans X')],
  },
]
const tag = (institution, e, tool, status, extra = {}) => ({
  institution,
  date: e.date,
  source_url: e.source_url,
  source_note: e.event,
  tool,
  status,
  voice: 'own',
  ...extra,
})
const [a1, a2] = ROWS[0].events
const [b1, b2] = ROWS[1].events
const [c1] = ROWS[2].events
const [d1] = ROWS[3].events
const FILE = {
  groups: { inhouse: 'Built in-house', x: 'Tool X', y: 'Tool Y' },
  tools: {
    build: { label: 'In-house', group: 'inhouse' },
    tx: { label: 'X', group: 'x' },
    ty: { label: 'Y', group: 'y' },
    ghost: { label: 'Ghost', group: 'nowhere' },
  },
  tags: [
    tag('A Fund', a1, 'tx', 'in use'),
    tag('A Fund', a2, 'build', 'in use', { names: ['Aster'] }),
    tag('B Fund', b1, 'tx', 'evaluating'),
    tag('B Fund', b1, 'ty', 'piloting'),
    tag('B Fund', b2, 'build', 'in use', { names: ['Bolt', 'Bolt 2'] }),
    tag('C Fund', c1, 'build', 'in use', { names: ['Cog'] }),
    tag('D Fund', d1, 'tx', 'restricted'),
    // does not resolve: wrong event text
    { ...tag('D Fund', d1, 'ty', 'in use'), source_note: 'D uses Y' },
    // tool in an undefined group
    tag('A Fund', a1, 'ghost', 'in use'),
    // unknown tool
    tag('A Fund', a1, 'nope', 'in use'),
  ],
}

test('only tags that resolve to an event, with a known tool and group, count', () => {
  const r = resolvedTags(FILE, ROWS)
  assert.equal(r.length, 7)
  assert.ok(r.every((t) => t.group))
})

test('solid, dotted and any, per group in file order', () => {
  const c = toolCounts(FILE, ROWS)
  assert.equal(c.total, 4)
  assert.equal(c.any, 3) // A, B, C; D only restricted
  assert.deepEqual(
    c.groups.map((g) => [g.key, g.solid, g.dotted]),
    [
      ['inhouse', 3, 0],
      ['x', 1, 1], // A in use; B evaluating only; D restricted counts for neither
      ['y', 1, 0], // B piloting; D's tag does not resolve
    ],
  )
})

test('an institution both active and evaluating in a group is solid only', () => {
  const file = {
    ...FILE,
    tags: [
      tag('A Fund', a1, 'tx', 'evaluating'),
      tag('A Fund', a2, 'tx', 'piloting'),
    ],
  }
  const x = toolCounts(file, ROWS).groups.find((g) => g.key === 'x')
  assert.deepEqual([x.solid, x.dotted], [1, 0])
})

test('examples: largest by assets with a named tool in use; no assets, no pick', () => {
  const aum = (s) => (s ? Number(s.replace(/[^\d]/g, '')) * 1e9 : null)
  assert.deepEqual(groupExamples(FILE, ROWS, 'inhouse', aum, 4), [
    { name: 'Bolt', institution: 'B Fund' },
    { name: 'Aster', institution: 'A Fund' },
  ])
  assert.deepEqual(groupExamples(FILE, ROWS, 'inhouse', aum, 1), [
    { name: 'Bolt', institution: 'B Fund' },
  ])
})

test('cleanTools: malformed files are null, bad tags dropped', () => {
  assert.equal(cleanTools(null), null)
  assert.equal(cleanTools({ groups: {}, tools: {}, tags: [] }), null)
  assert.equal(cleanTools({ groups: { a: 'A' }, tools: {}, tags: {} }), null)
  assert.equal(cleanTools({ groups: { a: 1 }, tools: {}, tags: [] }), null)
  const c = cleanTools({
    ...FILE,
    tags: [...FILE.tags, { institution: 'X' }, null],
  })
  assert.equal(c.tags.length, FILE.tags.length)
  assert.equal(toolCounts(null, ROWS), null)
})

test('leadingGroups: the top n by solid count, in the file order', () => {
  const counts = {
    groups: [
      { key: 'a', solid: 5 },
      { key: 'b', solid: 9 },
      { key: 'c', solid: 0 },
      { key: 'd', solid: 5 },
      { key: 'e', solid: 7 },
    ],
  }
  assert.deepEqual(
    leadingGroups(counts, 3).map((g) => g.key),
    ['a', 'b', 'e'],
  )
  assert.deepEqual(
    leadingGroups(counts, 9).map((g) => g.key),
    ['a', 'b', 'd', 'e'],
  )
  assert.deepEqual(leadingGroups(null), [])
})

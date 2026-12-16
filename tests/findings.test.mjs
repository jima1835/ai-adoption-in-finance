// src/findings.js is the one home for the home page's figures; check it is well
// formed. Pure; no build needed.  node --test tests/findings.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import { FINDINGS, FINDINGS_RELEASE, FINDINGS_SOURCE } from '../src/findings.js'

test('release stamp and source are present', () => {
  assert.match(FINDINGS_RELEASE, /^v\d+\.\d+\.\d+$/)
  assert.ok(FINDINGS_SOURCE.title?.trim())
  assert.ok(FINDINGS_SOURCE.date?.trim())
})

test('one paper finding, short, with well-formed figures', () => {
  // The second block on the home page is the tools block (src/tools.js),
  // counted from the live data, not a paper figure.
  assert.equal(FINDINGS.length, 1)
  const words = (t) => t.trim().split(/\s+/).length
  for (const f of FINDINGS) {
    assert.ok(words(f.text) <= 14, `${f.id}: ${words(f.text)} words`)
    assert.ok(f.paper?.trim(), `${f.id}: no place in the paper`)
    assert.ok(f.figures.length >= 1 && f.figures.length <= 2, f.id)
    const lines = [...f.figures, ...(f.secondary ? [f.secondary] : [])]
    for (const g of lines) {
      assert.ok(Number.isInteger(g.n) && g.n >= 0, `${f.id}: n ${g.n}`)
      assert.ok(Number.isInteger(g.of) && g.of > 0, `${f.id}: of ${g.of}`)
      assert.ok(g.n <= g.of, `${f.id}: ${g.n} of ${g.of}`)
    }
    for (const g of f.figures) assert.ok(g.label?.trim(), f.id)
    if (f.secondary) {
      assert.ok(words(f.secondary.text) <= 14, f.secondary.id)
      assert.ok(f.secondary.paper?.trim(), f.secondary.id)
    }
  }
})

test('only a line about a stage may wear a stage colour', () => {
  for (const f of FINDINGS)
    for (const x of [f, f.secondary].filter(Boolean))
      if (x.tone) assert.equal(x.tone, 'embedded', x.id)
})

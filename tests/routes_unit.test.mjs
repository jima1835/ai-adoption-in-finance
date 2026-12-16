// Unit tests for src/routes.js, the site's hash routes. Pure; no build needed.
//   node --test tests/routes_unit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import { filtersFromQuery, parseRoute, routeHash } from '../src/routes.js'

test('home: empty hash, "#" and "#/"', () => {
  for (const h of ['', '#', '#/', undefined, null])
    assert.deepEqual(parseRoute(h), { page: 'home' }, String(h))
})

test('pages', () => {
  for (const p of ['methodology', 'releases', 'about']) {
    assert.deepEqual(parseRoute(`#/${p}`), { page: p })
    assert.deepEqual(parseRoute(`#/${p}/`), { page: p })
  }
})

test('dashboard, with and without filters', () => {
  assert.deepEqual(parseRoute('#/dashboard'), {
    page: 'dashboard',
    filters: null,
  })
  assert.deepEqual(parseRoute('#/dashboard?stage=scaling'), {
    page: 'dashboard',
    filters: { stage: 'scaling' },
  })
  assert.deepEqual(parseRoute('#/dashboard?region=Middle%20East'), {
    page: 'dashboard',
    filters: { region: ['Middle East'] },
  })
  assert.deepEqual(
    parseRoute('#/dashboard?stage=piloting&region=US&region=Europe'),
    {
      page: 'dashboard',
      filters: { stage: 'piloting', region: ['US', 'Europe'] },
    },
  )
})

test('unknown filter values are ignored', () => {
  assert.equal(filtersFromQuery('stage=lagging'), null)
  assert.equal(filtersFromQuery('region=Mars&colour=red'), null)
  assert.deepEqual(filtersFromQuery('stage=bogus&region=Asia&region=Asia'), {
    region: ['Asia'],
  })
  assert.equal(filtersFromQuery(''), null)
})

test('institution addresses open the dashboard with that detail', () => {
  assert.deepEqual(parseRoute('#/institutions/calstrs/'), {
    page: 'dashboard',
    slug: 'calstrs',
  })
  assert.deepEqual(parseRoute('#/institutions/calstrs'), {
    page: 'dashboard',
    slug: 'calstrs',
  })
  assert.deepEqual(parseRoute('#/institutions/Not A Slug/'), {
    page: 'dashboard',
    slug: null,
  })
})

test('in-page anchors are not routes', () => {
  for (const h of ['#main', '#about-author', '#m-appendix', 'main'])
    assert.equal(parseRoute(h), null, h)
})

test('an unknown address goes home', () => {
  assert.deepEqual(parseRoute('#/no-such-page'), { page: 'home' })
})

test('routeHash round-trips through parseRoute', () => {
  assert.equal(routeHash('home'), '#/')
  assert.equal(routeHash('about'), '#/about')
  assert.equal(routeHash('dashboard'), '#/dashboard')
  for (const f of [
    { stage: 'embedded' },
    { region: ['Middle East'] },
    { stage: 'exploring', region: ['Canada', 'Other'] },
  ])
    assert.deepEqual(parseRoute(routeHash('dashboard', f)).filters, f)
})

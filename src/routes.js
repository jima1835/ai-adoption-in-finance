// The site's hash routes, parsed without a router. Pure, so the node tests can
// pin them (tests/routes_unit.test.mjs).
//
//   ''  '#'  '#/'                    → home
//   '#/dashboard'                    → the dashboard as the reader left it
//   '#/dashboard?stage=…&region=…'   → the dashboard with those filters set
//   '#/institutions/<slug>/'         → the dashboard with that detail open
//   '#/methodology' '#/releases' '#/about'
//
// A hash that does not start with '#/' (the skip link's '#main', an in-page
// anchor) is not a route: parseRoute returns null and the page stays put. An
// unknown '#/…' address goes home.
import { STAGES, REGION_LABELS } from './data.js'
import { slugFromHash } from './slug.js'

export const PAGES = ['methodology', 'releases', 'about']

// The filters a dashboard address may carry, validated: an unknown stage or
// region is ignored. null when the address names none, so the dashboard keeps
// whatever filters the reader had set.
export function filtersFromQuery(query) {
  const params = new URLSearchParams(query || '')
  const out = {}
  const stage = params.get('stage')
  if (STAGES.includes(stage)) out.stage = stage
  const region = [
    ...new Set(
      params.getAll('region').filter((r) => REGION_LABELS.includes(r)),
    ),
  ]
  if (region.length) out.region = region
  return Object.keys(out).length ? out : null
}

export function parseRoute(hash) {
  const h = String(hash ?? '')
  if (h === '' || h === '#') return { page: 'home' }
  if (!h.startsWith('#/')) return null
  const rest = h.slice(2)
  const q = rest.indexOf('?')
  const path = (q === -1 ? rest : rest.slice(0, q)).replace(/\/+$/, '')
  const query = q === -1 ? '' : rest.slice(q + 1)
  if (path === '') return { page: 'home' }
  if (PAGES.includes(path)) return { page: path }
  if (path === 'dashboard')
    return { page: 'dashboard', filters: filtersFromQuery(query) }
  if (path === 'institutions' || path.startsWith('institutions/'))
    return { page: 'dashboard', slug: slugFromHash(`#/${path}/`) }
  return { page: 'home' }
}

// The address of a page; for the dashboard, optionally with filters.
export function routeHash(page, filters) {
  if (page === 'home') return '#/'
  if (PAGES.includes(page)) return `#/${page}`
  const parts = []
  if (filters?.stage) parts.push(`stage=${encodeURIComponent(filters.stage)}`)
  for (const r of filters?.region ?? [])
    parts.push(`region=${encodeURIComponent(r)}`)
  return `#/dashboard${parts.length ? `?${parts.join('&')}` : ''}`
}

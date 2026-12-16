// The home page's tools chart, as pure functions over data/tools.json and the
// rows of data/institutions.json (tests/tools_unit.test.mjs).
//
// A tag counts only when it resolves to an existing event by the exact tuple
// (institution, date, source URL, event text) — the key the event digests use
// — so an edited or removed event drops its tag instead of counting stale.

export const ACTIVE = ['in use', 'piloting']
export const EVALUATING = 'evaluating'

const key = (...parts) => parts.join('\u0000')

// The tags of `file` that resolve to an event of `institutions`, with their
// tool's group; tags whose tool or group the file does not define are dropped.
export function resolvedTags(file, institutions) {
  if (!file) return []
  const events = new Set()
  for (const i of institutions || [])
    for (const ev of i.events || [])
      events.add(key(i.name, ev.date, ev.source_url, ev.event))
  const out = []
  for (const t of file.tags) {
    const tool = file.tools[t.tool]
    if (!tool || !Object.hasOwn(file.groups, tool.group)) continue
    if (!events.has(key(t.institution, t.date, t.source_url, t.source_note)))
      continue
    out.push({ ...t, group: tool.group })
  }
  return out
}

// Per group, in the file's order: `solid` = institutions with at least one
// tag in the group in use or piloting; `dotted` = institutions whose tags in
// the group are evaluating only (restricted counts for neither). `any` =
// institutions with at least one tag in use or piloting in any group; `total`
// = the rows given.
export function toolCounts(file, institutions) {
  if (!file) return null
  const tags = resolvedTags(file, institutions)
  const active = new Map()
  const evaluating = new Map()
  const anyActive = new Set()
  for (const g of Object.keys(file.groups)) {
    active.set(g, new Set())
    evaluating.set(g, new Set())
  }
  for (const t of tags) {
    if (ACTIVE.includes(t.status)) {
      active.get(t.group).add(t.institution)
      anyActive.add(t.institution)
    } else if (t.status === EVALUATING)
      evaluating.get(t.group).add(t.institution)
  }
  return {
    total: (institutions || []).length,
    any: anyActive.size,
    groups: Object.entries(file.groups).map(([g, label]) => ({
      key: g,
      label,
      solid: active.get(g).size,
      dotted: [...evaluating.get(g)].filter((i) => !active.get(g).has(i))
        .length,
    })),
  }
}

// Examples for one group, by a fixed rule: the `n` largest institutions by
// stated assets (`aumOf(row.aum)`; rows that state none are skipped) with a
// tag in that group in use and a tool name, each shown with the first name on
// its first such tag in file order. Returns [{ name, institution }].
export function groupExamples(file, institutions, group, aumOf, n = 4) {
  const rows = new Map((institutions || []).map((i) => [i.name, i]))
  const first = new Map()
  for (const t of resolvedTags(file, institutions)) {
    if (t.group !== group || t.status !== 'in use') continue
    const name = Array.isArray(t.names) ? t.names[0] : null
    if (typeof name !== 'string' || !name.trim()) continue
    if (!first.has(t.institution)) first.set(t.institution, name.trim())
  }
  return [...first]
    .map(([inst, name]) => ({
      name,
      institution: inst,
      assets: aumOf(rows.get(inst)?.aum) || 0,
    }))
    .filter((x) => x.assets > 0)
    .sort(
      (a, b) =>
        b.assets - a.assets || a.institution.localeCompare(b.institution),
    )
    .slice(0, n)
    .map(({ name, institution }) => ({ name, institution }))
}

// The file's shape, checked at the door: anything else is null and the chart
// does not render.
export function cleanTools(j) {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
  if (
    !isObj(j) ||
    !isObj(j.groups) ||
    !isObj(j.tools) ||
    !Array.isArray(j.tags)
  )
    return null
  if (!Object.values(j.groups).every((l) => typeof l === 'string')) return null
  if (
    !Object.values(j.tools).every(
      (t) => isObj(t) && typeof t.group === 'string',
    )
  )
    return null
  const tags = j.tags.filter(
    (t) =>
      isObj(t) &&
      [
        'institution',
        'date',
        'source_url',
        'source_note',
        'tool',
        'status',
      ].every((k) => typeof t[k] === 'string'),
  )
  return Object.keys(j.groups).length ? { ...j, tags } : null
}

// The `n` groups named by the most institutions in use or piloting (ties: the
// file's order), listed in the file's order: the home page's one-line summary.
export function leadingGroups(counts, n = 3) {
  if (!counts) return []
  const keep = new Set(
    counts.groups
      .map((g, k) => ({ g, k }))
      .filter(({ g }) => g.solid > 0)
      .sort((a, b) => b.g.solid - a.g.solid || a.k - b.k)
      .slice(0, n)
      .map(({ g }) => g.key),
  )
  return counts.groups.filter((g) => keep.has(g.key))
}

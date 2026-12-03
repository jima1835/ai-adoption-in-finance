// The address of an institution's own page: /institutions/<slug>/. ASCII
// kebab-case of the row's name. Published slugs are pinned in
// tests/fixtures/institution_slugs.json, so a renamed row cannot silently
// break a link someone already shared or a search engine already indexed.
// Letters NFKD cannot split into a base letter and a mark are spelled out first,
// so "Tillægspension" becomes "tillaegspension", not "till-gspension".
const SPELL = {
  æ: 'ae',
  ø: 'o',
  ß: 'ss',
  œ: 'oe',
  ł: 'l',
  đ: 'd',
  þ: 'th',
  ð: 'd',
}

export function institutionSlug(name) {
  return String(name)
    .toLowerCase()
    .replace(/[æøßœłđþð]/g, (ch) => SPELL[ch])
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const institutionPath = (name) =>
  `/institutions/${institutionSlug(name)}/`

// The dashboard address that opens the same institution's detail view: the page
// path behind a hash, /#/institutions/<slug>/, so GitHub Pages serves the
// dashboard and the two addresses differ only by the "#".
export const dashboardPath = (name) => `/#${institutionPath(name)}`

// The slug a dashboard hash names, or null: "#/institutions/<slug>/" (the
// trailing slash optional) → "<slug>".
export function slugFromHash(hash) {
  const m = /^#?\/?institutions\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(
    String(hash ?? ''),
  )
  return m ? m[1] : null
}

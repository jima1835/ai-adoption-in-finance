// The Content-Security-Policy <meta> on the BUILT site (vite.seo.js). Every HTML
// file under docs/ carries the same policy, straight after <meta charset> and
// before any script or link, and every inline script and <style> it allows is
// hashed from the bytes as shipped. The source index.html never carries it: the
// dev server needs inline scripts and a websocket.
// Run after `npm run build`:  node --test tests/csp.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const docs = join(root, 'docs')
const html = readdirSync(docs, { recursive: true })
  .filter((f) => f.endsWith('.html'))
  .map((f) => [f, readFileSync(join(docs, f), 'utf8')])
const POLICY =
  /<meta http-equiv="Content-Security-Policy" content="([^"]*)" \/>/
const policyOf = (h) => h.match(POLICY)?.[1]
const hash = (s) =>
  `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`

test('every built HTML file carries the same policy, first after <meta charset>', () => {
  const kinds = new Set(
    html.map(([f]) => f.replace(/^institutions\/[^/]+\/index\.html$/, 'row')),
  )
  for (const k of ['index.html', '404.html', 'institutions/index.html', 'row'])
    assert.ok(kinds.has(k), `no built ${k}`)
  const policy = policyOf(html.find(([f]) => f === 'index.html')[1])
  assert.ok(policy?.startsWith("default-src 'none'"), policy)
  for (const [f, h] of html) {
    assert.equal(policyOf(h), policy, f)
    assert.equal(h.match(new RegExp(POLICY, 'g')).length, 1, f)
    const head = h.split('</head>')[0]
    const csp = head.indexOf('http-equiv="Content-Security-Policy"')
    assert.match(head, /<head>\s*<meta charset="UTF-8" \/>\s*<meta http-equiv/)
    for (const tag of ['<script', '<link', '<style'])
      assert.ok(
        head.indexOf(tag) === -1 || head.indexOf(tag) > csp,
        `${f} ${tag}`,
      )
  }
})

test('the policy allows exactly the inline code the build ships', () => {
  const policy = policyOf(html[0][1])
  const allowed = (dir) =>
    policy
      .split('; ')
      .find((d) => d.startsWith(`${dir} `))
      .split(' ')
      .filter((t) => t.startsWith("'sha256-"))
      .sort()
  const scripts = new Set()
  const styles = new Set()
  for (const [, h] of html) {
    for (const [, attrs, body] of h.matchAll(
      /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g,
    ))
      if (!/\s(src|type)=/.test(attrs ?? '')) scripts.add(hash(body))
    for (const [, body] of h.matchAll(/<style>([\s\S]*?)<\/style>/g))
      styles.add(hash(body))
  }
  assert.deepEqual(allowed('script-src'), [...scripts].sort())
  assert.deepEqual(allowed('style-src'), [...styles].sort())
  assert.ok(!/unsafe-(inline|eval)/.test(policy), policy)
})

test('the source index.html does not carry the policy', () => {
  const src = readFileSync(join(root, 'index.html'), 'utf8')
  assert.ok(!src.includes('Content-Security-Policy'))
})

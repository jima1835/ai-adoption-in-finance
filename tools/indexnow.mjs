#!/usr/bin/env node
/**
 * Tell IndexNow engines (Bing, Yandex, Naver, Seznam, Yep) which pages changed.
 * Google does not take part; it reads sitemap.xml. Run it only after GitHub
 * Pages has published the push that carries docs/: the engines fetch the key
 * file from the live site to check the submission.
 *
 * The key is the one public/<32 hex>.txt file. It is public by design (the
 * protocol requires it at the site root), not a secret.
 *
 * Usage: node tools/indexnow.mjs            (submits every URL in docs/sitemap.xml)
 *        node tools/indexnow.mjs --dry-run  (prints the request, sends nothing)
 */
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const HOST = 'ai-adoption-in-finance.org'
const keyFile = readdirSync(`${ROOT}public`).find((f) =>
  /^[0-9a-f]{32}\.txt$/.test(f),
)
if (!keyFile) throw new Error('[indexnow] no public/<32 hex>.txt key file')
const key = readFileSync(`${ROOT}public/${keyFile}`, 'utf8').trim()
const urlList = [
  ...readFileSync(`${ROOT}docs/sitemap.xml`, 'utf8').matchAll(
    /<loc>([^<]+)<\/loc>/g,
  ),
].map((m) => m[1])

const body = {
  host: HOST,
  key,
  keyLocation: `https://${HOST}/${keyFile}`,
  urlList,
}
if (process.argv.includes('--dry-run')) {
  console.log(JSON.stringify(body, null, 2))
  process.exit(0)
}
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
})
// 200 = accepted, 202 = accepted with the key check pending; anything else is a problem.
console.log(
  `[indexnow] ${res.status} ${res.statusText} for ${urlList.length} URL(s)`,
)
if (res.status !== 200 && res.status !== 202) process.exit(1)

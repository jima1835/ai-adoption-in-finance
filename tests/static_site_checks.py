# ruff: noqa: E501  (long lines are embedded JavaScript and URL tables)
"""Static SEO, link and data-integrity checks for the built institution pages.

Reads docs/ (the build output) and data/institutions.json; with a base URL it also
requests every internal link from a server that serves docs/ the way GitHub Pages
does, without following redirects, and expects 200 (404 for the 404 test path).

Run (after `npm run build`; the server is optional):
    python3 tests/static_site_checks.py [http://127.0.0.1:4310] [--json out.json]

Standard library only. Exit code 1 on any failed check; prints a summary first.
"""

import html
import http.client
import json
import os
import re
import sys
import urllib.robotparser
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

ROOT = Path(os.environ.get("REPO_ROOT", Path(__file__).resolve().parents[1]))
DOCS = ROOT / "docs"
SITE = "https://ai-adoption-in-finance.org"
BASE = next((a.rstrip("/") for a in sys.argv[1:] if a.startswith("http")), None)
OUT = sys.argv[sys.argv.index("--json") + 1] if "--json" in sys.argv else None
W3C_DATE = re.compile(
    r"^\d{4}(-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$"
)
CONF = {"high": "high", "med": "medium", "low": "low"}

failures = []


def fail(check, where, detail):
    failures.append({"check": check, "where": where, "detail": detail})


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.meta, self.links, self.canon = None, {}, [], []
        self.h1, self.ld, self._in, self._buf = 0, [], None, ""
        self.html_lang = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.html_lang = a.get("lang")
        if tag == "title" or (tag == "script" and a.get("type") == "application/ld+json"):
            self._in, self._buf = tag, ""
        if tag == "h1":
            self.h1 += 1
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k:
                self.meta.setdefault(k, []).append(a.get("content", ""))
        if tag == "link" and a.get("rel") == "canonical":
            self.canon.append(a.get("href"))
        if tag == "a" and "href" in a:
            self.links.append(a["href"])

    def handle_data(self, d):
        if self._in:
            self._buf += d

    def handle_endtag(self, tag):
        if tag == self._in:
            if tag == "title":
                self.title = self._buf
            else:
                self.ld.append(self._buf)
            self._in = None


def parse(path):
    p = Page()
    p.feed(path.read_text(encoding="utf-8"))
    return p


def file_for(urlpath):
    f = DOCS / urlpath.lstrip("/")
    return f / "index.html" if urlpath.endswith("/") else f


def sitemap():
    raw = (DOCS / "sitemap.xml").read_bytes()
    root = ET.fromstring(raw)
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    if root.tag != ns + "urlset":
        fail("sitemap", "sitemap.xml", f"root element {root.tag}")
    if len(raw) > 50 * 1024 * 1024:
        fail("sitemap", "sitemap.xml", "over 50 MiB")
    locs = []
    for u in root:
        children = {c.tag.replace(ns, ""): (c.text or "") for c in u}
        if set(children) - {"loc", "lastmod", "changefreq", "priority"}:
            fail("sitemap", "sitemap.xml", f"unexpected child in {children}")
        loc, lastmod = children.get("loc", ""), children.get("lastmod")
        if not loc.startswith(SITE + "/") or len(loc) >= 2048:
            fail("sitemap", loc, "loc not an absolute https URL on the site")
        if lastmod is not None and not W3C_DATE.match(lastmod):
            fail("sitemap", loc, f"lastmod {lastmod!r} is not a W3C date")
        locs.append(loc)
    if len(locs) > 50000:
        fail("sitemap", "sitemap.xml", f"{len(locs)} URLs")
    for loc, n in Counter(locs).items():
        if n > 1:
            fail("sitemap", loc, f"listed {n} times")
    return locs


def robots_allows(locs):
    rp = urllib.robotparser.RobotFileParser()
    rp.parse((DOCS / "robots.txt").read_text().splitlines())
    for ua in ("Googlebot", "Bingbot", "*"):
        for loc in locs:
            if not rp.can_fetch(ua, loc):
                fail("robots", loc, f"disallowed for {ua}")


def http_status(path):
    u = urlparse(BASE)
    c = http.client.HTTPConnection(u.hostname, u.port, timeout=10)
    c.request("GET", path)
    r = c.getresponse()
    r.read()
    return r.status, r.getheader("Location")


def main():
    rows = json.loads((ROOT / "data/institutions.json").read_text())
    locs = sitemap()
    robots_allows(locs)
    paths = [urlparse(loc).path for loc in locs]
    pages = {p: parse(file_for(p)) for p in paths if file_for(p).exists()}
    for p in paths:
        if p not in pages:
            fail("sitemap", p, "no file in docs/ for this loc (would 404)")
    nf = parse(DOCS / "404.html")
    if "noindex" not in "".join(nf.meta.get("robots", [])):
        fail("404", "/404.html", "no robots noindex")
    if nf.canon:
        fail("404", "/404.html", "has a canonical")

    titles, descs = defaultdict(list), defaultdict(list)
    internal = defaultdict(set)
    for path, pg in pages.items():
        where = path
        titles[pg.title].append(path)
        d = pg.meta.get("description", [""])
        if len(d) != 1 or not d[0].strip():
            fail("meta-description", where, f"{len(d)} description tags")
        descs[d[0]].append(path)
        if pg.h1 != 1:
            fail("h1", where, f"{pg.h1} h1 elements")
        if pg.canon != [SITE + path]:
            fail("canonical", where, f"{pg.canon} != {SITE + path}")
        if any("noindex" in r for r in pg.meta.get("robots", [])):
            fail("robots-meta", where, "noindex on a content page")
        if pg.html_lang != "en":
            fail("html-lang", where, repr(pg.html_lang))
        for k in ("og:title", "og:description", "og:image", "og:url", "og:type"):
            v = pg.meta.get(k)
            if not v or not v[0]:
                fail("open-graph", where, f"missing {k}")
            elif k in ("og:image", "og:url") and not v[0].startswith("https://"):
                fail("open-graph", where, f"{k} not absolute: {v[0]}")
        if pg.meta.get("og:url", [""])[0] not in ("", SITE + path):
            fail("open-graph", where, "og:url differs from the canonical")
        if path != "/" and not pg.ld:
            fail("json-ld", where, "no JSON-LD")
        for block in pg.ld:
            try:
                ld = json.loads(block)
            except ValueError as e:
                fail("json-ld", where, f"does not parse: {e}")
                continue
            if path == "/":
                continue  # the Dataset block predates v1.4.0
            want = "CollectionPage" if path == "/institutions/" else "WebPage"
            if ld.get("@context") != "https://schema.org" or ld.get("@type") != want:
                fail("json-ld", where, f"@type {ld.get('@type')}")
            if ld.get("url") != SITE + path:
                fail("json-ld", where, f"url {ld.get('url')}")
            if want == "WebPage":
                about = ld.get("about", {})
                if about.get("@type") != "Organization" or not about.get("name"):
                    fail("json-ld", where, "about is not a named Organization")
                if "url" in about and not about["url"].startswith("http"):
                    fail("json-ld", where, f"about.url {about['url']}")
                if not W3C_DATE.match(ld.get("dateModified", "")):
                    fail("json-ld", where, f"dateModified {ld.get('dateModified')}")
        for href in pg.links:
            u = urlparse(href)
            if u.scheme in ("http", "https"):
                if not u.netloc or " " in href:
                    fail("external-link", where, href)
                if u.netloc == "ai-adoption-in-finance.org":
                    internal[u.path or "/"].add(path)
            elif u.scheme in ("mailto",):
                continue
            elif u.scheme:
                fail("external-link", where, f"unexpected scheme: {href}")
            elif not href.startswith("#"):
                internal[urljoin(path, u.path)].add(path)

    # Internal links: target file present; over HTTP, 200 with no redirect.
    for target, froms in sorted(internal.items()):
        if not file_for(target).exists():
            fail("internal-link", target, f"no file (from {sorted(froms)[:3]})")
        if BASE:
            st, loc = http_status(target)
            if st != 200:
                fail("internal-link", target, f"HTTP {st} -> {loc} (from {sorted(froms)[:3]})")
    if BASE:
        st, _ = http_status("/institutions/no-such-institution/")
        if st != 404:
            fail("404", "/institutions/no-such-institution/", f"HTTP {st}")

    for t, ps in titles.items():
        if len(ps) > 1:
            fail("title-unique", ps[0], f"{len(ps)} pages share {t!r}")
    for d, ps in descs.items():
        if len(ps) > 1:
            fail("description-unique", ps[0], f"{len(ps)} pages share it")

    # Data integrity at render, every row.
    integrity(rows, pages)

    tl = sorted(len(t or "") for t in titles)
    dl = sorted(len(d) for d in descs)
    summary = {
        "pages": len(pages),
        "sitemap_urls": len(locs),
        "internal_targets": len(internal),
        "title_len": {
            "min": tl[0],
            "median": tl[len(tl) // 2],
            "max": tl[-1],
            "over_60": sum(1 for x in tl if x > 60),
        },
        "description_len": {
            "min": dl[0],
            "median": dl[len(dl) // 2],
            "max": dl[-1],
            "over_160": sum(1 for x in dl if x > 160),
            "under_70": sum(1 for x in dl if x < 70),
        },
        "failures": len(failures),
    }
    print(json.dumps(summary, indent=1))
    for f in failures:
        print(f"FAIL {f['check']:18} {f['where']}: {f['detail']}")
    if OUT:
        Path(OUT).write_text(
            json.dumps({"summary": summary, "failures": failures}, indent=1, ensure_ascii=False)
        )
    sys.exit(1 if failures else 0)


def integrity(rows, pages):
    by_slug_file = {}
    for p in pages:
        if p.startswith("/institutions/") and p != "/institutions/":
            by_slug_file[p] = file_for(p).read_text(encoding="utf-8")
    names_to_path = {}
    for p, text in by_slug_file.items():
        m = re.search(r'"about": \{\s*"@type": "Organization",\s*"name": "((?:[^"\\]|\\.)*)"', text)
        if m:
            names_to_path[json.loads('"' + m.group(1) + '"')] = p
    for r in rows:
        p = names_to_path.get(r["name"])
        if not p:
            fail("integrity", r["name"], "no page whose JSON-LD names this row")
            continue
        t = by_slug_file[p]
        body = t.split("<body>", 1)[1]
        text = html.unescape(re.sub(r"<[^>]+>", "", body))
        conf = CONF.get(r["confidence"], r["confidence"])
        if f"at the {r['stage'].capitalize()} stage of four, with {conf} confidence" not in text:
            fail("integrity", p, f"stage/confidence sentence missing ({r['stage']}, {conf})")
        if f"last reviewed this classification on {r['as_of_reviewed']}" not in text:
            fail("integrity", p, f"review date {r['as_of_reviewed']} missing")
        # Every event renders once: as a timeline entry, or under Job postings.
        n = len(r.get("events", []))
        if body.count('<li class="tl-item"') + body.count('<li class="job-item"') != n:
            fail("integrity", p, f"event count {n} not rendered")
        for e in r.get("events", []):
            if f'href="{html.escape(e["source_url"], quote=True)}"' not in body:
                fail("integrity", p, f"event source missing: {e['source_url']}")
            d = html.escape(e["date"])
            if (
                f'<span class="tl-date">{d}</span>' not in body
                and f'<span class="job-date">{d}' not in body
            ):
                fail("integrity", p, f"event date missing: {e['date']}")
        for a in r.get("aliases", []):
            if a.strip() and a.strip() not in text and a.strip().lower() not in r["name"].lower():
                fail("integrity", p, f"alias missing: {a}")
        # The auto fields written by monitor.py must never render.
        if r.get("latest_signal") and r["latest_signal"][:80] in text:
            fail("auto-field", p, "latest_signal rendered")
        top = r.get("source_url")
        if (
            top
            and f'href="{html.escape(top, quote=True)}"' in body
            and top not in {e["source_url"] for e in r.get("events", [])}
        ):
            fail("auto-field", p, "top-level source_url rendered and is not an event source")
        ld = r.get("latest_date")
        if (
            ld
            and ld in text
            and ld != r["as_of_reviewed"]
            and ld not in {e["date"] for e in r.get("events", [])}
            and ld not in r.get("rationale", "")
        ):
            fail("auto-field", p, f"latest_date {ld} rendered")


if __name__ == "__main__":
    main()

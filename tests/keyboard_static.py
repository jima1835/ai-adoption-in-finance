# ruff: noqa: E501  (long lines are embedded JavaScript and URL tables)
"""Keyboard walk of the static pages: Tab from the top of each page in the sitemap
(and the 404 page) must reach every link in DOM order, each with a visible focus
indicator (a non-none outline of at least 1px, or a box-shadow), and must not reach
anything hidden. Also reports how many Tab stops precede the <h1> (skip-link need).

Run (after `npm run build`, with docs/ served the way GitHub Pages does):
    python3 tests/keyboard_static.py http://127.0.0.1:4310 [--scheme dark]

Needs Python Playwright with a Chrome/Chromium (CHROME=<path> for a system Chrome).
"""

import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("REPO_ROOT", Path(__file__).resolve().parents[1]))
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:4310"
SCHEME = sys.argv[sys.argv.index("--scheme") + 1] if "--scheme" in sys.argv else "light"

STATE = """() => {
  const e = document.activeElement
  if (!e || e === document.body) return null
  const cs = getComputedStyle(e)
  const visible = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1) || cs.boxShadow !== 'none'
  const all = [...document.querySelectorAll('a[href], button, summary, input, select, textarea, [tabindex]')]
  return {i: all.indexOf(e), href: e.getAttribute('href'), visible, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor,
          beforeH1: !!(document.querySelector('h1').compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING)}
}"""


def paths():
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    t = ET.parse(ROOT / "docs/sitemap.xml")
    return [
        urlparse(loc.text).path for loc in t.findall(".//s:loc", ns) if urlparse(loc.text).path != "/"
    ] + ["/institutions/not-a-page/"]


def main():
    bad, total, before = [], 0, set()
    with sync_playwright() as p:
        kw = {"args": ["--no-sandbox"]}
        if os.environ.get("CHROME"):
            kw["executable_path"] = os.environ["CHROME"]
        browser = p.chromium.launch(**kw)
        page = browser.new_page(color_scheme=SCHEME, viewport={"width": 1280, "height": 900})
        for path in paths():
            page.goto(BASE + path)
            want = page.evaluate("""() => [...document.querySelectorAll('a[href], button, summary, input, select, textarea, [tabindex]')]
                .map((e, i) => [i, e.offsetParent !== null && e.tabIndex >= 0]).filter(x => x[1]).map(x => x[0])""")
            got, stops_before_h1 = [], 0
            for _ in range(len(want) + 2):
                page.keyboard.press("Tab")
                s = page.evaluate(STATE)
                if s is None or (got and s["i"] == got[0]):
                    break
                got.append(s["i"])
                stops_before_h1 += s["beforeH1"]
                if not s["visible"]:
                    bad.append(f"{path}: no visible focus on {s['href']} ({s['outline']})")
            before.add(stops_before_h1)
            total += 1
            if got != want:
                bad.append(
                    f"{path}: tab order {got[:8]}... != DOM order {want[:8]}... ({len(got)} vs {len(want)})"
                )
        browser.close()
    for b in bad:
        print("FAIL", b)
    print(
        f"{total} pages walked ({SCHEME}); {len(bad)} failures; Tab stops before the h1: {sorted(before)}"
    )
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

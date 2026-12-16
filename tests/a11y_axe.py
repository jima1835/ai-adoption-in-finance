# ruff: noqa: E501  (long lines are embedded JavaScript and URL tables)
"""axe-core WCAG 2.1 A/AA sweep of every page in docs/sitemap.xml, the 404 page and
the dashboard (closed and with the drill-down dialog open), in light and dark colour
schemes, at a 1280px desktop and a 375px mobile viewport. Also checks, in the
rendered DOM, that every CJK character sits inside an element whose nearest lang
attribute is not English, and that no CJK appears in an accessible-name attribute
(aria-label/title/alt), which cannot carry a lang.

Run (after `npm run build` and serving docs/ the way GitHub Pages does):
    python3 tests/a11y_axe.py http://127.0.0.1:4310 [--out axe.json] [--quick] [--strict-punct]

Needs: Python Playwright (`pip install playwright`) with a Chrome/Chromium, and the
axe-core npm package (`npm i -D axe-core`), read from node_modules/axe-core/axe.min.js
(or AXE_JS=<path>). Set CHROME=<path> to use a system Chrome. Exit code 1 on any
violation or CJK ideograph/kana/hangul outside a non-English lang; full-width
punctuation outside one only warns unless --strict-punct.
"""

import json
import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("REPO_ROOT", Path(__file__).resolve().parents[1]))
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:4310"
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else None
QUICK = "--quick" in sys.argv  # desktop/light only
STRICT = "--strict-punct" in sys.argv  # also fail on full-width punctuation outside a lang
AXE_JS = Path(os.environ.get("AXE_JS", ROOT / "node_modules/axe-core/axe.min.js")).read_text()
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]

CJK_JS = r"""() => {
  const ideo = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]/
  const re = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿　-〿＀-￯]/
  const misses = []
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n
  while ((n = w.nextNode())) {
    if (!re.test(n.data)) continue
    const p = n.parentElement
    if (p.closest('script,style,template')) continue
    const l = p.closest('[lang]')
    const lang = l ? l.getAttribute('lang') : ''
    if (!lang || /^en/i.test(lang)) misses.push({kind: 'text', lang, ideo: ideo.test(n.data), text: n.data.trim().slice(0, 60)})
  }
  for (const el of document.querySelectorAll('[aria-label],[title],[alt]'))
    for (const a of ['aria-label', 'title', 'alt']) {
      const v = el.getAttribute(a)
      if (v && re.test(v)) misses.push({kind: 'attr:' + a, lang: '', ideo: ideo.test(v), text: v.slice(0, 60)})
    }
  return misses
}"""


def urls():
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    tree = ET.parse(ROOT / "docs/sitemap.xml")
    out = [urlparse(loc.text).path for loc in tree.findall(".//s:loc", ns)]
    return out + ["/institutions/calstr/"]  # a missing path: the 404 page


def open_dialog(page, name):
    """Open the dashboard's drill-down for `name`, in the computer or the mobile view."""
    # Wait for the data to load: the search box (computer view) or the mobile nav.
    page.wait_for_selector("#institution-search:visible, .mobile-dashboard-nav")
    if not page.locator("#institution-search").is_visible():
        page.get_by_role("button", name="Institutions", exact=True).click()
    page.fill("#institution-search", name)
    page.locator(".inst-card, .mobile-institution", has_text=name).first.click()
    page.wait_for_selector("[role=dialog]")


def run_axe(page):
    page.add_script_tag(content=AXE_JS)
    return page.evaluate(
        "(tags) => axe.run(document, {runOnly: {type: 'tag', values: tags}, resultTypes: ['violations']})"
        ".then(r => r.violations.map(v => ({id: v.id, impact: v.impact, help: v.help,"
        " nodes: v.nodes.map(n => ({target: n.target.join(' '), summary: n.failureSummary}))})))",
        TAGS,
    )


def main():
    results = []
    configs = [(s, w) for s in ("light", "dark") for w in (1280, 375)]
    if QUICK:
        configs = configs[:1]
    with sync_playwright() as p:
        kw = {"args": ["--no-sandbox"]}
        if os.environ.get("CHROME"):
            kw["executable_path"] = os.environ["CHROME"]
        browser = p.chromium.launch(**kw)
        for scheme, width in configs:
            ctx = browser.new_context(
                color_scheme=scheme,
                viewport={"width": width, "height": 900},
                is_mobile=width < 500,
                has_touch=width < 500,
            )
            page = ctx.new_page()
            for path in urls():
                page.goto(BASE + path, wait_until="load")
                if path == "/":
                    page.wait_for_selector(".site-header")
                v = run_axe(page)
                cjk = page.evaluate(CJK_JS)
                results.append(
                    {"path": path, "scheme": scheme, "width": width, "violations": v, "cjk": cjk}
                )
                if path == "/":  # the dashboard, then with the drill-down dialog open
                    page.goto(BASE + "/#/dashboard", wait_until="load")
                    page.wait_for_selector("#institution-search:visible, .mobile-dashboard-nav")
                    results.append(
                        {
                            "path": "/#/dashboard",
                            "scheme": scheme,
                            "width": width,
                            "violations": run_axe(page),
                            "cjk": page.evaluate(CJK_JS),
                        }
                    )
                    for name in ("CalSTRS", "High-Flyer"):
                        page.goto(BASE + "/#/dashboard", wait_until="load")
                        open_dialog(page, name)
                        v = run_axe(page)
                        cjk = page.evaluate(CJK_JS)
                        results.append(
                            {
                                "path": f"/ (dialog: {name})",
                                "scheme": scheme,
                                "width": width,
                                "violations": v,
                                "cjk": cjk,
                            }
                        )
                        page.keyboard.press("Escape")
            ctx.close()
        browser.close()
    for r in results:  # punctuation-only misses (，：」) warn unless --strict-punct
        r["cjk_punct"] = [c for c in r["cjk"] if not c["ideo"]]
        r["cjk"] = [c for c in r["cjk"] if c["ideo"] or STRICT]
    warn = sum(len(r["cjk_punct"]) for r in results) if not STRICT else 0
    # Known dashboard findings that predate v1.4.0 (tests/a11y_baseline.json) are
    # reported as KNOWN and do not fail the run; they never apply to static pages.
    base_file = ROOT / "tests/a11y_baseline.json"
    base = json.loads(base_file.read_text()) if base_file.exists() else {}
    known = 0
    for r in results:
        # "/" is the home page since v1.6.0; it mounts the dashboard's stage
        # strip and region map, so the same known findings apply to it.
        if r["path"] in ("/", "/#/dashboard") or r["path"].startswith("/ (dialog"):
            keep = [
                v for v in r["violations"] if v["id"] not in base.get("dashboard_axe_rules", [])
            ]
            keep_cjk = [c for c in r["cjk"] if c["text"] not in base.get("dashboard_cjk_text", [])]
            known += len(r["violations"]) - len(keep) + len(r["cjk"]) - len(keep_cjk)
            r["violations"], r["cjk"] = keep, keep_cjk
    bad = [r for r in results if r["violations"] or r["cjk"]]
    for r in bad:
        for v in r["violations"]:
            print(
                f"AXE {r['scheme']:5} {r['width']:4} {r['path']}: {v['id']} ({v['impact']}) x{len(v['nodes'])}"
                f" e.g. {v['nodes'][0]['target']}"
            )
        for c in r["cjk"][:3]:
            print(
                f"CJK {r['scheme']:5} {r['width']:4} {r['path']}: {c['kind']} lang={c['lang']!r} {c['text']!r}"
            )
    print(f"{known} KNOWN dashboard findings from tests/a11y_baseline.json (not failing)")
    print(
        f"{len(results)} page/config runs, {len(bad)} with findings;"
        f" {warn} full-width punctuation runs outside a lang (warning; --strict-punct to fail)"
    )
    if OUT:
        Path(OUT).write_text(json.dumps(results, indent=1, ensure_ascii=False))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

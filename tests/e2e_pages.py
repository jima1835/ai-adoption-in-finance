# ruff: noqa: E501  (long lines are embedded JavaScript and URL tables)
"""End-to-end checks of the v1.4.0 build in a real browser.

  1. every sitemap page loads with HTTP 200 and no console error, page error or
     failed sub-request; the 404 page answers 404;
  2. the dashboard (/#/dashboard) loads, a stage filter and the search narrow the
     list, the drill-down opens, keeps focus inside (Tab and Shift+Tab wrap), closes
     on Escape, returns focus to its opener and leaves the address on #/dashboard;
     the home page (/) has one h1 and its stage strip and region map open the
     dashboard filtered;
  3. the drill-down's "Page for this institution" link lands on the right page for
     a sample of names (CJK, &, apostrophe, parentheses, diacritics, the longest);
  4. the 404 page suggests the intended institution for realistic typos and shows
     nothing for junk;
  5. crafted paths and hashes run no script.

Run (after `npm run build`, with docs/ served the way GitHub Pages does):
    python3 tests/e2e_pages.py http://127.0.0.1:4310

Needs Python Playwright with a Chrome/Chromium (CHROME=<path> for a system Chrome).
Exit code 1 on any failure.
"""

import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get("REPO_ROOT", Path(__file__).resolve().parents[1]))
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:4310"
failures, passes = [], {}


def check(area, ok, detail=""):
    passes.setdefault(area, [0, 0])
    passes[area][1] += 1
    if ok:
        passes[area][0] += 1
    else:
        failures.append(f"{area}: {detail}")
        print("FAIL", area, detail)


SAMPLE = {  # row name -> expected path
    "High-Flyer (幻方量化)": "/institutions/high-flyer/",
    "M&G": "/institutions/m-and-g/",
    "Legal & General": "/institutions/legal-and-general/",
    "Ontario Teachers' Pension Plan": "/institutions/ontario-teachers-pension-plan/",
    "NBIM (Norges Bank Investment Management)": "/institutions/nbim-norges-bank-investment-management/",
    "CDPQ (Caisse de dépôt et placement du Québec)": "/institutions/cdpq-caisse-de-depot-et-placement-du-quebec/",
    "ATP (Arbejdsmarkedets Tillægspension)": "/institutions/atp-arbejdsmarkedets-tillaegspension/",
    "Elo (Työeläkeyhtiö Elo)": "/institutions/elo-tyoelakeyhtio-elo/",
    "MassPRIM (Massachusetts Pension Reserves Investment Management Board)": "/institutions/massprim-massachusetts-pension-reserves-investment-management-board/",
    "J.P. Morgan Asset Management": "/institutions/j-p-morgan-asset-management/",
    "CalSTRS": "/institutions/calstrs/",
    "Aberdeen Group (abrdn)": "/institutions/aberdeen-group-abrdn/",
}

TYPOS = {  # requested slug -> a row name that should be among the suggestions
    "calstr": "CalSTRS",
    "calper": "CalPERS",
    "blackrok": "BlackRock",
    "vangaurd": "Vanguard",
    "bridgewater": "Bridgewater Associates",
    "two-sigma-investments": "Two Sigma",
    "temasek-holdings": "Temasek",
    "ontario-teachers": "Ontario Teachers' Pension Plan",
    "norges-bank": "NBIM (Norges Bank Investment Management)",
    "nbim": "NBIM (Norges Bank Investment Management)",
    "massprim": "MassPRIM (Massachusetts Pension Reserves Investment Management Board)",
    "cdpq": "CDPQ (Caisse de dépôt et placement du Québec)",
    "adia": "ADIA (Abu Dhabi Investment Authority)",
    "jpmorgan-asset-management": "J.P. Morgan Asset Management",
    "legal-general": "Legal & General",
    "high-flyer-quant": "High-Flyer (幻方量化)",
    "hoopp": "HOOPP (Healthcare of Ontario Pension Plan)",
    "Calstrs": "CalSTRS",
    "gic-private-limited": "GIC",
}
JUNK = [
    "/institutions/zzzzqqq/",
    "/institutions/xkcd-9999/",
    "/institutions/12345/",
    "/nope",
    "/about/",
]

XSS_PATHS = [
    "/institutions/%3Cimg%20src%3Dx%20onerror%3D__xss()%3E/",
    "/institutions/<svg onload=__xss()>/",
    "/institutions/%22%3E%3Cscript%3E__xss()%3C%2Fscript%3E/",
    "/institutions/javascript:__xss()/",
    "/%3Cscript%3E__xss()%3C/script%3E",
    "/institutions/calstrs/#<img src=x onerror=__xss()>",
    "/#<img src=x onerror=__xss()>",
    "/#/methodology%22%3E%3Cimg%20src%3Dx%20onerror%3D__xss()%3E",
    "/#javascript:__xss()",
    "/?q=<script>__xss()</script>#/about",
]


def sitemap_paths():
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    t = ET.parse(ROOT / "docs/sitemap.xml")
    return [urlparse(loc.text).path for loc in t.findall(".//s:loc", ns)]


def failed(log, r):
    # Chrome fetches the favicon after the load event, so going straight on to the
    # next page cancels it (net::ERR_ABORTED). That is the walk, not the site; any
    # other failed request is logged with its reason.
    if r.url.endswith("/favicon.svg") and "ERR_ABORTED" in (r.failure or ""):
        return
    log.append(f"requestfailed: {r.url} ({r.failure})")


def watch(page):
    log = []
    page.on(
        "console",
        lambda m: log.append(f"console.{m.type}: {m.text}") if m.type == "error" else None,
    )
    page.on("pageerror", lambda e: log.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: failed(log, r))
    page.on(
        "response",
        lambda r: (
            log.append(f"HTTP {r.status}: {r.url}")
            if r.status >= 400 and r.request.resource_type != "document"
            else None
        ),
    )
    page.on("dialog", lambda d: (log.append(f"dialog: {d.message}"), d.dismiss()))
    return log


def open_dialog(page, name):
    # Wait for the data to load: the search box (computer view) or the mobile nav.
    page.wait_for_selector("#institution-search:visible, .mobile-dashboard-nav")
    if not page.locator("#institution-search").is_visible():
        page.get_by_role("button", name="Institutions", exact=True).click()
    page.fill("#institution-search", name)
    if page.locator(".row-open").count():
        page.locator(".row-open").filter(has_text=f"Open {name} detail").click()
    else:
        page.locator(".mobile-institution", has_text=name.split(" (")[0]).first.click()
    page.wait_for_selector("[role=dialog]")


def main():
    with sync_playwright() as p:
        kw = {"args": ["--no-sandbox"]}
        if os.environ.get("CHROME"):
            kw["executable_path"] = os.environ["CHROME"]
        browser = p.chromium.launch(**kw)
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        log = watch(page)

        # 1. Every page.
        for path in sitemap_paths():
            log.clear()
            r = page.goto(BASE + path, wait_until="load")
            if path == "/":
                page.wait_for_selector(".site-header")
            check("page loads 200", r.status == 200, f"{path} -> {r.status}")
            check("page clean console", not log, f"{path}: {log[:3]}")
        r = page.goto(BASE + "/institutions/does-not-exist/")
        check("404 status", r.status == 404, f"-> {r.status}")

        # 2. Dashboard filters and dialog.
        log.clear()
        page.goto(BASE + "/#/dashboard")
        page.wait_for_selector(".inst-card")
        rows = page.locator("tbody tr").count()
        check("dashboard rows", rows == 119, f"{rows} table rows")
        page.get_by_role("button", name=re.compile(r"^Low\b")).first.click()
        low = page.locator("tbody tr").count()
        check("confidence filter", low == 5, f"Low filter shows {low} rows, expected 5")
        page.get_by_role("button", name=re.compile(r"^All\b")).nth(2).click()
        page.fill("#institution-search", "CalSTRS")
        check(
            "search",
            page.locator("tbody tr").count() >= 1
            and page.locator("tbody tr", has_text="CalSTRS").count() == 1,
            "search for CalSTRS",
        )
        opener = page.locator(".row-open", has_text="Open CalSTRS detail")
        opener.focus()
        page.keyboard.press("Enter")
        page.wait_for_selector("[role=dialog]")
        focused = page.evaluate("document.activeElement.className")
        check("dialog focus in", focused == "modal-close", f"focus on {focused!r}")
        link = page.locator('[role=dialog] a[href="/institutions/calstrs/"]')
        check("dialog has page link", link.count() == 1, "no Page-for link")
        n = page.evaluate("""() => [...document.querySelectorAll('[role=dialog] a[href], [role=dialog] button')]
            .filter(e => e.offsetParent !== null).length""")
        inside = True
        reached_link = False
        for _ in range(n + 2):
            page.keyboard.press("Tab")
            st = page.evaluate("""() => ({inside: !!document.activeElement.closest('[role=dialog]'),
                href: document.activeElement.getAttribute('href')})""")
            inside &= st["inside"]
            reached_link |= st["href"] == "/institutions/calstrs/"
        check("focus trap (Tab)", inside, "focus left the dialog on Tab")
        check("page link reachable by Tab", reached_link, "Tab never reached the page link")
        page.locator(".modal-close").focus()
        page.keyboard.press("Shift+Tab")
        st = page.evaluate("!!document.activeElement.closest('[role=dialog]')")
        check("focus trap (Shift+Tab)", st, "Shift+Tab from first left the dialog")
        page.keyboard.press("Escape")
        check(
            "dialog closes", page.locator("[role=dialog]").count() == 0, "still open after Escape"
        )
        back = page.evaluate("document.activeElement.textContent")
        check("focus returns", "Open CalSTRS detail" in back, f"focus on {back!r}")
        check("dashboard console", not log, str(log[:3]))
        hash_ = page.evaluate("location.hash")
        check("close keeps the dashboard address", hash_ == "#/dashboard", hash_)

        # 2b. Home page: one h1; the stage strip and region map select in
        # place, and "Read the full record" carries the selection.
        log.clear()
        page.goto(BASE + "/")
        page.wait_for_selector(".home .stage-panel")
        h1s = page.locator("h1").all_inner_texts()
        check("home h1", h1s == ["AI adoption in finance, on the public record."], str(h1s))
        page.locator(".home .map-key", has_text="Europe").click()
        page.locator(".home .stage-panel[data-stage='scaling']").click()
        hash_ = page.evaluate("location.hash")
        count = page.locator(".hp-count b").inner_text()
        href = page.get_by_role("link", name="Read the full record").get_attribute("href")
        check("home selects in place", hash_ in ("", "#/"), hash_)
        check("home selection count", count == "9", f"Europe + Scaling: {count}")
        check("home full-record link", href == "#/dashboard?stage=scaling&region=Europe", href)
        page.get_by_role("link", name="Read the full record").click()
        page.wait_for_selector(".inst-card")
        hint = page.locator(".controls-hint").inner_text()
        check("home full-record lands", hint.startswith("9 of 119"), f"{hint!r}")
        check("home console", not log, str(log[:3]))

        # 3. The new link, for a sample of names.
        for name, want in SAMPLE.items():
            log.clear()
            page.goto(BASE + "/#/dashboard")
            open_dialog(page, name)
            link = page.locator("[role=dialog] a", has_text="Page for this institution")
            check(
                "link href",
                link.get_attribute("href") == want,
                f"{name}: {link.get_attribute('href')}",
            )
            # WCAG 2.5.3 Label in Name: the accessible name must contain the visible text.
            label = link.get_attribute("aria-label")
            check(
                "link label-in-name",
                label is None or "page for this institution" in label.lower(),
                f'{name}: visible "Page for this institution", accessible name {label!r}',
            )
            with page.expect_navigation():
                link.click()
            r_url = urlparse(page.url).path
            h1 = page.locator("h1").inner_text()
            check(
                "link lands",
                r_url == want and h1 == f"{name} AI adoption",
                f"{name}: {r_url} / {h1!r}",
            )
            check("link console", not log, f"{name}: {log[:3]}")

        # 3b. The same link from the mobile (375px) view.
        mctx = browser.new_context(
            viewport={"width": 375, "height": 800}, is_mobile=True, has_touch=True
        )
        mpage = mctx.new_page()
        mlog = watch(mpage)
        mpage.goto(BASE + "/#/dashboard")
        open_dialog(mpage, "CalSTRS")
        with mpage.expect_navigation():
            mpage.locator("[role=dialog] a", has_text="Page for this institution").tap()
        check(
            "mobile link lands",
            urlparse(mpage.url).path == "/institutions/calstrs/" and not mlog,
            f"{mpage.url} {mlog[:2]}",
        )
        mctx.close()

        # 4. 404 suggestions.
        for typo, want in TYPOS.items():
            r = page.goto(f"{BASE}/institutions/{typo}/")
            names = page.locator("#suggest li a").all_text_contents()
            check("404 typo suggests", r.status == 404 and want in names, f"{typo!r} -> {names}")
        for junk in JUNK:
            r = page.goto(BASE + junk)
            check(
                "404 junk silent",
                r.status == 404 and page.locator("#suggest").is_hidden(),
                f"{junk} -> {r.status}, {page.locator('#suggest li a').all_text_contents()}",
            )
        log.clear()
        page.goto(BASE + "/institutions/%E0%A4%A/")
        check(
            "404 malformed escape", not [line for line in log if line.startswith("pageerror")], f"{log[:2]}"
        )

        # 5. Crafted URLs.
        page.add_init_script("window.__xss = () => { window.__fired = (window.__fired || 0) + 1 }")
        for path in XSS_PATHS:
            log.clear()
            page.goto(BASE + path)
            page.wait_for_timeout(300)
            fired = page.evaluate("window.__fired || 0")
            hrefs = (
                page.locator("#suggest a").evaluate_all('as => as.map(a => a.getAttribute("href"))')
                if page.locator("#suggest").count()
                else []
            )
            ok_hrefs = all(re.fullmatch(r"/institutions/[a-z0-9-]+/", h) for h in hrefs)
            check(
                "no script from URL",
                fired == 0 and ok_hrefs and not any("dialog" in line for line in log),
                f"{path}: fired={fired} hrefs={hrefs}",
            )
        browser.close()

    for area, (ok, n) in passes.items():
        print(f"{ok:4}/{n:<4} {area}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()

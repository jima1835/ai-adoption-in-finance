#!/usr/bin/env bash
# Build, serve docs/ like GitHub Pages, and run the site checks. From the repo root:
#   bash tests/run_site_checks.sh            # static + node + e2e + keyboard + axe
#   LIGHTHOUSE=1 bash tests/run_site_checks.sh   # also Lighthouse (slow)
# Needs: Python Playwright + a Chrome (CHROME=<path> for a system one),
#        dev deps axe-core (and lighthouse for LIGHTHOUSE=1).
set -u
PORT=${PORT:-4310}; BASE=http://127.0.0.1:$PORT; rc=0
npm run build >/dev/null || exit 1
python3 -I tests/serve_pages.py docs "$PORT" & SERVER=$!; trap 'kill $SERVER' EXIT; sleep 1
python3 -I tests/static_site_checks.py "$BASE" || rc=1
node --test tests/site_404.test.mjs || rc=1
python3 tests/e2e_pages.py "$BASE" || rc=1
python3 tests/keyboard_static.py "$BASE" || rc=1
python3 tests/keyboard_static.py "$BASE" --scheme dark || rc=1
python3 tests/a11y_axe.py "$BASE" || rc=1
[ "${LIGHTHOUSE:-0}" = 1 ] && { LH=${LH:-node_modules/.bin/lighthouse} bash tests/lighthouse.sh "$BASE" lh-out || rc=1; }
exit $rc

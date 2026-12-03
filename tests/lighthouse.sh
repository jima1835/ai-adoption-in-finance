#!/usr/bin/env bash
# Lighthouse (performance, accessibility, best-practices, seo) on the dashboard, the
# institutions index, five varied row pages and the 404 page, mobile and desktop.
# Run (after `npm run build`, docs/ served the way GitHub Pages does):
#   LH=node_modules/.bin/lighthouse CHROME_PATH=/usr/bin/google-chrome bash tests/lighthouse.sh http://127.0.0.1:4310 out/
# Needs: lighthouse (`npm i -D lighthouse`, v12) and a Chrome. Prints a score table.
set -u
BASE=${1:-http://127.0.0.1:4310}; OUT=${2:-lh-out}; LH=${LH:-lighthouse}
mkdir -p "$OUT"
PAGES="/ /institutions/ /institutions/calstrs/ /institutions/high-flyer/ /institutions/ping-an-fund-management/ /institutions/cpp-investments/ /institutions/massprim-massachusetts-pension-reserves-investment-management-board/ /404.html /institutions/calstr/"
for preset in mobile desktop; do
  for p in $PAGES; do
    name=$(echo "$p" | tr '/' '_' | sed 's/^_//;s/_$//'); name=${name:-home}
    flag=""; [ "$preset" = desktop ] && flag="--preset=desktop"
    "$LH" "$BASE$p" $flag --quiet --output=json --output-path="$OUT/$preset-$name.json" \
      --only-categories=performance,accessibility,best-practices,seo \
      --chrome-flags="--headless=new --no-sandbox" >/dev/null 2>&1 || echo "lighthouse failed: $preset $p"
  done
done
python3 - "$OUT" <<'PY'
import glob, json, sys
for f in sorted(glob.glob(sys.argv[1] + '/*.json')):
    r = json.load(open(f))
    c = r.get('categories', {})
    s = ' '.join(f"{k[:4]}={round(v['score']*100) if v.get('score') is not None else '-'}" for k, v in c.items())
    err = r.get('runtimeError', {}).get('code', '')
    rb = r.get('audits', {}).get('render-blocking-resources', {}).get('details', {}).get('items', [])
    lcp = r.get('audits', {}).get('largest-contentful-paint', {}).get('displayValue', '-')
    print(f"{f.split('/')[-1]:75} {s} LCP={lcp} render-blocking={len(rb)} {err}")
PY

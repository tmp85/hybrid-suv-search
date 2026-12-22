# VPS deployment — Hybrid Search

The dashboard is ordinary static HTML, CSS and JavaScript. No application server or database is required to host this version. The complete interface, supporting modules, packaged photos and data fallback live in `dist/`. The source was recovered from Sites version 10 (commit `5b59a316dfcdf2e348d064cac6481da8eda8c6e1`); all 90 tests in that source checkout passed. The current GitHub inventory fallback is retained rather than replacing it with the older Sites snapshot.

## Deploy

Use the VPS's existing web server/proxy, TLS and access policy. Confirm the host and chosen domain before changing DNS. From an authorized VPS shell:

```sh
git clone https://github.com/tmp85/hybrid-suv-search.git /path/to/hybrid-suv-search
cd /path/to/hybrid-suv-search
test -f dist/index.html
test -f dist/app.js
test -f dist/styles.css
test -f dist/inventory.json
```

Point the selected virtual host's document root at the checkout's **`dist/` directory** or use an atomic static release of its contents. Never expose the checkout root, Git metadata, private context or administrative endpoints. A simple local check can use `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist` from the checkout; use the established production server for external traffic.

The JavaScript already fetches the canonical GitHub data URL every five minutes and validates it; the packaged snapshot is a fallback. Daily research writers do not need VPS access. A later improvement may cache the current validated data same-origin, but that is not required to migrate the existing board.

## Before cutover

- Repair the malformed Muse input and reenable/run GitHub inventory ingestion. A new independent report alone cannot update the combined inventory while the workflow is disabled.
- Verify the served HTML is the interactive dashboard, including comparison, filters, original links, photos, research history, data health and export/import.
- Verify the canonical inventory and its actual update time, then verify the next real publication reaches the VPS.
- Browser-local personal selections and notes are tied to the old site origin. Export from the old board and import/restore on the new board as needed.
- Retain the existing Sites page until the new address and access are verified.

Common Ground project context: `tmp85/common-ground/projects/hybrid-search/` (private, separate). Keep all public vehicle feeds in this repository. No VPS deployment or DNS change performed as part of this source recovery.

# Manual CDN Deploy & Optional Browser-Login Assets

Everything that can be automated is already downloaded, chunked, hashed, and staged **outside** the git repo (keeping Core at `40.7 MB`):
- `/Users/omkumar/Desktop/GameCRE/cdn-stage/nitro-assets-core` (`41 MB`, `75` files, `0` chunked, `_headers` + `manifest.json`)
- `/Users/omkumar/Desktop/GameCRE/cdn-stage/nitro-assets-hd` (`248 MB`, `22` files, `4` files auto-chunked at `16 MiB`, `_headers` + `manifest.json`, `0` files over `25 MiB`)

## 1. Deploy to FREE Cloudflare Pages Direct Upload (One Command)
Because the MCP session does not have `Pages Write` scope, run this in your Mac Terminal (no credit card, no R2, no tokens stored in git):

```bash
cd /Users/omkumar/Desktop/GameCRE/NitroHighwayRacerX && ./scripts/deploy_cdn.sh
```

What the script does:
1. Opens your browser for `npx wrangler login` (click **Allow**).
2. Creates free Pages projects `nitro-assets-core` and `nitro-assets-hd` (safe if they already exist).
3. Uploads both pre-staged folders with CORS locked to `https://omkumar-rajput.github.io` and immutable `1-year` caching.
4. Verifies `HTTP 200` + CORS headers on both `manifest.json` URLs.
5. Automatically runs `npx wrangler logout` when finished.

*(Note: After deploying, tell me the live URLs printed — e.g. `https://nitro-assets-hd.pages.dev` — and I'll wire the Downloads panel to stream and report them live!)*

## 2. Verified Cloudflare Pages Free Plan Limits
- Max file size: `25 MiB` per file (we chunk anything `> 16 MiB`)
- Max files per project: `20,000` (Direct Upload via Wrangler)
- Free builds/deploys: `500 / month`

## 3. Optional Assets Requiring Browser Login (No CLI Access)
- **Quixel Megascans via Fab (free tier)**: https://www.fab.com/sellers/Quixel
- **Sketchfab CC0/CC-BY higher-poly hero cars**: https://sketchfab.com/3d-models?features=downloadable&licenses=7c23a1ba438d4306920229c12afcb5f9

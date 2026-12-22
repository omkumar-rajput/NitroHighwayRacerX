# Manual Assets & Optional Free CDN Deploy Steps

This file honestly tracks items that require browser login or human OAuth and cannot be automated without credentials or paid accounts.

## 1. Optional Remote 4K/8K Asset Packs (Free Cloudflare Pages Direct Upload)
Core assets (`41.0 MB`, CC0 Poly Haven 2K asphalt/grass/rock PBR + Pure Sky HDRIs) ship directly inside the repo (`< 50 MB`).
If you later want to stream optional multi-GB **STD / HD / ULTRA** packs from Cloudflare Pages:

1. **Verified free-tier limits**: max `25 MiB` per file, `20,000` files per project, `500` deploys/month, unlimited bandwidth (no payment method needed).
2. **One-time OAuth login** (never paste tokens into git):
   ```bash
   npx wrangler login
   ```
3. **Stage and chunk assets (`> 16 MiB` auto-split with SHA-256 checksums + `_headers`)**:
   ```bash
   node scripts/upload_assets.mjs --tier=hd --src=../nitro-hd-source --out-stage=../cdn-stage
   ```
4. **Upload per-tier project**:
   ```bash
   npx wrangler pages deploy ../cdn-stage/nitro-assets-hd --project-name=nitro-assets-hd
   ```
5. **Log out cleanly**:
   ```bash
   npx wrangler logout
   ```

## 2. Optional Photoscanned Packs Requiring Browser Login (No CLI Access)
- **Quixel Megascans via Fab (free tier)**: alpine cliff walls, pine bark/needles, mossy forest ground, autumn broadleaf scatter — export 2K/4K GLB/WebP, check license terms, log in `ASSETS_CREDITS.md`, and stage via `scripts/upload_assets.mjs --tier=hd`.
  - Portal: https://www.fab.com/sellers/Quixel
- **Sketchfab CC0/CC-BY higher-poly hero cars** (optional replacement if you ever want higher interior/engine-bay detail; existing 5 licensed GLBs are retained untouched):
  - Portal: https://sketchfab.com/3d-models?features=downloadable&licenses=7c23a1ba438d4306920229c12afcb5f9

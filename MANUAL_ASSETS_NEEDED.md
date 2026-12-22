# CDN Deploy Status & Optional Browser-Login Assets

## 1. FREE Cloudflare Pages Direct Upload CDN — **LIVE ✅**
Deployed with zero API keys/tokens in repo (`npx wrangler login` OAuth + auto `logout`):
- **Core Pack (`40.7 MB`, `75` files)**: https://nitro-assets-core.pages.dev/manifest.json
  - Verified `HTTP/2 200`, `access-control-allow-origin: https://omkumar-rajput.github.io`, `cache-control: public, max-age=31536000, immutable`, `etag`, `content-length`.
- **HD 4K Pack (`247.9 MB`, `22` files, `4` auto-chunked at `16 MiB`)**: https://nitro-assets-hd.pages.dev/manifest.json
  - Verified `HTTP/2 200`, `access-control-allow-origin: https://omkumar-rajput.github.io`, `cache-control: public, max-age=31536000, immutable`, SHA-256 checksums per chunk & file.

To re-deploy updated packs anytime:
```bash
cd /Users/omkumar/Desktop/GameCRE/NitroHighwayRacerX && ./scripts/deploy_cdn.sh
```

## 2. Optional Future Packs Requiring Browser Login (No CLI Access)
- **Quixel Megascans via Fab (free tier)**: https://www.fab.com/sellers/Quixel
- **Sketchfab CC0/CC-BY higher-poly hero cars**: https://sketchfab.com/3d-models?features=downloadable&licenses=7c23a1ba438d4306920229c12afcb5f9

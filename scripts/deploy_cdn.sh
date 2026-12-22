#!/usr/bin/env bash
# Deploy pre-staged Nitro Highway Racer X asset packs to FREE Cloudflare Pages Direct Upload.
# Zero API keys/tokens stored in repo — uses browser OAuth via `npx wrangler login`.
# Logs out automatically at the end via trap.
set -euo pipefail

export PATH="/opt/homebrew/bin:$PATH"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
STAGE_ROOT="${1:-$REPO_ROOT/../cdn-stage}"

echo "==> Step 1: Authenticating with Cloudflare (browser window will open)..."
npx --yes wrangler login
trap 'echo "==> Logging out of Wrangler..."; npx --yes wrangler logout || true' EXIT

deploy_tier() {
  local tier="$1"
  local project="nitro-assets-${tier}"
  local dir="$STAGE_ROOT/$project"
  if [ ! -d "$dir" ]; then
    echo "SKIP $project ($dir not found)"
    return
  fi
  echo "==> Creating Pages project '$project' (safe if it already exists)..."
  npx --yes wrangler pages project create "$project" --production-branch=main || true
  echo "==> Deploying $dir -> https://${project}.pages.dev ..."
  npx --yes wrangler pages deploy "$dir" --project-name="$project" --branch=main
  echo "==> Verifying CORS & HTTP 200 on https://${project}.pages.dev/ ..."
  curl -sI "https://${project}.pages.dev/manifest.json" | grep -iE "HTTP/|access-control-allow-origin|cache-control" || true
}

deploy_tier core
deploy_tier hd

echo "==> Done! Copy the live *.pages.dev URLs above if needed."

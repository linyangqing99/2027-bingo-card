set -eu
: "${SITE_URL:?Set SITE_URL, for example https://2027-bingo-card.pages.dev}"
export WRANGLER_HIDE_BANNER=true WRANGLER_SEND_METRICS=false
# A separate folder keeps Wrangler from reading the Workers config in this project.
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
pnpm typecheck
pnpm build
cp -R dist migrations "$stage"
cp scripts/pages.jsonc "$stage/wrangler.jsonc"
esbuild worker/index.ts --bundle --minify --format=esm --target=es2022 \
  "--define:__SITE_URL__=\"$SITE_URL\"" --outfile="$stage/dist/_worker.js"
# Put the local preview back on its own address.
env -u SITE_URL pnpm build
cd "$stage"
if [ "${1:-}" = local ]; then
  wrangler d1 migrations apply DB --local
  wrangler pages dev --port 4874 --ip 127.0.0.1 --inspector-port 0 --show-interactive-dev-session=false
else
  wrangler d1 migrations apply DB --remote
  wrangler pages deploy --project-name 2027-bingo-card --branch main --commit-dirty=true
fi

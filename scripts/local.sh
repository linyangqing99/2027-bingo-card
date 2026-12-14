set -eu
export XDG_CONFIG_HOME="$PWD/.cache/config" XDG_CACHE_HOME="$PWD/.cache" XDG_STATE_HOME="$PWD/.cache/state"
export WRANGLER_REGISTRY_PATH="$PWD/.cache/registry" WRANGLER_HIDE_BANNER=true
export WRANGLER_LOG_PATH="$PWD/.cache/logs" WRANGLER_SEND_METRICS=false
mkdir -p "$WRANGLER_LOG_PATH"
pnpm build
if [ "$1" = dev ]; then
  export HOME="$PWD/.cache/home"
  wrangler d1 migrations apply DB --local
  exec wrangler dev --local --ip 127.0.0.1 --port 4871 --inspector-port 0 --show-interactive-dev-session=false
fi
pnpm typecheck
pnpm seo:check
wrangler d1 migrations apply DB --remote
exec wrangler deploy

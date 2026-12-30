#!/bin/sh
# Installs the built package as the Pi would, outside the repo, and makes a GIF from a fixture with
# it. Run after `npm run replay-gif:package`, on linux-arm64 with the Node version in .nvmrc.
set -eu
repo=$(cd "$(dirname "$0")/../.." && pwd)
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
(cd "$repo/replay-gif-dist" && sha256sum -c replay-gif-linux-arm64.tar.gz.sha256)
tar -xzf "$repo/replay-gif-dist/replay-gif-linux-arm64.tar.gz" -C "$dir"
[ "$(node --version)" = "v$(cat "$dir/NODE_VERSION")" ]
node "$dir/replay-gif.mjs" "$repo/public/mock/results/replay/900000002.json" "$dir/out.gif"
[ "$(head -c 6 "$dir/out.gif")" = GIF89a ]
echo "replay GIF: $(wc -c <"$dir/out.gif") bytes"

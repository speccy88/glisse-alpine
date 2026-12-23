#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/.openai"
printf '%s\n' '{"project_id":"glisse-alpine-local","d1":"DB","r2":null}' > "$stage/.openai/hosting.json"
zip -q -r "$stage/compositions.zip" compositions LICENSE
mv "$stage/compositions.zip" public/compositions.zip
zip -q -r "$stage/glisse-alpine-source.zip" LICENSE README.md package.json package-lock.json .npmrc .gitignore app cloudflare-env.d.ts db drizzle drizzle.config.ts lib next.config.ts postcss.config.mjs scripts tsconfig.json vendor vite.config.ts worker game/index.html game/static.d.ts game/src game/test game/package.json game/package-lock.json public/*.css public/*.webp public/*.woff2 public/course public/views public/music public/licenses public/compositions.zip public/icons public/favicon.ico public/apple-touch-icon.png public/manifest.webmanifest compositions
(cd "$stage" && zip -q glisse-alpine-source.zip .openai/hosting.json)
mv "$stage/glisse-alpine-source.zip" "$root/public/"

#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "🔨 Building all mini-apps (apps/app-*)..."
BUILT_COUNT=0
FAILED_APPS=()

for app_dir in apps/app-*; do
  [ -d "$app_dir" ] || continue
  app_name="$(basename "$app_dir")"

  if [ -f "$app_dir/package.json" ] && grep -q '"build"' "$app_dir/package.json"; then
    echo "  -> Building $app_name..."
    if (cd "$app_dir" && npm run build >/tmp/build-"$app_name".log 2>&1); then
      BUILT_COUNT=$((BUILT_COUNT + 1))
    else
      echo "  ⚠️ Build script failed for $app_name, trying npx vite build..."
      if (cd "$app_dir" && npx vite build >/tmp/build-"$app_name".log 2>&1); then
        BUILT_COUNT=$((BUILT_COUNT + 1))
      else
        echo "  ❌ Failed to build $app_name (see /tmp/build-$app_name.log)"
        FAILED_APPS+=("$app_name")
      fi
    fi
  fi
done

echo "✅ Built $BUILT_COUNT mini-apps."

if [ "${#FAILED_APPS[@]}" -gt 0 ]; then
  echo "❌ Failed apps: ${FAILED_APPS[*]}"
  exit 1
fi

echo "🔍 Auditing built dist/index.html files for legacy adsbygoogle.js..."
if grep -rn "adsbygoogle" apps/app-*/dist/index.html 2>/dev/null; then
  echo "❌ Found residual adsbygoogle script in mini-app dist/index.html!"
  exit 1
fi

echo "✅ Zero adsbygoogle references across all apps/app-*/dist/index.html."

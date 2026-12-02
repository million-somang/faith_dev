#!/bin/bash
set -e

echo "🔄 1. 최신 코드 불러오는 중 (git fetch & reset)..."
git fetch origin
git reset --hard origin/main

echo "📦 2. 33개 미니앱 재빌드 중 (구버전 adsbygoogle.js 완전 제거)..."
if [ ! -d "node_modules" ]; then
  npm install --legacy-peer-deps
fi
bash scripts/build-miniapps.sh

echo "🏗️ 3. Next.js 포털 프로덕션 빌드 중..."
npm run build --workspace=@faithportal/next-portal

echo "🚀 4. faith-api 단독 재시작 및 3종 핵심 API 검증 중 (rule.md #11/#12)..."
mkdir -p logs
pm2 restart faith-api || pm2 start ecosystem.production.config.cjs --only faith-api

API_READY=0
for i in $(seq 1 10); do
  if curl -fsS http://127.0.0.1:4200/health >/dev/null 2>&1; then
    API_READY=1
    echo "  -> faith-api /health 200 OK (${i}s)"
    break
  fi
  sleep 1
done

if [ "$API_READY" -ne 1 ]; then
  echo "❌ faith-api did not bind port 4200 within 10s!"
  exit 1
fi

curl -fsS http://127.0.0.1:4200/api/mini-apps | grep -q '"success":true'
echo "  -> /api/mini-apps verified"
curl -fsS "http://127.0.0.1:4200/api/news?limit=1" | grep -q '"success":true'
echo "  -> /api/news?limit=1 verified"

echo "🚀 5. faith-portal 재시작 중..."
pm2 restart faith-portal || pm2 start ecosystem.production.config.cjs --only faith-portal
pm2 save

echo "✅ 6. 배포 완료! PM2 서비스 및 디스크 상태:"
pm2 list
df -h /

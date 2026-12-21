param(
    [string]$SshHost = 'faithlinkportal',
    [string]$RemoteRealDir = '/mnt/veranexadd/faith_dev',
    [string]$VolumeName = 'faithportal-next-builder',
    [string]$NodeImage = 'node:20-slim',
    [switch]$Push,
    [switch]$BuildOnly,
    [switch]$ForceNpmInstall,
    [switch]$AllowUnpushed
)

$ErrorActionPreference = 'Stop'
$totalSw = [System.Diagnostics.Stopwatch]::StartNew()
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Fail([string]$Message) {
    Write-Error $Message
    exit 1
}

function Invoke-Step([string]$Label, [scriptblock]$Action) {
    Write-Host "`n==> $Label" -ForegroundColor Cyan
    & $Action
}

function Get-DepsHash([string[]]$Paths, [bool]$Force) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $sb = New-Object System.Text.StringBuilder
        foreach ($rel in $Paths) {
            if (Test-Path $rel) {
                $bytes = [System.IO.File]::ReadAllBytes((Resolve-Path $rel).Path)
                $part = [System.BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
                [void]$sb.AppendLine("${rel}:${part}")
            }
        }
        if ($Force) {
            [void]$sb.AppendLine("force:" + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
        }
        $allBytes = [System.Text.Encoding]::UTF8.GetBytes($sb.ToString())
        return [System.BitConverter]::ToString($sha.ComputeHash($allBytes)).Replace('-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

# 1. Verify git sync with origin/main (unless -BuildOnly)
if (-not $BuildOnly) {
    Invoke-Step 'Checking git sync with origin/main' {
        git fetch origin --quiet
        if ($LASTEXITCODE -ne 0) { Fail 'git fetch origin failed.' }

        $head = (git rev-parse HEAD).Trim()
        $remote = (git rev-parse origin/main).Trim()
        if ($head -ne $remote) {
            if ($Push) {
                Write-Host "HEAD ($head) != origin/main ($remote); pushing main..."
                git push origin main
                if ($LASTEXITCODE -ne 0) { Fail 'git push origin main failed.' }
            } elseif (-not $AllowUnpushed) {
                Fail "Local HEAD ($head) differs from origin/main ($remote). Pass -Push to push first, or -AllowUnpushed to override."
            } else {
                Write-Warning "Proceeding with unpushed HEAD ($head != $remote)."
            }
        } else {
            Write-Host "In sync at $($head.Substring(0, 8))"
        }
    }
}

# 2. Ensure Docker Linux engine is running
Invoke-Step 'Checking Docker Linux engine' {
    $null = cmd /c "docker info >nul 2>nul"
    if ($LASTEXITCODE -ne 0) {
        $dockerExe = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
        if (-not (Test-Path $dockerExe)) {
            Fail "Docker daemon is not running and Docker Desktop was not found at $dockerExe"
        }
        Write-Host 'Starting Docker Desktop...'
        Start-Process -FilePath $dockerExe | Out-Null
        $ready = $false
        for ($i = 1; $i -le 45; $i++) {
            Start-Sleep -Seconds 2
            $null = cmd /c "docker info >nul 2>nul"
            if ($LASTEXITCODE -eq 0) {
                $ready = $true
                Write-Host "Docker engine ready after $($i * 2)s."
                break
            }
        }
        if (-not $ready) {
            Fail 'Docker Desktop did not become ready within 90 seconds.'
        }
    } else {
        Write-Host 'Docker engine is already running.'
    }
}

$tempDir = Join-Path $env:TEMP ('faithportal-deploy-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

try {
    # 3. Package minimal source bundle for next-portal build
    $srcItems = @(
        'package.json',
        'package-lock.json',
        'tsconfig.json',
        'apps/next-portal',
        'packages/alarm-core',
        'packages/core-utils',
        'packages/ui-components',
        'packages/mini-app-sdk'
    ) | Where-Object { Test-Path $_ }

    $depFiles = @(
        'package.json',
        'package-lock.json',
        'apps/next-portal/package.json',
        'packages/alarm-core/package.json',
        'packages/core-utils/package.json',
        'packages/ui-components/package.json',
        'packages/mini-app-sdk/package.json'
    )

    Invoke-Step 'Packaging minimal source tarball' {
        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        $depsHash = Get-DepsHash -Paths $depFiles -Force ([bool]$ForceNpmInstall)
        [System.IO.File]::WriteAllText((Join-Path $tempDir 'deps.hash'), $depsHash, $utf8NoBom)

        $srcTar = Join-Path $tempDir 'src.tar'
        $tarArgs = @('-cf', $srcTar, '--exclude=.next', '--exclude=node_modules', '--exclude=.turbo', '--exclude=dist') + $srcItems
        & tar.exe @tarArgs
        if ($LASTEXITCODE -ne 0) { Fail 'tar.exe failed while packaging source bundle.' }

        $srcMb = [math]::Round((Get-Item $srcTar).Length / 1MB, 2)
        Write-Host "Source bundle: ${srcMb} MB (deps hash: $($depsHash.Substring(0, 12)))"
    }

    # 4. Build inside persistent Linux ext4 volume
    $buildSw = [System.Diagnostics.Stopwatch]::StartNew()
    Invoke-Step "Building next-portal in Docker ($NodeImage, volume: $VolumeName)" {
        $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
        $buildSh = @'
set -euo pipefail
ROOT="__REMOTE_REAL_DIR__"
mkdir -p "$ROOT"

# Remove stale source trees while preserving node_modules, .deps-hash, and apps/next-portal/.next cache
rm -rf "$ROOT/apps/next-portal/src" "$ROOT/apps/next-portal/public" "$ROOT/packages"
tar --warning=no-unknown-keyword -xf /transfer/src.tar -C "$ROOT"

NEW_HASH=$(cat /transfer/deps.hash)
OLD_HASH=$(cat "$ROOT/.deps-hash" 2>/dev/null || true)
if [ "$NEW_HASH" != "$OLD_HASH" ] || [ ! -x "$ROOT/node_modules/.bin/next" ]; then
  echo "[docker] Installing Linux workspace dependencies for next-portal..."
  cd "$ROOT"
  npm install \
    --workspace=@faithportal/next-portal \
    --workspace=@faithportal/ui \
    --workspace=@faithportal/core-utils \
    --workspace=@faithportal/alarm-core \
    --ignore-scripts --legacy-peer-deps --no-audit --no-fund
  printf '%s' "$NEW_HASH" > "$ROOT/.deps-hash"
else
  echo "[docker] Dependencies unchanged - skipping npm install (cache hit)."
fi

echo "[docker] Running Next.js production build (--no-lint) with warm cache..."
cd "$ROOT/apps/next-portal"
NEXT_TELEMETRY_DISABLED=1 ../../node_modules/.bin/next build --no-lint

echo "[docker] Packing runtime .next artifact (excluding cache/trace/types/nft)..."
tar -czf /transfer/next-build.tar.gz \
  --exclude='./cache' \
  --exclude='./trace' \
  --exclude='./types' \
  --exclude='*.nft.json' \
  -C "$ROOT/apps/next-portal/.next" .
ls -lh /transfer/next-build.tar.gz
'@
        $buildShNormalized = $buildSh.Replace('__REMOTE_REAL_DIR__', $RemoteRealDir).Replace("`r`n", "`n")
        [System.IO.File]::WriteAllText((Join-Path $tempDir 'build.sh'), $buildShNormalized, $utf8NoBom)

        docker run --rm `
            -v "${VolumeName}:${RemoteRealDir}" `
            -v "${tempDir}:/transfer" `
            -w "${RemoteRealDir}" `
            $NodeImage bash /transfer/build.sh
        if ($LASTEXITCODE -ne 0) { Fail 'Docker Next.js build failed.' }
    }
    $buildSw.Stop()

    $artifactPath = Join-Path $tempDir 'next-build.tar.gz'
    if (-not (Test-Path $artifactPath)) { Fail 'next-build.tar.gz was not created.' }
    $artifactMb = [math]::Round((Get-Item $artifactPath).Length / 1MB, 2)
    Write-Host ("Docker build completed in {0:N1}s (artifact: {1} MB)" -f $buildSw.Elapsed.TotalSeconds, $artifactMb) -ForegroundColor Green

    if ($BuildOnly) {
        Write-Host ("`nBuildOnly completed in {0:N1}s total." -f $totalSw.Elapsed.TotalSeconds) -ForegroundColor Green
        exit 0
    }

    # 5. Upload artifact and atomically swap on production server (faith-api untouched)
    $deploySw = [System.Diagnostics.Stopwatch]::StartNew()
    Invoke-Step "Uploading artifact (${artifactMb} MB) to ${SshHost}" {
        scp -o BatchMode=yes $artifactPath "${SshHost}:/tmp/next-build.tar.gz"
        if ($LASTEXITCODE -ne 0) { Fail 'scp upload failed.' }
    }

    Invoke-Step "Atomically swapping .next and restarting faith-portal on ${SshHost}" {
        $remoteScript = @'
set -euo pipefail
NEXT_DIR="__REMOTE_REAL_DIR__/apps/next-portal"
API_PID_BEFORE=$(pm2 pid faith-api | tr -d '[:space:]')
echo "API_PID_BEFORE=$API_PID_BEFORE"

cd /root/faith_dev
git fetch origin
git reset --hard origin/main
git log -n 1 --oneline

rm -rf "$NEXT_DIR/.next-staging" "$NEXT_DIR/.next-old"
mkdir -p "$NEXT_DIR/.next-staging"
tar -xzf /tmp/next-build.tar.gz -C "$NEXT_DIR/.next-staging"
rm -f /tmp/next-build.tar.gz
test -s "$NEXT_DIR/.next-staging/BUILD_ID"
echo "NEW_BUILD_ID=$(cat "$NEXT_DIR/.next-staging/BUILD_ID")"

if [ -d "$NEXT_DIR/.next" ]; then
  mv "$NEXT_DIR/.next" "$NEXT_DIR/.next-old"
fi
mv "$NEXT_DIR/.next-staging" "$NEXT_DIR/.next"

pm2 restart faith-portal
pm2 save

LOCAL_OK=0
for i in $(seq 1 20); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/mypage || true)
  if [ "$CODE" = "200" ]; then
    LOCAL_OK=1
    echo "LOCAL_MYPAGE_HTTP=$CODE (after ${i}s)"
    break
  fi
  sleep 1
done

if [ "$LOCAL_OK" -ne 1 ]; then
  echo "ERROR: faith-portal failed local healthcheck; rolling back .next!" >&2
  if [ -d "$NEXT_DIR/.next-old" ]; then
    rm -rf "$NEXT_DIR/.next"
    mv "$NEXT_DIR/.next-old" "$NEXT_DIR/.next"
    pm2 restart faith-portal
  fi
  exit 1
fi

rm -rf "$NEXT_DIR/.next-old"

API_PID_AFTER=$(pm2 pid faith-api | tr -d '[:space:]')
echo "API_PID_AFTER=$API_PID_AFTER"
if [ "$API_PID_BEFORE" != "$API_PID_AFTER" ]; then
  echo "ERROR: faith-api PID changed!" >&2
  exit 1
fi

curl -fsS http://127.0.0.1:4200/health
echo ""

for route in "/" "/mypage" "/apps" "/lifestyle"; do
  RCODE=$(curl -s -o /dev/null -w '%{http_code}' "https://veranex.app${route}")
  echo "PUBLIC ${route} => HTTP ${RCODE}"
  if [ "$RCODE" != "200" ]; then
    echo "ERROR: Public route ${route} returned ${RCODE}" >&2
    exit 1
  fi
done

HOME_HTML=$(curl -fsS https://veranex.app/)
CHUNK_PATH=$(printf '%s' "$HOME_HTML" | grep -oE '/_next/static/chunks/[A-Za-z0-9_./-]+\.js' | sed -n '1p')
if [ -z "$CHUNK_PATH" ]; then
  echo "ERROR: Could not find static JS chunk URL in home HTML" >&2
  exit 1
fi
CHUNK_CODE=$(curl -s -o /dev/null -w '%{http_code}' "https://veranex.app${CHUNK_PATH}")
echo "STATIC_CHUNK ${CHUNK_PATH} => HTTP ${CHUNK_CODE}"
if [ "$CHUNK_CODE" != "200" ]; then
  echo "ERROR: Static chunk returned ${CHUNK_CODE}" >&2
  exit 1
fi

pm2 status
df -h / /mnt/veranexadd
'@
        $remoteScriptNormalized = $remoteScript.Replace('__REMOTE_REAL_DIR__', $RemoteRealDir)
        $remoteScriptNormalized | ssh -o BatchMode=yes -T $SshHost "tr -d '\r' | bash -s"
        if ($LASTEXITCODE -ne 0) { Fail 'Remote atomic swap/verification failed.' }
    }
    $deploySw.Stop()

    Write-Host ("`nDONE! Build: {0:N1}s | Upload+Swap+Verify: {1:N1}s | Total: {2:N1}s | Artifact: {3} MB" -f `
        $buildSw.Elapsed.TotalSeconds, $deploySw.Elapsed.TotalSeconds, $totalSw.Elapsed.TotalSeconds, $artifactMb) -ForegroundColor Green
} finally {
    if (Test-Path $tempDir) {
        Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

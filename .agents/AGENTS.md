# Antigravity Rules

## 1. Strictly Prohibited Repetitive Output Patterns
- NEVER generate repeating lists of execution statuses, command feedback, or wait times such as ( push ) 실행: 10초., ( netstat ) 실행: 5초. in any response.
- Do not output simulated CLI progress blocks inside your thoughts or response text.

## 2. Mandatory `rule.md` Review During Planning (`/plan`) & Page Layout Width Standard
- Whenever creating, reviewing, or executing a plan (`/plan` slash command or `writing-plans` skill), you MUST FIRST read and verify `d:\project\faithportal\rule.md` and ensure every requirement in `rule.md` is strictly satisfied in the plan.
- Every page in `apps/next-portal` MUST use the exact same root container width and horizontal padding as the header (`PortalNavbar.tsx`): `max-w-6xl mx-auto px-3 sm:px-4 w-full`. Never use `max-w-4xl`, `max-w-5xl`, or mismatched horizontal padding (`sm:px-6`, `lg:px-8`) on page root containers.

## 3. Zero-Tolerance for Mock/Dummy Data (가짜/목업 데이터 생성 절대 금지)
- NEVER generate fake, mock, dummy, or seed data (`MOCK_*`, fake leaderboards, hardcoded dummy lists) in any frontend components, sub-apps, or backend API responses.
- All dynamic data MUST be backed by real database records or authentic API integrations.
- When no data exists (initial state or empty query), you MUST render a clean, honest, and polished Empty State UI (e.g., "아직 등록된 기록이 없습니다.") or skeleton loading, NEVER fake entries.

## 4. Protected Google Drive Background Audio Streaming Engine (절대 수정 금지 🔒)
- NEVER modify, refactor, or remove the MP4 audio-only streaming engine in `apps/api-server/src/controllers/drive-stream.controller.ts` (`neutralizeMp4VideoBoxesInBuffer`, `createAudioOnlyMp4Stream`, and the `mode === 'audio'` `audio/mp4` + HTTP 206 Range streaming handler in `DriveStreamController.streamVideo`).
- NEVER unmount or replace the global `<audio>` element in `apps/next-portal/src/context/DrivePlayerContext.tsx` during mobile screen lock (`visibilitychange`), and NEVER apply `display: none` (`className="hidden"`) to it.

## 5. Strict Prompt Scope Lock & Zero Unsolicited Code Changes (요청 프롬프트 외 타 코드·파일·프로세스 절대 수정 금지 🔒)
- **ONLY Touch Explicitly Requested Code**: You MUST NEVER modify, refactor, reformat, rename, or "clean up" any file, component, function, style, or import outside the exact scope explicitly requested in the user's prompt.
- **File Whitelist Enforcement**: Only edit files explicitly approved by the user for the current task. If achieving the user's goal requires touching any shared utility, backend service, database logic, or unmentioned component, you MUST STOP and ask for explicit user permission (`"[파일명]의 [특정 부분]을 수정해야 하는데 진행할까요?"`) BEFORE making the edit.
- **Minimal Surgical Patch & Pre-Commit Diff Check**: Edit only the minimum necessary lines. Before running `git add` / `git commit` or deploying, ALWAYS verify `git status` / `git diff --stat` to ensure zero unrequested files are touched.
- **Process & Service Isolation on Deploy**:
  - When only frontend (`apps/next-portal` or mini-apps) code is modified, NEVER restart `faith-api` (backend API server), preventing any momentary API/news interruption.
  - When backend (`apps/api-server`) changes are explicitly approved and require restarting `faith-api`, ALWAYS restart `faith-api` first and verify `http://127.0.0.1:4200/health` is responding BEFORE restarting `faith-portal`.

## 6. Zero Startup Blocking & Mandatory Post-Restart Multi-Endpoint Verification (기동 블로킹 금지 및 재시작 핵심 API 3종 검증 의무 🔒)
- **No Top-Level Startup Blocking**: NEVER place synchronous full-table database scans (`UPDATE`/`SELECT` without selective index) or long-blocking tasks at module top-level inside `apps/api-server/src/**` prior to HTTP port `4200` binding (`serve()`). Heavy migrations MUST be run as standalone one-off CLI scripts.
- **10s Fast-Boot & 3-Endpoint Live Verification Gate**: After restarting `faith-api`, ALWAYS verify port `4200` binds within 10 seconds AND verify all three core endpoints succeed before declaring deployment complete:
  1. `GET http://127.0.0.1:4200/health` (`200 OK`)
  2. `GET http://127.0.0.1:4200/api/mini-apps` (`success: true`, active non-game utility tools >= 10)
  3. `GET http://127.0.0.1:4200/api/news?limit=1` (`success: true`)
- **No Silent Minimal Fallback in Dynamic Lists**: Frontend catalog pages (such as `/lifestyle`) MUST implement automatic retry with clear temporary-delay recovery UI instead of silently replacing dynamic API results with a minimal hardcoded subset.

## 7. Direct SSH Production Deployment Execution (SSH 직접 접속 프로덕션 배포 규칙)
- **Execute Deployment Directly via SSH**: Whenever the user asks to deploy (e.g. "배포해줘", "서버에 반영해줘", "프로덕션 배포"), directly connect to the production server via SSH and perform the deployment end-to-end instead of only printing manual commands.
- **SSH Target & Environment** (do NOT hardcode server IPs or private keys in repo files):
  - SSH Host alias: `faithlinkportal` (resolved from local `~/.ssh/config`)
  - Remote project directory: `/root/faith_dev`
  - PM2 processes: `faith-api` (port `4200`), `faith-portal` (port `3000`)
- **Mandatory Deployment Sequence**:
  1. **Local Pre-Deploy Check & Push**: Verify `git status` and `git diff --stat` (Rule #5), commit approved changes if needed, and push to `origin main` (`git push origin main`).
  2. **Remote Sync**: Run `ssh -o BatchMode=yes faithlinkportal "cd /root/faith_dev && git fetch origin && git reset --hard origin/main"`. If `package.json` or `package-lock.json` changed, run `npm install --legacy-peer-deps` on the server.
  3. **Scope-Isolated Build & Restart** (honoring Rules #5 and #6):
     - **Frontend-only (`apps/next-portal` / mini-apps)**: NEVER restart `faith-api`. For `apps/next-portal`, use the fast zero-downtime Docker Linux builder script as the default path: `powershell -ExecutionPolicy Bypass -File scripts/deploy-frontend-fast.ps1` (builds inside persistent local `node:20-slim` ext4 volume at `/mnt/veranexadd/faith_dev`, uploads only the ~5MB runtime `.next` artifact, atomically swaps `.next` with auto-rollback, and restarts only `faith-portal` — never run `next build` on the 1-core/961MB VPS unless Docker is unavailable). If mini-apps changed, build modified mini-apps (or `bash scripts/build-miniapps.sh` when needed) as well. Only fall back to remote `NODE_OPTIONS='--max-old-space-size=640' ../../node_modules/.bin/next build --no-lint` when Docker cannot be used.
     - **Backend (`apps/api-server`) changes**: Restart `faith-api` first (`pm2 restart faith-api`), verify port `4200` responds within 10 seconds AND verify all 3 core endpoints (`/health`, `/api/mini-apps`, `/api/news?limit=1`) pass before restarting `faith-portal` (if frontend also changed).
     - **Full redeploy (frontend + backend + all mini-apps)**: Run `bash redeploy-production.sh` in `/root/faith_dev` (after `npm install --legacy-peer-deps` if dependencies changed).
  4. **Post-Deploy Verification**: Confirm remote `git log -n 1 --oneline`, `pm2 status` (all services `online`), and `df -h /`, then report concisely to the user.

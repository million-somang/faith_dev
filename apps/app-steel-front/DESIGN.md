---
name: "Vera Defense: Steel Front — Warm-Beige Tactical Neumorphism"
description: "100% light-mode warm-beige neumorphic design system and 26-asset daytime cartoon top-view sprite specification for Vera Defense: Steel Front (베라 디펜스: 스틸 프론트)."
---

# Vera Defense: Steel Front (`베라 디펜스: 스틸 프론트`) — DESIGN.md

## 1. Verified Stitch Project & Screen Map

- **Stitch Project ID**: `8472383861136732141` (`projects/8472383861136732141`)
- **Stitch URL**: https://stitch.google.com/projects/8472383861136732141
- **Design Direction**: **Warm-Beige Tactical Neumorphism** — 100% light daytime parchment-beige surfaces (`#FAF8F5`) paired with crisp white elevated cards (`#FFFFFF`), tactile `#EBE6DD` hairlines, `indigo-600` (`#4F46E5`) primary actions, and bright daytime cartoon top-view battlefield artwork with thick `#1E1B18` comic outlines.
- **Canvas Nodes & Generated Screens (4 Screens)**:
  1. **`screens/splash/SplashScreen.html`** (`node_14600195078155759610`, `450×850`) — 100% opaque `#FAF8F5` loading screen (`4,000ms` duration, `?quick=1` / `?nosplash=true` bypass), Vera Defense crest (`images/hero_tactical_emblem.jpg`), real-time `1% → 100%` progress bar, and pinned `SPONSORED AD` (`BannerSlot fallbackVariant="splash"`).
  2. **`screens/battle-hud/BattleHUD.html`** (`node_3139459664215097432`, `450×850`) — Integrated VeraNex top header, 6-pill navigation strip, 1-line combat telemetry strip (Wave, Wall HP, Funds, Support Energy), `6×8` vertical cartoon tactical battlefield, and 4-unit + 2-support + emergency recovery thumb deployment tray inside the first `680px`.
  3. **`screens/outpost-squad/OutpostSquad.html`** (`node_12480086911539403270`, `450×850`) — Reward Core economy header, 4-unit + 2-support squad deck builder, map selector (`S-커브` / `Y-분기`), sequential unlock queue (13 Cores total), and 3 permanent Outpost upgrades (`방벽 내구도`, `초기 군자금`, `전군 화력`).
  4. **`screens/desktop-command/DesktopCommand.html`** (`node_14948743777855293182`, `1200×850`) — Responsive 2-column tactical command layout: left column (`440px`) hosts the live `6×8` Battlefield & Thumb Tray; right column (`1fr`) hosts Wave Telemetry, Squad Deck / Firing-Line Synergies, Real-time Leaderboard, and E-E-A-T Footer.
- **Stitch Reusable Components (`components/`)**:
  - `components/badge.html` (`badge-numeric`, `badge-dot`)
  - `components/button.html` (`button-primary`, `button-icon`, `button-with-icon`)
  - `components/card.html` (`card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`)
  - `components/tabs.html` (`tabs-horizontal`, `tabs-with-icon`)

---

## 2. Hard Brand & Architecture Constraints

- **100% Light Warm-Beige Only**: Zero dark-mode classes or surfaces (`dark:`, `#0f172a`, `bg-slate-900`, `bg-gray-900`, `bg-zinc-900`, `backdrop-blur` dark glassmorphism strictly prohibited).
- **100% VeraNex Branding**: Only `VERANEX`, `베라넥스`, `베라 디펜스`, `Vera Defense: Steel Front` (`© 2026 VeraNex. All rights reserved.`). Zero `FaithLink` strings anywhere in UI, copy, or metadata.
- **Header Contract**:
  - Left: `https://veranex.app/logo-192.png` + `V<span className="text-indigo-600">ERANEX</span>` + `PORTAL HOME` (`href="https://veranex.app" target="_top"`).
  - Right: `베라 디펜스` badge + Share button + Fullscreen toggle button (never place mute or `i`/`?` help icons in the top header).
- **Single Native Page Scroll**: Root wrapper uses `min-h-screen` + `overflow-clip` (never import `@faithportal/mini-app-sdk`'s `MiniAppLayout`). Zero nested `overflow-y-auto` or `max-h-[...]` traps inside `<main>`, encyclopedia, outpost, how-to, or FAQ (only modal dialogs and horizontal pill strips `overflow-x-auto hide-scrollbar` may scroll).
- **No Inline `style={{...}}` in JSX**: Exclude inline styles on React elements (except intrinsic `<canvas width height>`). Progress/HP/energy meters use SVG `<rect width={`${pct}%`} />`, styled `<progress>`, or discrete Tailwind utilities.

---

## 3. Color Tokens

```yaml
colors:
  # Core Warm-Beige Neumorphic Surfaces
  surface: "#FAF8F5"
  on-surface: "#2D2A26"
  surface-secondary: "#F7F4EE"
  on-surface-secondary: "#2D2A26"
  surface-card: "#FFFFFF"
  on-surface-card: "#2D2A26"
  on-surface-muted: "#6C655B"
  on-surface-subtle: "#787166"
  border-subtle: "#EBE6DD"
  border-strong: "#D8D0C3"

  # Primary Action Accent (Indigo-600)
  primary: "#4F46E5"
  on-primary: "#FFFFFF"
  primary-container: "#EEF2FF"
  on-primary-container: "#3730A3"

  # Tactical Telemetry & Status Accents
  tactical-sky: "#0284C7"
  on-tactical-sky: "#131313"
  tactical-sky-bg: "#E0F2FE"
  on-tactical-sky-bg: "#0369A1"

  tactical-emerald: "#059669"
  on-tactical-emerald: "#1C1C1C"
  tactical-emerald-bg: "#D1FAE5"
  on-tactical-emerald-bg: "#047857"

  tactical-amber: "#B45309"
  on-tactical-amber: "#FFFFFF"
  tactical-amber-bg: "#FEF3C7"
  on-tactical-amber-bg: "#92400E"

  tactical-rose: "#E11D48"
  on-tactical-rose: "#FFFFFF"
  tactical-rose-bg: "#FFE4E6"
  on-tactical-rose-bg: "#BE123C"

  # Daytime Cartoon Battlefield Biome Tints
  battlefield-grass: "#DCFCE7"
  battlefield-path: "#EFE6D5"
  battlefield-snow: "#EFF6FF"
  battlefield-rift: "#F3E8FF"
  cartoon-outline: "#1E1B18"
```

---

## 4. Typography

Korean UI copy uses **`Pretendard Variable`** (with **`Noto Sans KR`** Stitch fallback), and all combat numbers (Wave, Wall HP, Funds, Energy, Reward Cores, DPS, Leaderboard scores) use **`JetBrains Mono`** with `font-variant-numeric: tabular-nums` (`'tnum' on`) so HUD figures never jitter during 60fps combat.

```yaml
typography:
  display-lg:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "36px"
    fontWeight: 800
    lineHeight: "42px"
    letterSpacing: "-0.5px"
  display-lg-mobile:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: "32px"
    letterSpacing: "-0.4px"
  headline-lg:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: "30px"
    letterSpacing: "-0.3px"
  headline-md:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: "24px"
    letterSpacing: "-0.2px"
  title-sm:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: "20px"
    letterSpacing: "-0.1px"
  body-md:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "21px"
    letterSpacing: "0px"
  body-sm:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "18px"
    letterSpacing: "0px"
  label-lg:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: "16px"
    letterSpacing: "0px"
  label-sm:
    fontFamily: "'Pretendard Variable', 'Noto Sans KR', sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: "14px"
    letterSpacing: "0.2px"
  mono-md:
    fontFamily: "'JetBrains Mono', monospace"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: "18px"
    letterSpacing: "0px"
    fontFeature: "'tnum' on"
  mono-sm:
    fontFamily: "'JetBrains Mono', monospace"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: "14px"
    letterSpacing: "0px"
    fontFeature: "'tnum' on"
```

---

## 5. Spacing, Shape, Elevation & Motion

```yaml
spacing:
  gutter-xs: "4px"
  gutter-sm: "8px"
  gutter-md: "12px"
  gutter-lg: "16px"
  gutter-xl: "24px"
  section: "28px"
  page-margin: "16px"

rounded:
  sm: "6px"
  DEFAULT: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  full: "9999px"

elevation:
  canvas: "none (flat #FAF8F5)"
  recessed-tray: "inset 2px 2px 6px rgba(45, 42, 38, 0.04), inset -2px -2px 6px rgba(255, 255, 255, 0.85); border: 1px solid #EBE6DD; background: #F7F4EE"
  card-elevated: "0 4px 12px rgba(45, 42, 38, 0.05), 0 1px 2px rgba(45, 42, 38, 0.04); border: 1px solid #EBE6DD; background: #FFFFFF"
  cta-tactile: "0 3px 0 #3730A3, 0 6px 14px rgba(79, 70, 229, 0.18)"
  cta-pressed: "translateY(2px); 0 1px 0 #3730A3"

motion:
  state-change:
    duration: "120ms"
    delay: "0ms"
    timingFunction: "ease-out"
  surface-enter:
    duration: "220ms"
    delay: "0ms"
    timingFunction: "cubic-bezier(0.2, 0, 0, 1)"
  surface-exit:
    duration: "150ms"
    delay: "0ms"
    timingFunction: "cubic-bezier(0.3, 0, 1, 1)"
```

---

## 6. 680px Mobile Above-the-Fold Grid Budget & Responsive Expansion

On the mobile baseline viewport (`450×850`), the Battle tab guarantees immediate thumb playability without scrolling by keeping the entire tactical HUD, `6×8` battlefield canvas, and thumb deployment tray inside **`≤ 680px`**:

| Vertical Band | Component | Target Height | Notes |
|---|---|---|---|
| Band 1 | VeraNex Compact Header | `48px` | Logo, `VERANEX`, `PORTAL HOME`, `베라 디펜스` badge, Share, Fullscreen |
| Band 2 | 6-Pill Navigation Strip (`overflow-x-auto hide-scrollbar`) | `40px` | `전투`, `전초기지`, `도감`, `명예의전당`, `사용방법`, `FAQ` |
| Band 3 | 1-Line Combat Telemetry & Wave Controls | `44px` | `W1/10`, Wall HP bar, Funds, Support Energy, `1x/2x`, Wave Start / Pause |
| Band 4 | `6×8` Cartoon Tactical Battlefield Canvas (`aspect-[3/4]`) | `~392px` | `max-w-[294px]`–`312px` centered or `w-full` `3/4` scaled cleanly so `Band 1..5 <= 680px` |
| Band 5 | Thumb Deployment Tray (4 Units + 2 Supports + Emergency Repair) | `124px` | Drag (`Y - 44px` ghost offset) or 2-Tap deploy + Quick `E` Emergency button |
| **Total Above-the-Fold** | **Bands 1–5** | **`~648px` (`<= 680px`)** | Leaves comfortable margin before `680px` and keeps Ad/Footer cleanly below |

### Responsive Breakpoints
- **Mobile (`< 768px`)**: `max-w-[450px] mx-auto px-3` single vertical column.
- **Tablet & Desktop (`>= 768px` / `>= 1024px`)**: `max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto` expanding into `md:grid md:grid-cols-2 md:gap-5 md:items-start`:
  - **Left Column**: Compact Combat Telemetry + `6×8` Tactical Canvas + Thumb Deployment Tray (`440px`–`480px` optical width).
  - **Right Column**: Active Unit Inspector / Firing-Line Synergies / Wave Intel / Quick Outpost & Leaderboard summary, followed below by the full-width E-E-A-T Footer and Ad slot.

---

## 7. 26-Asset Sprite & Background Art Specification

All 26 runtime assets live in `apps/app-steel-front/public/assets/` and are normalized/verified by `scripts/process-steel-front-assets.mjs`.

### Visual Style Grammar (Bright Daytime Cartoon Top-View)
- **Perspective**: Crisp overhead top-down (`85°–90°` tactical miniature perspective).
  - **Allies (`unit-*`)**: Oriented facing **North (`-Y`, up)** from the southern defensive wall toward advancing enemies.
  - **Enemies (`enemy-*`)**: Oriented facing **South (`+Y`, down)** advancing from northern spawn portals toward the defensive wall.
- **Linework**: Bold uniform comic ink outlines in **`#1E1B18`** (`3.5%–5%` of sprite width, crisp rounded caps/joins) separating every silhouette, turret barrel, armor plate, and carapace segment.
- **Shading & Color**: Vibrant daytime cel-shading (base tone + top-left sunlit highlight band + subtle bottom-right shadow lip) using high-readability primary/secondary accents (`#4F46E5`, `#0284C7`, `#059669`, `#F97316`, `#E11D48`, `#7C3AED`, `#FACC15`) against bright daytime terrain.
- **Zero Text Clutter**: No embedded text labels, numbers, watermarks, or UI badges inside any sprite or background PNG.
- **Transparency**: All 23 sprites (`unit-*`, `support-*`, `enemy-*`) use clean edge-connected BFS white-background removal with 1px alpha feathering (preserving enclosed white armor/glint highlights), tightly cropped to opaque bounds with **10% uniform padding** centered in **`256×256` RGBA PNG**.

### Complete 26-Asset Manifest

#### A. Daytime Biome Backgrounds (3 × `720×960` Opaque PNG)
1. `bg-grassland.png` — **W1–W4 초원 전선**: Sunlit emerald meadow (`#DCFCE7` / `#86EFAC`), cartoon rounded tree clusters on margins, warm stone pebbles, subtle tactical grid lines.
2. `bg-snowfield.png` — **W5–W7 설원 전선**: Crisp daytime snowfield (`#EFF6FF` / `#DBEAFE`), frost-dusted pine clusters, cel-shaded cyan ice outcrops, cool slate stones.
3. `bg-riftland.png` — **W8–W10+ 수정 균열 전선**: Bright daytime lavender-sandstone plateau (`#F3E8FF` / `#EDE9FE`), sunlit faceted indigo/magenta crystal formations along edges, crisp tectonic seams.

#### B. Ally Units (10 × `256×256` Transparent PNG, Facing North)
- **Starters (4)**:
  4. `unit-alpha-squad.png` — Twin cobalt-indigo tactical riflemen in formation with carbines raised north.
  5. `unit-iron-fang.png` — Twin-barrel heavy rotary machine-gunner turret with sky-blue armor shields and ammo belt.
  6. `unit-mk4-sentinel.png` — Sturdy white-and-indigo tracked siege tank with wide cannon turret.
  7. `unit-pyro-breacher.png` — Amber-orange twin-canister flamethrower trooper/mech with ignited pilot nozzle.
- **Core Unlockables (6)**:
  8. `unit-vanguard-sniper.png` — Emerald-hooded recon marksman with long-barrel anti-materiel rifle and cyan optic.
  9. `unit-aegis-radar.png` — Sky-blue & white mobile tactical command radar dish with twin telemetry masts.
  10. `unit-rail-valkyrie.png` — Twin-rail electromagnetic accelerator platform with glowing cyan coil gap.
  11. `unit-cryo-warden.png` — Frost-cyan cryogenic projector turret with dual liquid-nitrogen tanks.
  12. `unit-siege-mortar.png` — Heavy ochre-amber quad-stabilizer mortar battery with wide-bore artillery tube.
  13. `unit-arc-plasma.png` — Violet-and-gold twin-coil Tesla plasma spire with crackling electric arcs.

#### C. Tactical Support Hardware (4 × `256×256` Transparent PNG)
- **Starters (2)**:
  14. `support-fx22-airstrike.png` — Twin-tail swept-wing tactical strike jet with afterburner plumes (top-view).
  15. `support-drop-pod.png` — Hexagonal armored orbital drop-pod with 4 flared stabilizer fins and hazard stripes.
- **Core Unlockables (2)**:
  16. `support-ac90-loitering.png` — Four-engine loitering gunship with side-mounted autocannons (top-view).
  17. `support-satellite-emp.png` — Golden solar-wing orbital EMP satellite with central cyan pulse ring.

#### D. Chrysalis Alien Enemies (9 × `256×256` Transparent PNG, Facing South)
18. `enemy-skitterling.png` — Fast crimson 6-legged chitinous swarm runner with sharp mandibles.
19. `enemy-spitter.png` — Bloated lime-green acid-sac beetle with glowing venom gland.
20. `enemy-carapace-brute.png` — Heavy violet-obsidian armored rhino-beetle with forward ramming horn.
21. `enemy-burrower.png` — Segmented amber-bronze subterranean drill-worm with spiral horn & claws.
22. `enemy-shield-weaver.png` — Crystalline teal-violet psionic weaver with glowing hexagonal shield core.
23. `enemy-brood-carrier.png` — Wide plum-crimson hive mother carrying glowing brood egg-sacs.
24. `enemy-void-stalker.png` — Sleek shadow-violet & magenta scythe-mantis interceptor.
25. `enemy-avalanche-titan.png` — Colossal glacier-spiked frost behemoth (W5/W8 Mini-Boss).
26. `enemy-omega-spire.png` — Tri-phase crimson-violet-gold Chrysalis Leviathan Spire (W10 Final Boss).

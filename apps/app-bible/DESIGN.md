---
name: "베라 바이블 (Vera Bible) — Clean Swiss Devotional Card"
description: "100% light warm-paper design system with 1px hairline structural grids, Pretendard Variable + tabular-nums typography, and single-native-scroll layout."
---

## Overview

**베라 바이블 (Vera Bible)** is a mobile-first (`450×850`) and portal-integrated (`1200×884`) Korean/English Bible meditation, parallel reading, and AI original-language commentary web app on the **VERANEX (`veranex.app`)** portal.

The **Clean Swiss Devotional Card** direction pairs crisp `#FFFFFF` devotional cards with `1px solid #EBE6DD` hairline structural dividers over a warm hanji-beige `#FAF8F5` canvas. It prioritizes quiet reading focus, high contrast (`#2D2A26`), and scannable `tabular-nums` precision without dark surfaces or heavy drop shadows.

### Brand & Theme Rules
- **100% Light Paper Only**: Never use dark backgrounds, `#000000`, `slate-900`, `gray-950`, or `dark:*` classes.
- **Official Brand Names**: Use only `VERANEX`, `베라넥스`, `베라 바이블`, and `Vera Bible`.
- **Single Native Scroll**: Never use `overflow-y-auto` on main page content; use `min-h-screen` + `overflow-x-clip` on `<body>` and `overflow-clip` on rounded cards and segmented controls.
- **Inline SVG Icons Only**: All UI icons and the `VERANEX` geometric emblem use inline `<svg>` with uniform `1.75`–`2` stroke weight. Never include mute or help `i` icons in the header.

---

## Colors

The palette balances warm paper surfaces with high-contrast charcoal ink, muted taupe metadata, and focused indigo interactive accents. Four pastel highlight tokens support verse marking.

```yaml
colors:
  paper: "#FAF8F5"
  paper-cream: "#F7F4EE"
  paper-white: "#FFFFFF"
  hairline: "#EBE6DD"
  ink: "#2D2A26"
  ink-muted: "#6C655B"
  ink-subtle: "#A39C90"
  indigo: "#4F46E5"
  indigo-soft: "#EEF2FF"
  highlight-amber: "#F59E0B"
  highlight-emerald: "#10B981"
  highlight-sky: "#0EA5E9"
  highlight-rose: "#F43F5E"
```

---

## Typography

`Pretendard Variable` handles all Korean and English UI and scripture copy, paired with `tabular-nums` on chapter/verse indices, reading percentages, and progress counters.

```yaml
typography:
  verse-primary:
    fontFamily: "Pretendard Variable"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.625
    letterSpacing: "-0.025em"
  verse-parallel:
    fontFamily: "Pretendard Variable"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.625
  section-title:
    fontFamily: "Pretendard Variable"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.4
  body-sm:
    fontFamily: "Pretendard Variable"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.5
  label-xs:
    fontFamily: "Pretendard Variable"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: "tabular-nums"
```

---

## Spacing & Shape

Clean Swiss architectural geometry: `8px` (`rounded-lg`) for inputs and segmented controls, `12px` (`rounded-xl`) for devotional cards and action docks, and `1px solid #EBE6DD` hairlines instead of elevation shadows.

```yaml
spacing:
  shell-x: "16px"
  card-pad: "16px"
  stack-gap: "10px"

rounded:
  control: "8px"
  card: "12px"
  pill: "9999px"
```

---

## Core Shell & Component Specifications

- **Integrated Top Header**: Left side displays the `VERANEX` geometric inline SVG emblem + `V` (`#2D2A26`) + `ERANEX` (`#4F46E5`) + `PORTAL HOME`. Right side displays the `베라 바이블` badge, Share icon button, and Fullscreen toggle icon button.
- **4-Action Study Dock**: 4-column `1px solid #EBE6DD` hairline-divided bar (`문맥`, `형광펜·노트`, `TTS 낭독`, `AI 원어해설` highlighted in `#EEF2FF` / `#4F46E5`).
- **Bottom Tab Bar**: 5-column navigation (`성경 피드`, `탐색`, `내 보관함`, `사용방법`, `FAQ`) with `#4F46E5` active state and `#6C655B` inactive state.


---

## Verified Stitch Project & Screen Map

- **Stitch Project ID**: t8517450256812103 (projects/1648517450256812103)
- **Stitch URL**: https://stitch.google.com/projects/1648517450256812103\n- **Selected Direction**: **Option B — Clean Swiss Devotional Card** (ode_15246009047264730815, screens/option-b-swiss/VeraBibleSwiss.html)
- **Core Screens on Stitch Canvas**:
  1. **4s Loading Splash** (ode_11084817132814781060, screens/splash/VeraBibleSplash.html) — 100% opaque #FAF8F5, .loading-screen, % → 100% SVG progress bar, pinned SPONSORED AD slot.
  2. **1-Verse Swipe Feed** (ode_15246009047264730815, screens/option-b-swiss/VeraBibleSwiss.html) — inline quick-search + 6권 점프, [개역한글 | KJV | 한·영 대조] + [장 통독 | 페이퍼 | A±], #FFFFFF verse card with px solid #EBE6DD hairlines, 4-action study dock (문맥, 형광펜·노트, TTS 낭독, AI 원어해설), 5-tab bottom bar.
  3. **Chapter Reading & AI Commentary** (ode_17955943981530827386, screens/chapter-ai/VeraBibleChapterAI.html) — continuous chapter reading + 4-section AI original-language commentary sheet (쉬운 해설, 역사·문화적 배경, 히브리어/헬라어 원어 의미, 오늘의 삶 적용).
  4. **Discover & Archive** (ode_15307890733745086332, screens/discover-archive/VeraBibleDiscoverArchive.html) — 8 pastel emotion/situation theme cards + Random Verse CTA + 66-book SVG ring progress & 7/30/90-day reading plans.
  5. **Portal Launcher Hero** (ode_7427346954372273082, screens/portal-launcher/VeraBiblePortalLauncher.html, P0×884) — desktop hero launcher with 4 quick-mode pills + %0×850 mobile preview frame.
- **Selectable Paper Themes (3)**: Warm Beige #FAF8F5 (default), Cream Paper #F7F4EE, Clean White #FFFFFF.
- **Responsive Expansion**: Mobile max-w-[450px] → Tablet md:max-w-3xl md:grid-cols-2 md:items-start → Desktop lg:max-w-5xl.

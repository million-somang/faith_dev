import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  resolveFlightBgmTrack,
  type BgmStateInput,
  type BgmTrackId,
} from '../src/utils/sound';

interface TrackTransitionCase {
  readonly label: string;
  readonly input: BgmStateInput;
  readonly expected: BgmTrackId | null;
}

const TRANSITION_CASES: readonly TrackTransitionCase[] = [
  // Core 8 state transitions + SPEC §2.1 edge cases
  {
    label: 'isLoading: true -> null (splash screen)',
    input: { isLoading: true, status: 'ready', bossActive: false },
    expected: null,
  },
  {
    label: "status: 'ready' -> 'interface'",
    input: { isLoading: false, status: 'ready', bossActive: false },
    expected: 'interface',
  },
  {
    label: "status: 'playing', bossActive: false -> 'normal'",
    input: { isLoading: false, status: 'playing', bossActive: false },
    expected: 'normal',
  },
  {
    label: "status: 'playing', bossActive: true -> 'boss'",
    input: { isLoading: false, status: 'playing', bossActive: true },
    expected: 'boss',
  },
  {
    label: "status: 'playing', bossActive: false, bossWarningTimer: 60 -> 'boss'",
    input: {
      isLoading: false,
      status: 'playing',
      bossActive: false,
      bossWarningTimer: 60,
    },
    expected: 'boss',
  },
  {
    label: "status: 'playing', bossActive: false, bossDefeatTimer: 170 -> null",
    input: {
      isLoading: false,
      status: 'playing',
      bossActive: false,
      bossDefeatTimer: 170,
    },
    expected: null,
  },
  {
    label: "status: 'hangar' -> 'interface'",
    input: { isLoading: false, status: 'hangar', bossActive: false },
    expected: 'interface',
  },
  {
    label: "status: 'paused' -> null",
    input: { isLoading: false, status: 'paused', bossActive: false },
    expected: null,
  },
  {
    label: "status: 'gameover' -> null",
    input: { isLoading: false, status: 'gameover', bossActive: false },
    expected: null,
  },
  {
    label: "status: 'victory' -> null",
    input: { isLoading: false, status: 'victory', bossActive: false },
    expected: null,
  },
  {
    label: "muted: true during 'playing' -> null",
    input: {
      isLoading: false,
      muted: true,
      status: 'playing',
      bossActive: false,
    },
    expected: null,
  },
  {
    label: "hidden: true during 'playing' -> null",
    input: {
      isLoading: false,
      hidden: true,
      status: 'playing',
      bossActive: false,
    },
    expected: null,
  },
];

const PRECEDENCE_CASES: readonly TrackTransitionCase[] = [
  {
    label: 'isLoading: true overrides playing + bossActive',
    input: { isLoading: true, status: 'playing', bossActive: true },
    expected: null,
  },
  {
    label: 'muted: true overrides ready, hangar, and boss fight',
    input: { muted: true, status: 'ready', bossActive: false },
    expected: null,
  },
  {
    label: 'hidden: true overrides hangar and boss fight',
    input: { hidden: true, status: 'hangar', bossActive: false },
    expected: null,
  },
  {
    label: 'muted: true overrides playing boss fight',
    input: { muted: true, status: 'playing', bossActive: true, bossWarningTimer: 120 },
    expected: null,
  },
  {
    label: 'hidden: true overrides playing boss fight',
    input: { hidden: true, status: 'playing', bossActive: true, bossWarningTimer: 120 },
    expected: null,
  },
  {
    label: 'bossDefeatTimer > 0 overrides bossActive and bossWarningTimer during playing',
    input: {
      isLoading: false,
      muted: false,
      hidden: false,
      status: 'playing',
      bossActive: true,
      bossWarningTimer: 60,
      bossDefeatTimer: 1,
    },
    expected: null,
  },
  {
    label: 'bossWarningTimer: 1 triggers boss track even before bossActive flips',
    input: {
      status: 'playing',
      bossActive: false,
      bossWarningTimer: 1,
      bossDefeatTimer: 0,
    },
    expected: 'boss',
  },
  {
    label: 'zero timers during playing resolve to normal track',
    input: {
      isLoading: false,
      muted: false,
      hidden: false,
      status: 'playing',
      bossActive: false,
      bossWarningTimer: 0,
      bossDefeatTimer: 0,
    },
    expected: 'normal',
  },
  {
    label: 'paused during boss fight still resolves to null',
    input: { status: 'paused', bossActive: true, bossWarningTimer: 30 },
    expected: null,
  },
  {
    label: 'gameover during boss fight resolves to null',
    input: { status: 'gameover', bossActive: true },
    expected: null,
  },
  {
    label: 'victory with stale bossActive resolves to null',
    input: { status: 'victory', bossActive: true },
    expected: null,
  },
  {
    label: 'ready with omitted optional fields resolves to interface',
    input: { status: 'ready', bossActive: false },
    expected: 'interface',
  },
];

describe('resolveFlightBgmTrack', () => {
  it('handles all required BGM state transitions and edge cases', () => {
    for (const testCase of TRANSITION_CASES) {
      assert.equal(
        resolveFlightBgmTrack(testCase.input),
        testCase.expected,
        testCase.label
      );
    }
  });

  it('enforces exact precedence rules across overlapping flags and timers', () => {
    for (const testCase of PRECEDENCE_CASES) {
      assert.equal(
        resolveFlightBgmTrack(testCase.input),
        testCase.expected,
        testCase.label
      );
    }
  });
});

describe('Flight BGM audio assets', () => {
  const REQUIRED_AUDIO_FILES: readonly string[] = [
    '../public/audio/bgm-interface.mp3',
    '../public/audio/bgm-normal.mp3',
    '../public/audio/bgm-boss.mp3',
  ];

  it('has all 3 converted MP3 files with size > 100,000 bytes', () => {
    for (const relativePath of REQUIRED_AUDIO_FILES) {
      const filePath = fileURLToPath(new URL(relativePath, import.meta.url));
      const stats = statSync(filePath);
      assert.equal(stats.isFile(), true, `Expected regular file at ${filePath}`);
      assert.ok(
        stats.size > 100_000,
        `Expected ${relativePath} (${stats.size} bytes) to be larger than 100,000 bytes`
      );
    }
  });
});

import {
  COLOR_TOKENS,
  DIR_DELTA,
  type Direction,
  type GridCoord,
  type GridVehicle,
  type ShuttleColor,
  type StationVehicle,
} from '../engine/types.js';

export interface ActiveDriveAnim {
  readonly vehicle: GridVehicle;
  readonly path: readonly GridCoord[];
  readonly startMs: number;
  readonly durationMs: number;
  readonly targetBayIndex: number;
  readonly targetHalfOffset: 0 | 1;
  readonly targetHalfSpan: 1 | 2;
}

export interface BumpAnim {
  readonly vehicleId: string;
  readonly dir: Direction;
  readonly blockerVehicleId?: string;
  readonly blockerCell?: GridCoord;
  readonly startMs: number;
  readonly durationMs: number;
}

export interface BoardingArcAnim {
  readonly passengerId: string;
  readonly vehicleId: string;
  readonly color: ShuttleColor;
  readonly comboIndex: number;
  readonly totalInBatch: number;
  readonly targetBayIndex: number;
  readonly targetHalfOffset: 0 | 1;
  readonly targetHalfSpan: 1 | 2;
  readonly startMs: number;
  readonly preHopMs: number;
  readonly durationMs: number;
  spawnedLaunch: boolean;
  spawnedImpact: boolean;
}

export interface DepartAnim {
  readonly vehicle: StationVehicle;
  readonly bayIndex: number;
  readonly halfOffset: 0 | 1;
  readonly halfSpan: 1 | 2;
  readonly celebrationStartMs: number;
  readonly startMs: number;
  readonly durationMs: number;
}

export interface GateOpenAnim {
  readonly gateId: string;
  readonly startMs: number;
  readonly durationMs: number;
}

export interface MysteryRevealAnim {
  readonly startMs: number;
  readonly durationMs: number;
}

export interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  startMs: number;
  lifeMs: number;
  kind: 'circle' | 'star' | 'puff' | 'confetti';
  rotation: number;
  vr: number;
}

export interface FloatingTextAnim {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly startMs: number;
  readonly lifeMs: number;
}

export interface ShockwaveRingAnim {
  readonly x: number;
  readonly y: number;
  readonly maxRadius: number;
  readonly color: string;
  readonly startMs: number;
  readonly lifeMs: number;
}

export function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function easeInQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c;
}

export class ShuttleEffectsManager {
  public activeDrives: ActiveDriveAnim[] = [];
  public activeBumps: BumpAnim[] = [];
  public boardingArcs: BoardingArcAnim[] = [];
  public departingBuses: DepartAnim[] = [];
  public gateAnims: Map<string, GateOpenAnim> = new Map();
  public mysteryReveal: MysteryRevealAnim | null = null;
  public bayBounceStart: Map<string, number> = new Map();
  public particles: SparkleParticle[] = [];
  public floatingTexts: FloatingTextAnim[] = [];
  public shockwaves: ShockwaveRingAnim[] = [];
  public lastQueueLaunchMs = 0;
  public lastScheduledBoardMs = 0;
  private lastExhaustEmitMs = 0;

  public reset(): void {
    this.activeDrives = [];
    this.activeBumps = [];
    this.boardingArcs = [];
    this.departingBuses = [];
    this.gateAnims.clear();
    this.mysteryReveal = null;
    this.bayBounceStart.clear();
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.lastQueueLaunchMs = 0;
    this.lastScheduledBoardMs = 0;
  }

  public getBumpOffset(
    vehicleId: string,
    cellSize: number,
    nowMs: number
  ): { dx: number; dy: number } {
    for (let i = this.activeBumps.length - 1; i >= 0; i -= 1) {
      const b = this.activeBumps[i];
      if (b.vehicleId !== vehicleId) continue;
      const age = nowMs - b.startMs;
      if (age < 0 || age > b.durationMs) continue;
      const p = age / b.durationMs;
      const maxPush = cellSize * 0.24;
      let dist = 0;
      if (p < 0.35) {
        dist = maxPush * easeOutCubic(p / 0.35);
      } else {
        const ret = (p - 0.35) / 0.65;
        dist = maxPush * (1 - easeOutBack(ret));
      }
      const delta = DIR_DELTA[b.dir];
      return { dx: delta.dc * dist, dy: delta.dr * dist };
    }
    return { dx: 0, dy: 0 };
  }

  public getBlockerHitIntensity(vehicleId: string, nowMs: number): number {
    for (let i = this.activeBumps.length - 1; i >= 0; i -= 1) {
      const b = this.activeBumps[i];
      if (b.blockerVehicleId !== vehicleId) continue;
      const age = nowMs - b.startMs;
      if (age < 0 || age > b.durationMs) continue;
      const p = age / b.durationMs;
      if (p >= 0.28 && p <= 0.85) {
        return Math.sin(((p - 0.28) / 0.57) * Math.PI);
      }
    }
    return 0;
  }

  public getPendingBoardingCount(vehicleId: string): number {
    let count = 0;
    for (let i = 0; i < this.boardingArcs.length; i += 1) {
      const arc = this.boardingArcs[i];
      if (arc.vehicleId === vehicleId && !arc.spawnedImpact) {
        count += 1;
      }
    }
    return count;
  }

  public getPendingQueueGhosts(nowMs: number): BoardingArcAnim[] {
    const ghosts: BoardingArcAnim[] = [];
    for (let i = 0; i < this.boardingArcs.length; i += 1) {
      const arc = this.boardingArcs[i];
      if (nowMs < arc.startMs) {
        ghosts.push(arc);
      }
    }
    ghosts.sort((a, b) => a.startMs - b.startMs);
    return ghosts;
  }

  public hasActiveInboundBoarding(vehicleId: string, nowMs: number): boolean {
    for (let i = 0; i < this.boardingArcs.length; i += 1) {
      const arc = this.boardingArcs[i];
      if (
        arc.vehicleId === vehicleId &&
        nowMs >= arc.startMs &&
        nowMs <= arc.startMs + arc.durationMs
      ) {
        return true;
      }
    }
    return false;
  }

  public spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    nowMs: number,
    kind: 'circle' | 'star' | 'puff' = 'star',
    speedScale = 1
  ): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (0.04 + Math.random() * 0.11) * speedScale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.02 * speedScale,
        size: 3 + Math.random() * 4.5,
        color,
        startMs: nowMs,
        lifeMs: 360 + Math.random() * 260,
        kind,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.012,
      });
    }
  }

  public spawnExhaustPuff(x: number, y: number, nowMs: number): void {
    if (nowMs - this.lastExhaustEmitMs < 28) return;
    this.lastExhaustEmitMs = nowMs;
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 0.02,
      vy: 0.015 + Math.random() * 0.02,
      size: 4 + Math.random() * 4,
      color: 'rgba(255, 252, 245, 0.85)',
      startMs: nowMs,
      lifeMs: 260,
      kind: 'puff',
      rotation: 0,
      vr: 0,
    });
  }

  public spawnFloatingText(
    text: string,
    x: number,
    y: number,
    color: string,
    nowMs: number,
    lifeMs = 680
  ): void {
    this.floatingTexts.push({ text, x, y, color, startMs: nowMs, lifeMs });
  }

  public spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    nowMs: number,
    lifeMs = 420
  ): void {
    this.shockwaves.push({ x, y, maxRadius, color, startMs: nowMs, lifeMs });
  }

  public spawnWinConfetti(width: number, originY: number, nowMs: number): void {
    const palette = [
      COLOR_TOKENS.cyan.body,
      COLOR_TOKENS.purple.body,
      COLOR_TOKENS.emerald.body,
      COLOR_TOKENS.amber.body,
      '#F59E0B',
      '#4F46E5',
    ];
    for (let i = 0; i < 64; i += 1) {
      const startX = width * (0.1 + Math.random() * 0.8);
      this.particles.push({
        x: startX,
        y: originY + Math.random() * 20,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.06 - Math.random() * 0.14,
        size: 5 + Math.random() * 5,
        color: palette[i % palette.length],
        startMs: nowMs + Math.random() * 180,
        lifeMs: 1400 + Math.random() * 700,
        kind: 'confetti',
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.016,
      });
    }
  }

  public getDriveHiddenVehicleIds(nowMs: number): Set<string> {
    const hidden = new Set<string>();
    for (const d of this.activeDrives) {
      if (nowMs < d.startMs + d.durationMs) {
        hidden.add(d.vehicle.id);
      }
    }
    return hidden;
  }

  public prune(nowMs: number): void {
    this.activeDrives = this.activeDrives.filter((d) => nowMs < d.startMs + d.durationMs + 40);
    this.activeBumps = this.activeBumps.filter((b) => nowMs < b.startMs + b.durationMs + 40);
    this.boardingArcs = this.boardingArcs.filter((b) => nowMs < b.startMs + b.durationMs + 40);
    this.departingBuses = this.departingBuses.filter((d) => nowMs < d.startMs + d.durationMs + 40);
    this.particles = this.particles.filter((p) => nowMs < p.startMs + p.lifeMs);
    this.floatingTexts = this.floatingTexts.filter((f) => nowMs < f.startMs + f.lifeMs);
    this.shockwaves = this.shockwaves.filter((s) => nowMs < s.startMs + s.lifeMs);

    for (const [id, t] of this.bayBounceStart.entries()) {
      if (nowMs - t > 380) {
        this.bayBounceStart.delete(id);
      }
    }
    if (this.mysteryReveal && nowMs >= this.mysteryReveal.startMs + this.mysteryReveal.durationMs) {
      this.mysteryReveal = null;
    }
  }

  public renderParticlesAndPopups(ctx: CanvasRenderingContext2D, nowMs: number, prevNowMs: number): void {
    const dt = Math.max(0, Math.min(40, nowMs - prevNowMs));

    // Shockwaves
    for (const s of this.shockwaves) {
      const age = nowMs - s.startMs;
      if (age < 0 || age > s.lifeMs) continue;
      const p = easeOutCubic(age / s.lifeMs);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - p));
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(4, s.maxRadius * p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      const age = nowMs - pt.startMs;
      if (age < 0 || age > pt.lifeMs) continue;
      const lifeRatio = age / pt.lifeMs;
      if (pt.kind === 'confetti') {
        pt.vy += 0.00028 * dt;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.vr * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - lifeRatio * lifeRatio);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rotation);
      ctx.fillStyle = pt.color;

      if (pt.kind === 'puff') {
        const radius = pt.size * (0.7 + lifeRatio * 0.9);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'confetti') {
        const w = pt.size * 1.2;
        const h = pt.size * 0.55;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      } else if (pt.kind === 'star') {
        const r = pt.size * (1 - lifeRatio * 0.35);
        ctx.beginPath();
        for (let k = 0; k < 4; k += 1) {
          const ang = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          ctx.lineTo(Math.cos(ang + Math.PI / 4) * (r * 0.38), Math.sin(ang + Math.PI / 4) * (r * 0.38));
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * (1 - lifeRatio * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating popups (+1, FULL!, OPEN!)
    for (const ft of this.floatingTexts) {
      const age = nowMs - ft.startMs;
      if (age < 0 || age > ft.lifeMs) continue;
      const p = easeOutCubic(age / ft.lifeMs);
      const y = ft.y - p * 22;
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeText(ft.text, ft.x, y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, y);
      ctx.restore();
    }
  }
}

// Pure: the restrictor's cutout over time, Fernandes & Feiner 2016, Sec. 4 (see doc/fov-restriction.md).

const DEG = Math.PI / 180;

/** The cutout texture they chose: at OFOV = 100°, IFOV = 50° (texture 6). */
const TEXTURE_OUTER_DEG = 100;
const TEXTURE_INNER_DEG = 50;
/** IFOV at rest, outside the display's FOV; OFOV then is ≈ 155°. */
const REST_INNER_DEG = 120;

/** Contraction rate multipliers by OFOV band while virtually moving. */
const FAST_ABOVE_OUTER_DEG = 130;
const SLOW_BELOW_OUTER_DEG = 120;
const FAST_FACTOR = 3;
const SLOW_FACTOR = 0.5;
/** Expansion rates while virtually stationary: below / from `EXPANSION_FAST_FROM_INNER_DEG` IFOV, in °/s. */
const EXPANSION_SLOW_DEG_PER_SEC = 3;
const EXPANSION_FAST_DEG_PER_SEC = 9;
const EXPANSION_FAST_FROM_INNER_DEG = 80;

/** tan(IFOV/2) / tan(OFOV/2): fixed, the texture is scaled as a whole. */
const INNER_TO_OUTER_TAN = Math.tan((TEXTURE_INNER_DEG / 2) * DEG) / Math.tan((TEXTURE_OUTER_DEG / 2) * DEG);

export function innerFromOuterDeg(outerDeg: number): number {
  return (2 * Math.atan(INNER_TO_OUTER_TAN * Math.tan((outerDeg / 2) * DEG))) / DEG;
}

export function outerFromInnerDeg(innerDeg: number): number {
  return (2 * Math.atan(Math.tan((innerDeg / 2) * DEG) / INNER_TO_OUTER_TAN)) / DEG;
}

export const REST_OUTER_DEG = outerFromInnerDeg(REST_INNER_DEG);

export type FovRestrictorConfig = {
  /** OFOV the cutout contracts to at most, in degrees. */
  minFovDeg: number;
  /** `overallSpeed` is capped here (the paper's gamepad maximum), in m/s. */
  maxSpeedMps: number;
};

export type RigMotion = {
  /** Rig rotation rate, in degrees per second. */
  angularSpeedDegPerSec: number;
  /** Rig translation speed, in metres per second. */
  speedMps: number;
  /** Whether the rig is virtually moving at all. */
  moving: boolean;
};

/**
 * The cutout, described by its outer FOV (fully opaque beyond); the inner FOV
 * (fully transparent within) follows from the texture. Contracts while the
 * rig moves, at
 *
 *     CRate = |ω| / 20 + 4 · min(v, maxSpeed)   (°/s; ω in °/s, v in m/s),
 *
 * times 3 above OFOV 130°, times 0.5 at or below 120°, holding at `minFovDeg`;
 * expands while it is stationary, at 3 °/s below IFOV 80° and 9 °/s from
 * there up to the resting IFOV of 120°.
 */
export class FovRestrictor {
  private readonly config: FovRestrictorConfig;
  private outer = REST_OUTER_DEG;

  constructor(config: FovRestrictorConfig) {
    this.config = config;
  }

  get outerDeg(): number {
    return this.outer;
  }

  get innerDeg(): number {
    return innerFromOuterDeg(this.outer);
  }

  /** Back to rest (start, rig teleport). */
  reset(): void {
    this.outer = REST_OUTER_DEG;
  }

  step(motion: RigMotion, deltaSec: number): void {
    if (motion.moving) {
      const rate = this.contractionRate(motion);
      this.outer = Math.max(this.config.minFovDeg, this.outer - rate * deltaSec);
    } else {
      const rate = this.innerDeg < EXPANSION_FAST_FROM_INNER_DEG ? EXPANSION_SLOW_DEG_PER_SEC : EXPANSION_FAST_DEG_PER_SEC;
      this.outer = Math.min(REST_OUTER_DEG, this.outer + rate * deltaSec);
    }
  }

  private contractionRate(motion: RigMotion): number {
    const base = Math.abs(motion.angularSpeedDegPerSec) / 20 + Math.min(motion.speedMps, this.config.maxSpeedMps) * 4;

    if (this.outer > FAST_ABOVE_OUTER_DEG) {
      return base * FAST_FACTOR;
    }

    return this.outer > SLOW_BELOW_OUTER_DEG ? base : base * SLOW_FACTOR;
  }
}

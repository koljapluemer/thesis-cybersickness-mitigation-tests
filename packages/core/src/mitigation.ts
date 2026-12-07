// Pure module (no A-Frame at runtime): also imported by the Vite plugin to validate experiment files.
import type { Scene } from 'aframe';
import type { Unsubscribe } from './optical-flow/types';
import type { ParamSpec, ParamSpecs, ParamValues } from './params/param-spec';

/** Settings target of the scene's motion component, next to the mitigation ids. */
export const MOTION_TARGET = 'motion';

/**
 * What core knows of a mitigation without running it: its A-Frame system name
 * and its parameters. `Data` is the system's data type; it only types
 * `settings()`.
 */
export type MitigationSpec<Data = unknown> = {
  /** The A-Frame system name; the mitigation's key in conditions, presets and the session log. */
  id: string;
  params: Record<string, ParamSpec>;
  /** The publication it implements; every suite mitigation has one. Shown in the settings panels. */
  citation?: string;
  /** Type only, never set. */
  readonly data?: Data;
};

export function mitigationSpec<Data>(spec: { id: string; params: ParamSpecs<Data>; citation?: string }): MitigationSpec<Data> {
  return spec;
}

/** One mitigation's entry of a condition or preset, typed by its spec. */
export function settings<Data>(spec: MitigationSpec<Data>, values: Partial<Data>): Record<string, ParamValues> {
  return { [spec.id]: values as ParamValues };
}

/** The mitigations an app is built with, in settings panel order. */
export class MitigationRegistry {
  readonly ids: readonly string[];
  private readonly specs: ReadonlyMap<string, MitigationSpec>;

  constructor(specs: readonly MitigationSpec[]) {
    this.specs = new Map(specs.map((spec) => [spec.id, spec]));
    this.ids = specs.map((spec) => spec.id);

    if (this.specs.size !== specs.length) {
      throw new Error(`Mitigation ids must be unique: ${this.ids.join(', ')}`);
    }

    if (this.specs.has(MOTION_TARGET)) {
      throw new Error(`"${MOTION_TARGET}" is the settings target of the scene's motion, not a mitigation id.`);
    }
  }

  spec(id: string): MitigationSpec {
    const spec = this.specs.get(id);

    if (!spec) {
      throw new Error(`Unknown mitigation "${id}" (known: ${this.ids.join(', ')}).`);
    }

    return spec;
  }
}

/** Where a mitigation's recording goes: its own section of the session log. */
export type MitigationSink = {
  /** Per-frame or per-update data, e.g. the mitigation's internal state. */
  sample(sample: object): void;
  /** Discrete happenings; the recorder adds `timeMs`. */
  event(event: { type: string }): void;
};

export type MitigationRecording = {
  /** The effective configuration, read when a recording starts. */
  config(): ParamValues;
  /** Called when a recording starts; the returned function when it stops. */
  record(sink: MitigationSink): Unsubscribe;
};

/**
 * A mitigation as an app runs it. Importing the module that defines it
 * registers its A-Frame system; core configures that system through the
 * `<a-scene>` attribute named `spec.id` and records it through `recording`.
 */
export type Mitigation = {
  spec: MitigationSpec;
  /** Called once the scene has loaded. */
  recording(sceneEl: Scene): MitigationRecording;
};

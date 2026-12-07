import type { Scene } from 'aframe';
import type { AmbientSoundDescription, AmbientSoundSample, AmbientSoundSystem } from '../audio/ambient-sound';
import type { Settings } from '../conditions/settings';
import type { MitigationRecording } from '../mitigation';
import type { ParamValues } from '../params/param-spec';
import { RIG_TELEPORT_EVENT } from '../rig';
import type { SceneDescription, SceneRecording } from '../scenes/scene-definition';
import type { SceneFrameState } from '../scenes/scenes';
import { ECCENTRICITY_BANDS_DEG } from './flow-stats';
import type { OpticalFlowSystem } from './optical-flow-system';
import type { Eye, FlowComponent, FlowField, FlowFrame, FlowMeasurement, FlowSample, Unsubscribe, ViewPose } from './types';


export type LoggedFields = {
  eye: Eye;
  width: number;
  height: number;
} & Record<FlowComponent, string>; // base64 of little-endian float32 data, layout as in `FlowField`

/** How the session was run. */
export type RunInfo =
  /** `presetId` is the preset last applied, `modified` whether values were edited since. */
  | { mode: 'playground'; presetId: string | null; modified: boolean }
  | { mode: 'experiment'; experimentId: string; condition: string; participant: string };

export type LoggedFrame = {
  frame: number;
  /** Milliseconds since recording start (wall clock). */
  timeMs: number;
  sceneTimeMs: number;
  deltaMs: number;
  /** Scene-specific state, see the scene's `frameState`. */
  sceneState: SceneFrameState;
  xrPresenting: boolean;
  rigMatrixWorld: number[];
  views: ViewPose[];
  /** Null for frames that could not be measured (first frame, view layout change, rig teleport). */
  flow: {
    combined: FlowMeasurement;
    views: (FlowMeasurement & { eye: Eye })[];
  } | null;
  fields?: LoggedFields[];
};

export type LoggedEvent =
  | { timeMs: number; type: 'enter-vr' | 'exit-vr' }
  /** The rig jumped (start, reset) before the frame at `sceneTimeMs`; its flow is not measured. */
  | { timeMs: number; type: 'rig-teleport'; sceneTimeMs: number };

/** One mitigation's part of the log, see `MitigationRecording`. */
export type MitigationLog = {
  /** Effective configuration. */
  config: ParamValues;
  /** In the order recorded; the mitigation's doc describes them. */
  samples: object[];
  /** `timeMs`: milliseconds since recording start (wall clock). */
  events: ({ timeMs: number; type: string } & object)[];
};

export type SessionLog = {
  format: 'optical-flow-session';
  version: 13;
  startedAt: string;
  endedAt: string;
  userAgent: string;
  flowMeter: {
    fieldHeight: number;
    eccentricityBandsDeg: readonly number[];
    fieldChannels: readonly string[];
    fieldSnapshotIntervalMs: number;
  };
  /** Playground or experiment run; the settings are locked for the whole recording. */
  run: RunInfo;
  /** Git commit the app was built from (`-dirty` with uncommitted changes). */
  build: string;
  /** Every mitigation the app was built with, keyed by id, disabled ones included. */
  mitigations: Record<string, MitigationLog>;
  scene: SceneDescription;
  /** The scene's ambient sound sources; empty in scenes without any. */
  ambientSounds: AmbientSoundDescription[];
  events: LoggedEvent[];
  frames: LoggedFrame[];
  /** Every frame with playing ambient sources: where each is and where it is heard, in head coordinates. */
  ambientSoundSamples: AmbientSoundSample[];
};

export type RecorderOptions = {
  run: () => RunInfo;
  scene: SceneRecording<SceneFrameState>;
  /** How often full flow fields are embedded in the log. */
  fieldSnapshotIntervalMs: number;
};

const FIELD_CHANNELS = ['ndcFlowX', 'ndcFlowY', 'angularDegPerSec', 'horizontalDegPerSec'] as const;
const XR_EVENTS = ['enter-vr', 'exit-vr'] as const;

function encodeField(field: FlowField): string {
  const bytes = new Uint8Array(field.data.buffer, field.data.byteOffset, field.data.byteLength);
  const chunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)));
  }

  return btoa(chunks.join(''));
}

/**
 * Records every rendered frame's poses and flow measurements while running.
 * The log is complete enough to re-render and re-measure the session offline.
 * The settings are locked while recording, so a log has exactly one condition.
 */
export class FlowSessionRecorder {
  private readonly sceneEl: Element;
  private readonly meter: OpticalFlowSystem;
  private readonly mitigations: readonly (readonly [string, MitigationRecording])[];
  private readonly ambientSound: AmbientSoundSystem;
  private readonly settings: Settings;
  private readonly options: RecorderOptions;
  private log: SessionLog | null = null;
  private startTime = 0;
  private lastSnapshotSceneTimeMs = -Infinity;
  private readonly framesByNumber = new Map<number, LoggedFrame>();
  private unsubscribers: Unsubscribe[] = [];

  constructor(
    sceneEl: Element,
    meter: OpticalFlowSystem,
    mitigations: readonly (readonly [string, MitigationRecording])[],
    ambientSound: AmbientSoundSystem,
    settings: Settings,
    options: RecorderOptions,
  ) {
    this.sceneEl = sceneEl;
    this.meter = meter;
    this.mitigations = mitigations;
    this.ambientSound = ambientSound;
    this.settings = settings;
    this.options = options;
  }

  get recording(): boolean {
    return this.log !== null;
  }

  get frameCount(): number {
    return this.log?.frames.length ?? 0;
  }

  start(): void {
    if (this.log) {
      throw new Error('Recording already running.');
    }

    this.startTime = performance.now();
    this.lastSnapshotSceneTimeMs = -Infinity;
    this.framesByNumber.clear();
    this.log = {
      format: 'optical-flow-session',
      version: 13,
      startedAt: new Date().toISOString(),
      endedAt: '',
      userAgent: navigator.userAgent,
      flowMeter: {
        fieldHeight: this.meter.data.fieldHeight,
        eccentricityBandsDeg: ECCENTRICITY_BANDS_DEG,
        fieldChannels: FIELD_CHANNELS,
        fieldSnapshotIntervalMs: this.options.fieldSnapshotIntervalMs,
      },
      run: this.options.run(),
      build: __BUILD_COMMIT__,
      mitigations: Object.fromEntries(this.mitigations.map(([id, recording]) => [id, { config: recording.config(), samples: [], events: [] }])),
      scene: this.options.scene.describe(),
      ambientSounds: this.ambientSound.describe(),
      events: [],
      frames: [],
      ambientSoundSamples: [],
    };

    const onXrEvent = (event: Event) => this.log?.events.push({ timeMs: this.elapsedMs(), type: event.type as 'enter-vr' | 'exit-vr' });
    XR_EVENTS.forEach((type) => this.sceneEl.addEventListener(type, onXrEvent));
    const onTeleport = () => this.log?.events.push({ timeMs: this.elapsedMs(), type: 'rig-teleport', sceneTimeMs: (this.sceneEl as Scene).time });
    this.sceneEl.addEventListener(RIG_TELEPORT_EVENT, onTeleport);

    this.unsubscribers = [
      this.meter.onFrame((frame) => this.recordFrame(frame)),
      this.settings.lock(),
      this.meter.onSample((sample) => this.recordSample(sample)),
      this.ambientSound.onSample((sample) => this.log?.ambientSoundSamples.push(sample)),
      ...this.mitigations.map(([id, recording]) => recording.record({
        sample: (sample) => this.log?.mitigations[id].samples.push(sample),
        event: (event) => this.log?.mitigations[id].events.push({ timeMs: this.elapsedMs(), ...event }),
      })),
      () => XR_EVENTS.forEach((type) => this.sceneEl.removeEventListener(type, onXrEvent)),
      () => this.sceneEl.removeEventListener(RIG_TELEPORT_EVENT, onTeleport),
    ];
  }

  /** Stops recording once all in-flight measurements have arrived and returns the log. */
  async stop(): Promise<SessionLog> {
    const log = this.log;

    if (!log) {
      throw new Error('No recording running.');
    }

    this.unsubscribers[0]();
    await this.meter.flush();
    this.unsubscribers.slice(1).forEach((unsubscribe) => unsubscribe());
    this.unsubscribers = [];
    this.framesByNumber.clear();
    this.log = null;
    log.endedAt = new Date().toISOString();

    return log;
  }

  private elapsedMs(): number {
    return performance.now() - this.startTime;
  }

  private recordFrame(frame: FlowFrame): void {
    const logged: LoggedFrame = {
      frame: frame.frame,
      timeMs: this.elapsedMs(),
      sceneTimeMs: frame.sceneTimeMs,
      deltaMs: frame.deltaMs,
      sceneState: this.options.scene.frameState(),
      xrPresenting: frame.xrPresenting,
      rigMatrixWorld: frame.rigMatrixWorld,
      views: frame.views,
      flow: null,
    };

    this.log?.frames.push(logged);

    if (frame.views.some((view) => view.fieldWidth > 0)) {
      this.framesByNumber.set(frame.frame, logged);
    }
  }

  private recordSample(sample: FlowSample): void {
    const logged = this.framesByNumber.get(sample.frame);

    if (!logged) {
      return;
    }

    this.framesByNumber.delete(sample.frame);
    logged.flow = {
      combined: sample.combined,
      views: sample.views.map((view) => ({
        eye: view.eye,
        coverage: view.coverage,
        total: view.total,
        rigInduced: view.rigInduced,
      })),
    };

    if (sample.sceneTimeMs - this.lastSnapshotSceneTimeMs >= this.options.fieldSnapshotIntervalMs) {
      this.lastSnapshotSceneTimeMs = sample.sceneTimeMs;
      logged.fields = sample.views.map((view) => ({
        eye: view.eye,
        width: view.fields.total.width,
        height: view.fields.total.height,
        total: encodeField(view.fields.total),
        rigInduced: encodeField(view.fields.rigInduced),
      }));
    }
  }
}

export function downloadJson(value: unknown, filename: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Revoking synchronously can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

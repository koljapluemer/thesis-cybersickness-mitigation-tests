import 'aframe';
import type { Scene, System } from 'aframe';
import { getAudio, getOpticalFlow, getRigKinematics, toSchema, type Mitigation, type Unsubscribe } from '@csm/core';
import { FlexibleToneOutput } from './flexible-tone-output';
import { createOpticalFlowTurnSource } from './optical-flow-turn-source';
import { createRigAngularAccelerationTurnSource } from './rig-angular-acceleration-turn-source';
import { StereoToneOutput } from './stereo-tone-output';
import { TurnDetector } from './turn-detector';
import type { TurnCue, TurnOutput, TurnSignal, TurnSignalSource } from './types';
import { TURN_CUE_PARAMS, TURN_CUES_SPEC } from './turn-cue-params';

export type TurnCueData = {
  /** Where the turn strength comes from; `none` disables detection. */
  source: TurnSourceId | 'none';
  /**
   * How turns are presented: `stereo-tone` plays a tone per detected cue,
   * `flexible-tone` a continuous tone following the smoothed turn strength.
   * With `none` cues are still detected and logged.
   */
  output: 'stereo-tone' | 'flexible-tone' | 'none';
  /** Thresholds and `fullScale` are in the source's unit (`TURN_SOURCE_UNITS`). */
  onThreshold: number;
  offThreshold: number;
  smoothingMs: number;
  toneFrequencyHz: number;
  toneDurationMs: number;
  fadeMs: number;
  gain: number;
  /** `flexible-tone`: smoothed turn strength at which a channel reaches `gain`. */
  fullScale: number;
};

type TurnSourceId = 'optical-flow' | 'rig-angular-acceleration';

/** Unit of each source's turn strength, and so of the thresholds and `fullScale`. */
export const TURN_SOURCE_UNITS: Record<TurnSourceId, string> = {
  'optical-flow': '°/s',
  'rig-angular-acceleration': '°/s²',
};

const SOURCES: Record<TurnSourceId, (sceneEl: Scene) => TurnSignalSource> = {
  'optical-flow': (sceneEl) => createOpticalFlowTurnSource(getOpticalFlow(sceneEl)),
  'rig-angular-acceleration': (sceneEl) => createRigAngularAccelerationTurnSource(getRigKinematics(sceneEl)),
};

const OUTPUTS: Record<Exclude<TurnCueData['output'], 'none'>, (sceneEl: Scene, data: TurnCueData) => TurnOutput> = {
  'stereo-tone': (sceneEl, data) => new StereoToneOutput(getAudio(sceneEl), {
    frequencyHz: data.toneFrequencyHz,
    durationMs: data.toneDurationMs,
    fadeMs: data.fadeMs,
    gain: data.gain,
  }),
  'flexible-tone': (sceneEl, data) => new FlexibleToneOutput(getAudio(sceneEl), {
    frequencyHz: data.toneFrequencyHz,
    fullScale: data.fullScale,
    fadeMs: data.fadeMs,
    gain: data.gain,
  }),
};

export type TurnCueSystem = System<TurnCueData> & {
  /** Called for every accepted turn sample, with its smoothed value. */
  onSignal(listener: (signal: TurnSignal) => void): Unsubscribe;
  /** Called for every detected cue, whether or not the output presented it. */
  onCue(listener: (cue: TurnCue) => void): Unsubscribe;
};

type TurnCueInternals = TurnCueSystem & {
  sceneEl: Scene;
  signalListeners: Set<(signal: TurnSignal) => void>;
  cueListeners: Set<(cue: TurnCue) => void>;
  output: TurnOutput | null;
  unsubscribeSource: Unsubscribe | null;
  teardown(): void;
};

/**
 * Turn cues: a turn-strength source feeds a `TurnDetector`, whose smoothed signal
 * and cues go to an output. Source and output are chosen by the schema; the
 * condition sets that schema (core's settings).
 */
AFRAME.registerSystem(TURN_CUES_SPEC.id, {
  schema: toSchema(TURN_CUE_PARAMS),

  init(this: TurnCueInternals) {
    this.signalListeners = new Set();
    this.cueListeners = new Set();
    this.output = null;
    this.unsubscribeSource = null;
  },

  update(this: TurnCueInternals) {
    this.teardown();

    const data = this.data;

    if (data.source === 'none') {
      return;
    }

    const detector = new TurnDetector({
      onThreshold: data.onThreshold,
      offThreshold: data.offThreshold,
      smoothingMs: data.smoothingMs,
      refractoryMs: data.toneDurationMs,
    });
    const output = data.output === 'none' ? null : OUTPUTS[data.output](this.sceneEl, data);

    this.output = output;
    this.unsubscribeSource = SOURCES[data.source](this.sceneEl).subscribe((sample) => {
      const detection = detector.push(sample);

      if (!detection) {
        return;
      }

      output?.signal(detection.signal);
      this.signalListeners.forEach((listener) => listener(detection.signal));

      if (detection.cue) {
        const cue: TurnCue = {
          sceneTimeMs: sample.sceneTimeMs,
          direction: detection.cue,
          strength: detection.signal.smoothed,
          presented: output?.present(detection.cue) ?? false,
        };
        this.cueListeners.forEach((listener) => listener(cue));
      }
    });
  },

  teardown(this: TurnCueInternals) {
    this.unsubscribeSource?.();
    this.unsubscribeSource = null;
    this.output?.dispose();
    this.output = null;
  },

  onSignal(this: TurnCueInternals, listener: (signal: TurnSignal) => void): Unsubscribe {
    this.signalListeners.add(listener);
    return () => this.signalListeners.delete(listener);
  },

  onCue(this: TurnCueInternals, listener: (cue: TurnCue) => void): Unsubscribe {
    this.cueListeners.add(listener);
    return () => this.cueListeners.delete(listener);
  },
});

export function getTurnCues(sceneEl: Element): TurnCueSystem {
  return (sceneEl as unknown as { systems: Record<string, unknown> }).systems[TURN_CUES_SPEC.id] as TurnCueSystem;
}

export const TURN_CUES: Mitigation = {
  spec: TURN_CUES_SPEC,
  recording(sceneEl) {
    const system = getTurnCues(sceneEl);
    return {
      config: () => ({ ...system.data }),
      record: (sink) => {
        const unsubscribers = [
          system.onSignal((signal) => sink.sample(signal)),
          system.onCue((cue) => sink.event({ type: 'turn-cue', ...cue })),
        ];
        return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
      },
    };
  },
};

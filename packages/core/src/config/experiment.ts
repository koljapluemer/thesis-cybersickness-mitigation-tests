import type { ConditionConfig } from './condition-config';

/** An experiment file (`experiments/*.json`), see `doc/experiments.md`. */
export type Experiment = {
  /** Goes into every log and log file name. */
  id: string;
  /** Keyed by the id participants' URLs carry (`?condition=…`). */
  conditions: Record<string, ConditionConfig>;
};

/** Experiment ids and participant ids end up in file names. */
export const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

/** Condition keys are short and opaque, e.g. `a`, `b`. */
export const CONDITION_KEY_PATTERN = /^[a-z0-9-]+$/;

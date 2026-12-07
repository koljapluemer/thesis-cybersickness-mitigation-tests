import { buildScene } from '../app/build-scene';
import { resolveCondition } from '../config/condition-config';
import type { Catalog } from '../conditions/settings';
import { CONDITION_KEY_PATTERN, ID_PATTERN, type Experiment } from '../config/experiment';
import { downloadJson } from '../optical-flow/session-recorder';
import { mountOverlay } from './overlay';

type Trial = { condition: string; participant: string };

/** The trial from `?condition=…&participant=…`, or why there is none. The known conditions are never named (blinding). */
function readTrial(experiment: Experiment): Trial | string {
  const params = new URLSearchParams(window.location.search);
  const condition = params.get('condition');
  const participant = params.get('participant');

  if (condition === null || !CONDITION_KEY_PATTERN.test(condition) || !Object.hasOwn(experiment.conditions, condition)) {
    return condition === null ? 'The URL has no condition (?condition=…).' : `Unknown condition "${condition}".`;
  }

  if (participant === null || !ID_PATTERN.test(participant)) {
    return participant === null
      ? 'The URL has no participant (&participant=…).'
      : `Participant "${participant}" may only contain letters, digits, - and _.`;
  }

  return { condition, participant };
}

/**
 * An experiment trial: the condition from the URL, fixed and hidden. Entering
 * VR starts the recording, leaving VR stops it and downloads the log; each VR
 * session gives one file.
 */
export async function startExperiment(app: HTMLElement, catalog: Catalog, experiment: Experiment): Promise<void> {
  const trial = readTrial(experiment);

  if (typeof trial === 'string') {
    mountOverlay(app, experiment.id).show(trial, true);
    return;
  }

  const condition = resolveCondition(catalog.registry, experiment.conditions[trial.condition]);
  const { sceneEl, settings, recorder } = await buildScene(app, catalog, condition, null, () => ({
    mode: 'experiment',
    experimentId: experiment.id,
    condition: trial.condition,
    participant: trial.participant,
  }));

  // Never released: nothing can change the condition during the trial.
  settings.lock();

  const overlay = mountOverlay(app, `${experiment.id} · participant ${trial.participant}`);
  overlay.show('Enter VR to start. Leaving VR saves the log.');

  sceneEl.addEventListener('enter-vr', () => {
    recorder.start();
    overlay.show('Recording…');
  });
  sceneEl.addEventListener('exit-vr', async () => {
    if (!recorder.recording) {
      return;
    }

    overlay.show('Saving…');
    const log = await recorder.stop();
    const filename = `${experiment.id}_${trial.participant}_${trial.condition}_${log.startedAt.replaceAll(':', '-')}.json`;
    downloadJson(log, filename);
    overlay.show(`Saved ${filename}. Enter VR again for another recording, or load the next trial's URL.`);
  });
}

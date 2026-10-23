import 'aframe';
import type { Entity, Scene } from 'aframe';
import { getAmbientSound } from '../audio/ambient-sound';
import type { ResolvedCondition } from '../config/condition-config';
import { Settings } from '../conditions/settings';
import type { PresetId } from '../conditions/presets';
import { getInertialAmbience } from '../inertial-ambience/inertial-ambience-system';
import { getInertialSound } from '../inertial-sound/inertial-sound-system';
import { getOpticalFlow } from '../optical-flow/optical-flow-system';
import { FlowSessionRecorder, type RunInfo } from '../optical-flow/session-recorder';
import { MITIGATION_IDS } from '../params/registry';
import { queryEntity } from '../scenes/scene-definition';
import { findScene } from '../scenes/scenes';
import { getTurnCues } from '../turn-cues/turn-cue-system';

export type BuiltScene = {
  sceneEl: Scene;
  settings: Settings;
  recorder: FlowSessionRecorder;
};

/**
 * Builds the `<a-scene>` for the condition: the scene with its motion values
 * and every mitigation system configured from the first frame. Resolves once
 * the scene has loaded, with the settings (later changes) and a recorder.
 */
export function buildScene(app: HTMLElement, condition: ResolvedCondition, presetId: PresetId | null, run: (settings: Settings) => RunInfo): Promise<BuiltScene> {
  const testScene = findScene(condition.scene);
  const mitigations = MITIGATION_IDS
    .map((id) => `${id}="${AFRAME.utils.styleParser.stringify(condition.mitigations[id])}"`)
    .join('\n    ');

  app.innerHTML = `
  <a-scene
    embedded
    renderer="antialias: true; colorManagement: true"
    background="color: #dcecf8"
    vr-mode-ui="enabled: true"
    webxr="referenceSpaceType: ${testScene.referenceSpaceType}"
    optical-flow="fieldHeight: 64"
    ${mitigations}
  >
    <a-entity light="type: ambient; intensity: 0.8; color: #eef6ff"></a-entity>
    <a-entity
      light="type: directional; intensity: 1.2; color: #fff5df"
      position="6 10 3"
    ></a-entity>

    ${testScene.markup(condition.motion)}
  </a-scene>
`;

  const sceneEl = app.querySelector<Scene>('a-scene');

  if (!sceneEl) {
    throw new Error('Scene markup incomplete.');
  }

  return new Promise((resolve) => {
    sceneEl.addEventListener('loaded', () => {
      const motionEl: Entity = queryEntity(sceneEl, testScene.motionSelector);
      const settings = new Settings(sceneEl, motionEl, condition, presetId);
      const recorder = new FlowSessionRecorder(
        sceneEl,
        getOpticalFlow(sceneEl),
        getTurnCues(sceneEl),
        getInertialSound(sceneEl),
        getInertialAmbience(sceneEl),
        getAmbientSound(sceneEl),
        settings,
        { fieldSnapshotIntervalMs: 500, scene: testScene.recording(sceneEl), run: () => run(settings) },
      );

      resolve({ sceneEl, settings, recorder });
    });
  });
}

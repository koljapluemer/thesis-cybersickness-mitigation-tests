import 'aframe';
import type { Entity, Scene } from 'aframe';
import { getAmbientSound } from '../audio/ambient-sound';
import type { ResolvedCondition } from '../config/condition-config';
import { Settings, type Catalog } from '../conditions/settings';
import { getOpticalFlow } from '../optical-flow/optical-flow-system';
import { FlowSessionRecorder, type RunInfo } from '../optical-flow/session-recorder';
import { queryEntity } from '../scenes/scene-definition';
import { findScene } from '../scenes/scenes';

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
export function buildScene(
  app: HTMLElement,
  catalog: Catalog,
  condition: ResolvedCondition,
  presetId: string | null,
  run: (settings: Settings) => RunInfo,
): Promise<BuiltScene> {
  const testScene = findScene(condition.scene);
  const mitigations = catalog.registry.ids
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
      const settings = new Settings(catalog, sceneEl, motionEl, condition, presetId);
      const recorder = new FlowSessionRecorder(
        sceneEl,
        getOpticalFlow(sceneEl),
        catalog.mitigations.map((mitigation) => [mitigation.spec.id, mitigation.recording(sceneEl)] as const),
        getAmbientSound(sceneEl),
        settings,
        { fieldSnapshotIntervalMs: 500, scene: testScene.recording(sceneEl), run: () => run(settings) },
      );

      resolve({ sceneEl, settings, recorder });
    });
  });
}

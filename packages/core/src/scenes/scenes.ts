import type { SceneId } from '../params/scene-motion';
import { BIG_ROOM } from './big-room';
import { CAR_RACE } from './car-race';
import { MOUNTAIN_FLIGHT } from './mountain-flight';
import type { SceneDefinition } from './scene-definition';

/** The test scenes; select order is `SCENE_IDS`'. */
export const SCENES = {
  'mountain-flight': MOUNTAIN_FLIGHT,
  'car-race': CAR_RACE,
  'big-room': BIG_ROOM,
} as const satisfies { [S in SceneId]: SceneDefinition<S, unknown> };

export type TestScene = (typeof SCENES)[SceneId];

/** Per-frame state logged by the scene's recording, see each scene's `frameState`. */
export type SceneFrameState = ReturnType<ReturnType<TestScene['recording']>['frameState']>;

export function findScene(id: SceneId): TestScene {
  return SCENES[id];
}

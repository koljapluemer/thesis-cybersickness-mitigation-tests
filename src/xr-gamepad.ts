import type { Scene } from 'aframe';

/** xr-standard gamepad mapping. */
export const THUMBSTICK_AXES = [2, 3] as const;
/** A on the right controller, X on the left. */
export const PRIMARY_BUTTON = 4;
/** B on the right controller, Y on the left. */
export const SECONDARY_BUTTON = 5;

export type XrGamepad = { handedness: XRHandedness; gamepad: Gamepad };

/** The XR session's controllers with the xr-standard mapping; none outside VR. */
export function xrGamepads(sceneEl: Scene): XrGamepad[] {
  const session = sceneEl.renderer.xr.getSession();
  return Array.from(session?.inputSources ?? [])
    .filter((source) => source.gamepad?.mapping === 'xr-standard')
    .map((source) => ({ handedness: source.handedness, gamepad: source.gamepad as Gamepad }));
}

/** Controllers whose thumbstick a UI uses at the moment; scene input must ignore them. */
const capturedSticks = new Set<XRHandedness>();

export function setStickCaptured(handedness: XRHandedness, captured: boolean): void {
  if (captured) {
    capturedSticks.add(handedness);
  } else {
    capturedSticks.delete(handedness);
  }
}

export function isStickCaptured(handedness: XRHandedness): boolean {
  return capturedSticks.has(handedness);
}

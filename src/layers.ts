/**
 * Render layers beyond the default. three.js reserves layers 1 and 2 for the
 * XR eyes, whose cameras copy the main camera's layers.
 */

/**
 * Geometry that moves with the rig (e.g. a car body around the seat), see
 * `rig-fixed`. The optical flow meter renders it in its own pass, since it is
 * not static in the world.
 */
export const RIG_FIXED_LAYER = 5;

/** The VR settings panel: rendered, but never measured by the optical flow meter. */
export const UI_LAYER = 6;

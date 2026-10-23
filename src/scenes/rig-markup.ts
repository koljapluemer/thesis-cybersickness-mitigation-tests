/**
 * The rig every scene moves: the camera (the head; its parent is the rig, see
 * `src/rig.ts`). `attributes` go on the rig entity, e.g. the component that
 * moves it. Controllers are read from the XR session's input sources.
 */
export function rigMarkup(attributes: string): string {
  return `
    <a-entity id="rig" ${attributes}>
      <a-camera
        fov="60"
        position="0 0 0"
        wasd-controls-enabled="false"
      ></a-camera>
    </a-entity>
  `;
}

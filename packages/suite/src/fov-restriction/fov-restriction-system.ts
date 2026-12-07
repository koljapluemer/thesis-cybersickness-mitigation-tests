import 'aframe';
import type { Scene, System } from 'aframe';
import type { Mesh, ShaderMaterial, Vector3 } from 'three';
import { getRigKinematics, isIntegrable, toSchema, UI_LAYER, type Mitigation, type RigKinematicsSample, type Unsubscribe } from '@csm/core';
import { FOV_RESTRICTION_PARAMS, FOV_RESTRICTION_SPEC } from './fov-restriction-params';
import { FovRestrictor, REST_OUTER_DEG, innerFromOuterDeg } from './fov-restrictor';

const THREE = AFRAME.THREE;
const DEG = Math.PI / 180;

/** Radius of the head-locked occluder sphere, in metres; well beyond the near plane. */
const OCCLUDER_RADIUS_M = 0.5;

export type FovRestrictionData = {
  enabled: boolean;
  /** Smallest outer FOV the cutout contracts to, in degrees. */
  minFovDeg: number;
  /** The rig speed entering the contraction rate is capped here, in m/s. */
  maxSpeedMps: number;
  /** Below this rotation rate and `stationarySpeedMps`, the rig counts as virtually stationary, in °/s. */
  stationaryAngularSpeedDegPerSec: number;
  stationarySpeedMps: number;
};

export type FovRestrictionSample = {
  sceneTimeMs: number;
  /** Outer FOV of the cutout (fully opaque beyond), in degrees. */
  outerFovDeg: number;
  /** Inner FOV (fully transparent within), in degrees. */
  innerFovDeg: number;
  /** Magnitude of the rig's angular velocity, in °/s. */
  angularSpeedDegPerSec: number;
  speedMps: number;
  moving: boolean;
};

export type FovRestrictionSystem = System<FovRestrictionData> & {
  /** Called every frame while enabled. */
  onSample(listener: (sample: FovRestrictionSample) => void): Unsubscribe;
};

type FovRestrictionInternals = FovRestrictionSystem & {
  sceneEl: Scene;
  occluder: Mesh;
  material: ShaderMaterial;
  listeners: Set<(sample: FovRestrictionSample) => void>;
  unsubscribeKinematics: Unsubscribe | null;
  scratch: { velocity: Vector3 };
  step(restrictor: FovRestrictor, sample: RigKinematicsSample, aligned: boolean): void;
  show(outerDeg: number): void;
  teardown(): void;
};

/**
 * Opacity rises linearly in the image plane (with tan θ, θ the angle from the
 * eye's view axis) from 0 at the inner FOV to 1 at the outer FOV, as their
 * soft-edged texture on a plane in front of each eye. The view-space position
 * is per eye in XR, so the cutout is centred on each eye's own axis.
 */
const VERTEX_SHADER = `
varying vec3 vView;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT_SHADER = `
uniform float innerTan;
uniform float outerTan;
varying vec3 vView;
void main() {
  vec3 direction = normalize(vView);
  float forward = -direction.z;
  float alpha = 1.0;
  if (forward > 0.0) {
    float radius = length(direction.xy) / forward;
    alpha = clamp((radius - innerTan) / max(outerTan - innerTan, 1e-4), 0.0, 1.0);
  }
  gl_FragColor = vec4(0.0, 0.0, 0.0, alpha);
}`;

/**
 * Dynamic FOV restriction (Fernandes & Feiner 2016): a black, soft-edged
 * circular cutout in front of each eye contracts while the rig virtually moves
 * and opens again while it stands still (`FovRestrictor`). Driven by the rig's
 * motion only (`rig-kinematics`), not by head motion, as theirs by the gamepad.
 * The occluder is on `UI_LAYER`, so the optical flow meter measures the
 * unrestricted flow; the cutout is logged per frame.
 */
AFRAME.registerSystem(FOV_RESTRICTION_SPEC.id, {
  schema: toSchema(FOV_RESTRICTION_PARAMS),

  init(this: FovRestrictionInternals) {
    this.listeners = new Set();
    this.unsubscribeKinematics = null;
    this.scratch = { velocity: new THREE.Vector3() };
    this.material = new THREE.ShaderMaterial({
      uniforms: { innerTan: { value: 0 }, outerTan: { value: 0 } },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.occluder = new THREE.Mesh(new THREE.SphereGeometry(OCCLUDER_RADIUS_M, 48, 24), this.material);
    this.occluder.layers.set(UI_LAYER);
    this.occluder.renderOrder = 999;
    this.occluder.frustumCulled = false;
    this.occluder.visible = false;
    this.show(REST_OUTER_DEG);
  },

  update(this: FovRestrictionInternals) {
    this.teardown();

    if (!this.data.enabled) {
      return;
    }

    const restrictor = new FovRestrictor(this.data);
    let aligned = false;
    this.occluder.visible = true;
    this.unsubscribeKinematics = getRigKinematics(this.sceneEl).onSample((sample) => {
      this.step(restrictor, sample, aligned);
      aligned = true;
    });
  },

  tick(this: FovRestrictionInternals) {
    // Children of the camera follow the head pose in XR as well.
    const camera = this.sceneEl.camera;

    if (camera && this.occluder.parent !== camera) {
      camera.add(this.occluder);
      camera.layers.enable(UI_LAYER);
    }
  },

  step(this: FovRestrictionInternals, restrictor: FovRestrictor, sample: RigKinematicsSample, aligned: boolean) {
    const angularSpeedDegPerSec = Math.hypot(...sample.angularVelocityRadPerSec) / DEG;
    const speedMps = this.scratch.velocity.fromArray(sample.linearVelocityMps).length();
    const moving = angularSpeedDegPerSec >= this.data.stationaryAngularSpeedDegPerSec || speedMps >= this.data.stationarySpeedMps;

    if (isIntegrable(sample, aligned)) {
      restrictor.step({ angularSpeedDegPerSec, speedMps, moving }, sample.frameDeltaMs / 1000);
    } else {
      restrictor.reset();
    }

    this.show(restrictor.outerDeg);
    const fovSample: FovRestrictionSample = {
      sceneTimeMs: sample.sceneTimeMs,
      outerFovDeg: restrictor.outerDeg,
      innerFovDeg: restrictor.innerDeg,
      angularSpeedDegPerSec,
      speedMps,
      moving,
    };
    this.listeners.forEach((listener) => listener(fovSample));
  },

  show(this: FovRestrictionInternals, outerDeg: number) {
    this.material.uniforms.innerTan.value = Math.tan((innerFromOuterDeg(outerDeg) / 2) * DEG);
    this.material.uniforms.outerTan.value = Math.tan((outerDeg / 2) * DEG);
  },

  teardown(this: FovRestrictionInternals) {
    this.unsubscribeKinematics?.();
    this.unsubscribeKinematics = null;
    this.occluder.visible = false;
    this.show(REST_OUTER_DEG);
  },

  onSample(this: FovRestrictionInternals, listener: (sample: FovRestrictionSample) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  },
});

export function getFovRestriction(sceneEl: Element): FovRestrictionSystem {
  return (sceneEl as unknown as { systems: Record<string, unknown> }).systems[FOV_RESTRICTION_SPEC.id] as FovRestrictionSystem;
}

export const FOV_RESTRICTION: Mitigation = {
  spec: FOV_RESTRICTION_SPEC,
  recording(sceneEl) {
    const system = getFovRestriction(sceneEl);
    return {
      config: () => ({ ...system.data }),
      record: (sink) => system.onSample((sample) => sink.sample(sample)),
    };
  },
};

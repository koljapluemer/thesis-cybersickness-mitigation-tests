"""Offline replay of an optical flow session log.

Re-renders every replayed frame from the logged poses by ray casting the
scene's models (static ones in the world, rig-fixed ones moving with the rig),
recomputes the flow field independently of the browser, and
compares it with the field snapshots measured live. Both flow components are
validated: total (rig + head motion) and rig-induced (rig motion alone).

Usage:
    cd analysis && uv run replay_session.py [optical-flow-<date>.json] [--out DIR] [--all-frames] [--every N]

Without a log argument, the latest `optical-flow-*.json` in the repository's `log/` is used.

Outputs in DIR (default: next to the log, `<log name>-replay/`):
    timeseries.png   live flow measurements, turn signal and turn cues, the inertial sound's lag and the
                     inertial ambience's lag over the session
    frames/*.png     per replayed view: reconstruction | live flow | recomputed flow | |difference|
                     (total flow)
                     (live panels are blank on frames without a live field snapshot)
    replay.mp4       the frames as a video
    validation.json  live vs. recomputed error statistics
    kinematics.png, agreement-*.png, agreement.json
                     rig and head kinematics from the poses and their agreement with the
                     live flow measurement (see pose_flow.py, doc/pose-flow-agreement.md)
"""

from __future__ import annotations

import argparse
import base64
import colorsys
import json
from dataclasses import dataclass
from pathlib import Path

import imageio.v3 as iio
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import trimesh
from PIL import Image, ImageDraw

from pose_flow import analyse as analyse_pose_flow
from session_log import LOG_DIR, REPO_DIR, latest_log, load_log, mat4, mitigation, run_label, session_time_sec

PUBLIC_DIR = REPO_DIR / "packages" / "core" / "public"
COMPONENTS = ("total", "rigInduced")
PANEL_SCALE = 4
# Flow magnitude (deg/s) that maps to full colour saturation in the flow panels.
FLOW_COLOUR_RANGE_DEG_PER_SEC = 60.0


def decode_fields(entry: dict) -> dict[str, np.ndarray]:
    """Logged field snapshot of one view -> {component: [h, w, 4]}."""
    return {
        component: np.frombuffer(base64.b64decode(entry[component]), dtype="<f4").reshape(entry["height"], entry["width"], 4)
        for component in COMPONENTS
    }


@dataclass
class Model:
    """Merged triangles of glTF files, with what the orientation colouring needs per face."""

    mesh: trimesh.Trimesh
    uv: np.ndarray  # per vertex; zeros where untextured
    face_texture: np.ndarray  # per face index into `textures`, -1 = untextured
    face_colour: np.ndarray  # per face base colour factor, RGB 0..1
    textures: list[np.ndarray]


@dataclass
class SceneGeometry:
    static: Model | None  # world coordinates
    rig_fixed: Model | None  # rig coordinates


def load_model(entries: list[tuple[str, np.ndarray]]) -> Model | None:
    """(glTF path under public/, matrix of its root) pairs -> one merged model, None without entries."""
    vertices, faces, uvs, face_texture, face_colour, textures = [], [], [], [], [], []
    offset = 0

    for src, root in entries:
        scene = trimesh.load(PUBLIC_DIR / src.lstrip("/"), force="scene")
        for node in scene.graph.nodes_geometry:
            transform, geometry_name = scene.graph[node]
            geometry = scene.geometry[geometry_name]
            material = geometry.visual.material
            texture = getattr(material, "baseColorTexture", None)
            factor = getattr(material, "baseColorFactor", None)
            colour = np.ones(3) if factor is None else np.asarray(factor[:3], dtype=np.float64) / 255
            uv = getattr(geometry.visual, "uv", None)
            texture_index = -1
            if texture is not None and uv is not None:
                textures.append(np.asarray(texture.convert("RGB"), dtype=np.float32) / 255)
                texture_index = len(textures) - 1
            vertices.append(trimesh.transform_points(geometry.vertices, root @ transform))
            faces.append(geometry.faces + offset)
            uvs.append(uv if texture_index >= 0 else np.zeros((len(geometry.vertices), 2)))
            face_texture.append(np.full(len(geometry.faces), texture_index))
            face_colour.append(np.tile(colour, (len(geometry.faces), 1)))
            offset += len(geometry.vertices)

    if not vertices:
        return None
    return Model(
        mesh=trimesh.Trimesh(vertices=np.concatenate(vertices), faces=np.concatenate(faces), process=False),
        uv=np.concatenate(uvs),
        face_texture=np.concatenate(face_texture),
        face_colour=np.concatenate(face_colour),
        textures=textures,
    )


def load_scene(log: dict) -> SceneGeometry:
    scene = log["scene"]
    return SceneGeometry(
        static=load_model([(model["src"], mat4(model["matrixWorld"])) for model in scene["staticModels"]]),
        rig_fixed=load_model([(model["src"], mat4(model["matrixRig"])) for model in scene["rigFixedModels"]]),
    )


def cast(model: Model | None, origins: np.ndarray, directions: np.ndarray, count: int):
    """Nearest hit per ray: (hit location [n, 3] or NaN, triangle index [n] or -1), in the model's coordinates."""
    locations = np.full((count, 3), np.nan)
    triangles = np.full(count, -1)
    if model is not None:
        hits, ray_index, triangle_index = model.mesh.ray.intersects_location(origins, directions, multiple_hits=False)
        locations[ray_index] = hits
        triangles[ray_index] = triangle_index
    return locations, triangles


def surface_colour(model: Model, locations: np.ndarray, triangles: np.ndarray) -> np.ndarray:
    """Base colour at the hits: factor times texel where textured."""
    colour = model.face_colour[triangles].astype(np.float32)
    textured = model.face_texture[triangles] >= 0
    if textured.any():
        faces = model.mesh.faces[triangles[textured]]
        barycentric = trimesh.triangles.points_to_barycentric(model.mesh.vertices[faces], locations[textured])
        uv = np.einsum("ij,ijk->ik", barycentric, model.uv[faces])
        texel = np.empty((len(uv), 3), dtype=np.float32)
        texture_ids = model.face_texture[triangles[textured]]
        for texture_id in np.unique(texture_ids):
            texture = model.textures[texture_id]
            tex_h, tex_w, _ = texture.shape
            selected = texture_ids == texture_id
            texel[selected] = texture[
                np.clip(((1 - uv[selected, 1]) % 1) * tex_h, 0, tex_h - 1).astype(int),
                np.clip((uv[selected, 0] % 1) * tex_w, 0, tex_w - 1).astype(int),
            ]
        colour[textured] *= texel
    return colour


def scene_state_label(state: dict) -> str:
    return "  ".join(f"{name}={value:.2f}" for name, value in state.items())


def pixel_directions(width: int, height: int, projection: np.ndarray) -> np.ndarray:
    """Eye-space unit view directions of the pixel centres, rows bottom-up (WebGL order)."""
    xs = (np.arange(width) + 0.5) / width * 2 - 1
    ys = (np.arange(height) + 0.5) / height * 2 - 1
    ndc_x, ndc_y = np.meshgrid(xs, ys)
    ndc = np.stack([ndc_x, ndc_y, -np.ones_like(ndc_x), np.ones_like(ndc_x)], axis=-1).reshape(-1, 4)
    eye = ndc @ np.linalg.inv(projection).T
    eye = eye[:, :3] / eye[:, 3:4]
    return eye / np.linalg.norm(eye, axis=1, keepdims=True)


def angle_deg(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.degrees(np.arctan2(np.linalg.norm(np.cross(a, b), axis=1), np.einsum("ij,ij->i", a, b)))


def azimuth_change_deg(prev: np.ndarray, current: np.ndarray) -> np.ndarray:
    """Signed change of eye-space azimuth from prev to current, positive = rightward."""
    p = np.stack([-prev[:, 2], prev[:, 0]], axis=1)  # (forward, right)
    c = np.stack([-current[:, 2], current[:, 0]], axis=1)
    return np.degrees(np.arctan2(p[:, 0] * c[:, 1] - p[:, 1] * c[:, 0], np.einsum("ij,ij->i", p, c)))


def to_eye(view: np.ndarray, points: np.ndarray) -> np.ndarray:
    return points @ view[:3, :3].T + view[:3, 3]


@dataclass
class ViewCast:
    """Nearest surface per pixel of one view, from both models."""

    origins: np.ndarray  # [n, 3] world
    static_hits: np.ndarray  # [n, 3] world, NaN without hit
    static_triangles: np.ndarray  # [n], -1 without hit
    rig_hits: np.ndarray  # [n, 3] rig coordinates
    rig_triangles: np.ndarray
    on_rig: np.ndarray  # [n] bool: the nearest hit is rig-fixed
    on_static: np.ndarray  # [n] bool: the nearest hit is static
    ray_index: np.ndarray  # pixels with any hit
    locations: np.ndarray  # [len(ray_index), 3] world: the nearest hit of those pixels


def cast_view(scene: SceneGeometry, eye_world: np.ndarray, projection: np.ndarray, rig: np.ndarray, width: int, height: int) -> ViewCast:
    """Casts one ray per pixel (rows bottom-up, WebGL order) from the eye pose into both models."""
    count = width * height
    directions = pixel_directions(width, height, projection) @ eye_world[:3, :3].T
    origins = np.repeat(eye_world[:3, 3][None], count, axis=0)
    static_hits, static_triangles = cast(scene.static, origins, directions, count)
    inverse_rig = np.linalg.inv(rig)
    rig_hits, rig_triangles = cast(scene.rig_fixed, to_eye(inverse_rig, origins), directions @ inverse_rig[:3, :3].T, count)
    rig_hits_world = to_eye(rig, rig_hits)

    # Nearest of both; NaN distances (no hit) never win.
    static_distance = np.where(static_triangles >= 0, np.linalg.norm(static_hits - origins, axis=1), np.inf)
    rig_distance = np.where(rig_triangles >= 0, np.linalg.norm(rig_hits_world - origins, axis=1), np.inf)
    on_rig = rig_distance < static_distance
    on_static = ~on_rig & np.isfinite(static_distance)
    ray_index = np.flatnonzero(on_rig | on_static)
    locations = np.where(on_rig[:, None], rig_hits_world, static_hits)[ray_index]
    return ViewCast(origins, static_hits, static_triangles, rig_hits, rig_triangles, on_rig, on_static, ray_index, locations)


def shade_view(scene: SceneGeometry, view: ViewCast, rig: np.ndarray) -> np.ndarray:
    """Base colour with simple Lambert shading, only for orientation: [n, 3], sky colour without hit."""
    colour = np.tile(np.array([0.86, 0.93, 0.97], dtype=np.float32), (len(view.origins), 1))
    light = np.array([6, 10, 3], dtype=np.float64)
    light /= np.linalg.norm(light)
    for model, hits, triangles, mask, to_world in (
        (scene.static, view.static_hits, view.static_triangles, view.on_static, np.eye(3)),
        (scene.rig_fixed, view.rig_hits, view.rig_triangles, view.on_rig, rig[:3, :3]),
    ):
        if not mask.any():
            continue
        normals = model.mesh.face_normals[triangles[mask]] @ to_world.T
        shade = 0.55 + 0.45 * np.abs(normals @ light)
        colour[mask] = surface_colour(model, hits[mask], triangles[mask]) * shade[:, None]
    return colour


def render_view(scene: SceneGeometry, eye_world: np.ndarray, projection: np.ndarray, rig: np.ndarray, width: int, height: int) -> np.ndarray:
    """Colour image [h, w, 3] of the scene from the eye pose, rows bottom-up (see `upscale`)."""
    return shade_view(scene, cast_view(scene, eye_world, projection, rig, width, height), rig).reshape(height, width, 3)


def replay_view(scene: SceneGeometry, frame: dict, previous: dict, view_index: int, width: int, height: int):
    """Returns ({component: flow field [h, w, 4] in the live layout}, colour image [h, w, 3])."""
    view = frame["views"][view_index]
    eye_world = mat4(view["matrixWorld"])
    projection = mat4(view["projectionMatrix"])
    prev_eye_world = mat4(previous["views"][view_index]["matrixWorld"])
    rig = mat4(frame["rigMatrixWorld"])
    prev_rig = mat4(previous["rigMatrixWorld"])
    rig_motion = prev_rig @ np.linalg.inv(rig)  # current -> previous pose of anything fixed to the rig
    rig_prev_eye_world = rig_motion @ eye_world

    hits = cast_view(scene, eye_world, projection, rig, width, height)
    count = width * height
    ray_index, locations = hits.ray_index, hits.locations
    # Where each surface point was in the previous frame: static points stay, rig-fixed ones moved with the rig.
    previous_locations = np.where(hits.on_rig[ray_index, None], to_eye(rig_motion, locations), locations)

    fields = {component: np.tile(np.array([0, 0, -1, 0], dtype=np.float32), (count, 1)) for component in COMPONENTS}

    if len(locations):
        inv_dt = 1000.0 / frame["deltaMs"]
        current = to_eye(np.linalg.inv(eye_world), locations)
        prev = to_eye(np.linalg.inv(prev_eye_world), previous_locations)
        rig_prev = to_eye(np.linalg.inv(rig_prev_eye_world), previous_locations)

        def ndc(eye_points: np.ndarray) -> np.ndarray:
            clip = np.c_[eye_points, np.ones(len(eye_points))] @ projection.T
            return clip[:, :2] / clip[:, 3:4]

        def unit(vectors: np.ndarray) -> np.ndarray:
            return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)

        for component, previous_points in (("total", prev), ("rigInduced", rig_prev)):
            field = fields[component]
            field[ray_index, 0:2] = (ndc(current) - ndc(previous_points)) * inv_dt
            field[ray_index, 2] = angle_deg(unit(previous_points), unit(current)) * inv_dt
            field[ray_index, 3] = azimuth_change_deg(previous_points, current) * inv_dt

    colour = shade_view(scene, hits, rig)
    return {component: field.reshape(height, width, 4) for component, field in fields.items()}, colour.reshape(height, width, 3)


def flow_image(field: np.ndarray) -> Image.Image:
    """Hue = direction of the NDC flow, value = angular speed; background dark grey."""
    height, width, _ = field.shape
    rgb = np.full((height, width, 3), 0.15, dtype=np.float32)
    covered = field[..., 2] >= 0
    direction = (np.arctan2(field[..., 1], field[..., 0]) / (2 * np.pi)) % 1
    value = np.clip(field[..., 2] / FLOW_COLOUR_RANGE_DEG_PER_SEC, 0, 1)
    for y, x in zip(*np.nonzero(covered)):
        rgb[y, x] = colorsys.hsv_to_rgb(direction[y, x], 1.0, 0.25 + 0.75 * value[y, x])
    image = upscale(rgb)
    draw_arrows(image, field)
    return image


def draw_arrows(image: Image.Image, field: np.ndarray, step: int = 8) -> None:
    height, width, _ = field.shape
    draw = ImageDraw.Draw(image)
    # Arrow length: NDC flow over 0.1 s, drawn in panel pixels.
    for y in range(step // 2, height, step):
        for x in range(step // 2, width, step):
            if field[y, x, 2] < 0:
                continue
            cx, cy = (x + 0.5) * PANEL_SCALE, (height - y - 0.5) * PANEL_SCALE
            dx = field[y, x, 0] * 0.1 * width / 2 * PANEL_SCALE
            dy = -field[y, x, 1] * 0.1 * height / 2 * PANEL_SCALE
            draw.line([(cx, cy), (cx + dx, cy + dy)], fill=(255, 255, 255), width=1)
            draw.ellipse([cx - 1, cy - 1, cx + 1, cy + 1], fill=(255, 255, 255))


def difference_image(live: np.ndarray, replayed: np.ndarray) -> Image.Image:
    both = (live[..., 2] >= 0) & (replayed[..., 2] >= 0)
    mismatch = (live[..., 2] >= 0) != (replayed[..., 2] >= 0)
    diff = np.where(both, np.abs(live[..., 2] - replayed[..., 2]), 0)
    rgb = np.zeros(live.shape[:2] + (3,), dtype=np.float32)
    rgb[..., 0] = np.clip(diff / 5.0, 0, 1)  # full red at 5 deg/s error
    rgb[..., 1] = rgb[..., 0]
    rgb[mismatch] = (1, 0, 1)  # coverage disagreement
    return upscale(rgb)


def upscale(rgb: np.ndarray) -> Image.Image:
    image = Image.fromarray((np.flipud(np.clip(rgb, 0, 1)) * 255).astype(np.uint8))
    return image.resize((image.width * PANEL_SCALE, image.height * PANEL_SCALE), Image.NEAREST)


def composite(panels: list[Image.Image], caption: str) -> Image.Image:
    header = 22
    width = sum(panel.width for panel in panels) + 4 * (len(panels) - 1)
    image = Image.new("RGB", (width, panels[0].height + header), (0, 0, 0))
    ImageDraw.Draw(image).text((6, 5), caption, fill=(255, 255, 255))
    x = 0
    for panel in panels:
        image.paste(panel, (x, header))
        x += panel.width + 4
    return image


def plot_timeseries(log: dict, path: Path) -> None:
    frames = [frame for frame in log["frames"] if frame["flow"] is not None]
    t = np.array([frame["timeMs"] / 1000 for frame in frames])
    combined = [frame["flow"]["combined"] for frame in frames]
    plotted = [(section, plot) for mitigation_id, plot in MITIGATION_PLOTS.items() if (section := mitigation(log, mitigation_id))]
    figure, axes = plt.subplots(3 + len(plotted), 1, figsize=(12, 3 * (3 + len(plotted))), sharex=True, squeeze=False)
    axes = axes[:, 0]

    axes[0].plot(t, [c["total"]["meanDegPerSec"] for c in combined], label="total mean")
    axes[0].plot(t, [c["rigInduced"]["meanDegPerSec"] for c in combined], label="rig-induced mean", linestyle="--")
    axes[0].set_ylabel("deg/s")
    axes[0].legend()

    for index, band in enumerate(combined[0]["total"]["bands"] if combined else []):
        label = f"{band['minEccentricityDeg']}–{band['maxEccentricityDeg']}°"
        axes[1].plot(t, [c["total"]["bands"][index]["meanDegPerSec"] for c in combined], label=label)
    axes[1].set_ylabel("deg/s by eccentricity")
    axes[1].legend()

    axes[2].plot(t, [c["coverage"] for c in combined], color="C0")
    axes[2].set_ylabel("coverage", color="C0")
    axes[2].set_ylim(0, 1.05)
    frame_time_axis = axes[2].twinx()
    frame_time_axis.plot(t, [frame["deltaMs"] for frame in frames], color="C1", alpha=0.5)
    frame_time_axis.set_ylabel("frame time (ms)", color="C1")
    for axis, (section, plot) in zip(axes[3:], plotted):
        plot(log, section, axis)
    axes[-1].set_xlabel("session time (s)")

    for event in log["events"]:
        for axis in axes:
            axis.axvline(event["timeMs"] / 1000, color="grey", linestyle=":")
        axes[0].annotate(event["type"], (event["timeMs"] / 1000, axes[0].get_ylim()[1]), fontsize=8)

    figure.tight_layout()
    figure.savefig(path, dpi=110)
    plt.close(figure)


# Unit of each turn source's strength, as `TURN_SOURCE_UNITS` in `turn-cue-system.ts`.
TURN_SOURCE_UNITS = {"optical-flow": "deg/s", "rig-angular-acceleration": "deg/s²"}


def plot_turn_signal(log: dict, section: dict, axis: plt.Axes) -> None:
    """Turn-strength signal of the cue detector (positive = left), thresholds and cues."""
    config = section["config"]
    frames = log["frames"]
    signals = section["samples"]
    if signals and frames:
        t = session_time_sec(log, [signal["sceneTimeMs"] for signal in signals])
        axis.plot(t, [signal["strength"] for signal in signals], color="C0", alpha=0.35, label="raw")
        axis.plot(t, [signal["smoothed"] for signal in signals], color="C0", label="smoothed")
    for sign in (1, -1):
        axis.axhline(sign * config["onThreshold"], color="C3", linestyle="--", linewidth=0.8)
        axis.axhline(sign * config["offThreshold"], color="C3", linestyle=":", linewidth=0.8)
    for event in section["events"]:
        colour = "C2" if event["direction"] == "left" else "C1"
        axis.axvline(event["timeMs"] / 1000, color=colour, alpha=0.8 if event["presented"] else 0.3)
    unit = TURN_SOURCE_UNITS.get(config["source"], "")
    axis.set_ylabel(f"turn {config['source']} {unit} (+left)\nrun: {run_label(log)} (output: {config['output']})")
    axis.legend(loc="upper right")


def plot_inertial_sound(log: dict, section: dict, axis: plt.Axes) -> None:
    """Deflection of the inertial sound's source.

    Under `motion: rotation` the lag (sphere lag × lagGain, rig frame, +left, deg)
    and the source's head-frame azimuth; under `translation` the offset (mass
    offset × offsetGain, rig frame, cm). The azimuth is left out there: around
    the rest position straight below, it is ill-defined and jumps.
    """
    config = section["config"]
    frames = log["frames"]
    samples = section["samples"]
    rev = "revving" if config["revWithLag"] else "constant timbre"
    timing = f"T={config['naturalPeriodMs'] / 1000:g}s, ζ={config['dampingRatio']:g}"
    translation = config["motion"] == "translation"
    if translation:
        axis.set_ylabel(f"inertial sound (cm)\ntranslation, {timing}, ×{config['offsetGain']:g}, {rev}")
    else:
        axis.set_ylabel(f"inertial sound (deg)\nrotation, {timing}, ×{config['lagGain']:g}, {rev}")
    if not samples or not frames:
        axis.text(0.5, 0.5, "inertial sound disabled", transform=axis.transAxes, ha="center", va="center")
        return
    t = session_time_sec(log, [sample["sceneTimeMs"] for sample in samples])
    if translation:
        offset_cm = 100 * np.array([sample["offsetRigM"] for sample in samples])
        for index, name in enumerate(("right (x)", "up (y)", "back (z)")):
            axis.plot(t, offset_cm[:, index], label=f"offset {name}")
    else:
        lag = np.array([sample["lagRotationVectorDeg"] for sample in samples])
        position = np.array([sample["sourcePositionHead"] for sample in samples])
        for index, name in enumerate(("pitch (x)", "yaw (y)", "roll (z)")):
            axis.plot(t, lag[:, index], label=f"lag {name}")
        # Azimuth in the head frame (x right, -z forward), positive = left.
        axis.plot(t, np.degrees(np.arctan2(-position[:, 0], -position[:, 2])), color="grey", alpha=0.6, label="source azimuth (head, +left)")
    axis.legend(loc="upper right")


def plot_inertial_ambience(log: dict, section: dict, axis: plt.Axes) -> None:
    """Signed lag of the ambient sources (sphere lag × lagGain, signed by `swing`; rig frame, +left, deg).

    Under `effect: rotation` the sources are turned by it; under `loudness` their levels are tilted,
    and the tilt's left/right component (dB, +right) is drawn on a second axis.
    """
    config = section["config"]
    samples = section["samples"]
    timing = f"T={config['naturalPeriodMs'] / 1000:g}s, ζ={config['dampingRatio']:g}"
    axis.set_ylabel(f"inertial ambience (deg)\n{config['effect']}, {config['swing']}, {timing}, ×{config['lagGain']:g}")
    if not samples or not log["frames"]:
        axis.text(0.5, 0.5, "inertial ambience disabled", transform=axis.transAxes, ha="center", va="center")
        return
    t = session_time_sec(log, [sample["sceneTimeMs"] for sample in samples])
    lag = np.array([sample["lagRotationVectorDeg"] for sample in samples])
    for index, name in enumerate(("pitch (x)", "yaw (y)", "roll (z)")):
        axis.plot(t, lag[:, index], label=f"lag {name}")
    axis.legend(loc="upper left")
    if config["effect"] == "loudness":
        tilt_axis = axis.twinx()
        tilt = np.array([sample["loudnessTiltDb"] for sample in samples])
        tilt_axis.plot(t, tilt[:, 0], color="black", linewidth=1, label="tilt right (x)")
        tilt_axis.set_ylabel(f"loudness tilt (dB), max ±{config['maxGainDb']:g}")
        tilt_axis.legend(loc="upper right")


def plot_fov_restriction(log: dict, section: dict, axis: plt.Axes) -> None:
    """Outer and inner FOV of the restrictor's cutout (deg); shaded while the rig counts as virtually moving."""
    config = section["config"]
    samples = section["samples"]
    axis.set_ylabel(f"FOV restriction (deg)\nmin {config['minFovDeg']:g}°")
    if not samples or not log["frames"]:
        axis.text(0.5, 0.5, "FOV restriction disabled", transform=axis.transAxes, ha="center", va="center")
        return
    t = session_time_sec(log, [sample["sceneTimeMs"] for sample in samples])
    axis.plot(t, [sample["outerFovDeg"] for sample in samples], label="outer (opaque beyond)")
    axis.plot(t, [sample["innerFovDeg"] for sample in samples], label="inner (clear within)")
    axis.fill_between(t, 0, 1, where=[sample["moving"] for sample in samples], transform=axis.get_xaxis_transform(), color="grey", alpha=0.15, label="moving")
    axis.legend(loc="upper right")


# One timeseries row per mitigation in the log, keyed by its id.
MITIGATION_PLOTS = {
    "fov-restriction": plot_fov_restriction,
    "turn-cues": plot_turn_signal,
    "inertial-sound": plot_inertial_sound,
    "inertial-ambience": plot_inertial_ambience,
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("log", type=Path, nargs="?", help=f"session log (default: latest in {LOG_DIR})")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--all-frames", action="store_true", help="replay every frame, not only those with live field snapshots")
    parser.add_argument("--every", type=int, default=1, help="with --all-frames: replay every N-th frame")
    args = parser.parse_args()
    args.log = args.log or latest_log()
    print(f"log: {args.log}")

    log = load_log(args.log)
    out = args.out or args.log.with_name(args.log.stem + "-replay")
    (out / "frames").mkdir(parents=True, exist_ok=True)

    measured = [frame for frame in log["frames"] if frame["flow"] is not None]
    duration = log["frames"][-1]["timeMs"] / 1000 if log["frames"] else 0
    mitigations = ", ".join(f"{mitigation_id} ({len(section['samples'])} samples, {len(section['events'])} events)" for mitigation_id, section in log["mitigations"].items())
    print(f"scene {log['scene']['id']}: {len(log['frames'])} frames over {duration:.1f}s, {len(measured)} measured, events: {log['events']}")
    print(f"mitigations: {mitigations or 'none'}")

    plot_timeseries(log, out / "timeseries.png")
    for name, pair in analyse_pose_flow(log, out)["pairs"].items():
        if "skipped" in pair:
            continue
        statistics = pair["statistics"]
        line = f"{name}: r {statistics['pearsonR']['value']:.3f}, CCF peak lag {pair['ccfPeakLagMs']:.0f} ms"
        if pair["sameUnits"]:
            line += f", CCC {statistics['concordanceCcc']['value']:.3f}, bias {statistics['bias']['value']:.2f} °/s"
        print(line)
    scene = load_scene(log)

    replay = []
    for index, frame in enumerate(log["frames"]):
        previous = log["frames"][index - 1] if index > 0 else None
        if frame["flow"] is None or previous is None or previous["frame"] != frame["frame"] - 1:
            continue
        if "fields" in frame or (args.all_frames and index % args.every == 0):
            replay.append((frame, previous))

    errors = []
    video_frames = []
    for number, (frame, previous) in enumerate(replay):
        live_fields = {entry["eye"]: decode_fields(entry) for entry in frame.get("fields", [])}
        for view_index, view in enumerate(frame["views"]):
            width, height = view["fieldWidth"], view["fieldHeight"]
            replayed, colour = replay_view(scene, frame, previous, view_index, width, height)
            live = live_fields.get(view["eye"])
            blank = Image.new("RGB", (width * PANEL_SCALE, height * PANEL_SCALE), (40, 40, 40))
            panels = [upscale(colour), blank, flow_image(replayed["total"]), blank]
            caption = (
                f"frame {frame['frame']}  t={frame['timeMs'] / 1000:.2f}s  {scene_state_label(frame['sceneState'])}  "
                f"eye={view['eye']}  live mean={frame['flow']['views'][view_index]['total']['meanDegPerSec']:.1f}°/s"
            )
            if live is not None:
                covered_live = live["total"][..., 2] >= 0
                covered_replayed = replayed["total"][..., 2] >= 0
                both = covered_live & covered_replayed
                error = {
                    "frame": frame["frame"],
                    "eye": view["eye"],
                    "coverageAgreement": float(np.mean(covered_live == covered_replayed)),
                }
                for component in COMPONENTS:
                    speed_error = np.abs(live[component][..., 2] - replayed[component][..., 2])[both]
                    horizontal_error = np.abs(live[component][..., 3] - replayed[component][..., 3])[both]
                    error[component] = {
                        "absErrorMedian": float(np.median(speed_error)),
                        "absErrorP95": float(np.percentile(speed_error, 95)),
                        "horizontalAbsErrorMedian": float(np.median(horizontal_error)),
                        "liveMean": float(np.mean(live[component][..., 2][both])),
                        "replayedMean": float(np.mean(replayed[component][..., 2][both])),
                    }
                errors.append(error)
                panels = [upscale(colour), flow_image(live["total"]), flow_image(replayed["total"]), difference_image(live["total"], replayed["total"])]
                caption += f"  |err| median={error['total']['absErrorMedian']:.2f}°/s"
            image = composite(panels, caption)
            image.save(out / "frames" / f"{frame['frame']:07d}-{view['eye']}.png")
            video_frames.append(np.asarray(image))
        print(f"\rreplayed {number + 1}/{len(replay)}", end="", flush=True)
    print()

    if video_frames:
        size = video_frames[0].shape
        fps = max(1, round(len(replay) / duration)) if duration else 1
        iio.imwrite(out / "replay.mp4", [f for f in video_frames if f.shape == size], fps=fps, codec="libx264", macro_block_size=1)

    def median_of(component: str, key: str) -> float | None:
        return float(np.median([e[component][key] for e in errors])) if errors else None

    summary = {
        "snapshots": len(errors),
        "coverageAgreementMean": float(np.mean([e["coverageAgreement"] for e in errors])) if errors else None,
        **{
            component: {key: median_of(component, key) for key in ("absErrorMedian", "absErrorP95", "horizontalAbsErrorMedian")}
            for component in COMPONENTS
        },
        "perSnapshot": errors,
    }
    (out / "validation.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps({key: value for key, value in summary.items() if key != "perSnapshot"}, indent=2))
    print(f"written to {out}")


if __name__ == "__main__":
    main()

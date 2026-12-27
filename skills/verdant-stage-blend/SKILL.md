---
name: verdant-stage-blend
description: "Blend overlapping arena environments and restore the previous stage cleanly. Use for lighting transitions, fog and sky layers, ultimate takeovers, background restoration, 场景变换、领域覆盖、黑日降临、环境过渡、场景还原."
---

# Layered stage transitions

When a short eclipse crosses a longer frost effect, the frost may still be alive when the light returns. Keep one clock and preserve that history.

## Build the transition

1. Record the unmodified base state once. Inspect lighting, sky, distant scenery, reflections, fog and ambience. Decide which properties belong to the environment. Leave character shading, combat indicators, camera controls and local impact effects separately adjustable.
2. Give each cast a unique `id` other than `base`, plus `start`, `end`, `priority`, `enter` and `exit` in seconds or unitless priority. All ramps are **inside** [start, end). Zero-length ramps cut immediately. Short effects with overlapping ramps may never reach full opacity.
3. Sample `stageMix(layers,t)` from [blend.mjs](scripts/blend.mjs). The highest priority takes its eased share, then each lower layer takes a share of what remains. A later start wins ties. Identical priorities and times retain array order. The base receives the remainder. Track expiry even for a hidden layer.
4. Use `blendVector(weights, palette)` on linear colors, fog coefficients or other same-unit vectors. Provide an array for every id and for `base`. Convert sRGB assets to linear space before mixing, then encode the result once. For sky textures blend at the shading stage. Update reflections and the sky from the same weights.
5. Preload only the textures needed by the next transition. Release obsolete render targets and stop outgoing ambience when all owners have left. Keep the original audio preference intact. A seek should select the right frame without playing the activation sound.

## Check interruptions

Run `node scripts/example.mjs` in this directory. Inspect five frames in the host game: neutral, first domain visible, second over first, first revealed and return to neutral. Try the same test with the first expiring under the second, with a zero-length fade, and after a resize. Verify unchanged UI contrast and no flash of the base sky between overlaps. Compare final fog and lights numerically with the original capture.

> 用 $verdant-stage-blend 处理霜夜中途出现的黑日。黑日消散时恢复仍有效的霜夜，过期后再回原景，不改角色和血条。

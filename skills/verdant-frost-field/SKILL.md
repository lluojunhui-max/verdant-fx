---
name: verdant-frost-field
description: "Create a one-sided frost field with inward freeze and outward shatter waves rooted in battle events. Use for world-space status zones, area effects, mirrored formations, enemy debuffs, 冰极之域、半场领域、区域减益、冰冻牵引、破冰冲击."
---

# Frost field

Show who owns the field, who is exposed and what just happened to a specific target. Preserve the game's existing target rules, freeze chance and duration.

## Define the territory

1. Inspect the arena origin and facing convention. Convert positions into board coordinates. In [field.mjs](scripts/field.mjs), X crosses the center line and positive Z points toward the viewer. Supply the caster's side as -1 for left or +1 for right. `enemy:true` selects the opposite half. For a rotated board use its inverse transform first.
2. Store one instance per cast with start, end, extent and owner. Sample `fieldAt(field, events, t, x, z)` at a world point. Its three channels are in [0,1]. Coverage eases across the shore and fades before expiry. Keep gameplay eligibility in the resolver. The artist's feathered edge must never change a damage roll.
3. Feed coverage to roughness, grazing light and low mist. Preserve shadows and contact with the ground. Let ice reach the base of a unit. Leave its face, status and HP readable. Keep a harmful field low around exposed feet so its silhouette stays distinct from a protective shell.

## Connect freeze and break

- For each resolved freeze append `{at, x, z, broken:false}` in seconds and world units. Store the exact location at the moment of contact. Draw inward streaks using `bind`. They converge approximately 0.33 s after the event. If using the supplied `sealAge` adapter, a freeze on shard zero is valid.
- On a real ice break append `{at, x, z, broken:true}` at the break point. Use `shatter` for an outward specular surge and a short release of fragments. A sample 1.75 units away peaks about 100 ms after the center. Different arena scales need equivalent speed adjustments.
- Keep event lists scoped to the instance. On a new cast or side swap, retire outgoing emitters and reset the list. During scrubbing reconstruct active events from the recorded history. For dense grids prepare the event list once per frame or port the distance formula to the shader.

## Check

Run `node scripts/example.mjs` here. Inspect both sides at the same clock with the camera reversed. Verify silence before freeze, inward travel, outward travel, and zero residual influence after expiry. Test an event across the center line and an unrelated shield breaking nearby. Neither should trigger ice on this field.

> 用 $verdant-frost-field 让敌方半场结霜，冰冻向命中点收束，破冰从原处反冲。调换站位后仍只作用在对方。

---
name: verdant-cast-motion
description: "Animate a caster and a struck target on a shared timeline using named joints, offset sleeves and planted recoil. Use for stylized 3D character gestures, idle blinking, release timing, 蒙皮、施法动作、挥袖、受击反馈、待机点头、动作僵硬."
---

# Cast and recoil

Give the viewer a clear handoff from anticipation to release to impact. For a downward attack, the target should absorb force through its support before the head settles.

## Map a rig

1. Inspect the actual hierarchy, bind pose, bone axes and animation mixer. Identify the spine, head, sleeves or upper arms, wrists, attachment socket and a grounded target root. Measure rest length and check the two facing directions. If the model has no joints, use separate rigid parts with real pivots or document the need for rigging. Never stretch the full silhouette to fake a shoulder turn.
2. Sample [cast.mjs](scripts/cast.mjs) with `gestureAt(seconds, facing, stillness)`. Facing is -1 or +1. Stillness ranges from 0 to 1 and reduces root motion. At 1 it also holds the upper body. For an entirely locked target, skip the target layer. Keep idle blinks separate with `blinkAt(numericActorId, t, slot)`.
3. The returned transform objects describe a **reference rig**, in radians and arbitrary world units. The spine includes a nominal Y of 0.22 and the sleeves have a rest spread. For another rig subtract the matching neutral offsets, scale distances to the rig, convert axes, and compose rotations with its local bind or animation pose. Apply once per frame after the mixer. Never add onto yesterday's transform.
4. Sample actor and target from the same cast clock. In this example the hand releases at 1.235 s. The three impacts arrive at 1.760, 2.391 and 3.584 s. The leading sleeve follows the torso by 36 ms, the other by 89 ms. Give the hand a stable aim at release and let cloth overshoot after the cut. Use the game's own timestamps if they differ.
5. Plant the base on contact. Compress it briefly, then let the crown follow. The final hit carries more weight. Adapt the displacement to maintain ground contact and keep chain hits from expanding the entire root swing. On interruption, blend back to the underlying pose without leaving an old offset on the model.

## Check

Run `node scripts/example.mjs` here. Watch the full attack at normal speed and step through release, first contact, +60 ms, +190 ms and recovery. Compare both facings and frozen vs active targets at gameplay scale. Check hands against hair and sleeves, feet against the floor, and weapon sockets at release. Repeating a seek to the same time must produce the same pose.

> 用 $verdant-cast-motion 让施法时双袖有先后，手落下才发招。受击先压低再回弹，别让整个人一直左右晃。

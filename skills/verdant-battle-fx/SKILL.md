---
name: verdant-battle-fx
description: "Build and review directional water, light and ice shields in WebGL or Three.js. Use for local ripples, particle fronts, cumulative fracture, shield overflow, contact replay, 水纹盾、粒子光盾、冰盾、裂痕、破盾、护盾受击. Includes a portable hit-trace validator."
---

# Verdant Battle FX

Start from one visible cause and its consequence. For example, the last projectile touches the shell at the upper left. The crack starts there, reaches the rim, then releases fragments. Pick a camera distance where a player can see that sequence.

## Connect to the host game

1. Inspect one working attack, the combat resolver, hit result, renderer clock, camera and cleanup path. Identify which side owns hit points and random rolls. Reuse those decisions. Keep existing stats, elemental rules, sounds and accepted materials unless the brief changes them.
2. Draw the skill as a short sequence of events. Decide which effects happen per cast, per salvo, per target and per contact. Put the release on the hand, weapon or emitter at the intended animation frame. Give each contact a time, surface point, outward normal and result. Read [the event contract](references/events.md) if adding a trace or debugging mismatched damage.
3. Choose the response in [the material recipes](references/materials.md). Test one hit near the rim, two hits on the same spot and a break at a different spot before adding extra particles. Preserve the attacker's silhouette, the target's face and the HP display.
4. Drive the visual clock with elapsed seconds. Resolve all events crossed since the previous frame. During scrubbing, reconstruct persistent state silently and sample transient effects by age. Stop timers, clear stale cast state and release owned GPU resources on removal.
5. Check the intended resolution and one narrow viewport. Inspect charge, release, contact, maximum response and recovery at normal speed, then step the frame on each side of contact. Compare the same deterministic fight at different refresh rates. Include a frame hitch across multiple contacts and a rewind before the first fracture.

## Choose the smallest useful change

- For a visual request, use the existing combat results. Keep real misses, blocks and knockouts distinct.
- When splitting damage, preserve the specified total unless the brief explicitly changes it. Keep the game's existing trigger scope for buffs, resource gain and status rolls.
- When adding a field, separate its owner, area and lifetime from individual hit effects. Verify entry, a real interaction, replacement and cleanup.
- For an art review, show matched images or a short replay. State what was actually seen and what remains untested.

From this skill directory run `node scripts/check-trace.mjs references/storm.json`. The sample checks 16 hits on one shield. Replace the last argument with your own trace. This needs Node.js and no packages. Examine the actual rendered result separately.

## Example requests

- “Use $verdant-battle-fx to make the fourth hit break the ice from the actual point of impact. Keep the first three cracks visible.”
- “用 $verdant-battle-fx 改冰盾，前三次命中的裂口都要保留，第四次从实际落点崩开。回看不能重复扣血。”

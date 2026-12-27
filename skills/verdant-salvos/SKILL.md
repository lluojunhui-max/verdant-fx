---
name: verdant-salvos
description: "Implement multi-projectile attacks with shared release frames, staggered contacts and correct damage. Use for WebGL games, turn-based attacks, barrage timing, missed impacts, split damage, 冰晶风暴、四轮齐射、多段命中、伤害分摊、逐发反馈."
---

# Crystal salvos

Keep the hand gesture, the projectiles and the combat result on a single clock. A volley should read as a single release even when the impacts arrive on different frames.

## Start with the resolver

1. Trace a single attack through the action, target choice, defense roll, shield, HP and visual callbacks. Check whether the game defines damage **per cast** or **per projectile**. Preserve that rule. Keep action rewards and costs at their original scope.
2. Use [salvo.mjs](scripts/salvo.mjs) as a dependency-free reference. `schedule({budget:1603})` returns 16 contacts with a fixed combined amount. The first three take 101 each, the rest take 100 each. For per-hit scaling use the existing formula at contact resolution instead.
3. Record the hit list once. `stormPlan(pool, random, defense, strike)` accepts living units with unique `i`, integer `hp` and `shield`. Use the game's seeded random function in [0, 1). Return `{miss, immune}` from defense once per chosen unit. Return `{dmg, ward, saved, backwash, shatter}` from strike, using zero for unused amounts. Keep callbacks pure. The temporary bodies share nested state. Apply the returned per-unit totals once in the resolver.
4. Use separate rolls for any status the game already has. `freezeContact` illustrates a 10% roll on contacts that reach HP. Its zero-based result may be 0, so test for `undefined`. Never roll again during a replay.

## Stage the burst

- Gather four distinct tips around the emitter before the gesture peaks. Store the four positions on release. Move each along a straight segment to its assigned contact. Calculate speed from distance and travel time. A target removed between bursts drops out of the next draw.
- Start the four bursts at 0.590, 1.783, 2.895 and 3.951 seconds. Every projectile in a burst starts together. Their arrivals differ by 0, 35, 68 and 104 milliseconds. Align the silhouette change to release, and contact light, sound and shield response to arrival.
- During a long frame, dispatch all crossings in `(previous, now]`. Rebuild persistent marks silently on seek. Limit stacked audio peaks without deleting damage events. A shot passing through a broken shield should hit the body at its own point.

## Check

Run `node scripts/example.mjs` inside this folder. Then compare at 30 and 60 fps, with a 250 ms gap over the first burst and a rewind before contact. Count 4 releases and 16 contacts for a surviving target. Also verify a miss, a mid-volley knockout and the last living enemy falling early. Report the actual counts and any mismatch in the render.

> 用 $verdant-salvos 给原有远程攻击做四轮齐射，每轮四枚同时从掌前发射，逐发受击，总伤害守恒。

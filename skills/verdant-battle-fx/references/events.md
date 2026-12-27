# Event timing and damage

Use seconds from cast start. Keep the sequence stable when two events share the same time. The examples use a single stationary target and integer damage after mitigation.

```json
{
  "shield": 100,
  "budget": 140,
  "cues": [
    {"type":"cast","at":0},
    {"type":"release","at":0.4,"salvo":0},
    {"type":"contact","at":0.8,"launch":0.4,"i":0,"salvo":0,
     "normal":[0,0,1],"damage":140,"absorbed":100,"direct":40,
     "remaining":0,"breaks":true},
    {"type":"break","at":0.8,"i":0}
  ]
}
```

Run `node scripts/check-trace.mjs trace.json`. This portable format assumes available HP can accept the overflow. Cap the incoming damage against remaining shield plus HP before exporting a lethal contact. For a miss, export zero damage. Use one trace per target if the game has multiple recipients. Number contacts locally from zero in time order and include only releases that hit the traced target. A new shield starts a new trace.

## Release versus arrival

The four release offsets from the game are `0, 1.193, 2.305, 3.361` seconds. The demo shifts the first release to 0.59 s. Within each burst, all four crystals share one release time. Arrival offsets from the first contact are `0, .035, .068, .104` seconds. The first impact lands at 0.97 s. Keep paths direct by interpolating along a single segment to the recorded hit. Calculate speed separately for each endpoint.

For a fixed integer budget B split over N contacts, assign `floor(B / N)` to each and distribute the remaining points once. If the design already specifies damage per projectile, retain it. For shield S and contact damage D, absorb `min(S, D)`. Emit break once when a positive absorption reduces S to zero. Apply any overflow to the target. Resolve defeat before picking the next target. For a locked salvo, define what happens to projectiles already in flight.

## Playback

| Situation | Renderer | Side effects |
| --- | --- | --- |
| Forward tick | Sample at the new time | Dispatch each event in (previous, now] once |
| Paused | Keep the same age and geometry | Silence repeated cues |
| Seek | Clear transient state and reconstruct accumulated damage to time t | Suppress sound, haptics and HP commits |
| New cast hitting the same shield | Give the move its own clock and retain the shield ledger | Preserve the old cracks until replacement |
| New shield | Reset fracture memory and invalidate old contacts | Give the new instance a different ID |

For real-time play, the authoritative combat process owns damage and statuses. The visual transport can replay a stored result without having access to a player profile.

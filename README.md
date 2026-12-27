# Verdant FX

**One attack, three shields.** Freeze the action and switch materials at the same instant. Water carries the impact outward, light sheds particles, and ice remembers every crack.

[![Water ripples, light particles and ice fractures reacting to the same four hits](docs/shields.webp)](docs/shields.webp)

**[Download the offline demo](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/docs/index.html)** · [中文说明](README.zh-CN.md) · [Agent Skill](skills/verdant-battle-fx/SKILL.md) · [Game trailer](https://x.com/MRLUOLUO2/status/2137249447155573132)

These effects grew out of *Verdant Duel*, a turn-based game we rebuilt in 3D. Early on, the shield would light up everywhere. From the other side of the arena it was hard to tell where a shot landed. We started tracking the exact surface contact, then asked what each material would do with that point.

## Try a controlled comparison

Open the downloaded **index.html** in a WebGL 2 browser. The file includes Three.js, shaders and a procedural lotus. It runs offline. Switch English and Chinese in the top right.

1. Choose **Cascade**. Pause at **3.72 s**. The first three hits have landed. Switch between Water, Light and Ice without moving the timeline.
2. Set speed to **0.25×** and advance past **4.33 s**. Watch where the last projectile touches the shell and where the break starts.
3. Tap the shield to aim all shots at one point. Tap outside to restore the original pattern. Try **Crystal storm** for four simultaneous projectiles per release, sixteen contacts in total.

| Material | What persists | What gives way |
| --- | --- | --- |
| [Water](src/fx/orbit-liquid-shield.js) | Drifting highlights and short-lived displacement on a refractive film | A tear propagates from the final hit and sheds [ballistic droplets](src/fx/orbit-rupture.js) |
| [Light](src/fx/orbit-light-shield.js) | 10,600 seeded points with individual timing and brightness | The points detach in order of distance from the impact |
| [Ice](src/fx/orbit-ice-plates.js) | Local dents, raised fracture edges, volume grain and mist | 68 plates separate along shared boundaries and reveal their thickness |

## Take the timing into your own game

The demo assigns the same 1,600 damage to one, four or sixteen hits. The [timeline](src/timeline.js) has no rendering dependency. Run this from the repository root in a Node.js module or REPL.

```js
import { plan, playhead, sample } from './src/timeline.js'

const skill = plan('storm', { budget: 1600, shield: 350 })
const player = playhead(skill, cue => {
  if (cue.type === 'break') console.log('Break at contact', cue.i + 1)
})

player.advance(0.80)
player.advance(1.08)        // Processes all four contacts, including one break
console.log(sample(skill, 1.08).remaining)  // 0
player.seek(0.42)           // Reconstructs the view silently
```

Use the combat resolver as the authority for HP and target choices. The demo illustrates fixed budgets. The original [crystal planner](src/fx/orbit-storm.js) also handles per-target defenses, overflow and removing defeated targets from the remaining pool. The [renderer adapter](src/shield.js) turns contacts into persistent or transient material state. [The stage](src/stage.js) shows where to capture the background for refraction.

## Use the Skill

Copy [skills/verdant-battle-fx](skills/verdant-battle-fx) as one directory into your agent's skills folder. The guide, recipes and Node validator are portable. The full rendering code stays in this repository.

> Use $verdant-battle-fx to make the fourth impact break my ice shield at the contact point. Keep the first three cracks visible and preserve total damage when splitting attacks.

To follow the method without an agent, start with [material recipes](skills/verdant-battle-fx/references/materials.md) and [hit timing](skills/verdant-battle-fx/references/events.md).

## Build and test

Node.js 22+ and npm are enough. The runtime uses Three.js. The build uses esbuild.

```sh
npm ci
npm test
npm run trace
npm run build
```

The build writes `docs/index.html`. Tests cover contact order at several frame rates, a missed frame spanning multiple hits, exact damage budgets, shield overflow, replay, and fracture geometry. The trace check accepts a [single-target example](examples/storm.json).

The demo uses a stationary, axis-aligned shield and a single camera. For moving targets, keep the contact in local coordinates and transform it with the target each frame. The viewer includes no game accounts, multiplayer server, character assets or soundtrack.

If you use the effects, a star helps other game developers find them. A clip with the material, time and browser is especially useful in an issue.

[MIT](LICENSE) for this project's code and guides. The bundled Three.js build retains its [license](THIRD_PARTY_LICENSES.txt).

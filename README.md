# Verdant FX

**One attack, three shields.** Pause the hit, switch materials and see how water, light and ice break. Five portable Agent Skills turn the techniques behind *Verdant Duel* into code you can try in your own game.

**[Try it in your browser](https://lluojunhui-max.github.io/verdant-fx/?lang=en)** · **[Get all 5 skills](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-skills.zip)** · [日本語](README.ja.md) · [中文说明](README.zh-CN.md) · [Offline demo](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/docs/index.html) · [Watch the 20s dev clip](https://x.com/MRLUOLUO2/status/2137262231943520695)

[![Water ripples, light particles and ice fractures reacting to the same four hits](docs/shields.webp)](https://lluojunhui-max.github.io/verdant-fx/?lang=en)

## Pick a technique

| Skill and guide | What you can try | Working code | Download |
| --- | --- | --- | --- |
| [Impact shields](skills/verdant-battle-fx/SKILL.md) | Keep the first three cracks and break the ice from the fourth hit | [Shader adapter](src/shield.js) · [Trace check](skills/verdant-battle-fx/scripts/check-trace.mjs) | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-battle-fx.zip) |
| [Crystal salvos](skills/verdant-salvos/SKILL.md) | Fire four at once, four times. Count every contact even after a long frame | [Planner](skills/verdant-salvos/scripts/salvo.mjs) | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-salvos.zip) |
| [Frost field](skills/verdant-frost-field/SKILL.md) | Freeze one half of the board. Pull inward on freeze and send a wave outward on break | [Sampler](skills/verdant-frost-field/scripts/field.mjs) | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-frost-field.zip) |
| [Layered stages](skills/verdant-stage-blend/SKILL.md) | Eclipse the arena, then reveal the frost below if the spell is still active | [Mixer](skills/verdant-stage-blend/scripts/blend.mjs) | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-stage-blend.zip) |
| [Cast and recoil](skills/verdant-cast-motion/SKILL.md) | Lead with one sleeve, release with the hand, then absorb three hits through the target's base | [Joint curves](skills/verdant-cast-motion/scripts/cast.mjs) | [ZIP](https://github.com/lluojunhui-max/verdant-fx/raw/refs/heads/main/downloads/verdant-cast-motion.zip) |

Each ZIP contains a guide, agent metadata, executable example or validator and MIT license. The 3D demo covers shields and salvos. The other three examples return field samples, lighting weights and joint transforms you can connect to your renderer.

These effects grew out of *Verdant Duel*, a turn-based game we rebuilt in 3D. Early on, the shield would light up everywhere. From the other side of the arena it was hard to tell where a shot landed. We started tracking the exact surface contact, then asked what each material would do with that point.

## Try a controlled comparison

Open the [live demo](https://lluojunhui-max.github.io/verdant-fx/?lang=en) or the downloaded **index.html** in a WebGL 2 browser. The file includes Three.js, shaders and a procedural lotus. It runs offline. Switch between English, Japanese and Chinese in the top right.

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

Use the combat resolver as the authority for HP and target choices. The demo illustrates fixed budgets. The [crystal planner](skills/verdant-salvos/scripts/salvo.mjs) also handles per-target defenses, overflow and removing defeated targets from the remaining pool. The [renderer adapter](src/shield.js) turns contacts into persistent or transient material state. [The stage](src/stage.js) shows where to capture the background for refraction.

## Run a skill

Unzip a download and place the chosen `verdant-*` folder in your agent's skills directory. Keep `SKILL.md` at the top of each skill. For a project using Codex, the layout is `.agents/skills/verdant-salvos/SKILL.md`. Keep the adjacent `scripts` and `agents` directories with it. The full Three.js renderer lives in [src](src).

> Use $verdant-salvos to split my attack into four bursts of four. Preserve total damage. Use $verdant-battle-fx to make the last projectile break my shield at the point of contact.

Without an agent, read the [material recipes](skills/verdant-battle-fx/references/materials.md) or run these from the repository root with Node.js 22+. The five examples have no package dependencies.

```sh
node skills/verdant-battle-fx/scripts/check-trace.mjs skills/verdant-battle-fx/references/storm.json
node skills/verdant-salvos/scripts/example.mjs
node skills/verdant-frost-field/scripts/example.mjs
node skills/verdant-stage-blend/scripts/example.mjs
node skills/verdant-cast-motion/scripts/example.mjs
```

## Build and test

Node.js 22+ and npm are enough. The runtime uses Three.js. The build uses esbuild.

```sh
npm ci
npm test
npm run trace
npm run build
```

The build writes `docs/index.html`. Tests cover contact order at several frame rates, a missed frame spanning multiple hits, exact damage budgets, shield overflow, replay, fracture geometry, mirrored fields, interrupted stages and gesture timing. The trace check accepts a [single-target example](examples/storm.json). To regenerate the portable ZIPs, run `python pack_skills.py` with Python 3.

The demo uses a stationary, axis-aligned shield and a single camera. For moving targets, keep the contact in local coordinates and transform it with the target each frame. The viewer includes no game accounts, multiplayer server, character assets or soundtrack.

If you use the effects, a star helps other game developers find them. A clip with the material, time and browser is especially useful in an issue.

[MIT](LICENSE) for this project's code and guides. The bundled Three.js build retains its [license](THIRD_PARTY_LICENSES.txt).

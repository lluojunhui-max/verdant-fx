# Material and field recipes

## Anchor the contact

For an axis-aligned shell with center C and positive radii R, transform the incoming ray to a unit sphere. Intersect the undeformed shell. Let q be the local unit point. The world position is `C + q * R`. The outward world normal is `normalize(q / R)`. Multiplication and division are componentwise. For a rotated or attached shield use the full object matrix and its inverse transpose for normals. Track the local contact while the shield moves.

For refraction, render the background without the shell into a separate target. Supply the physical drawing-buffer size alongside the texture. Match both on resize. Avoid sampling the currently bound framebuffer. Multiple shields can share the background copy.

## Water

- Keep the resting edge faint. Move fine highlights in different directions. Let the scene show through.
- At contact, depress a narrow patch along the normal and let a crest run over the rest surface. Use a bounded displacement so rapid hits cannot invert the shell. Start with one visible crest per impact and let old ones decay.
- Branch the final tear from the fatal contact. Release bright tips first, then heavier drops along the tangent plane with outward lift, drag and gravity. Retire each batch after its life ends.

## Light

- Seed individual points once and give each a stable phase and brightness. Accent grazing angles and let particles breathe on different clocks.
- Bias the flash to the struck side. Use short radial rays. Let distance from the final impact control each point’s release time. The dark gaps between points preserve the sense of light.

## Ice

- Generate a convex hull of spherical sites. Turn faces into junctions, share the perturbed boundary between neighboring cells, then give each plate an inner wall and a beveled lip.
- Lock grain to the plate's local volume so it rotates with the fragment. Sample mist in a separate drifting volume. Limit refraction near screen edges.
- Store each dent and the path through the edge graph on the shield. Build a sunken center and two chipped lips for thickness. Reuse earlier branches where they meet. Delay further motion according to travel time from the final point. Separate the plates along the same boundary that had been visible as a crack.

## Half-field reactions

Compute the mask in ground coordinates. A defensive area can let a localized contact flare travel back into the field before settling. A hostile ice field can grow frost at a frozen target's feet and break outward when that specific target shatters. Use an explicit gameplay event for both. Remove the field without erasing a separate status still active on a target. Avoid silhouettes around enemies that players would read as protection.

## Review a real shot

Inspect one contact in slow motion with the projectile visible. Trace the tip to the first bright pixel. Compare the same frame under all materials. Check both on-axis and glancing strikes. Drop draw calls, reduce inactive particles or render refraction at lower resolution on slow hardware before changing the game clock.

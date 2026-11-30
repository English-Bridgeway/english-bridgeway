# The 3D tutor model

`public/models/tutor.glb` is Bridget, the talking tutor on **Speak with AI** (`src/tutor3d/`).

The original upload was a static scan (28 MB, one mesh, no bones or face shapes). These scripts
shrank it and gave it a face rig. To redo it from a new scan:

```bash
npm i --no-save @gltf-transform/cli@4.1.1 sharp
npx gltf-transform resize avatar.glb a1.glb --width 1024 --height 1024
npx gltf-transform webp a1.glb a2.glb --quality 85
node scripts/avatar/bake.mjs a2.glb a3.glb          # bake the node rotation into the mesh
node scripts/avatar/rig.mjs a3.glb rig.glb          # face rig + skeleton
npx gltf-transform meshopt rig.glb public/models/tutor.glb
```

`rig.mjs` adds:

- Morph targets: `jawOpen`, `mouthFunnel` (O/U), `mouthWide` (EE/S), `eyeBlinkLeft`, `eyeBlinkRight`, `browUp`.
- A skeleton: `Root` → `Spine` → `Head` (the hair follows the head, the shoulders don't).
- A `_MOUTH` attribute (jaw weight, lip-line mask) that the web shader uses to darken the inside of the open mouth.

The face landmarks (mouth corners, lip line, eye lids) are measured for this scan. A different
face needs new numbers at the top of `rig.mjs`: render the face front-on with a grid and read them off.

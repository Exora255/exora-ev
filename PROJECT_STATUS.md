
## Real floor and carpet textures (Poly Haven, CC0)
- Hall floor: `smooth_concrete_floor` made grey (`public/textures/concrete_*.jpg`), one tile = one 6 m slab; saw-cut joints drawn in the floor shader from the world position; roughness map so the spots' highlights break up.
- Red carpet + lounge rugs (`Carpet_Burgundy`, `Rug_*`): `dirty_carpet` loop pile as a neutral grey map (`pile_diff.jpg`, tinted per material) + its normal map, world-space planar UVs (0.75 m tile), MeshPhysicalMaterial with a sheen of the pile's own colour.
- `lib/antitile.ts`: every map read twice (rotated/rescaled) and blended by noise, plus a large-scale colour variation, so the tiles don't repeat visibly.
- Regenerate: `python -I scripts/exora/prep_textures.py <poly haven jpgs> exora-next/public/textures`, then bump `TEX_V` in `components/Model.tsx`.
- Not done: the stand floors of the competitors (painted in the Stand_Print atlas) and floor reflections.

## Real entrance (the first page)
The forecourt was rebuilt to read as a real place at night (`scripts/exora/entrance.py`, run with `send.py lib.py entrance.py`):
- 17 m granite facade (the first camera never sees the sky), black plinth, ground washes; limestone portal with zellige reveals, soffit downlights, lit letters.
- Bronze storefront: fixed side lights, fanlights, operator header with sensor, floor track, safety dots on the glass, two sliding leaves (`Ext_Door_L/R`, travel 1.62 m, read from `lib/entrance-lights.json`).
- Real plants (Poly Haven CC0, sources in `assets/polyhaven/`): 4 olive-like trees (`island_tree_01`), 24 shrubs (`othonna_cerarioides`), 60 periwinkles. `scripts/exora/plant_lod.py` reduces the tree from 490 000 to ~34 000 triangles (keeps 24 % of the leaves as enlarged quads with outward normals, drops small twigs, decimates trunk). All are linked duplicates: the GLB stores each mesh once.
- Light: `scripts/exora/bake_entrance.py` (headless, on `Exora_LM.blend`) bakes ground, path, carpet, facade, portal, planters and pots into `public/lightmaps/entrance.webp` (irradiance / 2). Blender lights `Ext_L_*` exist only for the bake.
- Web (`lib/entrance.ts`): baked surfaces take only the lightmap; plants and metal take the same lamps as a list of point lights (`lib/entrance-lights.json`) plus a cool night fill; glass keeps its reflections; stone textures (`stone_*`, `facade_*`, `paving_*`) are box-projected in world space. `?ee=1.4` scales the entrance exposure for look-dev.
- Backups: `Exora_Before_RealEntrance.blend`, `Exora_LM_Before_RealEntrance.blend`.

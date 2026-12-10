# NAREDCO Property Show: interactive 3D preview

This is a browser preview of the designer's 3ds Max scene (`NEW.max`). It loads the validated GLB produced by the
3ds Max recovery pipeline (kept outside this repository). You can orbit the venue, open the ten designer camera
views, and tap any object to see its name, recovery status and materials.

It copies the architecture of an earlier interactive venue project (Cradle):
- Vite + React + React Three Fiber, `base: './'`
- a zustand store with a camera command bus
- a camera-controls rig
- the Loader / Intro / HUD interface
- `compileAsync` before the intro
- a static shadow map
- headless-Chrome checks through playwright-core

## Run

```
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/ (any static host)
npm run check        # with the dev server running: automated browser check + screenshots/check_report.json
npm run copy-model   # re-copy the pipeline GLB (path argument) and the Draco decoder into public/
```

## Data

| File | Source |
|---|---|
| `public/models/naredco_preview.glb` | `recovery/glb/final/naredco_final_web.glb`: the final scene (designer artwork, stage 37; planar UV orientation fix, stage 39; substitutes, stages 31/31b), images re-encoded for the web (stage 33). Validated by stage 27: PASS |
| `public/data/scene_info.json` | pipeline stage 28. Per object: rebuilt or imported, Exact or Minor uncertainty, materials, artwork pending |
| `public/draco/` | the Draco decoder shipped with three.js |

The GLB contains:
- 1,375 nodes, with the .max names and group hierarchy;
- 1,137 meshes, 2.85 M triangles, 100 materials;
- 10 cameras.

Units are metres. GLTFLoader changes node names (spaces become `_`; `.`, `:`, `/`, `[` and `]` are removed), so the
viewer maps them back to the .max names through `scene_info.json` and the `max_node` extras.

## Designer cameras

Each view reproduces the Max camera exactly. The headless check measures 0.000 m position error, 0.000° aim error and
an exact FOV for all 10 views.

- **Horizontal FOV:** taken from the camera. On screens narrower than 16:9 the vertical FOV grows so the whole 16:9 frame
  stays visible. The Max render size is not in the decoded data.
- **Two-point perspective:** all 8 V-Ray cameras use V-Ray's vertical tilt. glTF cameras cannot store a lens shift, so
  the viewer reads `lens_shift_y` from the camera extras and applies it with `camera.setViewOffset`.
- **Near clip:** VRayCam006 (5 m), VRayCam015 (1 m) and VRayCam017 (5 m) clip through walls in front of them, as in Max.
- **Leaving a view:** dragging returns to free orbit around the Max camera target, with no shift and no clip.

## Web substitutions (preview only, the GLB is unchanged)

- **Glass** (KHR_materials_transmission, 2 materials, 30 objects) is shown as plain transparency at opacity 0.3.
  Transmission would make three.js render the whole scene twice every frame.
- **Sky dome** (`Sphere - Sky`) is drawn from the inside only, so the aerial overview can see the venue from above it.
- **Lighting** is a neutral preview: hemisphere fill, one sun with a static shadow on the high setting, and a locally
  generated environment map for reflections. The V-Ray lights are not converted; they remain reference nodes in the GLB.

## Not final

- **NAREDCO artwork:** all 15 files are the designer's originals (second delivery), on the 105 objects that use them.
- **13 generic textures** (carpets, turf, paving, wall cladding, marble, sky, leather, wood, upholstery) came from
  the designer's stock libraries and are not in either delivery. They show **CC0 substitutes** (Poly Haven, ambientCG)
  at real-world scale on the designer's UVs, recoloured to the colours measured in the designer's V-Ray renders where
  those show the surface. The designer's roughness and reflection values are kept. Each substitute is labelled in the object card ("substitute texture:
  <asset> (CC0)"), from the `texture_status` / `substitute_*` material extras. They are stand-ins, not the originals.
- **4 textures** whose content cannot be inferred (cups, book pages, a print, one person) still show a grey checker.
- **Performance:** 2.85 M triangles and about 1,000 draw calls. On an RTX 4060 laptop the overview runs at 84 fps and the designer views at 118–144 fps. The model is 23.5 MB. Phones have not
  been measured on real devices. Possible next steps are Meshopt, LODs for the stock furniture, people and plants
  (the full-accuracy meshes stay), and KTX2 textures once the real textures arrive.

// Copies the validated preview GLB (pipeline stage 26/27 output) and the Draco decoder into public/.
// Usage: npm run copy-model [-- <path to glb>]
import fs from 'node:fs'
const src = process.argv[2] || new URL('../../recovery/glb/naredco_preview_draco.glb', import.meta.url)
fs.mkdirSync(new URL('../public/models/', import.meta.url), { recursive: true })
fs.copyFileSync(src, new URL('../public/models/naredco_preview.glb', import.meta.url))
const draco = new URL('../node_modules/three/examples/jsm/libs/draco/gltf/', import.meta.url)
fs.mkdirSync(new URL('../public/draco/', import.meta.url), { recursive: true })
for (const f of fs.readdirSync(draco)) fs.copyFileSync(new URL(f, draco), new URL('../public/draco/' + f, import.meta.url))
console.log('copied model and Draco decoder into public/')

/** Shared refs between the 3D scene and the DOM UI (kept separate so the UI doesn't pull in three.js). */
export const sceneRef = { scene: null, gl: null, camera: null, model: null }
export const rig = { controls: null }
/** name (as in the .max file) -> three.js object, and designer camera data, filled by Model.jsx */
export const index = { byName: new Map(), views: new Map(), centre: null, radius: 100 }
/** material name (trimmed, as in the .max file) -> texture status from the GLB material extras (stage 31) */
export const materialStatus = new Map()

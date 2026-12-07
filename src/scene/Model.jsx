import * as THREE from 'three'
import { useEffect, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { useStore } from '../store'
import { index, materialStatus, sceneRef } from './refs'

const MODEL_URL = './models/naredco_preview.glb'
const INFO_URL = './data/scene_info.json'
export const SKY_NAME = 'Sphere - Sky'

/** GLTFLoader renames nodes (spaces -> _, removes . : / [ ]); map back to the .max names. */
const sanitize = (n) => THREE.PropertyBinding.sanitizeNodeName(n)

/**
 * Streams the file with progress. Content-Length is only a size hint: hosts such as GitHub Pages send the GLB
 * gzip-compressed, so Content-Length is the compressed size while the stream yields the (larger) decoded bytes.
 * The chunks are therefore collected and joined at the end, never written into a buffer sized from the header.
 */
async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  const hint = Number(res.headers.get('content-length')) || 0
  const encoded = !!res.headers.get('content-encoding')
  if (!res.body) return res.arrayBuffer()
  const reader = res.body.getReader()
  const chunks = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    // with compression the decoded size is unknown (about 1.2x the header here): approximate, never past 99 %
    if (hint) onProgress(Math.min(0.99, got / (encoded ? hint * 1.2 : hint)))
  }
  const out = new Uint8Array(got)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  onProgress(1)
  return out.buffer
}

/**
 * Web material adjustments (documented in website/README.md):
 * - KHR_materials_transmission glass -> plain transparency. Transmission makes three.js render the whole
 *   2.8 M-triangle scene a second time every frame; the colour, IOR and roughness are kept.
 * - The sky dome neither casts nor receives shadows.
 */
function prepareMaterials(root) {
  const seen = new Set()
  materialStatus.clear()
  root.traverse((o) => {
    if (!o.isMesh) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!m || seen.has(m)) continue
      seen.add(m)
      if (m.transmission > 0) {
        m.userData.web_substitution = `transmission ${m.transmission} -> transparent (opacity 0.3)`
        m.transmission = 0
        m.transparent = true
        m.opacity = 0.3
        m.depthWrite = false
      }
      // textures: better filtering at grazing angles (floors, carpets and walls are seen at low angles)
      for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k]) m[k].anisotropy = 8
      // texture status written by pipeline stage 31 (original / substitute / pending / artwork_pending / none)
      const u = m.userData || {}
      if (u.texture_status) {
        const rec = { status: u.texture_status, asset: u.substitute_asset, license: u.substitute_license,
          page: u.substitute_page, forFile: u.substitute_for }
        for (const n of [m.name, u.max_name]) if (n) materialStatus.set(String(n).trim(), rec)
      }
    }
  })
  return seen.size
}

function prepare(gltf, info) {
  const root = gltf.scene
  root.name = 'naredco'
  root.updateMatrixWorld(true)
  // original names
  const original = new Map()
  for (const n of Object.keys(info?.objects || {})) original.set(sanitize(n), n)
  index.byName.clear()
  window.__index = index // for the automated check script
  let meshes = 0, triangles = 0
  root.traverse((o) => {
    const orig = o.userData?.max_node || original.get(o.name) || o.name
    o.userData.maxName = orig
    if (!index.byName.has(orig)) index.byName.set(orig, o)
    if (o.isMesh) {
      meshes++
      const g = o.geometry
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3
      const isSky = orig === SKY_NAME || o.parent?.userData?.maxName === SKY_NAME
      o.castShadow = !isSky
      o.receiveShadow = !isSky
      o.userData.isSky = isSky
      if (isSky) {
        // a backdrop seen from inside: draw only the faces that face the dome's centre, so that from outside
        // (a far aerial view) it cannot hide the venue. The designer's dome has its normals flipped inward, so
        // the side is chosen from the stored normals rather than assumed.
        const pos = g.attributes.position, nrm = g.attributes.normal
        if (!g.boundingBox) g.computeBoundingBox()
        const c = g.boundingBox.getCenter(new THREE.Vector3())
        let inward = 0
        const step = Math.max(1, Math.floor(pos.count / 200))
        for (let i = 0; nrm && i < pos.count; i += step) {
          const dx = pos.getX(i) - c.x, dy = pos.getY(i) - c.y, dz = pos.getZ(i) - c.z
          inward += dx * nrm.getX(i) + dy * nrm.getY(i) + dz * nrm.getZ(i) < 0 ? 1 : -1
        }
        o.userData.skyNormals = inward > 0 ? 'inward' : 'outward'
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.side = inward > 0 ? THREE.FrontSide : THREE.BackSide
      }
    }
    // static scene: no per-frame matrix recomputation for ~1,400 nodes
    o.matrixAutoUpdate = false
  })
  const materials = prepareMaterials(root)

  // event area: every mesh except the sky dome and the two site-wide floor slabs
  const box = new THREE.Box3()
  const tmp = new THREE.Box3()
  root.traverse((o) => {
    if (!o.isMesh || o.userData.isSky) return
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
    tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
    const s = tmp.getSize(new THREE.Vector3())
    if (Math.max(s.x, s.z) > 150) return
    box.union(tmp)
  })
  index.box = box
  index.centre = box.getCenter(new THREE.Vector3())
  index.radius = box.getSize(new THREE.Vector3()).length() / 2

  // designer cameras: pose from the node, lens shift / clip / FOV from the extras written in stages 24 and 26
  index.views.clear()
  const views = []
  for (const cam of gltf.cameras) {
    const name = cam.userData.max_node || cam.name
    const pos = cam.getWorldPosition(new THREE.Vector3())
    const dir = cam.getWorldDirection(new THREE.Vector3())
    const tgtObj = index.byName.get(name + '.Target') || root.getObjectByName(sanitize(name + '.Target'))
    const target = tgtObj ? tgtObj.getWorldPosition(new THREE.Vector3()) : pos.clone().addScaledVector(dir, 10)
    const dist = pos.distanceTo(target)
    const clip = cam.userData.clip_m || [cam.near, cam.far]
    const v = {
      id: name,
      cls: cam.userData.max_class || '',
      position: pos,
      pivot: pos.clone().addScaledVector(dir, dist), // level aim point at the target's distance
      target, // the Max camera target (orbit pivot after leaving the exact framing)
      hfov: cam.userData.hfov_deg || THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * cam.aspect)),
      shiftY: cam.userData.lens_shift_y || 0,
      near: clip[0],
      far: clip[1],
      clipped: clip[0] > 0.5,
      pitch: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp((target.y - pos.y) / Math.max(dist, 1e-6), -1, 1))),
      height: pos.y,
    }
    index.views.set(name, v)
    views.push({ id: v.id, cls: v.cls, hfov: v.hfov, shiftY: v.shiftY, near: v.near, far: v.far, clipped: v.clipped,
      kind: v.pitch < -10 ? 'Aerial' : 'Eye level', height: v.height })
  }
  views.sort((a, b) => (a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind === 'Aerial' ? -1 : 1))
  // overview / shadow area = what the designer framed: the cameras and their targets, plus a margin
  // (the mesh bounds also hold the exhibition-centre context buildings and site slabs, ~190 m across)
  if (index.views.size) {
    const area = new THREE.Box3()
    for (const v of index.views.values()) area.expandByPoint(v.position).expandByPoint(v.target)
    area.min.y = 0
    area.expandByScalar(12)
    index.area = area
    index.centre = area.getCenter(new THREE.Vector3()).setY(0)
    index.radius = area.getSize(new THREE.Vector3()).setY(0).length() / 2
  }
  return { root, views, stats: { meshes, triangles: Math.round(triangles), materials, nodes: index.byName.size } }
}

export function Model() {
  const { gl, camera, scene } = useThree()
  const [root, setRoot] = useState(null)
  const setProgress = useStore((s) => s.setProgress)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const infoP = fetch(INFO_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        const buf = await fetchWithProgress(MODEL_URL, (f) => !cancelled && setProgress(Math.round(f * 75), 'Loading model'))
        if (cancelled) return
        setProgress(76, 'Decompressing geometry')
        const info = await infoP
        useStore.getState().setInfo(info)
        const draco = new DRACOLoader().setDecoderPath('./draco/')
        const loader = new GLTFLoader().setDRACOLoader(draco)
        const gltf = await loader.parseAsync(buf, './models/')
        draco.dispose()
        if (cancelled) return
        setProgress(90, 'Preparing materials')
        const { views, stats } = prepare(gltf, info)
        sceneRef.model = gltf.scene
        useStore.getState().setScene(views, stats)
        setRoot(gltf.scene)
      } catch (e) {
        console.error(e)
        useStore.getState().setProgress(0, 'Could not load the model: ' + e.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [setProgress])

  // once mounted: compile every shader in parallel, render the static shadow map once, then show the intro
  useEffect(() => {
    if (!root) return
    let cancelled = false
    setProgress(95, 'Compiling shaders')
    const finish = () => {
      if (cancelled) return
      gl.shadowMap.needsUpdate = true
      setProgress(100, 'Ready')
      useStore.getState().ready()
    }
    const p = gl.compileAsync ? gl.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera))
    p.then(() => requestAnimationFrame(finish)).catch(finish)
    return () => {
      cancelled = true
    }
  }, [root, gl, scene, camera, setProgress])

  return root ? <primitive object={root} /> : null
}

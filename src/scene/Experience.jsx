import * as THREE from 'three'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { isSmallScreen, isTouch, useStore } from '../store'
import { Model } from './Model'
import { CameraRig, ORBIT } from './CameraRig'
import { index, sceneRef } from './refs'

const MOBILE = isTouch || isSmallScreen

/** Neutral image-based light for reflections (generated locally, no HDR download). */
function Env() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = tex
    scene.environmentIntensity = 0.45
    return () => {
      scene.environment = null
      tex.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/**
 * Preview lighting. The V-Ray lights in the .max file are kept in the GLB only as reference nodes (their V-Ray
 * parameters were not converted), so the viewer uses a sky/ground fill and one sun, like the Blender check renders.
 * The sun's shadow map is rendered once (static scene) and covers the event area.
 */
function Lights() {
  const quality = useStore((s) => s.quality)
  const views = useStore((s) => s.views)
  const sun = useRef()
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const l = sun.current
    if (!l || !index.centre) return
    const c = index.centre, r = Math.max(index.radius, 30)
    l.position.set(c.x - r * 0.55, c.y + r * 1.1, c.z + r * 0.75)
    l.target.position.copy(c)
    l.target.updateMatrixWorld()
    const cam = l.shadow.camera
    cam.left = cam.bottom = -r * 1.05
    cam.right = cam.top = r * 1.05
    cam.near = 1
    cam.far = r * 4
    cam.updateProjectionMatrix()
    l.shadow.needsUpdate = true
    gl.shadowMap.needsUpdate = true
  }, [views, gl, quality])
  const shadows = quality === 'high'
  return (
    <>
      <hemisphereLight args={['#e4ecf7', '#6f6a62', 1.15]} />
      <directionalLight
        ref={sun}
        intensity={2.4}
        color="#fff4e2"
        castShadow={shadows}
        shadow-mapSize={[MOBILE ? 2048 : 4096, MOBILE ? 2048 : 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  )
}

function ShadowManager() {
  const gl = useThree((s) => s.gl)
  const quality = useStore((s) => s.quality)
  useEffect(() => {
    gl.shadowMap.enabled = quality === 'high'
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
  }, [gl, quality])
  return null
}

/** Click (not drag) on the model -> select the Max object; one raycast per click, nothing on hover. */
function Picker() {
  const { gl, camera } = useThree()
  useEffect(() => {
    const el = gl.domElement
    const ray = new THREE.Raycaster()
    let down = null
    const onDown = (e) => (down = { x: e.clientX, y: e.clientY, t: performance.now() })
    const onUp = (e) => {
      if (!down || !sceneRef.model) return
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      const quick = performance.now() - down.t < 600
      down = null
      if (moved > 6 || !quick) return
      const r = el.getBoundingClientRect()
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      ray.near = camera.near
      const hit = ray.intersectObject(sceneRef.model, true).find((h) => !h.object.userData.isSky && h.object.visible)
      const st = useStore.getState()
      if (!hit) return st.clearSelection()
      // the node that carries the .max object (multi-material meshes are a group of primitives)
      let o = hit.object
      while (o && !(st.info?.objects?.[o.userData.maxName]) && o.parent) o = o.parent
      st.select(o?.userData?.maxName || hit.object.userData.maxName)
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
    }
  }, [gl, camera])
  return null
}

/** Gold box around the selected object. */
function Selection() {
  const selected = useStore((s) => s.selected)
  const helper = useMemo(() => {
    const h = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color('#f39a3d'))
    h.material.depthTest = false
    h.material.transparent = true
    h.renderOrder = 10
    return h
  }, [])
  useEffect(() => {
    const o = selected && index.byName.get(selected)
    helper.visible = !!o
    if (o) helper.box.setFromObject(o)
  }, [selected, helper])
  return <primitive object={helper} />
}

function Capture() {
  const capture = useStore((s) => s.capture)
  const [done, setDone] = useState(0)
  useFrame(({ gl, scene, camera }) => {
    if (capture && capture !== done) {
      setDone(capture)
      gl.render(scene, camera)
      const a = document.createElement('a')
      a.href = gl.domElement.toDataURL('image/jpeg', 0.92)
      a.download = 'naredco-3d-preview.jpg'
      document.body.appendChild(a)
      a.click()
      a.remove()
      useStore.getState().showToast('Screenshot saved')
    }
  }) // default priority: a priority > 0 would take over (and here stop) R3F's own rendering
  return null
}

function SceneRef() {
  const { scene, gl, camera } = useThree()
  useEffect(() => {
    sceneRef.scene = scene
    sceneRef.gl = gl
    sceneRef.camera = camera
    window.__three = sceneRef // for the automated check script
  }, [scene, gl, camera])
  return null
}

export default function Experience() {
  const quality = useStore((s) => s.quality)
  const maxDpr = Math.min(window.devicePixelRatio || 1, 2)
  const dpr = quality === 'high' ? maxDpr : Math.min(maxDpr, 1.25)
  const glProps = useMemo(() => ({ antialias: true, powerPreference: 'high-performance', stencil: false }), [])
  return (
    <Canvas
      shadows
      dpr={dpr}
      gl={glProps}
      camera={{ fov: ORBIT.fov, near: ORBIT.near, far: ORBIT.far, position: [0, 80, 160] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.AgXToneMapping // matches the Blender check renders (AgX)
        gl.toneMappingExposure = 1.0
        scene.background = new THREE.Color('#cdd6e2')
      }}
      style={{ position: 'fixed', inset: 0, touchAction: 'none' }}
    >
      <SceneRef />
      <ShadowManager />
      <Env />
      <Lights />
      <CameraRig />
      <Model />
      <Picker />
      <Selection />
      <Capture />
    </Canvas>
  )
}

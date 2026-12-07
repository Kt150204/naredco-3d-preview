import * as THREE from 'three'
import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import CameraControlsImpl from 'camera-controls'
import { useStore } from '../store'
import { index, rig } from './refs'

const { ACTION } = CameraControlsImpl
export const ORBIT = { fov: 40, near: 0.1, far: 2000 }
const FRAME_ASPECT = 16 / 9 // the designer frame always fits on screen (the Max output size is not decoded)

function configureOrbit(c) {
  c.minDistance = 0.5
  c.maxDistance = 700
  c.minPolarAngle = 0
  c.maxPolarAngle = Math.PI * 0.495
  c.mouseButtons.left = ACTION.ROTATE
  c.mouseButtons.middle = ACTION.DOLLY
  c.mouseButtons.right = ACTION.TRUCK
  c.mouseButtons.wheel = ACTION.DOLLY
  c.touches.one = ACTION.TOUCH_ROTATE
  c.touches.two = ACTION.TOUCH_DOLLY_TRUCK
  c.touches.three = ACTION.TOUCH_TRUCK
  c.dollyToCursor = true
  c.smoothTime = 0.6
  c.draggingSmoothTime = 0.1
}

/**
 * Exact designer framing. Horizontal FOV from the camera; on screens narrower than 16:9 the vertical FOV grows so
 * the whole 16:9 frame stays visible. V-Ray vertical tilt = level camera + vertical lens shift (Blender shift_y, in
 * units of the frame width) -> three.js view offset in pixels.
 */
export function applyDesignerProjection(camera, v, width, height) {
  const tanH = Math.tan(THREE.MathUtils.degToRad(v.hfov) / 2)
  const aspect = width / height
  const tanV = Math.max(tanH / aspect, tanH / FRAME_ASPECT)
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV))
  camera.near = v.clipped ? v.near : ORBIT.near
  camera.far = v.clipped ? v.far : ORBIT.far
  const shiftPx = ((v.shiftY * 2 * tanH) / (2 * tanV)) * height
  if (shiftPx) camera.setViewOffset(width, height, 0, -shiftPx, width, height)
  else camera.clearViewOffset()
  camera.updateProjectionMatrix()
}

function clearDesignerProjection(camera) {
  camera.clearViewOffset()
  camera.near = ORBIT.near
  camera.far = ORBIT.far
  camera.updateProjectionMatrix()
}

function overviewPose(top = false) {
  const c = index.centre || new THREE.Vector3()
  const r = Math.max(index.radius || 60, 20)
  if (top) return [c.x, c.y + r * 2.1, c.z + 0.01, c.x, c.y, c.z]
  // heading of the designer's own aerial camera (the less steep one), pulled back to frame the whole area
  const aerials = [...index.views.values()].filter((v) => v.pitch < -10).sort((a, b) => b.pitch - a.pitch)
  const h = aerials.length ? aerials[0].target.clone().sub(aerials[0].position).setY(0).normalize() : new THREE.Vector3(-0.7, 0, 0.7)
  const polar = THREE.MathUtils.degToRad(50), d = r * 1.25
  return [c.x - h.x * d * Math.sin(polar), c.y + d * Math.cos(polar), c.z - h.z * d * Math.sin(polar), c.x, c.y, c.z]
}

export function CameraRig() {
  const ref = useRef()
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const cmd = useStore((s) => s.cmd)
  const phase = useStore((s) => s.phase)
  const views = useStore((s) => s.views)
  const activeView = useStore((s) => s.activeView)

  useEffect(() => {
    rig.controls = ref.current
    window.__rig = rig // for the automated check script
    configureOrbit(ref.current)
  }, [])

  // intro: a slow aerial turn around the event area once the model is ready
  useEffect(() => {
    if (views.length && ref.current && phase !== 'explore') ref.current.setLookAt(...overviewPose(), false)
  }, [views, phase])

  // leaving the exact framing as soon as the visitor takes control: orbit around the Max camera target
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const onStart = () => {
      const id = useStore.getState().activeView
      if (!id) return
      const v = index.views.get(id)
      useStore.getState().setActiveView(null)
      clearDesignerProjection(camera)
      if (v) c.setLookAt(v.position.x, v.position.y, v.position.z, v.target.x, v.target.y, v.target.z, false)
    }
    c.addEventListener('controlstart', onStart)
    return () => c.removeEventListener('controlstart', onStart)
  }, [camera])

  // keep the exact framing on resize / rotation
  useEffect(() => {
    const v = activeView && index.views.get(activeView)
    if (v) applyDesignerProjection(camera, v, size.width, size.height)
  }, [activeView, size, camera])

  useEffect(() => {
    const c = ref.current
    if (!c || !cmd) return
    const st = useStore.getState()
    if (cmd.type !== 'designer' && st.activeView) {
      st.setActiveView(null)
      clearDesignerProjection(camera)
    }
    if (cmd.type === 'overview' || cmd.type === 'top') {
      camera.fov = ORBIT.fov
      camera.updateProjectionMatrix()
      c.setLookAt(...overviewPose(cmd.type === 'top'), true)
    } else if (cmd.type === 'designer') {
      const v = index.views.get(cmd.id)
      if (!v) return
      st.setActiveView(v.id)
      applyDesignerProjection(camera, v, size.width, size.height)
      const pose = [v.position.x, v.position.y, v.position.z, v.pivot.x, v.pivot.y, v.pivot.z]
      // smooth flight, then snap to the exact pose (the damped transition only approaches it)
      c.setLookAt(...pose, true).then(() => {
        if (useStore.getState().activeView === v.id) c.setLookAt(...pose, false)
      })
    } else if (cmd.type === 'focus') {
      const o = index.byName.get(cmd.id)
      if (!o) return
      const box = new THREE.Box3().setFromObject(o)
      if (!box.isEmpty()) c.fitToBox(box, true, { cover: false, paddingTop: 0.4, paddingBottom: 0.4, paddingLeft: 0.4, paddingRight: 0.4 })
    } else if (cmd.type === 'zoom') {
      c.dolly(cmd.amount * Math.max(c.distance, 2) * 0.35, true)
    }
  }, [cmd, camera]) // eslint-disable-line react-hooks/exhaustive-deps

  // slow turn behind the intro
  useEffect(() => {
    if (phase !== 'intro') return
    let id
    let last = performance.now()
    const tick = (t) => {
      ref.current?.rotate(((t - last) / 1000) * 0.05, 0, false)
      last = t
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [phase])

  return <CameraControls ref={ref} makeDefault />
}

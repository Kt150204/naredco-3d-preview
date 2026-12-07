import { create } from 'zustand'

export const isTouch = typeof window !== 'undefined' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)
export const isSmallScreen = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 700

/**
 * App state + camera command bus (same pattern as the Cradle project).
 * cmd: {type: 'overview' | 'top' | 'designer' | 'focus' | 'zoom', id?, amount?, t}
 */
export const useStore = create((set, get) => ({
  phase: 'loading', // loading | intro | explore
  progress: 0, // 0..100 (model download + preparation)
  loadNote: 'Loading model',
  setProgress: (progress, loadNote) => set(loadNote ? { progress, loadNote } : { progress }),
  ready: () => set({ phase: 'intro' }),
  enter: () => set({ phase: 'explore', cmd: { type: 'overview', t: Date.now() } }),

  // designer cameras and scene facts, filled once the GLB is prepared
  views: [], // [{id, label, cls, hfov, shiftY, near, far, clipped}]
  info: null, // public/data/scene_info.json
  stats: null, // {meshes, drawCalls, triangles}
  setScene: (views, stats) => set({ views, stats }),
  setInfo: (info) => set({ info }),

  activeView: null, // designer camera id while its exact framing is shown
  setActiveView: (activeView) => set({ activeView }),

  quality: isTouch || isSmallScreen ? 'standard' : 'high', // high: shadows + full pixel ratio
  setQuality: (quality) => set({ quality }),

  selected: null, // GLB node name of the picked object
  select: (name) => set({ selected: name }),
  clearSelection: () => set({ selected: null }),

  cmd: null,
  overview: () => set({ cmd: { type: 'overview', t: Date.now() } }),
  top: () => set({ cmd: { type: 'top', t: Date.now() } }),
  designer: (id) => set({ cmd: { type: 'designer', id, t: Date.now() } }),
  focus: (name) => set({ cmd: { type: 'focus', id: name, t: Date.now() } }),
  zoom: (amount) => set({ cmd: { type: 'zoom', amount, t: Date.now() } }),

  capture: 0,
  requestCapture: () => set({ capture: Date.now() }),

  toast: null,
  showToast: (text) => {
    set({ toast: { text, t: Date.now() } })
    setTimeout(() => {
      if (get().toast?.text === text) set({ toast: null })
    }, 3800)
  },
}))

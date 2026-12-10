import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { materialStatus } from '../scene/refs'
import { IcCamera, IcClose, IcCube, IcExpand, IcGauge, IcInfo, IcMinus, IcOrbit, IcPlus, IcShrink, IcTarget, IcTop } from './icons'

const TITLE = 'NAREDCO Property Show'
const fmt = (n) => (n == null ? '–' : Number(n).toLocaleString('en-IN'))
const camLabel = (id) => id.replace(/^VRayCam0*/, 'Camera ').replace(/^PhysCamera0*/, 'Camera ')

/* ======================= Loader ======================= */
export function Loader() {
  const phase = useStore((s) => s.phase)
  const progress = useStore((s) => s.progress)
  const note = useStore((s) => s.loadNote)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    document.getElementById('boot')?.remove()
  }, [])
  useEffect(() => {
    if (phase !== 'loading') {
      const t = setTimeout(() => setGone(true), 900)
      return () => clearTimeout(t)
    }
  }, [phase])
  if (gone) return null
  return (
    <div className={'loader' + (phase !== 'loading' ? ' out' : '')}>
      <div className="loader-inner">
        <div className="eyebrow">Interactive 3D preview</div>
        <div className="loader-title">{TITLE}</div>
        <div className="loader-bar">
          <i style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <div className="loader-meta">
          <span>{note}</span>
          <span>{progress}%</span>
        </div>
      </div>
    </div>
  )
}

/* ======================= Intro ======================= */
export function Intro() {
  const phase = useStore((s) => s.phase)
  const enter = useStore((s) => s.enter)
  const stats = useStore((s) => s.stats)
  if (phase === 'explore') return null
  return (
    <div className={'intro' + (phase === 'intro' ? ' in' : '')}>
      <div className="intro-scrim" />
      <div className="intro-content">
        <div className="eyebrow">Event venue design · Interactive 3D preview</div>
        <h1>{TITLE}</h1>
        <p>
          The designer's 3ds Max scene, rebuilt for the browser: orbit the venue, step through the ten designer camera
          views and tap any object to see what it is.
        </p>
        <button className="btn-primary" onClick={enter} disabled={phase !== 'intro'}>
          <IcCube size={18} /> Enter preview
        </button>
        <div className="intro-foot">
          {stats ? `${fmt(stats.meshes)} objects · ${fmt(stats.triangles)} triangles · ` : ''}Artwork pending: shown as grey hatching
        </div>
      </div>
    </div>
  )
}

/* ======================= HUD ======================= */
function useFullscreen() {
  const [fs, setFs] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const on = () => setFs(!!(document.fullscreenElement || document.webkitFullscreenElement))
    document.addEventListener('fullscreenchange', on)
    document.addEventListener('webkitfullscreenchange', on)
    return () => {
      document.removeEventListener('fullscreenchange', on)
      document.removeEventListener('webkitfullscreenchange', on)
    }
  }, [])
  const toggle = () => {
    const el = document.documentElement
    const req = el.requestFullscreen || el.webkitRequestFullscreen
    const exit = document.exitFullscreen || document.webkitExitFullscreen
    if (fs) exit?.call(document)
    else if (req) req.call(el).catch?.(() => {})
    else useStore.getState().showToast('On iPhone: Share → “Add to Home Screen” opens full-screen')
  }
  return [fs, toggle]
}

function IconBtn({ label, active, onClick, children }) {
  return (
    <button className={'icon-btn' + (active ? ' active' : '')} onClick={onClick} aria-label={label} title={label}>
      {children}
    </button>
  )
}

export function HUD() {
  const phase = useStore((s) => s.phase)
  const quality = useStore((s) => s.quality)
  const s = useStore.getState()
  const [fs, toggleFs] = useFullscreen()
  const [about, setAbout] = useState(false)
  if (phase !== 'explore') return null
  return (
    <div className="hud">
      <header className="topbar">
        <button className="brand glass" onClick={() => s.overview()}>
          <span className="brand-text">
            <b>{TITLE}</b>
            <small>3D preview · design in progress</small>
          </span>
        </button>
        <div className="top-actions glass">
          <IconBtn label="Screenshot" onClick={s.requestCapture}>
            <IcCamera />
          </IconBtn>
          <IconBtn
            label={quality === 'high' ? 'Graphics: high (shadows on)' : 'Graphics: standard (shadows off)'}
            active={quality === 'high'}
            onClick={() => s.setQuality(quality === 'high' ? 'standard' : 'high')}
          >
            <IcGauge />
          </IconBtn>
          <IconBtn label={fs ? 'Exit full screen' : 'Full screen'} onClick={toggleFs}>
            {fs ? <IcShrink /> : <IcExpand />}
          </IconBtn>
          <IconBtn label="About this preview" active={about} onClick={() => setAbout(!about)}>
            <IcInfo />
          </IconBtn>
        </div>
      </header>

      <nav className="rail glass" aria-label="Camera">
        <IconBtn label="Overview" onClick={s.overview}>
          <IcOrbit />
        </IconBtn>
        <IconBtn label="Top view" onClick={s.top}>
          <IcTop />
        </IconBtn>
        <IconBtn label="Zoom in" onClick={() => s.zoom(1)}>
          <IcPlus />
        </IconBtn>
        <IconBtn label="Zoom out" onClick={() => s.zoom(-1)}>
          <IcMinus />
        </IconBtn>
      </nav>

      <ViewStrip />
      <ViewBadge />
      <SelectionCard />
      {about && <About onClose={() => setAbout(false)} />}
    </div>
  )
}

/* designer camera chips */
function ViewStrip() {
  const views = useStore((s) => s.views)
  const active = useStore((s) => s.activeView)
  const designer = useStore((s) => s.designer)
  return (
    <div className="views glass" role="toolbar" aria-label="Designer camera views">
      <span className="views-label">Designer views</span>
      <div className="views-scroll">
        {views.map((v) => (
          <button key={v.id} className={'chip' + (active === v.id ? ' active' : '')} onClick={() => designer(v.id)} title={v.id}>
            <b>{camLabel(v.id)}</b>
            <small>{v.kind}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

/* what the exact designer framing is doing */
function ViewBadge() {
  const active = useStore((s) => s.activeView)
  const views = useStore((s) => s.views)
  const v = views.find((x) => x.id === active)
  if (!v) return null
  return (
    <div className="badge glass">
      <b>{v.id}</b>
      <span>
        {v.hfov.toFixed(1)}° horizontal FOV{v.shiftY ? ' · two-point perspective' : ''}
        {v.clipped ? ` · near clip ${v.near.toFixed(1)} m` : ''} · eye {v.height.toFixed(2)} m
      </span>
      <small>Drag to look around freely</small>
    </div>
  )
}

/** texture status of one material: the designer's file, a labelled CC0 substitute, or pending */
function TextureNote({ name, artwork }) {
  const st = materialStatus.get(name.trim())
  // the GLB's own status (pipeline stages 31 and 37) wins over the older scene_info list
  if (st?.status === 'original') return <em className="ok"> original artwork</em>
  if (st?.status === 'artwork_pending' || (!st && artwork)) return <em> artwork pending</em>
  if (!st) return null
  if (st.status === 'substitute')
    return (
      <em title={`stands in for the missing file ${st.forFile || ''}`}>
        {' '}substitute texture: {st.asset} ({st.license?.startsWith('CC0') ? 'CC0' : st.license})
      </em>
    )
  if (st.status === 'pending') return <em> texture pending</em>
  return null
}

function SelectionCard() {
  const selected = useStore((s) => s.selected)
  const info = useStore((s) => s.info)
  const clear = useStore((s) => s.clearSelection)
  const focus = useStore((s) => s.focus)
  if (!selected) return null
  const o = info?.objects?.[selected]
  return (
    <aside className="card glass" aria-live="polite">
      <div className="card-head">
        <div>
          <div className="eyebrow">Selected object</div>
          <h2>{selected}</h2>
        </div>
        <button className="icon-btn ghost" onClick={clear} aria-label="Close">
          <IcClose />
        </button>
      </div>
      {o ? (
        <dl>
          <dt>Recovery</dt>
          <dd>
            <span className={'pill ' + (o.accuracy === 'Exact' ? 'ok' : o.accuracy === 'Minor uncertainty' ? 'warn' : 'neutral')}>{o.accuracy}</span>
            {o.source === 'rebuilt' ? ` · rebuilt from ${o.base}${o.stack?.length ? ' + ' + o.stack.join(', ') : ''}` : ' · mesh stored in the .max file'}
          </dd>
          {o.why?.length ? (
            <>
              <dt>Notes</dt>
              <dd className="small">{o.why.join('; ')}</dd>
            </>
          ) : null}
          <dt>Materials</dt>
          <dd>
            {o.materials.map((m) => (
              <span key={m} className="mat">
                {m.trim() || '(unnamed)'}
                <TextureNote name={m} artwork={info.artwork_materials?.includes(m)} />
              </span>
            ))}
          </dd>
          {o.parent ? (
            <>
              <dt>Group</dt>
              <dd>{o.parent}</dd>
            </>
          ) : null}
          <dt>Triangles</dt>
          <dd>{fmt(o.tris)}</dd>
        </dl>
      ) : (
        <p className="small">No recovery record for this node.</p>
      )}
      <button className="btn-secondary" onClick={() => focus(selected)}>
        <IcTarget size={16} /> Focus
      </button>
    </aside>
  )
}

function About({ onClose }) {
  const info = useStore((s) => s.info)
  const stats = useStore((s) => s.stats)
  const sm = info?.summary
  return (
    <div className="about glass" role="dialog" aria-label="About this preview">
      <div className="card-head">
        <h2>About this preview</h2>
        <button className="icon-btn ghost" onClick={onClose} aria-label="Close">
          <IcClose />
        </button>
      </div>
      <p>
        A web preview of the designer's 3ds Max scene (<i>NEW.max</i>), converted object by object. Names, groups,
        positions and the ten designer cameras come from the file; units are metres.
      </p>
      <ul>
        <li>
          {fmt(sm?.meshes)} objects: {fmt(sm?.rebuilt)} rebuilt from their stored parameters ({fmt(sm?.exact)} exact,{' '}
          {fmt(sm?.minor_uncertainty)} with minor uncertainty), {fmt(sm?.imported)} from stored mesh data
        </li>
        <li>{fmt(stats?.triangles)} triangles · {fmt(stats?.materials)} materials</li>
        {info?.artwork_pending?.length ? (
          <li>
            <b>Artwork pending:</b> {info.artwork_pending.length} NAREDCO artwork files are missing. The{' '}
            {fmt(sm?.artwork_pending_objects)} surfaces that use them show a grey hatching.
          </li>
        ) : (
          <li>
            <b>Artwork:</b> all {info?.artwork_restored?.length ?? 15} NAREDCO artwork files are the designer's originals,
            on the {fmt(sm?.artwork_objects)} surfaces that use them.
          </li>
        )}
        <li>
          <b>Substitute textures:</b> 13 generic textures (carpets, turf, paving, wall cladding, marble, sky, leather,
          wood, upholstery) came from the designer's stock libraries and are not in the project files. They show CC0
          textures from Poly Haven and ambientCG at real-world scale, recoloured to match the designer's V-Ray renders
          where those show the surface, and labelled as substitutes on each object.
        </li>
        <li>4 textures whose content cannot be inferred (cups, book pages, a print, one person) still show a grey checker.</li>
        <li>Lighting is a neutral preview light; the V-Ray lights are not converted. Glass is shown as plain transparency.</li>
      </ul>
    </div>
  )
}

export function Toast() {
  const toast = useStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className="toast glass" key={toast.t}>
      {toast.text}
    </div>
  )
}

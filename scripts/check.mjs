/**
 * Automated check of the running preview in headless Chrome/Edge.
 * Usage: npm run dev (other terminal), then: npm run check [-- http://localhost:5173/]
 *
 * Loads the site, records console errors and load time, enters the preview, visits every designer view and checks
 * the camera against the GLB data (position, FOV, lens shift, near clip), clicks the centre of the screen to test
 * picking, measures draw calls / triangles / frame rate, and saves screenshots to ./screenshots.
 */
import fs from 'node:fs'
import { launch } from './browser.mjs'

const url = process.argv[2] || 'http://localhost:5173/'
const dir = new URL('../screenshots/', import.meta.url)
fs.mkdirSync(dir, { recursive: true })
const report = { url, errors: [], warnings: [], views: [] }
const browser = await launch()
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
page.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') report.errors.push(m.text())
  if (m.type() === 'warning') report.warnings.push(m.text())
})
const t0 = Date.now()
await page.goto(url)
await page.waitForFunction(() => window.__viewer && window.__viewer.getState().phase !== 'loading', null, { timeout: 300000 })
report.load_seconds = (Date.now() - t0) / 1000
report.gpu = await page.evaluate(() => {
  const gl = window.__three.gl.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
})
await page.screenshot({ path: new URL('00-intro.jpg', dir).pathname.slice(1), type: 'jpeg', quality: 85 })
await page.evaluate(() => window.__viewer.getState().enter())
await page.waitForTimeout(3500)

async function frameStats() {
  return page.evaluate(
    () =>
      new Promise((res) => {
        const gl = window.__three.gl
        let n = 0
        const t = performance.now()
        const step = () => {
          n++
          if (performance.now() - t < 2000) requestAnimationFrame(step)
          else res({ fps: +((n * 1000) / (performance.now() - t)).toFixed(1), calls: gl.info.render.calls, triangles: gl.info.render.triangles })
        }
        requestAnimationFrame(step)
      }),
  )
}
report.overview = await frameStats()
await page.screenshot({ path: new URL('01-overview.jpg', dir).pathname.slice(1), type: 'jpeg', quality: 85 })

// picking: click the middle of the screen
await page.mouse.click(800, 470)
await page.waitForTimeout(800)
report.pick_centre = await page.evaluate(() => window.__viewer.getState().selected)
await page.screenshot({ path: new URL('02-pick.jpg', dir).pathname.slice(1), type: 'jpeg', quality: 85 })
await page.evaluate(() => window.__viewer.getState().clearSelection())

const views = await page.evaluate(() => window.__viewer.getState().views.map((v) => v.id))
let i = 3
for (const id of views) {
  await page.evaluate((id) => window.__viewer.getState().designer(id), id)
  // wait for the flight to end (camera-controls at rest) and the final snap
  await page.waitForFunction(() => !window.__rig.controls.active, null, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(600)
  const r = await page.evaluate((id) => {
    const cam = window.__three.camera
    const v = window.__index.views.get(id)
    const p = cam.position
    const dir = cam.getWorldDirection(new cam.position.constructor())
    const want = v.pivot.clone().sub(v.position).normalize()
    const tanH = Math.tan((v.hfov * Math.PI) / 360)
    const fovH = (2 * Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) * 180) / Math.PI
    return {
      id,
      active: window.__viewer.getState().activeView,
      position_error_m: +p.distanceTo(v.position).toFixed(4),
      aim_error_deg: +((Math.acos(Math.min(1, dir.dot(want))) * 180) / Math.PI).toFixed(3),
      hfov_designer: +v.hfov.toFixed(3),
      hfov_screen: +fovH.toFixed(3),
      near: cam.near,
      view_offset_y_px: cam.view ? +cam.view.offsetY.toFixed(2) : 0,
      expected_offset_y_px: +(-(v.shiftY * 2 * tanH) / (2 * Math.tan((cam.fov * Math.PI) / 360)) * window.innerHeight).toFixed(2),
    }
  }, id)
  r.frame = await frameStats()
  report.views.push(r)
  await page.screenshot({ path: new URL(`${String(i++).padStart(2, '0')}-${id}.jpg`, dir).pathname.slice(1), type: 'jpeg', quality: 85 })
}

// leaving the exact framing by dragging
await page.mouse.move(800, 450)
await page.mouse.down()
await page.mouse.move(860, 450, { steps: 6 })
await page.mouse.up()
await page.waitForTimeout(800)
report.after_drag = await page.evaluate(() => ({ active: window.__viewer.getState().activeView, near: window.__three.camera.near, offset: !!window.__three.camera.view?.enabled }))

// mobile portrait layout
const mob = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage()
mob.on('pageerror', (e) => report.errors.push('mobile pageerror: ' + e.message))
await mob.goto(url)
await mob.waitForFunction(() => window.__viewer && window.__viewer.getState().phase !== 'loading', null, { timeout: 300000 })
await mob.evaluate(() => window.__viewer.getState().enter())
await mob.waitForTimeout(3000)
await mob.evaluate(() => window.__viewer.getState().designer('VRayCam002'))
await mob.waitForTimeout(3200)
await mob.screenshot({ path: new URL('20-mobile-VRayCam002.jpg', dir).pathname.slice(1), type: 'jpeg', quality: 85 })

await browser.close()
fs.writeFileSync(new URL('check_report.json', dir), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report, null, 1))

// Launches a locally installed Chrome or Edge (no browser download needed) - same approach as the Cradle project.
import { chromium } from 'playwright-core'
export async function launch() {
  const args = ['--enable-gpu', '--ignore-gpu-blocklist']
  if (process.platform === 'win32') args.push('--use-angle=d3d11')
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, headless: true, args })
    } catch {}
  }
  throw new Error('Install Google Chrome or Microsoft Edge to run this script.')
}

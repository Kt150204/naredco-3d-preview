import { Suspense, lazy } from 'react'
import { HUD, Intro, Loader, Toast } from './ui/Interface'

const Experience = lazy(() => import('./scene/Experience'))

export default function App() {
  return (
    <>
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
      <Intro />
      <HUD />
      <Loader />
      <Toast />
    </>
  )
}

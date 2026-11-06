import { lazy, Suspense, useEffect, useState } from 'react'
import { LabOpening } from './components/Onboarding.tsx'
import { LandingPage } from './components/landing/LandingPage.tsx'
import { currentLabPath, openLab, subscribeLabPath } from './lib/labPath.ts'
import { useUserProfile } from './lib/userProfileContext.ts'

const Bench = lazy(() => import('./App.tsx').then((mod) => ({ default: mod.App })))

export function Shell() {
  const { status, profile } = useUserProfile()
  const [lab, setLab] = useState(currentLabPath)
  useEffect(() => subscribeLabPath(() => setLab(currentLabPath())), [])

  const entered = status === 'signedIn' || (status === 'local' && Boolean(profile))
  if (status === 'loading') return <LabOpening />
  if (!lab && !entered) {
    return (
      <LandingPage
        onStart={() => openLab()}
      />
    )
  }

  return (
    <Suspense fallback={<LabOpening />}>
      <Bench />
    </Suspense>
  )
}

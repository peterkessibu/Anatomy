import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { ConvexUserProfileProvider } from './lib/convexProfile.tsx'
import { UserProfileProvider } from './lib/userProfileContext.ts'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')

const convexUrl = import.meta.env.VITE_CONVEX_URL

if (convexUrl) {
  const convex = new ConvexReactClient(convexUrl)
  createRoot(root).render(
    <ConvexAuthProvider client={convex}>
      <ConvexUserProfileProvider>
        <App />
      </ConvexUserProfileProvider>
    </ConvexAuthProvider>,
  )
} else {
  createRoot(root).render(
    <UserProfileProvider>
      <App />
    </UserProfileProvider>,
  )
}

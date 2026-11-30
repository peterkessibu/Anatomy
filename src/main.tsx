import { Analytics } from '@vercel/analytics/react'
import { ConvexAuthProvider, useAuthToken } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import { ConvexError } from 'convex/values'
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'
import { api } from '../convex/_generated/api'
import { Shell } from './Shell.tsx'
import { preloadLab } from './lib/preloadLab.ts'
import { setVoiceTokenSource } from './lib/agentSession.ts'
import { setVoiceMeter, VoiceQuotaError } from './lib/voiceMeter.ts'
import { convexSiteUrl, setApiTarget } from './lib/apiFetch.ts'
import { ConvexUserProfileProvider } from './lib/convexProfile.tsx'
import { UserProfileProvider } from './lib/userProfileContext.ts'
import './index.css'

function Root({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Analytics />
    </>
  )
}

// Ask Mambo and Explain call Convex HTTP endpoints with the user's token. This keeps it current.
let authToken: string | null = null
function AuthTokenBridge() {
  authToken = useAuthToken()
  return null
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')

const convexUrl = import.meta.env.VITE_CONVEX_URL

// Start the lab chunk and the hand tracker now, so gestures are ready by the time sign-in finishes.
preloadLab()

if (convexUrl) {
  const convex = new ConvexReactClient(convexUrl)
  // Derived from VITE_CONVEX_URL, which `convex deploy` sets per environment, so prod never calls dev.
  setApiTarget({ base: convexSiteUrl(convexUrl), token: () => authToken })
  setVoiceMeter({
    usage: async () => (await convex.query(api.voice.getVoiceUsage, {})).remainingSeconds,
    beat: (final) => convex.mutation(api.voice.recordVoiceUsage, final ? { final: true } : {}),
    claimed: async () => (await convex.query(api.voice.getVoiceUsage, {})).claimed,
    claim: () => convex.mutation(api.voice.claimFreeVoice, {}),
  })
  setVoiceTokenSource(async () => {
    try {
      const { token } = await convex.action(api.voice.createToken, {})
      return token
    } catch (error) {
      if (error instanceof ConvexError && typeof error.data === 'string') throw new Error(error.data)
      if (error instanceof ConvexError && (error.data as { code?: unknown } | null)?.code === 'VOICE_QUOTA_EXHAUSTED') {
        throw new VoiceQuotaError()
      }
      const text = error instanceof Error ? error.message : ''
      if (text.includes('Could not find public function')) {
        throw new Error('Voice is not deployed on Convex yet. Run npx convex dev (or deploy) and try again.')
      }
      console.error('Voice token request failed', error)
      throw new Error('Voice is unavailable. Try again in a moment.')
    }
  })
  createRoot(root).render(
    <ConvexAuthProvider client={convex}>
      <AuthTokenBridge />
      <Root>
        <ConvexUserProfileProvider>
          <Shell />
        </ConvexUserProfileProvider>
      </Root>
    </ConvexAuthProvider>,
  )
} else {
  createRoot(root).render(
    <UserProfileProvider>
      <Root>
        <Shell />
      </Root>
    </UserProfileProvider>,
  )
}

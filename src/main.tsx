import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { UserProfileProvider } from './lib/userProfileContext.ts'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')

createRoot(root).render(
  <UserProfileProvider>
    <App />
  </UserProfileProvider>,
)

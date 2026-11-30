import { useSyncExternalStore } from 'react'

/**
 * API keys the user pasted into the lab. They live in this module's memory only:
 * a reload or a closed tab forgets them. This file deliberately uses no storage API
 * (no localStorage, sessionStorage, IndexedDB, or cookies), and nothing here sends
 * the keys to the database.
 */
export type ByoKeys = { deepgram: string | null; together: string | null }

const EMPTY: ByoKeys = { deepgram: null, together: null }
let keys: ByoKeys = EMPTY
const listeners = new Set<() => void>()

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}

export function getKeys(): ByoKeys {
  return keys
}

export function setKeys(next: Partial<ByoKeys>) {
  keys = {
    deepgram: 'deepgram' in next ? clean(next.deepgram) : keys.deepgram,
    together: 'together' in next ? clean(next.together) : keys.together,
  }
  for (const listener of listeners) listener()
}

export function clearKeys() {
  keys = EMPTY
  for (const listener of listeners) listener()
}

export function subscribeKeys(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useByoKeys(): ByoKeys {
  return useSyncExternalStore(subscribeKeys, getKeys, getKeys)
}

// Whether the API keys dialog is open. Shared so the mic and the profile menu can both open it.
let dialogOpen = false
const dialogListeners = new Set<() => void>()

export function setKeysDialogOpen(open: boolean) {
  dialogOpen = open
  for (const listener of dialogListeners) listener()
}

function subscribeDialog(listener: () => void): () => void {
  dialogListeners.add(listener)
  return () => {
    dialogListeners.delete(listener)
  }
}

export function useKeysDialogOpen(): boolean {
  return useSyncExternalStore(subscribeDialog, () => dialogOpen, () => dialogOpen)
}

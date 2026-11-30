import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { clearKeys, getKeys, setKeys, setKeysDialogOpen, useKeysDialogOpen } from '../lib/byoKeys.ts'

const close = () => setKeysDialogOpen(false)

/**
 * Settings gear in the header. Its dropdown holds the user's own API keys, which stay
 * in this tab's memory only (see byoKeys.ts); reloading the page forgets them. Running
 * out of free voice minutes opens it too.
 */
export function SettingsMenu() {
  const open = useKeysDialogOpen()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="settings-menu" ref={rootRef}>
      <button
        type="button"
        className="settings-toggle"
        aria-label="Settings"
        title="Settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setKeysDialogOpen(!open)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="2.2" />
          <path d="M8 1.6v1.8M8 12.6v1.8M1.6 8h1.8M12.6 8h1.8M3.5 3.5l1.3 1.3M11.2 11.2l1.3 1.3M3.5 12.5l1.3-1.3M11.2 4.8l1.3-1.3" />
          <circle cx="8" cy="8" r="4.6" />
        </svg>
      </button>
      {open ? <KeysForm /> : null}
    </div>
  )
}

function KeysForm() {
  const [deepgram, setDeepgram] = useState(() => getKeys().deepgram ?? '')
  const [together, setTogether] = useState(() => getKeys().together ?? '')
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    firstField.current?.focus()
  }, [])

  const save = (event: FormEvent) => {
    event.preventDefault()
    setKeys({ deepgram, together })
    close()
  }

  return (
    <form className="settings-pop" role="dialog" aria-labelledby="settings-title" onSubmit={save}>
      <h2 id="settings-title">Settings</h2>
      <p className="settings-section">API keys</p>
      <p className="keys-lead">
        Every account gets 5 free minutes of voice. Add your own Deepgram key for unlimited voice. Ask Mambo and Explain
        stay free; a Together key is optional and runs them on your own account.
      </p>
      <KeyField
        inputRef={firstField}
        label="Deepgram"
        hint="Voice"
        link="https://console.deepgram.com"
        value={deepgram}
        onChange={setDeepgram}
      />
      <KeyField
        label="Together AI"
        hint="Optional · Explain and chat"
        link="https://api.together.ai/settings/api-keys"
        value={together}
        onChange={setTogether}
      />
      <p className="keys-note">
        Kept in this tab only and never saved. Reloading the page forgets them. Your Deepgram key goes straight from
        your browser to Deepgram; your Together key is used only for each request it is sent with.
      </p>
      <div className="keys-actions">
        <button
          type="button"
          onClick={() => {
            clearKeys()
            setDeepgram('')
            setTogether('')
          }}
        >
          Clear
        </button>
        <button type="submit" className="primary">
          Save
        </button>
      </div>
    </form>
  )
}

function KeyField({
  label,
  hint,
  link,
  value,
  onChange,
  inputRef,
}: {
  label: string
  hint: string
  link: string
  value: string
  onChange: (value: string) => void
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="keys-field">
      <span>
        {label} <small>{hint}</small>
        <a href={link} target="_blank" rel="noreferrer">
          Get a key
        </a>
      </span>
      <div className="keys-input">
        <input
          ref={inputRef}
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste key"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide key' : 'Show key'}
          aria-pressed={visible}
          onClick={(event) => {
            event.preventDefault()
            setVisible((current) => !current)
          }}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </label>
  )
}

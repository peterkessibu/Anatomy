import { useEffect, useRef, useState, type Dispatch, type FormEvent, type KeyboardEvent, type SetStateAction } from 'react'
import { streamChat, type ChatContext, type ChatMessage } from '../lib/chat.ts'

type ChatPanelProps = {
  context: ChatContext
  /** Owned by the parent so the conversation survives closing the panel. */
  messages: ChatMessage[]
  onMessagesChange: Dispatch<SetStateAction<ChatMessage[]>>
  draft: string
  onDraftChange: (draft: string) => void
  onClose: () => void
}

const STARTERS = ['What does this structure do?', 'What lies next to it?', 'Why does it matter clinically?']

export function ChatPanel({
  context,
  messages,
  onMessagesChange: setMessages,
  draft,
  onDraftChange: setDraft,
  onClose,
}: ChatPanelProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const contextRef = useRef(context)
  contextRef.current = context

  useEffect(() => {
    inputRef.current?.focus()
    return () => {
      if (!abortRef.current) return
      // Closing mid-reply stops the stream; keep whatever arrived, drop an empty bubble.
      abortRef.current.abort()
      setMessages((current) => (current.at(-1)?.role === 'assistant' && !current.at(-1)?.content ? current.slice(0, -1) : current))
    }
  }, [setMessages])

  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages])

  const ask = async (question: string) => {
    const text = question.trim()
    if (!text || busy) return
    const history: ChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setDraft('')
    setError(null)
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      await streamChat(
        history,
        contextRef.current,
        (reply) => setMessages([...history, { role: 'assistant', content: reply }]),
        controller.signal,
      )
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'Could not reach the model.')
        // Drop the empty reply so the question can be asked again.
        setMessages((current) => (current.at(-1)?.content ? current : current.slice(0, -1)))
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setBusy(false)
    }
  }

  const stop = () => abortRef.current?.abort()

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    void ask(draft)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void ask(draft)
    }
    if (event.key === 'Escape') onClose()
  }

  return (
    <section id="chat-panel" className="chat-panel" aria-label="Ask Mambo">
      <header className="chat-head">
        <div>
          <h2>Ask Mambo</h2>
          <p>{context.structure ? `On the bench: ${context.structure}` : 'Anatomy questions'}</p>
        </div>
        <div className="chat-head-actions">
          {messages.length ? (
            <button
              type="button"
              onClick={() => {
                stop()
                setMessages([])
                setError(null)
              }}
            >
              New chat
            </button>
          ) : null}
          <button type="button" className="chat-close" aria-label="Close chat" onClick={onClose}>
            ×
          </button>
        </div>
      </header>

      <div className="chat-log" ref={logRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <p>Ask anything about anatomy. Questions about “this” refer to the selected structure.</p>
            <div className="chat-starters">
              {STARTERS.map((starter) => (
                <button key={starter} type="button" onClick={() => void ask(starter)}>
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <p key={index} className={`chat-message chat-${message.role}`}>
              {message.content || (busy && index === messages.length - 1 ? 'Thinking…' : '')}
            </p>
          ))
        )}
        {error ? (
          <p className="chat-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <form className="chat-form" onSubmit={onSubmit}>
        <label htmlFor="chat-input" className="visually-hidden">
          Ask an anatomy question
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          rows={2}
          value={draft}
          placeholder="Ask about a structure…"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {busy ? (
          <button type="button" onClick={stop}>
            Stop
          </button>
        ) : (
          <button type="submit" disabled={!draft.trim()}>
            Send
          </button>
        )}
      </form>
    </section>
  )
}

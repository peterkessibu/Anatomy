import { useCallback, useEffect, useState } from 'react'
import { catalogById } from './catalog.ts'
import { HandTracker, type CameraPhase } from './components/HandTracker.tsx'
import { QuizPanel } from './components/QuizPanel.tsx'
import { StructureList } from './components/StructureList.tsx'
import { StudyPanel } from './components/StudyPanel.tsx'
import { Viewport } from './components/Viewport.tsx'
import { bridge } from './lib/bridge.ts'
import { loadNotes, saveNotes } from './lib/notes.ts'
import { buildQuiz, type QuizQuestion } from './lib/quiz.ts'

type Mode = 'study' | 'quiz'

export function App() {
  const [mode, setMode] = useState<Mode>('study')
  const [selectedId, setSelectedId] = useState('heart')
  const [explode, setExplode] = useState(0)
  const [resetToken, setResetToken] = useState(0)
  const [notes, setNotes] = useState<Record<string, string>>(loadNotes)
  const [phase, setPhase] = useState<CameraPhase>('starting')
  const [gesture, setGesture] = useState('Starting')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [quizIndex, setQuizIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)

  const resetView = useCallback(() => {
    setExplode(0)
    setResetToken((value) => value + 1)
  }, [])

  const onPhase = useCallback((next: CameraPhase) => {
    setPhase(next)
  }, [])

  const onLabel = useCallback((label: string) => {
    setGesture((current) => (current === label ? current : label))
  }, [])

  useEffect(() => {
    bridge.explode = (value) => setExplode(Math.max(0, Math.min(1, value)))
    bridge.reset = () => resetView()
    return () => {
      bridge.explode = null
      bridge.reset = null
    }
  }, [resetView])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'r' && event.key !== 'R') return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      resetView()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [resetView])

  const startQuiz = useCallback(() => {
    setQuestions(buildQuiz(8))
    setQuizIndex(0)
    setPicked(null)
    setScore(0)
    setFinished(false)
    setMode('quiz')
    setExplode(0.45)
  }, [])

  const question = questions[quizIndex]
  const highlightId = mode === 'quiz' && question && !finished ? question.answerId : selectedId
  const labelFor = useCallback(
    (id: string) => {
      const name = catalogById[id]?.name
      if (!name) return null
      if (mode === 'quiz') {
        if (!question || finished || id !== question.answerId) return null
        return picked ? name : '?'
      }
      if (id === selectedId || explode > 0.62) return name
      return null
    },
    [explode, finished, mode, picked, question, selectedId],
  )

  const selected = catalogById[selectedId]

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="mark">Anatomy</p>
          <h1>Anatomy Lab</h1>
        </div>
        <div className="modes" role="tablist" aria-label="Mode">
          <button type="button" role="tab" aria-selected={mode === 'study'} onClick={() => setMode('study')}>
            Study
          </button>
          <button type="button" role="tab" aria-selected={mode === 'quiz'} onClick={startQuiz}>
            Quiz
          </button>
        </div>
        <p className={`status status-${phase}`}>
          <span />
          {phase === 'live' ? gesture : phase === 'starting' ? 'Opening camera' : 'Mouse controls'}
        </p>
      </header>
      <main className="workspace">
        {mode === 'study' ? <StructureList selectedId={selectedId} onSelect={setSelectedId} /> : <QuizIntro />}
        <section className="stage">
          <Viewport
            explode={explode}
            highlightId={highlightId}
            highlightColor={mode === 'quiz' ? '#e2b657' : '#3dceb4'}
            interactive={mode === 'study'}
            labelFor={labelFor}
            onSelect={setSelectedId}
            resetToken={resetToken}
          />
          <div className="stage-hud">
            <HandTracker explode={explode} onPhase={onPhase} onLabel={onLabel} />
            <div className="stage-controls">
              <label>
                Explode
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(explode * 100)}
                  onChange={(event) => setExplode(Number(event.target.value) / 100)}
                />
              </label>
              <button type="button" onClick={resetView}>
                Reset view
              </button>
              <span className="keycap">R</span>
            </div>
            {phase !== 'live' && phase !== 'starting' ? (
              <p className="fallback">Camera unavailable. Drag to orbit, scroll to zoom, click a structure to select.</p>
            ) : (
              <p className="gesture-legend">
                Open palm orbits · Pinch selects under the cursor · Spread explodes and holds · Pinch-drag zooms · Fist
                resets
              </p>
            )}
          </div>
        </section>
        {mode === 'study' && selected ? (
          <StudyPanel
            key={selected.id}
            structure={selected}
            notes={notes[selected.id] ?? ''}
            onNotes={(value) => {
              const next = { ...notes, [selected.id]: value }
              setNotes(next)
              saveNotes(next)
            }}
            onSelect={setSelectedId}
          />
        ) : (
          <QuizPanel
            questions={questions}
            index={quizIndex}
            picked={picked}
            score={score}
            finished={finished}
            onPick={(id) => {
              if (picked || !question) return
              setPicked(id)
              if (id === question.answerId) setScore((value) => value + 1)
            }}
            onNext={() => {
              if (quizIndex + 1 >= questions.length) setFinished(true)
              else {
                setQuizIndex((value) => value + 1)
                setPicked(null)
              }
            }}
            onRestart={startQuiz}
            onStudy={() => setMode('study')}
          />
        )}
      </main>
    </div>
  )
}

function QuizIntro() {
  return (
    <aside className="panel list-panel">
      <h2>Name the part</h2>
      <p className="catalog-note">Eight multiple-choice questions. The answer is the gold structure on the bench.</p>
      <ul className="quiz-help">
        <li>Choices stay on this device.</li>
        <li>Explode separates layers if the part is tucked in.</li>
        <li>Reset view or hold a fist to restore the camera.</li>
      </ul>
    </aside>
  )
}

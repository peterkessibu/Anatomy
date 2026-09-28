import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalog, catalogById, depthForLayer, layerOrder, layerVisible, type LayerName } from './catalog.ts'
import { CasePanel } from './components/CasePanel.tsx'
import { HandTracker, type CameraPhase } from './components/HandTracker.tsx'
import { QuizPanel } from './components/QuizPanel.tsx'
import { ReviewPanel } from './components/ReviewPanel.tsx'
import { SocraticPanel } from './components/SocraticPanel.tsx'
import { StructureList } from './components/StructureList.tsx'
import { StudyPanel } from './components/StudyPanel.tsx'
import { Viewport } from './components/Viewport.tsx'
import { cases } from './data/cases.ts'
import { loadPackId, packById, packs, savePackId, type PackId } from './data/packs.ts'
import { bridge } from './lib/bridge.ts'
import { loadNotes, saveNotes } from './lib/notes.ts'
import { buildQuiz, buildSideQuiz, type QuizKind, type QuizQuestion } from './lib/quiz.ts'
import { dueIds, freshCard, gradeFromQuiz, loadDeck, saveDeck, schedule, type Deck, type Grade } from './lib/srs.ts'

type Mode = 'study' | 'quiz' | 'review' | 'cases' | 'socratic'

const layerButtons: { layer: LayerName; label: string }[] = [
  { layer: 'skin', label: 'Skin' },
  { layer: 'fascia', label: 'Fascia' },
  { layer: 'muscle', label: 'Muscle' },
  { layer: 'bone', label: 'Bone' },
]

function structuresFor(id: PackId) {
  const pack = packById[id]
  if (!pack.ids) return catalog
  const allow = new Set(pack.ids)
  return catalog.filter((structure) => allow.has(structure.id))
}

function questionsFor(kind: QuizKind, pool: ReturnType<typeof structuresFor>): QuizQuestion[] {
  return kind === 'side' ? buildSideQuiz(pool) : buildQuiz(pool)
}

export function App() {
  const [mode, setMode] = useState<Mode>('study')
  const [packId, setPackId] = useState<PackId>(loadPackId)
  const [selectedId, setSelectedId] = useState(() => {
    const initial = structuresFor(loadPackId())
    if (initial.some((structure) => structure.id === 'heart')) return 'heart'
    return initial.find((structure) => structure.system !== 'covering')?.id ?? 'heart'
  })
  const [explode, setExplode] = useState(0)
  const [layerDepth, setLayerDepth] = useState(2)
  const [pathology, setPathology] = useState(false)
  const [resetToken, setResetToken] = useState(0)
  const [notes, setNotes] = useState<Record<string, string>>(loadNotes)
  const [deck, setDeck] = useState<Deck>(loadDeck)
  const [phase, setPhase] = useState<CameraPhase>('starting')
  const [gesture, setGesture] = useState('Starting')
  const [quizKind, setQuizKind] = useState<QuizKind>('name')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [quizIndex, setQuizIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [caseId, setCaseId] = useState<string | null>(null)

  const pack = packById[packId]
  const packStructures = useMemo(() => structuresFor(packId), [packId])
  const packCases = useMemo(
    () => (packId === 'full' ? cases : cases.filter((item) => item.pack === packId)),
    [packId],
  )
  const due = useMemo(() => dueIds(deck, pack.ids), [deck, pack.ids])
  const reviewId = due[0] ?? null
  const activeCase = packCases.find((item) => item.id === caseId) ?? null

  const resetView = useCallback(() => {
    setExplode(0)
    setResetToken((value) => value + 1)
  }, [])

  const selectStructure = useCallback(
    (id: string) => {
      const entry = catalogById[id]
      if (entry && !layerVisible(entry.layer, layerDepth)) {
        setLayerDepth(depthForLayer(entry.layer))
      }
      setSelectedId(id)
    },
    [layerDepth],
  )

  const applyDeck = useCallback((next: Deck) => {
    setDeck(next)
    saveDeck(next)
  }, [])

  const beginQuiz = useCallback((kind: QuizKind, pool: ReturnType<typeof structuresFor>) => {
    setQuizKind(kind)
    setQuestions(questionsFor(kind, pool))
    setQuizIndex(0)
    setPicked(null)
    setScore(0)
    setFinished(false)
    setMode('quiz')
    setExplode(0.45)
  }, [])

  const startQuiz = useCallback(
    (kind: QuizKind = quizKind) => {
      beginQuiz(kind, packStructures)
    },
    [beginQuiz, packStructures, quizKind],
  )

  const onPhase = useCallback((next: CameraPhase) => {
    setPhase(next)
  }, [])

  const onLabel = useCallback((label: string) => {
    setGesture((current) => (current === label ? current : label))
  }, [])

  useEffect(() => {
    bridge.explode = (value) => setExplode(Math.max(0, Math.min(1, value)))
    bridge.reset = () => resetView()
    bridge.peel = (direction) => {
      setLayerDepth((depth) => Math.max(0, Math.min(layerOrder.length - 1, depth + direction)))
    }
    return () => {
      bridge.explode = null
      bridge.reset = null
      bridge.peel = null
    }
  }, [resetView])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'r' && event.key !== 'R') return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      resetView()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [resetView])

  const changePack = useCallback(
    (id: PackId) => {
      const nextStructures = structuresFor(id)
      savePackId(id)
      setPackId(id)
      setCaseId(null)
      setRevealed(false)
      setResetToken((value) => value + 1)
      setSelectedId((current) => {
        const allowed = packById[id].ids
        if (!allowed || allowed.includes(current)) return current
        return nextStructures.find((structure) => structure.system !== 'covering')?.id ?? current
      })
      setMode((current) => {
        if (current === 'quiz') {
          setQuestions(questionsFor(quizKind, nextStructures))
          setQuizIndex(0)
          setPicked(null)
          setScore(0)
          setFinished(false)
        }
        return current
      })
    },
    [quizKind],
  )

  const question = questions[quizIndex]
  const highlightIds = useMemo(() => {
    if (mode === 'quiz' && question && !finished) return [question.answerId]
    if (mode === 'review' && reviewId) return [reviewId]
    if (mode === 'cases' && activeCase) return activeCase.structureIds
    return selectedId ? [selectedId] : []
  }, [activeCase, finished, mode, question, reviewId, selectedId])

  const labelFor = useCallback(
    (id: string) => {
      const name = catalogById[id]?.name
      if (!name) return null
      if (mode === 'quiz') {
        if (!question || finished || id !== question.answerId) return null
        return picked ? name : '?'
      }
      if (mode === 'review') {
        if (!revealed || id !== reviewId) return null
        return name
      }
      if (mode === 'cases') {
        if (!activeCase?.structureIds.includes(id)) return null
        return name
      }
      return id === selectedId ? name : null
    },
    [activeCase, finished, mode, picked, question, reviewId, revealed, selectedId],
  )

  const queuePack = useCallback(() => {
    const now = Date.now()
    const next = { ...deck }
    for (const structure of packStructures) {
      if (structure.system === 'covering') continue
      const existing = next[structure.id]
      if (!existing) next[structure.id] = freshCard(now)
      else if (existing.due > now) next[structure.id] = { ...existing, due: now }
    }
    applyDeck(next)
    setRevealed(false)
  }, [applyDeck, deck, packStructures])

  const gradeReview = useCallback(
    (grade: Grade) => {
      if (!reviewId) return
      applyDeck({ ...deck, [reviewId]: schedule(deck[reviewId], grade) })
      setRevealed(false)
    },
    [applyDeck, deck, reviewId],
  )

  const selected = catalogById[selectedId]
  const interactive = mode === 'study' || mode === 'cases'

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
          <button type="button" role="tab" aria-selected={mode === 'quiz'} onClick={() => startQuiz()}>
            Quiz
          </button>
          <button type="button" role="tab" aria-selected={mode === 'review'} onClick={() => setMode('review')}>
            Review
            {due.length ? <em className="due-count">{due.length}</em> : null}
          </button>
          <button type="button" role="tab" aria-selected={mode === 'cases'} onClick={() => setMode('cases')}>
            Cases
          </button>
          <button type="button" role="tab" aria-selected={mode === 'socratic'} onClick={() => setMode('socratic')}>
            Socratic
          </button>
        </div>
        <label className="pack-select">
          <span>Pack</span>
          <select
            value={packId}
            aria-label="Lab pack"
            onChange={(event) => changePack(event.target.value as PackId)}
          >
            {packs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <p className={`status status-${phase}`}>
          <span />
          {phase === 'live' ? gesture : phase === 'starting' ? 'Opening camera' : 'Mouse controls'}
        </p>
      </header>
      <main className="workspace">
        {mode === 'study' ? (
          <StructureList structures={packStructures} selectedId={selectedId} onSelect={selectStructure} />
        ) : (
          <ModeIntro mode={mode} packName={pack.name} blurb={pack.blurb} dueCount={due.length} kind={quizKind} />
        )}
        <section className="stage">
          <Viewport
            modelUrl={pack.model}
            allowIds={pack.ids}
            explode={explode}
            highlightIds={highlightIds}
            highlightColor={mode === 'quiz' || mode === 'review' ? '#e2b657' : '#3dceb4'}
            layerDepth={layerDepth}
            pathology={pathology}
            interactive={interactive}
            labelFor={labelFor}
            onSelect={selectStructure}
            resetToken={resetToken}
            frame={pack.frame}
          />
          <div className="stage-hud">
            <HandTracker explode={explode} onPhase={onPhase} onLabel={onLabel} />
            <div className="layer-hud" role="group" aria-label="Dissection layer">
              {layerButtons.map((item) => (
                <button
                  key={item.layer}
                  type="button"
                  aria-pressed={layerDepth === depthForLayer(item.layer)}
                  onClick={() => setLayerDepth(depthForLayer(item.layer))}
                >
                  {item.label}
                </button>
              ))}
            </div>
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
              <button type="button" aria-pressed={pathology} onClick={() => setPathology((value) => !value)}>
                {pathology ? 'Pathology on' : 'Pathology'}
              </button>
              <button type="button" onClick={resetView}>
                Reset view
              </button>
              <span className="keycap">R</span>
            </div>
            {phase !== 'live' && phase !== 'starting' ? (
              <p className="fallback">Camera unavailable. Drag to orbit, scroll to zoom, click a structure to select.</p>
            ) : (
              <p className="gesture-legend">
                Open palm orbits · Index pinch selects · Spread explodes and holds · Pinch-drag zooms · Thumb–middle
                pinch drag up peels deeper, down restores · Fist resets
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
            onSelect={selectStructure}
          />
        ) : null}
        {mode === 'quiz' ? (
          <QuizPanel
            questions={questions}
            index={quizIndex}
            picked={picked}
            score={score}
            finished={finished}
            kind={quizKind}
            onKind={(kind) => startQuiz(kind)}
            onPick={(id) => {
              if (picked || !question) return
              setPicked(id)
              const correct = id === question.correctChoice
              if (correct) setScore((value) => value + 1)
              applyDeck({
                ...deck,
                [question.answerId]: schedule(deck[question.answerId], gradeFromQuiz(correct)),
              })
            }}
            onNext={() => {
              if (quizIndex + 1 >= questions.length) setFinished(true)
              else {
                setQuizIndex((value) => value + 1)
                setPicked(null)
              }
            }}
            onRestart={() => startQuiz(quizKind)}
            onStudy={() => setMode('study')}
          />
        ) : null}
        {mode === 'review' ? (
          <ReviewPanel
            cardId={reviewId}
            dueCount={due.length}
            revealed={revealed}
            onReveal={() => setRevealed(true)}
            onGrade={gradeReview}
            onQueue={queuePack}
          />
        ) : null}
        {mode === 'cases' ? (
          <CasePanel key={packId} cases={packCases} activeId={activeCase?.id ?? null} onSelect={setCaseId} />
        ) : null}
        {mode === 'socratic' ? <SocraticPanel key={packId} packName={pack.name} structures={packStructures} /> : null}
      </main>
    </div>
  )
}

function ModeIntro({
  mode,
  packName,
  blurb,
  dueCount,
  kind,
}: {
  mode: Mode
  packName: string
  blurb: string
  dueCount: number
  kind: QuizKind
}) {
  if (mode === 'quiz') {
    return (
      <aside className="panel list-panel">
        <h2>{kind === 'side' ? 'Which side?' : 'Name the part'}</h2>
        <p className="catalog-note">
          {kind === 'side'
            ? 'The gold structure is either the left or the right member of a pair.'
            : 'Multiple choice from this pack. The gold structure is the answer.'}
        </p>
        <ul className="quiz-help">
          <li>Correct answers wait longer. Misses are due again in about 10 minutes.</li>
          <li>Explode separates layers if the part is tucked in.</li>
          <li>Pack: {packName}.</li>
        </ul>
      </aside>
    )
  }
  if (mode === 'review') {
    return (
      <aside className="panel list-panel">
        <h2>Due today</h2>
        <p className="catalog-note">
          {dueCount
            ? `${dueCount} card${dueCount === 1 ? '' : 's'} in ${packName} are due.`
            : `Nothing in ${packName} is due. Queue the pack or take a quiz.`}
        </p>
        <ul className="quiz-help">
          <li>Again brings the card back in about 10 minutes.</li>
          <li>Good and Easy lengthen the interval, Anki-style.</li>
          <li>The deck stays in localStorage on this device.</li>
        </ul>
      </aside>
    )
  }
  if (mode === 'cases') {
    return (
      <aside className="panel list-panel">
        <h2>{packName}</h2>
        <p className="catalog-note">{blurb} Pick a vignette on the right to light the structures it depends on.</p>
      </aside>
    )
  }
  return (
    <aside className="panel list-panel">
      <h2>Socratic</h2>
      <p className="catalog-note">
        Gemini writes one question from {packName}, then grades a short written answer. The key stays on the server.
      </p>
    </aside>
  )
}

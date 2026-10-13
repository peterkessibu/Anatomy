import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { GestureHud } from './components/GestureHud.tsx'
import { HandTracker, type CameraPhase } from './components/HandTracker.tsx'
import { LayerHud } from './components/LayerHud.tsx'
import { PackBar } from './components/PackBar.tsx'
import { QuizPanel } from './components/QuizPanel.tsx'
import { ReviewList, ReviewPanel } from './components/ReviewPanel.tsx'
import { CaseList, CasePanel } from './components/CasePanel.tsx'
import {
  CompareList,
  CompareScore,
  LateralityDrill,
  LateralityIdle,
  PathologyBrowse,
  PathologyDrill,
} from './components/ComparePanel.tsx'
import { SocraticPanel } from './components/SocraticPanel.tsx'
import { StructureList } from './components/StructureList.tsx'
import { StudyPanel } from './components/StudyPanel.tsx'
import { LabOpening, Onboarding } from './components/Onboarding.tsx'
import { ProfileMenu } from './components/ProfileMenu.tsx'
import { Viewport } from './components/Viewport.tsx'
import { VoiceMic } from './components/VoiceMic.tsx'
import { hdModelsForPack } from './anatomy/hdManifest.ts'
import { matchesSex, type BodySex } from './catalog.ts'
import { caseById, labCases } from './lib/cases.ts'
import {
  buildLaterality,
  buildPathologyDrill,
  comparisonById,
  comparisons,
  lateralityPool,
  toPathology,
  type LateralityQuestion,
  type PathologyQuestion,
  type PathologyView,
} from './lib/compare.ts'
import { bridge } from './lib/bridge.ts'
import { commandToTool, planTool, type VoiceContext } from './lib/voiceActions.ts'
import { structureNote, voiceParts } from './lib/voiceCatalog.ts'
import { voiceDeclarations, voiceInstruction } from './lib/voiceTools.ts'
import { loadGestureSettings, saveGestureSettings, type GestureSettings } from './lib/gestureSettings.ts'
import { layersIn, stepPeel, structureVisible, type Peel } from './lib/layers.ts'
import { loadNotes, saveNotes } from './lib/notes.ts'
import { useUserProfile } from './lib/userProfileContext.ts'
import { defaultStructureId, isPackId, packById, packs, type PackId } from './lib/packs.ts'
import { buildQuiz, questionFor, type QuizQuestion } from './lib/quiz.ts'
import {
  applyGrade,
  cardKey,
  dueCards,
  emptyDeck,
  gradeFromCorrect,
  laterCards,
  loadDeck,
  saveDeck,
  scheduleLabel,
  type SrsCard,
} from './lib/srs.ts'

type Mode = 'study' | 'quiz' | 'review' | 'cases' | 'compare' | 'socratic'
type CompareKind = 'laterality' | 'pathology'

function noteKey(pack: PackId, id: string): string {
  return pack === 'full' ? id : `${pack}:${id}`
}

function structureName(card: SrsCard): string {
  if (!isPackId(card.pack)) return card.structureId
  return packById[card.pack].byId[card.structureId]?.name ?? card.structureId
}

export function App() {
  const [mode, setMode] = useState<Mode>('study')
  const [packId, setPackId] = useState<PackId>('full')
  const [selectedId, setSelectedId] = useState('skull')
  const [explode, setExplode] = useState(0)
  const [resetToken, setResetToken] = useState(0)
  const [notes, setNotes] = useState<Record<string, string>>(loadNotes)
  const [phase, setPhase] = useState<CameraPhase>('off')
  const [gesture, setGesture] = useState('Show your hand')
  const [peel, setPeel] = useState<Peel>('bone')
  const [bodySex, setBodySex] = useState<BodySex>('male')
  const [crisp, setCrisp] = useState(true)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [labelsOn, setLabelsOn] = useState(true)
  const [solo, setSolo] = useState(false)
  const [gestureChip, setGestureChip] = useState<string | null>(null)
  const [gestureSettings, setGestureSettings] = useState<GestureSettings>(loadGestureSettings)
  const chipTimer = useRef(0)
  const [deck, setDeck] = useState<Record<string, SrsCard>>(loadDeck)
  const { profile, save, clear, status, accountEmail, cachedProfile, signInWithPassword } = useUserProfile()
  const [editingProfile, setEditingProfile] = useState(false)

  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [quizIndex, setQuizIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  const [scheduleNote, setScheduleNote] = useState<string | null>(null)
  const [reviewLive, setReviewLive] = useState(false)

  const [caseId, setCaseId] = useState<string | null>(labCases[0]?.id ?? null)
  const [compareKind, setCompareKind] = useState<CompareKind>('pathology')
  const [pathologyId, setPathologyId] = useState<string | null>(comparisons[0]?.id ?? null)
  const [showPathology, setShowPathology] = useState(true)
  const [compareLive, setCompareLive] = useState(false)
  const [compareFinished, setCompareFinished] = useState(false)
  const [lateralityQuestions, setLateralityQuestions] = useState<LateralityQuestion[]>([])
  const [lateralityIndex, setLateralityIndex] = useState(0)
  const [lateralityPick, setLateralityPick] = useState<'left' | 'right' | null>(null)
  const [lateralityScore, setLateralityScore] = useState(0)
  const [pathologyQuestions, setPathologyQuestions] = useState<PathologyQuestion[]>([])
  const [pathologyIndex, setPathologyIndex] = useState(0)
  const [pathologyPick, setPathologyPick] = useState<'healthy' | 'pathology' | null>(null)
  const [pathologyScore, setPathologyScore] = useState(0)

  const pack = packById[packId]
  const hdModels = useMemo(() => hdModelsForPack(packId, crisp), [crisp, packId])
  const layers = useMemo(() => layersIn(pack.structures.map((structure) => structure.system)), [pack])
  const due = useMemo(
    () => dueCards(deck).filter((card) => isPackId(card.pack) && packById[card.pack].byId[card.structureId]),
    [deck],
  )
  const later = useMemo(() => laterCards(deck), [deck])
  const activeCase = caseById(caseId)
  const question = questions[quizIndex]
  const lateralityQuestion = lateralityQuestions[lateralityIndex]
  const pathologyQuestion = pathologyQuestions[pathologyIndex]
  const browseComparison = comparisonById(pathologyId)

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

  const onChip = useCallback((label: string) => {
    setGestureChip(label)
    window.clearTimeout(chipTimer.current)
    chipTimer.current = window.setTimeout(() => setGestureChip(null), 1400)
  }, [])

  const updateGestureSettings = useCallback((next: GestureSettings) => {
    setGestureSettings(next)
    saveGestureSettings(next)
  }, [])

  const anatomyParts = useMemo(() => voiceParts(), [])
  const voiceInstructionText = useMemo(() => voiceInstruction(anatomyParts, profile?.role), [anatomyParts, profile?.role])
  const voiceTools = useMemo(() => [{ functionDeclarations: voiceDeclarations(anatomyParts) }], [anatomyParts])
  const pointedAt = useRef(0)
  const voiceRef = useRef<VoiceContext>({
    parts: anatomyParts,
    packId,
    selectedId,
    pointedId: null,
    peel,
    explode,
    noteFor: structureNote,
  })
  voiceRef.current = {
    parts: anatomyParts,
    packId,
    selectedId,
    pointedId: voiceRef.current.pointedId,
    peel,
    explode,
    noteFor: structureNote,
  }

  const onAim = useCallback((id: string | null) => {
    if (id) {
      voiceRef.current.pointedId = id
      pointedAt.current = performance.now()
      return
    }
    if (performance.now() - pointedAt.current > 1600) voiceRef.current.pointedId = null
  }, [])

  const runVoice = useCallback((name: string, args: Record<string, unknown>) => {
    const plan = planTool(name, args, voiceRef.current)
    for (const action of plan.actions) {
      if (action.type === 'pack') {
        setPackId(action.packId)
        setSolo(false)
      } else if (action.type === 'select') {
        const owner = packs.find((item) => item.byId[action.id])
        if (owner?.byId[action.id]?.sex) setBodySex(owner.byId[action.id]!.sex!)
        setSelectedId(action.id)
      } else if (action.type === 'peel') {
        setPeel(action.layer)
      } else if (action.type === 'explode') {
        setExplode(action.value)
      } else if (action.type === 'labels') {
        setLabelsOn(action.on)
      } else if (action.type === 'isolate') {
        setSolo(action.on)
      } else if (action.type === 'reset') {
        resetView()
        setSolo(false)
      } else if (action.type === 'zoom') {
        bridge.zoom?.(action.delta)
      } else if (action.type === 'rotate') {
        bridge.twist?.(action.delta)
      } else if (action.type === 'focus') {
        window.setTimeout(() => bridge.focus?.(action.id), 280)
      } else if (action.type === 'explain') {
        setDetailsOpen(true)
      }
    }
    return plan
  }, [resetView])

  useEffect(() => {
    if (!layers.includes(peel)) setPeel('all')
  }, [layers, peel])

  useEffect(() => {
    const current = pack.byId[selectedId]
    if (current && structureVisible(current.system, peel)) return
    const next = pack.structures.find((structure) => structureVisible(structure.system, peel))
    if (next) setSelectedId(next.id)
  }, [pack, peel, selectedId])

  const selectStructure = useCallback(
    (id: string) => {
      const structure = pack.byId[id]
      if (!structure) return
      if (!structureVisible(structure.system, peel)) {
        if (structure.system === 'skin') setPeel('skin')
        else if (structure.system === 'fascia') setPeel('fascia')
        else if (structure.system === 'bone') setPeel('bone')
        else setPeel('all')
      }
      if (structure.sex) setBodySex(structure.sex)
      setSelectedId(id)
    },
    [pack, peel],
  )

  useEffect(() => {
    const current = pack.byId[selectedId]
    if (!current?.sex || current.sex === bodySex) return
    const nextId = bodySex === 'female' ? 'uterus' : 'bladder'
    if (pack.byId[nextId]) setSelectedId(nextId)
  }, [bodySex, pack, selectedId])

  const gestureRef = useRef({
    packId,
    peel,
    bodySex,
    selectedId,
    mode,
    detailsOpen,
    labelsOn,
    solo,
    packLocked: false,
    quizActive: false,
    picked,
    quizIndex,
    finished,
  })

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

  const remember = useCallback((targetPack: PackId, structureId: string, grade: number) => {
    setDeck((current) => {
      const next = applyGrade(current, targetPack, structureId, grade)
      saveDeck(next)
      return next
    })
  }, [])

  const changePack = useCallback((id: PackId) => {
    const next = packById[id]
    const comparison = comparisons.find((item) => item.pack === id)
    const packCase = labCases.find((item) => item.pack === id)
    setPackId(id)
    gestureRef.current.solo = false
    setSolo(false)
    setPeel(id === 'full' ? 'bone' : 'all')
    setResetToken((value) => value + 1)
    if (comparison) setPathologyId(comparison.id)
    if (packCase) setCaseId(packCase.id)
    if (mode === 'cases' && packCase) setSelectedId(packCase.focusId)
    else if (mode === 'compare' && comparison) setSelectedId(comparison.structureId)
    else setSelectedId(defaultStructureId(next))
  }, [mode])

  const openCase = useCallback((id: string) => {
    const item = caseById(id)
    if (!item) return
    setCaseId(id)
    setMode('cases')
    setPackId(item.pack)
    setSelectedId(item.focusId)
    const sexes = [item.focusId, ...item.relatedIds].map((id) => packById[item.pack].byId[id]?.sex)
    if (sexes.includes('female')) setBodySex('female')
    else if (sexes.includes('male')) setBodySex('male')
    setPeel('all')
    setResetToken((value) => value + 1)
  }, [])

  const focusComparison = useCallback((id: string) => {
    const item = comparisonById(id)
    if (!item) return
    setPathologyId(id)
    setShowPathology(true)
    setCompareLive(false)
    setCompareFinished(false)
    setCompareKind('pathology')
    setPackId(item.pack)
    setSelectedId(item.structureId)
    setPeel('all')
    setResetToken((value) => value + 1)
  }, [])

  const startQuiz = useCallback(() => {
    const built = buildQuiz(
      pack.id,
      pack.structures.filter((item) => matchesSex(item.sex, bodySex)),
      8,
    )
    setQuestions(built)
    setQuizIndex(0)
    setPicked(null)
    setScore(0)
    setFinished(built.length === 0)
    setScheduleNote(null)
    setReviewLive(false)
    setMode('quiz')
    setExplode(0.45)
    setPeel('all')
    const first = built[0]
    if (first) setSelectedId(first.answerId)
  }, [bodySex, pack])

  const startReview = useCallback(() => {
    const built = due.flatMap((card) => {
      if (!isPackId(card.pack)) return []
      const source = packById[card.pack]
      const next = questionFor(source.id, source.structures, card.structureId)
      return next ? [next] : []
    })
    setQuestions(built)
    setQuizIndex(0)
    setPicked(null)
    setScore(0)
    setFinished(false)
    setScheduleNote(null)
    setReviewLive(built.length > 0)
    setMode('review')
    const first = built[0]
    if (first) {
      setPackId(first.pack)
      setSelectedId(first.answerId)
      const answer = packById[first.pack].byId[first.answerId]
      if (answer?.sex) setBodySex(answer.sex)
      setPeel('all')
    }
  }, [due])

  const goToQuestion = useCallback(
    (nextIndex: number) => {
      if (nextIndex >= questions.length) {
        setFinished(true)
        return
      }
      const next = questions[nextIndex]
      setQuizIndex(nextIndex)
      setPicked(null)
      setScheduleNote(null)
      if (!next) return
      setPackId(next.pack)
      setSelectedId(next.answerId)
      const answer = packById[next.pack].byId[next.answerId]
      if (answer?.sex) setBodySex(answer.sex)
      setPeel('all')
    },
    [questions],
  )

  const startLaterality = useCallback(() => {
    const built = buildLaterality(
      pack.id,
      pack.structures.filter((item) => matchesSex(item.sex, bodySex)),
      6,
    )
    setLateralityQuestions(built)
    setLateralityIndex(0)
    setLateralityPick(null)
    setLateralityScore(0)
    setCompareFinished(built.length === 0)
    setCompareLive(built.length > 0)
    setCompareKind('laterality')
    setMode('compare')
    setPeel('all')
    const first = built[0]
    if (first) setSelectedId(first.structureId)
  }, [bodySex, pack])

  const startPathology = useCallback(() => {
    const built = buildPathologyDrill(5)
    setPathologyQuestions(built)
    setPathologyIndex(0)
    setPathologyPick(null)
    setPathologyScore(0)
    setCompareFinished(built.length === 0)
    setCompareLive(built.length > 0)
    setCompareKind('pathology')
    setMode('compare')
    const first = comparisonById(built[0]?.comparisonId ?? null)
    if (first) {
      setPathologyId(first.id)
      setPackId(first.pack)
      setSelectedId(first.structureId)
      setPeel('all')
    }
  }, [])

  const showNextPathology = useCallback(
    (nextIndex: number) => {
      if (nextIndex >= pathologyQuestions.length) {
        setCompareFinished(true)
        setCompareLive(false)
        return
      }
      const next = pathologyQuestions[nextIndex]
      const item = comparisonById(next?.comparisonId ?? null)
      setPathologyIndex(nextIndex)
      setPathologyPick(null)
      if (!item) return
      setPathologyId(item.id)
      setPackId(item.pack)
      setSelectedId(item.structureId)
      setPeel('all')
    },
    [pathologyQuestions],
  )

  const packLocked =
    (mode === 'quiz' && !finished) ||
    (mode === 'review' && reviewLive && !finished) ||
    (mode === 'compare' && compareLive && !compareFinished)

  const quizActive = (mode === 'quiz' || (mode === 'review' && reviewLive)) && !finished && Boolean(question)
  gestureRef.current = {
    packId,
    peel,
    bodySex,
    selectedId,
    mode,
    detailsOpen,
    labelsOn,
    solo,
    packLocked,
    quizActive,
    picked,
    quizIndex,
    finished,
  }

  useEffect(() => {
    bridge.explode = (value) => setExplode(Math.max(0, Math.min(1, value)))
    bridge.reset = () => resetView()
    bridge.peel = (direction) => {
      const current = gestureRef.current
      const available = layersIn(packById[current.packId].structures.map((structure) => structure.system))
      setPeel((peel) => stepPeel(peel, direction, available))
    }
    bridge.labels = () => {
      const next = !gestureRef.current.labelsOn
      gestureRef.current.labelsOn = next
      setLabelsOn(next)
      return next ? 'Labels on' : 'Labels off'
    }
    bridge.isolate = () => {
      const next = !gestureRef.current.solo
      gestureRef.current.solo = next
      setSolo(next)
      return next ? 'Isolated' : 'All parts'
    }
    bridge.details = () => {
      if (gestureRef.current.mode !== 'study') return 'Details'
      const next = !gestureRef.current.detailsOpen
      gestureRef.current.detailsOpen = next
      setDetailsOpen(next)
      return next ? 'Details' : 'Details hidden'
    }
    bridge.cyclePack = () => {
      if (gestureRef.current.packLocked) return 'Pack locked'
      const ids = packs.map((item) => item.id)
      const index = ids.indexOf(gestureRef.current.packId)
      const next = ids[(index + 1) % ids.length] ?? 'full'
      changePack(next)
      return packById[next].label
    }
    bridge.structure = (direction) => {
      const current = gestureRef.current
      const source = packById[current.packId]
      const visible = source.structures.filter(
        (structure) => structureVisible(structure.system, current.peel) && matchesSex(structure.sex, current.bodySex),
      )
      if (!visible.length) return 'No structure'
      const index = Math.max(0, visible.findIndex((structure) => structure.id === current.selectedId))
      const next = visible[(index + direction + visible.length) % visible.length]
      if (next) selectStructure(next.id)
      return direction > 0 ? 'Next structure' : 'Previous structure'
    }
    bridge.quiz = (action) => {
      const current = gestureRef.current
      if (!current.quizActive) return action === 'skip' ? 'Skip' : 'Confirm'
      if (action === 'skip' || current.picked) {
        goToQuestion(current.quizIndex + 1)
        return action === 'skip' ? 'Skipped' : 'Next question'
      }
      return 'Choose an answer'
    }
    return () => {
      bridge.explode = null
      bridge.reset = null
      bridge.peel = null
      bridge.labels = null
      bridge.isolate = null
      bridge.details = null
      bridge.cyclePack = null
      bridge.structure = null
      bridge.quiz = null
    }
  }, [changePack, goToQuestion, resetView, selectStructure])
  const lateralityActive = mode === 'compare' && compareKind === 'laterality' && compareLive && !compareFinished
  const pathologyActive = mode === 'compare' && compareKind === 'pathology' && compareLive && !compareFinished
  const caseAligned = mode === 'cases' && activeCase != null && activeCase.pack === packId

  let highlightId = selectedId
  let relatedIds: string[] = []
  let highlightColor = '#3dceb4'
  let pathology: PathologyView | null = null
  let interactive = mode === 'study' || mode === 'socratic'

  if (quizActive && question) {
    highlightId = question.answerId
    highlightColor = '#e2b657'
    interactive = false
  } else if (caseAligned && activeCase) {
    highlightId = activeCase.focusId
    relatedIds = activeCase.relatedIds.filter((id) => id !== activeCase.focusId)
    interactive = false
  } else if (lateralityActive && lateralityQuestion) {
    highlightId = lateralityQuestion.structureId
    highlightColor = '#e2b657'
    interactive = false
  } else if (mode === 'compare' && compareKind === 'pathology') {
    const liveItem = pathologyActive ? comparisonById(pathologyQuestion?.comparisonId ?? null) : null
    const item = liveItem ?? browseComparison
    if (item && item.pack === packId) {
      highlightId = item.structureId
      const reveal = pathologyActive ? Boolean(pathologyQuestion?.showPathology) : showPathology
      if (reveal) pathology = toPathology(item)
      if (pathologyActive) highlightColor = '#e2b657'
      interactive = !pathologyActive
    }
  }

  const nameFor = useCallback(
    (id: string) => {
      const owner = question && (mode === 'quiz' || mode === 'review') ? packById[question.pack] : pack
      return owner.byId[id]?.name ?? id
    },
    [mode, pack, question],
  )

  const labelFor = useCallback(
    (id: string) => {
      const name = pack.byId[id]?.name
      if (!name) return null
      if (!labelsOn && (mode === 'study' || mode === 'socratic')) return null
      if (!structureVisible(pack.byId[id]!.system, peel)) return null
      if (quizActive && question) {
        if (id !== question.answerId) return null
        return picked ? name : '?'
      }
      if (lateralityActive && lateralityQuestion) {
        if (id !== lateralityQuestion.structureId) return null
        return lateralityPick ? name : '?'
      }
      if (mode === 'compare' && compareKind === 'pathology') {
        const item = pathologyActive ? comparisonById(pathologyQuestion?.comparisonId ?? null) : browseComparison
        if (!item || id !== item.structureId) return null
        if (pathologyActive && !pathologyPick) return '?'
        const showing = pathologyActive ? Boolean(pathologyQuestion?.showPathology) : showPathology
        return showing ? `${name} · pathology` : name
      }
      if (caseAligned && activeCase) {
        if (id === activeCase.focusId) return name
        return null
      }
      return id === selectedId ? name : null
    },
    [
      activeCase,
      browseComparison,
      caseAligned,
      compareKind,
      lateralityActive,
      lateralityPick,
      lateralityQuestion,
      labelsOn,
      mode,
      pack.byId,
      pathologyActive,
      pathologyPick,
      pathologyQuestion,
      peel,
      picked,
      question,
      quizActive,
      selectedId,
      showPathology,
    ],
  )

  const selected = pack.byId[selectedId] ?? pack.structures[0]
  const pairCount = lateralityPool(pack.id, pack.structures).length

  let left: ReactNode = (
        <StructureList
          structures={pack.structures}
          selectedId={selectedId}
          peel={peel}
          bodySex={bodySex}
          onSelect={selectStructure}
        />
  )
  if (mode === 'quiz') left = <QuizIntro />
  if (mode === 'review') {
    left = reviewLive ? (
      <aside className="panel list-panel">
        <h2>Review</h2>
        <p className="catalog-note list-copy">
          {finished ? 'Session complete. Due cards refresh from this browser’s deck.' : 'Answer the gold structure. The pack follows the card.'}
        </p>
      </aside>
    ) : (
      <ReviewList due={due} later={later} nameFor={structureName} />
    )
  }
  if (mode === 'cases') left = <CaseList cases={labCases} activeId={caseId} onSelect={openCase} />
  if (mode === 'compare') {
    left = (
      <CompareList
        kind={compareKind}
        comparisons={comparisons}
        activeId={pathologyId}
        onKind={(kind) => {
          setCompareKind(kind)
          setCompareLive(false)
          setCompareFinished(false)
        }}
        onSelect={focusComparison}
      />
    )
  }
  if (mode === 'socratic') {
    left = (
      <StructureList
        structures={pack.structures}
        selectedId={selectedId}
        peel={peel}
        bodySex={bodySex}
        onSelect={selectStructure}
      />
    )
  }

  let right: ReactNode = null
  if (mode === 'study' && selected) {
    right = (
      <StudyPanel
        key={`${packId}:${selected.id}`}
        structure={selected}
        byId={pack.byId}
        notes={notes[noteKey(packId, selected.id)] ?? ''}
        onNotes={(value) => {
          const next = { ...notes, [noteKey(packId, selected.id)]: value }
          setNotes(next)
          saveNotes(next)
        }}
        onSelect={selectStructure}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    )
  } else if ((mode === 'quiz' || (mode === 'review' && reviewLive)) && (questions.length || finished)) {
    right = (
      <QuizPanel
        eyebrow={mode === 'review' ? 'Review' : 'Quiz'}
        questions={questions}
        index={quizIndex}
        picked={picked}
        score={score}
        finished={finished}
        scheduleNote={scheduleNote}
        nameFor={nameFor}
        onPick={(id) => {
          if (picked || !question) return
          setPicked(id)
          const correct = id === question.answerId
          if (correct) setScore((value) => value + 1)
          const graded = applyGrade(deck, question.pack, question.answerId, gradeFromCorrect(correct))
          setDeck(graded)
          saveDeck(graded)
          const card = graded[cardKey(question.pack, question.answerId)]
          setScheduleNote(card ? scheduleLabel(card) : null)
        }}
        onNext={() => goToQuestion(quizIndex + 1)}
        onRestart={mode === 'review' ? startReview : startQuiz}
        onStudy={() => {
          setMode('study')
          setReviewLive(false)
          setFinished(false)
        }}
      />
    )
  } else if (mode === 'review') {
    right = (
      <ReviewPanel
        dueCount={due.length}
        deckSize={Object.keys(deck).length}
        onStart={startReview}
        onClear={() => {
          const cleared = emptyDeck()
          setDeck(cleared)
          saveDeck(cleared)
        }}
      />
    )
  } else if (mode === 'cases' && activeCase) {
    const casePack = packById[activeCase.pack]
    const focus = casePack.byId[activeCase.focusId]
    const related = activeCase.relatedIds.map((id) => casePack.byId[id]).filter((item): item is NonNullable<typeof item> => Boolean(item))
    right = focus ? (
      <CasePanel key={activeCase.id} item={activeCase} focus={focus} related={related} />
    ) : (
      <aside className="panel detail-panel">
        <h2>Missing structure</h2>
      </aside>
    )
  } else if (mode === 'compare' && compareFinished) {
    const total = compareKind === 'laterality' ? lateralityQuestions.length : pathologyQuestions.length
    const currentScore = compareKind === 'laterality' ? lateralityScore : pathologyScore
    right = (
      <CompareScore
        score={currentScore}
        total={total}
        onAgain={compareKind === 'laterality' ? startLaterality : startPathology}
        onBrowse={() => {
          setCompareFinished(false)
          setCompareLive(false)
        }}
      />
    )
  } else if (mode === 'compare' && compareKind === 'laterality' && lateralityActive && lateralityQuestion) {
    right = (
      <LateralityDrill
        question={lateralityQuestion}
        index={lateralityIndex}
        total={lateralityQuestions.length}
        score={lateralityScore}
        picked={lateralityPick}
        onPick={(side) => {
          if (lateralityPick) return
          setLateralityPick(side)
          const correct = side === lateralityQuestion.side
          if (correct) setLateralityScore((value) => value + 1)
          remember(lateralityQuestion.pack, lateralityQuestion.structureId, gradeFromCorrect(correct))
        }}
        onNext={() => {
          if (lateralityIndex + 1 >= lateralityQuestions.length) {
            setCompareFinished(true)
            setCompareLive(false)
            return
          }
          const next = lateralityQuestions[lateralityIndex + 1]
          setLateralityIndex((value) => value + 1)
          setLateralityPick(null)
          if (next) setSelectedId(next.structureId)
        }}
      />
    )
  } else if (mode === 'compare' && compareKind === 'laterality') {
    right = <LateralityIdle pairCount={pairCount} onStart={startLaterality} />
  } else if (mode === 'compare' && compareKind === 'pathology' && pathologyActive && pathologyQuestion) {
    const item = comparisonById(pathologyQuestion.comparisonId)
    right = item ? (
      <PathologyDrill
        question={pathologyQuestion}
        title={item.title}
        note={item.note}
        index={pathologyIndex}
        total={pathologyQuestions.length}
        score={pathologyScore}
        picked={pathologyPick}
        onPick={(choice) => {
          if (pathologyPick) return
          setPathologyPick(choice)
          const correct = (choice === 'pathology') === pathologyQuestion.showPathology
          if (correct) setPathologyScore((value) => value + 1)
          remember(item.pack, item.structureId, gradeFromCorrect(correct))
        }}
        onNext={() => showNextPathology(pathologyIndex + 1)}
      />
    ) : null
  } else if (mode === 'compare' && browseComparison) {
    right = (
      <PathologyBrowse
        key={browseComparison.id}
        comparison={browseComparison}
        showPathology={showPathology}
        onToggle={setShowPathology}
        onDrill={startPathology}
      />
    )
  } else if (mode === 'socratic' && selected) {
    right = (
      <SocraticPanel
        key={`${packId}:${selected.id}`}
        structure={selected}
        onGraded={(grade) => remember(pack.id, selected.id, grade)}
      />
    )
  }

  if (status === 'loading') {
    return <LabOpening />
  }

  if (status === 'signedOut' || !profile || editingProfile) {
    return (
      <Onboarding
        initial={profile ?? cachedProfile}
        email={accountEmail}
        stored={status === 'local' ? 'device' : 'account'}
        account={status === 'signedOut' ? signInWithPassword : null}
        detailsOnly={status === 'signedIn'}
        onSave={async (next) => {
          const ok = await save(next)
          if (ok) setEditingProfile(false)
          return ok
        }}
        onCancel={profile ? () => setEditingProfile(false) : undefined}
      />
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <p className="mark">Anatomy</p>
          <h1>Anatomy Lab</h1>
          <p className="model-credit">
            <a href="https://anatomytool.org/open3dmodel-credit">Open3Dmodel</a>, Z-Anatomy, BodyParts3D · CC BY-SA
          </p>
          <ProfileMenu name={profile.name} onEdit={() => setEditingProfile(true)} onSignOut={clear} />
        </div>
        <div className="modes" role="tablist" aria-label="Mode">
          <button type="button" role="tab" aria-selected={mode === 'study'} onClick={() => setMode('study')}>
            Study
          </button>
          <button type="button" role="tab" aria-selected={mode === 'quiz'} onClick={startQuiz}>
            Quiz
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'review'}
            aria-label={due.length ? `Review, ${due.length} due today` : 'Review'}
            onClick={() => {
              setReviewLive(false)
              setFinished(false)
              setMode('review')
            }}
          >
            <span>Review</span>
            {due.length ? <span className="due-badge">{due.length}</span> : null}
          </button>
          <button type="button" role="tab" aria-selected={mode === 'cases'} onClick={() => setMode('cases')}>
            Cases
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            onClick={() => {
              setCompareLive(false)
              setCompareFinished(false)
              setMode('compare')
            }}
          >
            Compare
          </button>
          <button type="button" role="tab" aria-selected={mode === 'socratic'} onClick={() => setMode('socratic')}>
            Socratic
          </button>
        </div>
        <p className={`status status-${phase}`}>
          <span />
          {phase === 'live' ? gesture : phase === 'starting' ? 'Opening camera' : 'Mouse controls'}
        </p>
      </header>
      <PackBar packId={packId} locked={packLocked} onChange={changePack} />
      <main className="workspace">
        <section className="stage">
          <Viewport
            modelUrl={pack.modelUrl}
            byId={pack.byId}
            frame={pack.camera}
            explode={explode}
            peel={peel}
            highlightId={highlightId}
            relatedIds={relatedIds}
            highlightColor={highlightColor}
            relatedColor="#8fb7e8"
            pathology={pathology}
            interactive={interactive}
            labelFor={labelFor}
            onSelect={selectStructure}
            resetToken={resetToken}
            showSkeleton={packId === 'full'}
            hdModels={hdModels}
            crisp={crisp}
            bodySex={bodySex}
            soloId={solo ? selectedId : null}
          />
          <div className="stage-hud">
            <LayerHud peel={peel} layers={layers} onChange={setPeel} />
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
              <button type="button" aria-pressed={crisp} onClick={() => setCrisp((value) => !value)}>
                {crisp ? 'Crisp' : 'Fast'}
              </button>
              {packId === 'full' ? (
                <span className="sex-toggle" role="group" aria-label="Pelvis">
                  <button type="button" aria-pressed={bodySex === 'male'} onClick={() => setBodySex('male')}>
                    Male
                  </button>
                  <button type="button" aria-pressed={bodySex === 'female'} onClick={() => setBodySex('female')}>
                    Female
                  </button>
                </span>
              ) : null}
              <span className="keycap">R</span>
              <VoiceMic
                systemInstruction={voiceInstructionText}
                tools={voiceTools}
                onTool={async (calls) =>
                  calls.map((call) => {
                    const plan = runVoice(call.name ?? '', call.args ?? {})
                    return { id: call.id, name: call.name ?? 'tool', response: { ok: plan.ok, speech: plan.speech } }
                  })
                }
                onCommand={(text) => {
                  const call = commandToTool(text)
                  if (!call) return null
                  return runVoice(call.name, call.args).speech
                }}
              />
            </div>
            <GestureHud
              live={phase === 'live' || phase === 'starting'}
              chip={gestureChip}
              settings={gestureSettings}
              onSettings={updateGestureSettings}
            />
          </div>
        </section>
        <div className="immersive-left">
          <HandTracker explode={explode} settings={gestureSettings} onPhase={onPhase} onLabel={onLabel} onChip={onChip} onAim={onAim} />
          {left}
        </div>
        {right}
      </main>
    </div>
  )
}

function QuizIntro() {
  return (
    <aside className="panel list-panel">
      <h2>Name the part</h2>
      <p className="catalog-note">
        Eight multiple-choice questions from this pack. Correct and missed answers are scheduled in Review.
      </p>
      <ul className="quiz-help">
        <li>The gold structure is the answer.</li>
        <li>Peel Skin, Fascia, Muscle, or Bone if a layer is in the way.</li>
        <li>Reset view or hold a fist to restore the camera.</li>
      </ul>
    </aside>
  )
}

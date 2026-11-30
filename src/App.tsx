import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChatPanel } from './components/ChatPanel.tsx'
import { GestureHud } from './components/GestureHud.tsx'
import { HandTracker, type CameraPhase } from './components/HandTracker.tsx'
import { LayerHud } from './components/LayerHud.tsx'
import { PackBar } from './components/PackBar.tsx'
import { StructureList } from './components/StructureList.tsx'
import { StudyPanel } from './components/StudyPanel.tsx'
import { LabOpening, SignIn, VoiceWelcome } from './components/Onboarding.tsx'
import { voiceMeter } from './lib/voiceMeter.ts'
import { SettingsMenu } from './components/SettingsMenu.tsx'
import { VoiceTimer } from './components/VoiceTimer.tsx'
import { ProfileMenu } from './components/ProfileMenu.tsx'
import { useTheme } from './lib/theme.ts'
import { Viewport } from './components/Viewport.tsx'
import { VoiceMic } from './components/VoiceMic.tsx'
import type { ChatMessage } from './lib/chat.ts'
import { hdModelsForPack } from './anatomy/hdManifest.ts'
import { matchesSex, type BodySex } from './catalog.ts'
import { bridge } from './lib/bridge.ts'
import { HOVER_DWELL_MS, createHoverOffer, offerLine } from './lib/hoverOffer.ts'
import { commandToTool, planTool, type VoiceContext } from './lib/voiceActions.ts'
import { structureNote, voiceParts } from './lib/voiceCatalog.ts'
import { voiceFunctions, voiceInstruction } from './lib/voiceTools.ts'
import { loadGestureSettings, saveGestureSettings, type GestureSettings } from './lib/gestureSettings.ts'
import { layersIn, stepPeel, structureVisible, type Peel } from './lib/layers.ts'
import { loadNotes, saveNotes } from './lib/notes.ts'
import { useUserProfile } from './lib/userProfileContext.ts'
import { defaultStructureId, isBodyPack, packById, packs, type PackId } from './lib/packs.ts'

const NO_RELATED: string[] = []

function noteKey(pack: PackId, id: string): string {
  // Body sections share the full-body notes, since they are the same structures.
  return isBodyPack(pack) ? id : `${pack}:${id}`
}

export function App() {
  const [packId, setPackId] = useState<PackId>('full')
  const [theme, toggleTheme] = useTheme()
  const [selectedId, setSelectedId] = useState('skull')
  const [explode, setExplode] = useState(0)
  const [resetToken, setResetToken] = useState(0)
  const [notes, setNotes] = useState<Record<string, string>>(loadNotes)
  const [phase, setPhase] = useState<CameraPhase>('off')
  const [gesture, setGesture] = useState('Show your hands')
  const [peel, setPeel] = useState<Peel>('all')
  const [bodySex, setBodySex] = useState<BodySex>('male')
  const [crisp, setCrisp] = useState(true)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [labelsOn, setLabelsOn] = useState(true)
  const [solo, setSolo] = useState(false)
  const [gestureChip, setGestureChip] = useState<string | null>(null)
  const [gestureSettings, setGestureSettings] = useState<GestureSettings>(loadGestureSettings)
  const chipTimer = useRef(0)
  const { profile, clear, status, accountEmail, signInWithPassword } = useUserProfile()
  // The welcome screen shows once per account, until it claims its free voice minutes.
  const [welcome, setWelcome] = useState<'checking' | 'show' | 'done'>('checking')
  useEffect(() => {
    const meter = voiceMeter()
    if (status !== 'signedIn' || !meter) {
      setWelcome(status === 'loading' || status === 'signedOut' ? 'checking' : 'done')
      return
    }
    let cancelled = false
    meter
      .claimed()
      .then((claimed) => !cancelled && setWelcome(claimed ? 'done' : 'show'))
      // If the check fails, open the lab rather than block it; voice still works and claims on first use.
      .catch(() => !cancelled && setWelcome('done'))
    return () => {
      cancelled = true
    }
  }, [status])
  const [chatOpen, setChatOpen] = useState(false)
  // The conversation outlives the panel: closing it keeps the history; signing out clears it.
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatDraft, setChatDraft] = useState('')

  useEffect(() => {
    if (status !== 'signedOut') return
    setChatOpen(false)
    setChatMessages([])
    setChatDraft('')
  }, [status])

  const pack = packById[packId]
  const hdModels = useMemo(() => hdModelsForPack(packId, crisp), [crisp, packId])
  const layers = useMemo(() => layersIn(pack.structures.map((structure) => structure.system)), [pack])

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
  const voiceTools = useMemo(() => voiceFunctions(), [])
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

  // Voice mode: resting the pointer (or a pointing finger) on a part makes Mambo offer to explain it.
  const voiceLive = useRef(false)
  const hoverOffer = useRef(createHoverOffer())
  const hovered = useRef<string | null>(null)
  const dwellTimer = useRef(0)

  const onHover = useCallback((id: string | null) => {
    if (id === hovered.current) return
    hovered.current = id
    window.clearTimeout(dwellTimer.current)
    if (!id || !voiceLive.current) return
    dwellTimer.current = window.setTimeout(() => {
      if (hovered.current !== id || !voiceLive.current) return
      const name = packs.find((item) => item.byId[id])?.byId[id]?.name
      const now = performance.now()
      if (!name || !hoverOffer.current.canOffer(id, now)) return
      if (!bridge.voiceOffer?.(offerLine(name))) return
      hoverOffer.current.record(id, now)
      // Keep this part as "this" long enough for the student to answer yes.
      voiceRef.current.pointedId = id
      pointedAt.current = now + 20_000
    }, HOVER_DWELL_MS)
  }, [])

  const onListening = useCallback((listening: boolean) => {
    voiceLive.current = listening
    if (listening) hoverOffer.current.reset()
    else window.clearTimeout(dwellTimer.current)
  }, [])

  useEffect(() => {
    bridge.hover = onHover
    return () => {
      bridge.hover = null
      window.clearTimeout(dwellTimer.current)
    }
  }, [onHover])

  const aimed = useRef<string | null>(null)
  const onAim = useCallback(
    (id: string | null) => {
      // The tracker reports null on every frame without a point. Only the end of a point clears
      // hover, so it does not cancel a mouse hover.
      if (id !== aimed.current) {
        if (id || hovered.current === aimed.current) onHover(id)
        aimed.current = id
      }
      if (id) {
        voiceRef.current.pointedId = id
        pointedAt.current = Math.max(pointedAt.current, performance.now())
        return
      }
      if (performance.now() - pointedAt.current > 1600) voiceRef.current.pointedId = null
    },
    [onHover],
  )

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

  const gestureRef = useRef({ packId, peel, bodySex, selectedId, detailsOpen, labelsOn, solo })
  gestureRef.current = { packId, peel, bodySex, selectedId, detailsOpen, labelsOn, solo }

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

  const changePack = useCallback((id: PackId) => {
    setPackId(id)
    gestureRef.current.solo = false
    setSolo(false)
    setPeel('all')
    setResetToken((value) => value + 1)
    setSelectedId(defaultStructureId(packById[id]))
  }, [])

  useEffect(() => {
    bridge.explode = (value) => setExplode(Math.max(0, Math.min(1, value)))
    bridge.reset = () => resetView()
    bridge.peel = (direction) => {
      const current = gestureRef.current
      const available = layersIn(packById[current.packId].structures.map((structure) => structure.system))
      setPeel((value) => stepPeel(value, direction, available))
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
      const next = !gestureRef.current.detailsOpen
      gestureRef.current.detailsOpen = next
      setDetailsOpen(next)
      return next ? 'Details' : 'Details hidden'
    }
    bridge.focusSelected = () => {
      const current = gestureRef.current
      bridge.focus?.(current.selectedId)
      return packById[current.packId].byId[current.selectedId]?.name ?? 'Focus'
    }
    bridge.cyclePack = () => {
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
    return () => {
      bridge.explode = null
      bridge.reset = null
      bridge.peel = null
      bridge.labels = null
      bridge.isolate = null
      bridge.details = null
      bridge.focusSelected = null
      bridge.cyclePack = null
      bridge.structure = null
    }
  }, [changePack, resetView, selectStructure])

  const labelFor = useCallback(
    (id: string) => {
      const structure = pack.byId[id]
      if (!structure || !labelsOn) return null
      if (!structureVisible(structure.system, peel)) return null
      return id === selectedId ? structure.name : null
    },
    [labelsOn, pack.byId, peel, selectedId],
  )

  const selected = pack.byId[selectedId] ?? pack.structures[0]

  if (status === 'loading') {
    return <LabOpening />
  }

  if (status === 'signedOut' && signInWithPassword) {
    return <SignIn account={signInWithPassword} />
  }

  if (status === 'signedIn' && welcome !== 'done') {
    const meter = voiceMeter()
    if (welcome === 'checking' || !meter) return <LabOpening />
    return <VoiceWelcome claim={meter.claim} onDone={() => setWelcome('done')} />
  }

  return (
    <div className="app" data-theme={theme}>
      <header className="topbar">
        <div>
          <h1>Anatomy Lab</h1>
          {status === 'signedIn' ? (
            <ProfileMenu name={profile?.name || accountEmail.split('@')[0] || ''} onSignOut={() => {
              setChatOpen(false)
              setChatMessages([])
              setChatDraft('')
              return clear()
            }} />
          ) : null}
        </div>
        <p className={`status status-${phase}`}>
          <span />
          {phase === 'live' ? gesture : phase === 'starting' ? 'Opening camera' : 'Mouse controls'}
        </p>
        <VoiceTimer />
        <SettingsMenu />
        <button
          type="button"
          className="theme-toggle"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={toggleTheme}
        >
          {theme === 'dark' ? (
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="3" />
              <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z" />
            </svg>
          )}
        </button>
      </header>
      <PackBar packId={packId} locked={false} onChange={changePack} />
      <main className="workspace">
        <section className="stage">
          <Viewport
            modelUrl={pack.modelUrl}
            // A body section draws the full-body scene, so every schematic mesh needs its
            // catalog entry to follow the layers and yield to its reference mesh.
            byId={pack.crop ? packById.full.byId : pack.byId}
            frame={pack.camera}
            explode={explode}
            peel={peel}
            highlightId={selectedId}
            relatedIds={NO_RELATED}
            highlightColor="#3dceb4"
            relatedColor="#8fb7e8"
            pathology={null}
            interactive
            labelFor={labelFor}
            onSelect={selectStructure}
            resetToken={resetToken}
            showSkeleton={isBodyPack(packId)}
            crop={pack.crop}
            hdModels={hdModels}
            crisp={crisp}
            bodySex={bodySex}
            soloId={solo ? selectedId : null}
            theme={theme}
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
              {isBodyPack(packId) ? (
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
                onListening={onListening}
                prompt={voiceInstructionText}
                functions={voiceTools}
                onTool={async (calls) =>
                  calls.map((call) => {
                    const plan = runVoice(call.name, call.args)
                    const response = { ok: plan.ok, speech: plan.speech, ...(plan.note ? { note: plan.note } : {}) }
                    return { id: call.id, name: call.name, response }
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
          <StructureList
            structures={pack.structures}
            selectedId={selectedId}
            peel={peel}
            bodySex={bodySex}
            onSelect={selectStructure}
          />
        </div>
        <button
          type="button"
          className="chat-toggle"
          aria-expanded={chatOpen}
          aria-controls="chat-panel"
          onClick={() => setChatOpen((open) => !open)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5Z" />
          </svg>
          {chatOpen ? 'Close chat' : 'Ask Mambo'}
        </button>
        {chatOpen ? (
          <ChatPanel
            context={{ structure: selected?.name, note: selected?.note, role: profile?.role }}
            messages={chatMessages}
            onMessagesChange={setChatMessages}
            draft={chatDraft}
            onDraftChange={setChatDraft}
            onClose={() => setChatOpen(false)}
          />
        ) : null}
        {selected ? (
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
        ) : null}
      </main>
    </div>
  )
}

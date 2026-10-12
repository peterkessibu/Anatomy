import { OUTPUT_SAMPLE_RATE } from './liveModel.ts'
import { base64ToPcm16 } from './pcm.ts'

export type PcmPlayer = {
  enqueue: (base64Pcm: string) => void
  stop: () => void
  close: () => void
}

/** Plays 24 kHz 16-bit PCM from the Live API in order. */
export function createPcmPlayer(sampleRate = OUTPUT_SAMPLE_RATE): PcmPlayer {
  let context: AudioContext | null = null
  let next = 0
  const sources = new Set<AudioBufferSourceNode>()

  const audio = () => {
    if (!context) context = new AudioContext({ sampleRate })
    if (context.state === 'suspended') void context.resume()
    return context
  }

  return {
    enqueue(base64Pcm: string) {
      const pcm = base64ToPcm16(base64Pcm)
      if (!pcm.length) return
      const ctx = audio()
      const buffer = ctx.createBuffer(1, pcm.length, sampleRate)
      const channel = buffer.getChannelData(0)
      for (let index = 0; index < pcm.length; index += 1) channel[index] = (pcm[index] ?? 0) / 32768
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      const start = Math.max(ctx.currentTime + 0.02, next)
      source.start(start)
      next = start + buffer.duration
      sources.add(source)
      source.onended = () => sources.delete(source)
    },
    stop() {
      for (const source of sources) {
        try {
          source.stop()
        } catch {
          /* already stopped */
        }
      }
      sources.clear()
      next = context ? context.currentTime : 0
    },
    close() {
      this.stop()
      void context?.close()
      context = null
    },
  }
}

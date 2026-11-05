import { INPUT_SAMPLE_RATE } from './voiceModel.ts'

/** Average-bucket downsample. Agent input is 16 kHz 16-bit PCM. */
export function downsample(input: Float32Array, inputRate: number, outputRate = INPUT_SAMPLE_RATE): Float32Array {
  if (outputRate <= 0 || inputRate <= 0) return new Float32Array()
  if (inputRate === outputRate) return input.slice()
  const ratio = inputRate / outputRate
  const length = Math.floor(input.length / ratio)
  const output = new Float32Array(length)
  for (let index = 0; index < length; index += 1) {
    const start = Math.floor(index * ratio)
    const end = Math.min(input.length, Math.floor((index + 1) * ratio))
    let sum = 0
    let count = 0
    for (let sample = start; sample < end; sample += 1) {
      sum += input[sample] ?? 0
      count += 1
    }
    output[index] = count ? sum / count : 0
  }
  return output
}

export function floatToPcm16(samples: Float32Array): Int16Array {
  const pcm = new Int16Array(samples.length)
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index] ?? 0))
    pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
  }
  return pcm
}

/** Socket frames can split a sample. The odd byte is held for the next frame. */
export function pcm16Chunker(): (frame: ArrayBuffer) => Int16Array {
  let spare: Uint8Array | null = null
  return (frame) => {
    let bytes = new Uint8Array(frame)
    if (spare) {
      const joined = new Uint8Array(spare.length + bytes.length)
      joined.set(spare)
      joined.set(bytes, spare.length)
      bytes = joined
      spare = null
    }
    const even = bytes.length - (bytes.length % 2)
    if (even < bytes.length) spare = bytes.slice(even)
    return new Int16Array(bytes.slice(0, even).buffer)
  }
}

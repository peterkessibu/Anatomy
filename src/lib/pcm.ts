import { INPUT_SAMPLE_RATE } from './liveModel.ts'

/** Average-bucket downsample. Live input is 16 kHz 16-bit PCM. */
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

export function pcm16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  let binary = ''
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index] ?? 0)
  return btoa(binary)
}

export function base64ToPcm16(data: string): Int16Array {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2))
}

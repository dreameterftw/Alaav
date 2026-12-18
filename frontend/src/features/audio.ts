import { speak } from '../api'
import type { Language } from '../types'

let currentAudio: HTMLAudioElement | null = null
let currentOnStopped: (() => void) | null = null
let playbackId = 0

function finishPlayback(audio: HTMLAudioElement, onFinish: (() => void) | null) {
  if (currentAudio !== audio) return
  currentAudio = null
  currentOnStopped = null
  onFinish?.()
}

export function stopPlayback(notify = true) {
  playbackId += 1
  const audio = currentAudio
  const onStopped = currentOnStopped
  currentAudio = null
  currentOnStopped = null
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio.currentTime = 0
    if (notify) onStopped?.()
  }
}

export async function playSpeech(
  text: string,
  language: Language,
  onStopped: () => void,
  onError: () => void,
): Promise<boolean> {
  stopPlayback()
  const requestId = playbackId
  const response = await speak(text.slice(0, 300), language)
  if (requestId !== playbackId) return false
  if ('error' in response) throw new Error('Audio playback is unavailable.')
  if (!response.audioBase64) throw new Error('Audio response was empty.')

  const audio = new Audio(`data:${response.mime};base64,${response.audioBase64}`)
  currentAudio = audio
  currentOnStopped = onStopped
  audio.onended = () => finishPlayback(audio, onStopped)
  audio.onerror = () => finishPlayback(audio, onError)

  try {
    await audio.play()
  } catch (error) {
    finishPlayback(audio, onError)
    throw error
  }
  return true
}

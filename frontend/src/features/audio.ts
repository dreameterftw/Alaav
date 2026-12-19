import { speak } from '../api'
import type { Language, SpeakResponse } from '../types'

let currentAudio: HTMLAudioElement | null = null
let currentUtterance: SpeechSynthesisUtterance | null = null
let currentSynthesis: SpeechSynthesis | null = null
let currentOnStopped: (() => void) | null = null
let playbackId = 0

function finishPlayback(audio: HTMLAudioElement, onFinish: (() => void) | null) {
  if (currentAudio !== audio) return
  currentAudio = null
  currentOnStopped = null
  onFinish?.()
}

function finishSpeech(
  utterance: SpeechSynthesisUtterance,
  onFinish: (() => void) | null,
) {
  if (currentUtterance !== utterance) return
  currentUtterance = null
  currentSynthesis = null
  currentOnStopped = null
  onFinish?.()
}

function speechLocale(language: Language) {
  return language === 'hi' ? 'hi-IN' : 'en-IN'
}

function bestMatchingVoice(synthesis: SpeechSynthesis, language: Language) {
  const locale = speechLocale(language).toLowerCase()
  const languageCode = locale.split('-')[0]
  const voices = synthesis.getVoices()
  const exactMatches = voices.filter(
    (voice) => voice.lang.replace(/_/g, '-').toLowerCase() === locale,
  )
  const languageMatches = voices.filter(
    (voice) => voice.lang.replace(/_/g, '-').toLowerCase().split('-')[0] === languageCode,
  )

  return (
    exactMatches.find((voice) => voice.default) ??
    exactMatches[0] ??
    languageMatches.find((voice) => voice.default) ??
    languageMatches[0]
  )
}

function startBrowserSpeech(
  text: string,
  language: Language,
  requestId: number,
  onStopped: () => void,
  onError: () => void,
) {
  if (requestId !== playbackId) return false
  if (
    typeof window === 'undefined' ||
    typeof window.speechSynthesis === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    throw new Error('Browser speech synthesis is unavailable.')
  }

  const synthesis = window.speechSynthesis
  const voice = bestMatchingVoice(synthesis, language)
  if (!voice) throw new Error('No matching browser speech voice is available.')

  const utterance = new SpeechSynthesisUtterance(text.slice(0, 300))
  utterance.lang = speechLocale(language)
  utterance.voice = voice
  currentUtterance = utterance
  currentSynthesis = synthesis
  currentOnStopped = onStopped
  utterance.onend = () => finishSpeech(utterance, onStopped)
  utterance.onerror = () => finishSpeech(utterance, onError)

  try {
    synthesis.speak(utterance)
  } catch (error) {
    finishSpeech(utterance, null)
    throw error
  }

  return requestId === playbackId && currentUtterance === utterance
}

export function stopPlayback(notify = true) {
  playbackId += 1
  const audio = currentAudio
  const utterance = currentUtterance
  const synthesis = currentSynthesis
  const onStopped = currentOnStopped
  currentAudio = null
  currentUtterance = null
  currentSynthesis = null
  currentOnStopped = null
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio.currentTime = 0
  }
  if (utterance) {
    utterance.onend = null
    utterance.onerror = null
    synthesis?.cancel()
  }
  if (notify && (audio || utterance)) onStopped?.()
}

export async function playSpeech(
  text: string,
  language: Language,
  onStopped: () => void,
  onError: () => void,
): Promise<boolean> {
  stopPlayback()
  const requestId = playbackId
  let response: SpeakResponse
  try {
    response = await speak(text.slice(0, 300), language)
  } catch {
    return startBrowserSpeech(text, language, requestId, onStopped, onError)
  }
  if (requestId !== playbackId) return false
  if ('error' in response || !response.audioBase64) {
    return startBrowserSpeech(text, language, requestId, onStopped, onError)
  }

  let audio: HTMLAudioElement
  try {
    audio = new Audio(`data:${response.mime};base64,${response.audioBase64}`)
  } catch {
    return startBrowserSpeech(text, language, requestId, onStopped, onError)
  }
  currentAudio = audio
  currentOnStopped = onStopped
  audio.onended = () => finishPlayback(audio, onStopped)
  audio.onerror = () => {
    finishPlayback(audio, null)
    if (requestId !== playbackId) return
    try {
      startBrowserSpeech(text, language, requestId, onStopped, onError)
    } catch {
      onError()
    }
  }

  try {
    await audio.play()
  } catch {
    if (requestId !== playbackId) return false
    if (currentAudio !== audio) return currentUtterance !== null
    finishPlayback(audio, null)
    return startBrowserSpeech(text, language, requestId, onStopped, onError)
  }
  return requestId === playbackId && currentAudio === audio
}

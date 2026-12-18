interface SpeechRecognitionResultEvent extends Event {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

function recognitionConstructor(): SpeechRecognitionConstructor | undefined {
  const speechWindow = window as SpeechWindow
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}

export function isSpeechRecognitionSupported(): boolean {
  return recognitionConstructor() !== undefined
}

export function startSpeechRecognition(
  language: 'en' | 'hi',
  onText: (text: string) => void,
  onEnd: () => void,
  onError: () => void,
): (() => void) | null {
  const Recognition = recognitionConstructor()
  if (!Recognition) return null

  const recognition = new Recognition()
  recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN'
  recognition.interimResults = false
  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript
    if (transcript) onText(transcript)
  }
  recognition.onend = onEnd
  recognition.onerror = onError
  try {
    recognition.start()
  } catch {
    onError()
    onEnd()
    return null
  }

  return () => recognition.stop()
}

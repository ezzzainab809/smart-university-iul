import { useCallback, useEffect, useRef, useState } from 'react'
import { synthesizeSpeech } from '@/api/voice'

/**
 * Text-to-speech with Listen / Pause / Resume / Stop.
 *
 * Primary path: synthesize on the server (Google Cloud voices when configured,
 * OpenAI otherwise) and play the MP3 through ONE persistent <audio> element.
 * That element is "unlocked" on the user's first interaction with the page, so
 * voice-mode auto-speak still plays even when a reply arrives seconds later
 * (browsers block `audio.play()` without a recent gesture). If the server call
 * fails — or playback is still blocked — it falls back to the on-device Web
 * Speech voice, so playback is NEVER silent.
 */
export interface TtsState {
  supported: boolean
  speakingId: string | number | null
  paused: boolean
  loading: boolean
  speak: (id: string | number, text: string, lang: string) => void
  /** Queue a sentence for back-to-back playback (streaming voice mode). */
  enqueue: (id: string | number, text: string, lang: string) => void
  /** Signal that no more sentences are coming for this id. */
  finishQueue: (id: string | number) => void
  pause: () => void
  resume: () => void
  stop: () => void
}

const synthSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
// Tiny valid silent WAV — played once during a user gesture to grant the audio
// element autoplay permission for the rest of the session.
const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='

function cleanForSpeech(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\n+/g, ' ').trim()
}

export function useTts(): TtsState {
  const supported =
    typeof window !== 'undefined' && (typeof Audio !== 'undefined' || synthSupported)
  const [speakingId, setSpeakingId] = useState<string | number | null>(null)
  const [paused, setPaused] = useState(false)
  const [loading, setLoading] = useState(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const modeRef = useRef<'audio' | 'synth' | null>(null)
  const reqRef = useRef(0)
  // Streaming-voice sentence queue. `req` is captured against reqRef so a new
  // turn (or stop()) invalidates any in-flight playback of the previous turn.
  const queueRef = useRef<{
    id: string | number | null
    lang: string
    items: string[]
    active: boolean
    done: boolean
    req: number
  }>({ id: null, lang: 'en', items: [], active: false, done: false, req: 0 })
  const playNextRef = useRef<() => void>(() => {})

  const freeUrl = () => {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null }
  }

  // Create the persistent audio element and unlock it on the first gesture.
  useEffect(() => {
    if (typeof Audio === 'undefined') return
    const audio = new Audio()
    audio.preload = 'auto'
    audioRef.current = audio

    let blessed = false
    const bless = () => {
      if (blessed) return
      blessed = true
      try {
        audio.src = SILENT_WAV
        const p = audio.play()
        if (p) p.then(() => { audio.pause(); audio.currentTime = 0 }).catch(() => {})
      } catch { /* ignore */ }
      window.removeEventListener('pointerdown', bless)
      window.removeEventListener('keydown', bless)
    }
    window.addEventListener('pointerdown', bless)
    window.addEventListener('keydown', bless)

    return () => {
      window.removeEventListener('pointerdown', bless)
      window.removeEventListener('keydown', bless)
      audio.pause()
      audio.src = ''
      audioRef.current = null
      freeUrl()
    }
  }, [])

  const stop = useCallback(() => {
    reqRef.current++
    if (audioRef.current) audioRef.current.pause()
    if (synthSupported) window.speechSynthesis.cancel()
    freeUrl()
    modeRef.current = null
    setSpeakingId(null)
    setPaused(false)
    setLoading(false)
  }, [])

  useEffect(() => () => { reqRef.current++; if (synthSupported) window.speechSynthesis.cancel() }, [])

  // On-device fallback (Web Speech) when server playback can't run.
  const speakWithBrowser = useCallback((text: string, lang: string, myReq: number) => {
    if (myReq !== reqRef.current) return
    if (!synthSupported) { stop(); return }
    const clean = cleanForSpeech(text)
    if (!clean) { stop(); return }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(clean)
    utter.lang = lang
    utter.onend = () => { if (myReq === reqRef.current) stop() }
    utter.onerror = () => { if (myReq === reqRef.current) stop() }
    modeRef.current = 'synth'
    setLoading(false)
    setPaused(false)
    window.speechSynthesis.speak(utter)
  }, [stop])

  const speak = useCallback((id: string | number, text: string, lang: string) => {
    if (!supported || !text?.trim()) return
    reqRef.current++
    const myReq = reqRef.current
    if (synthSupported) window.speechSynthesis.cancel()
    if (audioRef.current) audioRef.current.pause()
    freeUrl()
    setSpeakingId(id)
    setPaused(false)
    setLoading(true)

    synthesizeSpeech(text, lang)
      .then((blob) => {
        if (myReq !== reqRef.current) return
        const audio = audioRef.current
        if (!audio) { speakWithBrowser(text, lang, myReq); return }
        const url = URL.createObjectURL(blob)
        urlRef.current = url
        audio.src = url
        audio.onended = () => { if (myReq === reqRef.current) stop() }
        audio.onerror = () => { if (myReq === reqRef.current) speakWithBrowser(text, lang, myReq) }
        audio.play().then(() => {
          if (myReq !== reqRef.current) return
          modeRef.current = 'audio'
          setLoading(false)
        }).catch(() => {
          if (myReq === reqRef.current) speakWithBrowser(text, lang, myReq)
        })
      })
      .catch(() => { speakWithBrowser(text, lang, myReq) })
  }, [supported, stop, speakWithBrowser])

  const pause = useCallback(() => {
    if (modeRef.current === 'audio') {
      const a = audioRef.current
      if (a && !a.paused) { a.pause(); setPaused(true) }
    } else if (modeRef.current === 'synth' && synthSupported) {
      window.speechSynthesis.pause()
      setPaused(true)
    }
  }, [])

  const resume = useCallback(() => {
    if (modeRef.current === 'audio') {
      const a = audioRef.current
      if (a && a.paused) { void a.play().catch(() => {}); setPaused(false) }
    } else if (modeRef.current === 'synth' && synthSupported) {
      window.speechSynthesis.resume()
      setPaused(false)
    }
  }, [])

  // Play the next queued sentence; chains itself via audio.onended. Stored in a
  // ref so it can recurse without tripping useCallback dependency cycles.
  playNextRef.current = () => {
    const q = queueRef.current
    const myReq = q.req
    if (myReq !== reqRef.current) { q.active = false; return }
    if (q.items.length === 0) {
      q.active = false
      if (q.done) stop()
      return
    }
    q.active = true
    const sentence = q.items.shift() as string
    const audio = audioRef.current
    setLoading(true)
    synthesizeSpeech(sentence, q.lang)
      .then((blob) => {
        if (myReq !== reqRef.current) return
        if (!audio) { playNextRef.current(); return }
        freeUrl()
        const url = URL.createObjectURL(blob)
        urlRef.current = url
        audio.src = url
        audio.onended = () => { if (myReq === reqRef.current) playNextRef.current() }
        audio.onerror = () => { if (myReq === reqRef.current) playNextRef.current() }
        audio.play().then(() => {
          if (myReq !== reqRef.current) return
          modeRef.current = 'audio'
          setLoading(false)
        }).catch(() => { if (myReq === reqRef.current) playNextRef.current() })
      })
      .catch(() => { if (myReq === reqRef.current) playNextRef.current() })
  }

  const enqueue = useCallback((id: string | number, text: string, lang: string) => {
    if (!supported) return
    const clean = cleanForSpeech(text)
    if (!clean) return
    const q = queueRef.current
    if (q.id !== id) {
      // New turn: invalidate any prior playback and reset the queue.
      reqRef.current++
      if (synthSupported) window.speechSynthesis.cancel()
      if (audioRef.current) audioRef.current.pause()
      q.id = id
      q.lang = lang
      q.items = []
      q.active = false
      q.done = false
      q.req = reqRef.current
      setSpeakingId(id)
      setPaused(false)
    }
    q.items.push(clean)
    if (!q.active) playNextRef.current()
  }, [supported])

  const finishQueue = useCallback((id: string | number) => {
    const q = queueRef.current
    if (q.id !== id) return
    q.done = true
    if (!q.active && q.items.length === 0) stop()
  }, [stop])

  return { supported, speakingId, paused, loading, speak, enqueue, finishQueue, pause, resume, stop }
}

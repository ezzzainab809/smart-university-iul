import { useState, useRef, useEffect, useCallback } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Send, Sparkles, User as UserIcon, Trash2, Mic, MicOff, Volume2, VolumeX,
  Pause, Play, Square,
} from 'lucide-react'
import { sendAdminChat, type AdminChatMessage } from '@/api/admin-chat'
import client from '@/api/client'

const STORAGE_KEY = 'admin-chat-history'
const VOICE_MODE_KEY = 'admin-chat-voice-mode'
// Read-aloud uses backend OpenAI TTS (natural voice); needs only a browser to play audio.
const ttsSupported = typeof window !== 'undefined'

// ── Browser Speech Recognition (voice in) ───────────────────────────────────
interface SpeechRecognitionEvent extends Event {
  results: { [index: number]: { [index: number]: { transcript: string } }; length: number }
  resultIndex: number
}
interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: Event & { error: string }) => void) | null
}
const SpeechRecognitionAPI =
  (typeof window !== 'undefined' &&
    ((window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as
    (new () => SpeechRecognitionInstance) | undefined

function useSpeechRecognition(onResult: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const supported = Boolean(SpeechRecognitionAPI)

  const start = useCallback(() => {
    if (!SpeechRecognitionAPI || listening) return
    setError(null)
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      stream.getTracks().forEach((t) => t.stop())
      const r = new SpeechRecognitionAPI()
      r.continuous = false
      r.interimResults = false
      r.lang = 'en-US'
      r.onresult = (e: SpeechRecognitionEvent) => {
        const t = e.results[0]?.[0]?.transcript
        if (t) onResult(t)
      }
      r.onend = () => setListening(false)
      r.onerror = (e) => {
        setListening(false)
        const msg: Record<string, string> = {
          'not-allowed': 'Microphone access denied. Allow it in browser settings.',
          'no-speech': 'No speech detected. Try speaking right after you tap the mic.',
          'network': 'Speech service unreachable. Chrome needs internet for STT — check your connection.',
          'audio-capture': 'No microphone detected. Check your audio device.',
          'service-not-allowed': 'Browser blocked speech recognition. Try a different browser.',
          'language-not-supported': 'Language not supported by your browser.',
        }
        if (e.error !== 'aborted') setError(msg[e.error] ?? `Speech error: ${e.error}`)
      }
      recognitionRef.current = r
      r.start()
      setListening(true)
    }).catch(() => setError('Microphone access denied.'))
  }, [listening, onResult])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [])

  return { listening, supported, error, toggle: () => listening ? stop() : start() }
}

// Browser TTS lives inside the component so it can drive Pause/Resume/Stop UI.

// ── History persistence ─────────────────────────────────────────────────────
function loadHistory(): AdminChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function AdminChatPage() {
  const [messages, setMessages] = useState<AdminChatMessage[]>(loadHistory)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [voiceMode, setVoiceMode] = useState<boolean>(() => {
    try { return localStorage.getItem(VOICE_MODE_KEY) === '1' } catch { return false }
  })
  // Which assistant message is being read aloud, plus whether it's paused.
  // null = nothing speaking; controls are rendered only under that message.
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null)
  const [isPaused, setIsPaused] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const stopSpeech = useCallback(() => {
    const a = audioRef.current
    if (a) {
      a.pause()
      if (a.src) URL.revokeObjectURL(a.src)
      audioRef.current = null
    }
    setSpeakingIndex(null)
    setIsPaused(false)
  }, [])

  const speakText = useCallback((text: string, index: number) => {
    stopSpeech()
    setSpeakingIndex(index)
    setIsPaused(false)
    // Fetch MP3 from backend TTS (applies configured voice/model) and play it.
    client
      .post('/api/voice/tts', { text }, { responseType: 'blob' })
      .then((res) => {
        const url = URL.createObjectURL(res.data as Blob)
        const audio = new Audio(url)
        audioRef.current = audio
        const done = () => {
          URL.revokeObjectURL(url)
          if (audioRef.current === audio) audioRef.current = null
          setSpeakingIndex(null)
          setIsPaused(false)
        }
        audio.onended = done
        audio.onerror = done
        void audio.play()
      })
      .catch(() => {
        setSpeakingIndex(null)
        setIsPaused(false)
      })
  }, [stopSpeech])

  const pauseSpeech = useCallback(() => {
    const a = audioRef.current
    if (a && !a.paused) {
      a.pause()
      setIsPaused(true)
    }
  }, [])

  const resumeSpeech = useCallback(() => {
    const a = audioRef.current
    if (a && a.paused) {
      void a.play()
      setIsPaused(false)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Cancel any speech when navigating away
  useEffect(() => () => {
    if (audioRef.current) audioRef.current.pause()
  }, [])

  const handleSpeechResult = useCallback((text: string) => {
    setInput((prev) => (prev ? prev + ' ' + text : text))
  }, [])
  const { listening, supported: speechSupported, error: speechError, toggle: toggleMic } =
    useSpeechRecognition(handleSpeechResult)

  const toggleVoiceMode = () => {
    setVoiceMode((v) => {
      const next = !v
      try { localStorage.setItem(VOICE_MODE_KEY, next ? '1' : '0') } catch { /* ignore */ }
      if (!next) stopSpeech()
      return next
    })
  }

  const submit = async () => {
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    setError(null)
    const next: AdminChatMessage[] = [...messages, { role: 'user', content: text }]
    setMessages(next)
    setLoading(true)
    try {
      const res = await sendAdminChat(text, messages)
      const assistantIndex = next.length // index of the assistant message we're about to append
      setMessages([...next, { role: 'assistant', content: res.response }])
      if (voiceMode) speakText(res.response, assistantIndex)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
        ?? 'Something went wrong'
      setError(typeof msg === 'string' ? msg : 'Something went wrong')
      setMessages(messages)
    } finally {
      setLoading(false)
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const clearChat = () => {
    setMessages([])
    localStorage.removeItem(STORAGE_KEY)
    stopSpeech()
  }

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Sparkles className="size-6 text-admin-accent" /> Admin Assistant
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Read-only Q&amp;A. Type or speak — toggle Voice for spoken replies.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ttsSupported && (
            <Button
              onClick={toggleVoiceMode}
              variant={voiceMode ? 'default' : 'outline'}
              size="sm"
              className="gap-1.5"
              title={voiceMode ? 'Voice replies ON — click to turn off' : 'Voice replies OFF — click to turn on'}
            >
              {voiceMode ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              <span className="hidden sm:inline text-xs">{voiceMode ? 'Voice On' : 'Voice Off'}</span>
            </Button>
          )}
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearChat} className="gap-1.5">
              <Trash2 className="size-4" /> Clear
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && (
          <Card className="p-6 max-w-2xl mx-auto">
            <p className="font-medium mb-2">Try asking…</p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• "How many students are in the CCE department?"</li>
              <li>• "List all deans"</li>
              <li>• "Show me suspended students"</li>
              <li>• "Which professors specialize in machine learning?"</li>
            </ul>
          </Card>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.role === 'assistant' && (
              <div className="size-8 rounded-full bg-admin-accent flex items-center justify-center flex-shrink-0">
                <Sparkles className="size-4 text-white" />
              </div>
            )}
            <div className="max-w-2xl flex flex-col items-start gap-1.5">
              <div
                className={`rounded-lg px-4 py-2.5 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-admin-accent text-white self-end'
                    : 'bg-card border border-border'
                }`}
              >
                {m.content}
              </div>
              {m.role === 'assistant' && ttsSupported && (
                <div className="flex items-center gap-1">
                  {speakingIndex === i ? (
                    <>
                      {isPaused ? (
                        <button
                          type="button"
                          onClick={resumeSpeech}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded border border-border"
                          title="Resume"
                        >
                          <Play className="size-3" /> Resume
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={pauseSpeech}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded border border-border"
                          title="Pause"
                        >
                          <Pause className="size-3" /> Pause
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={stopSpeech}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded border border-border"
                        title="Stop"
                      >
                        <Square className="size-3" /> Stop
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => speakText(m.content, i)}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded border border-border"
                      title="Speak this reply"
                    >
                      <Volume2 className="size-3" /> Speak
                    </button>
                  )}
                </div>
              )}
            </div>
            {m.role === 'user' && (
              <div className="size-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                <UserIcon className="size-4" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 justify-start">
            <div className="size-8 rounded-full bg-admin-accent flex items-center justify-center">
              <Sparkles className="size-4 text-white" />
            </div>
            <div className="bg-card border border-border rounded-lg px-4 py-2.5 text-sm">
              <span className="inline-flex gap-1">
                <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0ms]" />
                <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:150ms]" />
                <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:300ms]" />
              </span>
            </div>
          </div>
        )}

        {(error || speechError) && (
          <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md max-w-2xl mx-auto">
            {error || speechError}
          </div>
        )}

        <div ref={endRef} />
      </div>

      <div className="px-6 py-4 border-t border-border">
        <div className="flex gap-2 max-w-3xl mx-auto">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            placeholder={listening ? 'Listening…' : 'Ask anything, or hit the mic…'}
            disabled={loading}
            className="flex-1"
          />
          <Button
            onClick={submit}
            disabled={loading || !input.trim()}
            className="gap-2"
          >
            <Send className="size-4" /> Send
          </Button>
          {speechSupported && (
            <Button
              type="button"
              variant={listening ? 'destructive' : 'outline'}
              size="icon"
              onClick={toggleMic}
              disabled={loading}
              title={listening ? 'Stop listening' : 'Voice input'}
            >
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

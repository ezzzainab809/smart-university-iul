import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useChatSessions, useDeleteSession } from '@/hooks/queries/use-chat-queries'
import { useProfile } from '@/hooks/queries/use-student-queries'
import * as chatApi from '@/api/chat'
import {
  Send, PanelLeftOpen, Mic, MicOff, Volume2, VolumeX, Languages,
  ChevronDown, Sparkles, Plus, MessageSquare, Trash2,
  TrendingUp, ClipboardList, BookOpen, GraduationCap, Clock, CalendarDays,
  Copy, Check, Pencil, Pause, Play, Square,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ChatMessage } from '@/types'
import { useTts, type TtsState } from '@/lib/use-tts'
import { takeSentences } from '@/lib/sentences'

// ─── Palette (shared IUL navy/gold theme, matching the other portals) ────────
const C = {
  bgPage: 'var(--iul-bg-page)',
  bgSidebar: 'var(--iul-bg-card)',
  bgCard: 'var(--iul-bg-card)',
  bgCardSoft: 'var(--iul-bg-card-soft)',
  bgHover: 'var(--iul-bg-hover)',
  border: 'var(--iul-border)',
  borderSoft: 'var(--iul-border-soft)',
  navy: 'var(--iul-navy)',
  navyDark: 'var(--iul-navy-dark)',
  navySoft: 'var(--iul-navy-soft)',
  sand: 'var(--iul-sand)',
  gold: 'var(--iul-gold)',
  goldDark: 'var(--iul-gold-dark)',
  text: 'var(--iul-text)',
  textBody: 'var(--iul-text-body)',
  textMuted: 'var(--iul-text-muted)',
  userBubble: 'var(--iul-user-bubble)',
  aiBubble: 'var(--iul-ai-bubble)',
} as const

// ─── Language config ───────────────────────────────────────────────────────
type Language = 'en' | 'ar' | 'fr'
const LANGUAGES: Record<Language, { label: string; flag: string; speechLang: string; instruction: string }> = {
  en: { label: 'English', flag: '🇬🇧', speechLang: 'en-US', instruction: 'Please respond in English.' },
  ar: { label: 'العربية', flag: '🇸🇦', speechLang: 'ar-SA', instruction: 'الرجاء الرد باللغة العربية.' },
  fr: { label: 'Français', flag: '🇫🇷', speechLang: 'fr-FR', instruction: 'Veuillez répondre en français.' },
}
const LANGUAGE_KEY = 'chat-language'
const VOICE_MODE_KEY = 'chat-voice-mode'

// ─── Speech recognition ──────────────────────────────────────────────────────
interface SpeechRecognitionEvent extends Event {
  results: { [index: number]: { [index: number]: { transcript: string } }; length: number }
  resultIndex: number
}
interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean; interimResults: boolean; lang: string
  start(): void; stop(): void; abort(): void
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: Event & { error: string }) => void) | null
}
const SpeechRecognitionAPI =
  (typeof window !== 'undefined' &&
    ((window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as
    (new () => SpeechRecognitionInstance) | undefined

function useSpeechRecognition(onResult: (text: string) => void, speechLang: string) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const supported = Boolean(SpeechRecognitionAPI)

  const start = useCallback(() => {
    if (!SpeechRecognitionAPI || listening) return
    setError(null)
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Voice input needs a secure connection — open the app at http://localhost (not a 192.168.x.x address) or serve it over HTTPS.')
      return
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      stream.getTracks().forEach((t) => t.stop())
      const recognition = new SpeechRecognitionAPI()
      recognition.continuous = false
      recognition.interimResults = false
      recognition.lang = speechLang
      recognition.onresult = (e: SpeechRecognitionEvent) => {
        const transcript = e.results[0]?.[0]?.transcript
        if (transcript) onResult(transcript)
      }
      recognition.onend = () => setListening(false)
      recognition.onerror = (e) => {
        setListening(false)
        if (e.error === 'not-allowed') setError('Microphone access denied. Allow it in browser settings.')
        else if (e.error !== 'aborted') setError('Speech recognition error. Please try again.')
      }
      recognitionRef.current = recognition
      recognition.start()
      setListening(true)
    }).catch((err: unknown) => {
      const name = (err as DOMException)?.name
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') setError('No microphone found. Connect a mic and try again.')
      else setError('Microphone blocked. Click the lock icon in the address bar, allow Microphone, then retry.')
    })
  }, [listening, onResult, speechLang])

  const stop = useCallback(() => { recognitionRef.current?.stop(); setListening(false) }, [])
  const toggle = useCallback(() => { if (listening) stop(); else start() }, [listening, start, stop])
  const clearError = useCallback(() => setError(null), [])
  return { listening, supported, toggle, error, clearError }
}

// ─── TTS (voice-mode auto-speak) ─────────────────────────────────────────────
const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
// Spoken replies are synthesized server-side (Google Cloud TTS) via useTts.

// ─── Session title persistence ───────────────────────────────────────────────
const TITLES_KEY = 'chat-session-titles'
function loadTitles(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(TITLES_KEY) ?? '{}') } catch { return {} }
}
function saveTitle(sessionId: string, title: string) {
  const titles = loadTitles()
  titles[sessionId] = title
  localStorage.setItem(TITLES_KEY, JSON.stringify(titles))
}
function removeTitle(sessionId: string) {
  const titles = loadTitles()
  delete titles[sessionId]
  localStorage.setItem(TITLES_KEY, JSON.stringify(titles))
}
function truncate(text: string, max = 48) {
  return text.length > max ? text.slice(0, max).trim() + '…' : text
}

// ─── Greeting + suggestions ──────────────────────────────────────────────────
function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Welcome back'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

const SUGGESTIONS = [
  { icon: TrendingUp, label: 'My GPA', prompt: 'What is my current GPA?' },
  { icon: ClipboardList, label: 'Next exam', prompt: 'When is my next exam?' },
  { icon: BookOpen, label: 'My courses', prompt: 'What courses am I enrolled in?' },
  { icon: GraduationCap, label: 'Credits to graduate', prompt: 'How many credits do I need to graduate?' },
  { icon: Clock, label: 'Library hours', prompt: 'What are the library hours?' },
  { icon: CalendarDays, label: 'Class schedule', prompt: 'Show my class schedule.' },
] as const

const WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: "Hello! I'm your IUL Smart Assistant. I can help you with course information, your schedule, degree progress, and much more. What would you like to know?",
  created_at: new Date().toISOString(),
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function ChatPage() {
  const { data: apiSessions = [] } = useChatSessions()
  const { data: profile } = useProfile()
  const deleteMutation = useDeleteSession()
  const tts = useTts()

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sessionTitles, setSessionTitles] = useState<Record<string, string>>(loadTitles)

  const [voiceMode, setVoiceMode] = useState<boolean>(() => {
    try { return localStorage.getItem(VOICE_MODE_KEY) === '1' } catch { return false }
  })
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const v = localStorage.getItem(LANGUAGE_KEY)
      if (v === 'en' || v === 'ar' || v === 'fr') return v
    } catch { /* ignore */ }
    return 'en'
  })
  const langCfg = LANGUAGES[language]
  const scrollRef = useRef<HTMLDivElement>(null)

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    try { localStorage.setItem(LANGUAGE_KEY, lang) } catch { /* ignore */ }
    if (ttsSupported) window.speechSynthesis.cancel()
  }
  const toggleVoiceMode = () => {
    setVoiceMode((v) => {
      const next = !v
      try { localStorage.setItem(VOICE_MODE_KEY, next ? '1' : '0') } catch { /* ignore */ }
      if (!next && ttsSupported) window.speechSynthesis.cancel()
      return next
    })
  }

  useEffect(() => () => { if (ttsSupported) window.speechSynthesis.cancel() }, [])

  const handleSpeechResult = useCallback((text: string) => {
    setInput((prev) => (prev ? prev + ' ' + text : text))
  }, [])
  const { listening, supported: speechSupported, toggle: toggleSpeech, error: speechError, clearError } =
    useSpeechRecognition(handleSpeechResult, langCfg.speechLang)

  const scrollToBottom = useCallback(() => {
    setTimeout(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, 50)
  }, [])
  useEffect(() => { scrollToBottom() }, [messages.length, isTyping, scrollToBottom])

  const [showScrollBtn, setShowScrollBtn] = useState(false)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight
      setShowScrollBtn(distance > 160)
    }
    el.addEventListener('scroll', onScroll)
    onScroll()
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const setTitle = (sessionId: string, title: string) => {
    saveTitle(sessionId, title)
    setSessionTitles((prev) => ({ ...prev, [sessionId]: title }))
  }

  const loadSession = async (sessionId: string) => {
    setLoadingMessages(true)
    try {
      const msgs = await chatApi.getSession(sessionId)
      setMessages(msgs)
      setActiveSessionId(sessionId)
      if (!sessionTitles[sessionId]) {
        const firstUserMsg = msgs.find((m) => m.role === 'user')
        if (firstUserMsg) setTitle(sessionId, truncate(firstUserMsg.content))
      }
    } catch {
      setMessages([WELCOME])
    } finally {
      setLoadingMessages(false)
    }
  }

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isTyping) return
    setInput('')

    const userMsg: ChatMessage = { id: Date.now(), role: 'user', content: text, created_at: new Date().toISOString() }
    setMessages((prev) => [...prev.filter((m) => m.id !== 'welcome'), userMsg])
    setIsTyping(true)

    const aiId = Date.now() + 1
    let full = ''
    let voiceBuf = ''
    let started = false
    try {
      const messageWithHint = language === 'en' ? text : `${langCfg.instruction}\n\n${text}`
      await chatApi.streamMessage(messageWithHint, activeSessionId, {
        onMeta: (sid) => {
          if (!activeSessionId && sid) {
            setActiveSessionId(sid)
            setTitle(sid, truncate(text))
          }
        },
        onToken: (tok) => {
          full += tok
          if (!started) {
            // First token: replace the typing indicator with the live bubble.
            started = true
            setIsTyping(false)
            setMessages((prev) => [...prev, { id: aiId, role: 'assistant', content: full, created_at: new Date().toISOString() }])
          } else {
            setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, content: full } : m)))
          }
          if (voiceMode) {
            voiceBuf += tok
            const { ready, rest } = takeSentences(voiceBuf)
            voiceBuf = rest
            for (const s of ready) tts.enqueue(aiId, s, langCfg.speechLang)
          }
        },
        onDone: () => {
          if (voiceMode) {
            const tail = voiceBuf.trim()
            if (tail) tts.enqueue(aiId, tail, langCfg.speechLang)
            tts.finishQueue(aiId)
          }
        },
      })
    } catch (err) {
      const anyErr = err as { message?: string }
      const detail = anyErr?.message ?? 'unknown error'
      console.error('[chat] stream failed:', err)
      if (started) {
        setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, content: full } : m)))
      } else {
        setMessages((prev) => [...prev, {
          id: aiId, role: 'assistant' as const, content: `⚠️ Error: ${detail}`, created_at: new Date().toISOString(),
        }])
      }
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend() }
  }

  // Edit-and-resend: drop the edited message and everything after it locally,
  // then put the text back into the input. We also clear activeSessionId so the
  // next submit starts a fresh server-side session instead of stacking on top of
  // the message the user just edited away.
  const handleEditMessage = (msg: ChatMessage) => {
    if (msg.role !== 'user' || isTyping) return
    if (ttsSupported) window.speechSynthesis.cancel()
    const idx = messages.findIndex((m) => m.id === msg.id)
    if (idx < 0) return
    const truncated = messages.slice(0, idx)
    setMessages(truncated.length === 0 ? [WELCOME] : truncated)
    setInput(msg.content)
    setActiveSessionId(null)
  }

  const handleNewChat = () => {
    setActiveSessionId(null)
    setMessages([WELCOME])
    setSidebarOpen(false)
  }
  const handleSelectSession = (id: string) => { void loadSession(id); setSidebarOpen(false) }
  const handleDeleteSession = (id: string) => {
    deleteMutation.mutate(id)
    removeTitle(id)
    setSessionTitles((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    if (activeSessionId === id) handleNewChat()
  }

  const sidebarSessions = apiSessions.map((s) => ({
    id: s.session_id,
    title: sessionTitles[s.session_id] ?? `Chat · ${new Date(s.last_message_at).toLocaleDateString()}`,
  }))

  const conversationStarted = messages.some((m) => m.id !== 'welcome')
  const firstName = profile?.first_name ?? 'there'
  const deptLabel = profile?.department_name ?? 'Student Portal'
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

  const sidebar = (
    <SidebarPanel
      sessions={sidebarSessions}
      activeId={activeSessionId}
      onNew={handleNewChat}
      onSelect={handleSelectSession}
      onDelete={handleDeleteSession}
      profileName={profile ? `${profile.first_name} ${profile.last_name}` : null}
      profileSub={profile?.student_number ? `ID ${profile.student_number}` : null}
    />
  )

  return (
    <div className="flex h-full" style={{ backgroundColor: C.bgPage }}>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="flex items-center gap-2 px-5 py-3.5 border-b flex-shrink-0" style={{ borderColor: C.borderSoft, backgroundColor: C.bgPage }}>
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <button
                className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:bg-black/5"
                style={{ color: C.textBody }}
                title="Chat history"
              >
                <PanelLeftOpen className="size-4" />
                <span className="hidden sm:inline">History</span>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-80" style={{ backgroundColor: C.bgSidebar }}>
              {sidebar}
            </SheetContent>
          </Sheet>

          <div className="flex-1 min-w-0 flex items-center justify-center gap-2.5">
            <div className="size-8 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}>
              <Sparkles className="size-4" style={{ color: C.sand }} />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-[10px] tracking-[0.2em] uppercase font-semibold" style={{ color: C.gold }}>
                Smart Assistant
              </p>
              <p className="text-xs truncate" style={{ color: C.textMuted }}>{deptLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleNewChat}
              className="h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold transition-all hover:shadow-md"
              style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
              title="Start a new chat"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">New chat</span>
            </button>

            <div className="relative flex items-center">
              <Languages className="size-3.5 absolute left-2.5 pointer-events-none" style={{ color: C.textMuted }} />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="h-9 pl-7 pr-6 rounded-lg text-xs font-medium cursor-pointer appearance-none transition-colors hover:bg-black/5"
                style={{ backgroundColor: 'transparent', color: C.text }}
                title="Reply language"
              >
                {(Object.keys(LANGUAGES) as Language[]).map((k) => (
                  <option key={k} value={k}>{LANGUAGES[k].flag} {LANGUAGES[k].label}</option>
                ))}
              </select>
              <ChevronDown className="size-3 absolute right-2 pointer-events-none" style={{ color: C.textMuted }} />
            </div>

            {ttsSupported && (
              <button
                onClick={toggleVoiceMode}
                className="size-9 rounded-lg inline-flex items-center justify-center transition-all"
                style={voiceMode
                  ? { background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }
                  : { color: C.textBody }}
                title={voiceMode ? 'Voice replies on (click to mute)' : 'Voice replies off (click to enable)'}
              >
                {voiceMode ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </button>
            )}
          </div>
        </header>

        {/* Conversation / hero */}
        <div className="flex-1 relative min-h-0">
          <div ref={scrollRef} className="absolute inset-0 overflow-y-auto overflow-x-hidden">
            {!loadingMessages && !conversationStarted && (
              <div className="px-5 sm:px-6 pt-7">
                <h1 className="font-serif" style={{ color: C.navyDark, fontSize: 'clamp(1.5rem, 3vw, 2rem)', lineHeight: 1.1 }}>
                  {greeting()}, <span style={{ color: C.gold }}>{firstName}</span>
                </h1>
                {/* Gold flourish — left-anchored under the greeting */}
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: C.gold }} />
                  <span className="h-px w-28" style={{ background: `linear-gradient(90deg, ${C.gold}, transparent)` }} />
                </div>
              </div>
            )}
            <div className="max-w-3xl mx-auto px-5 py-8">
              {loadingMessages ? (
                <p className="text-center text-sm py-8" style={{ color: C.textMuted }}>Loading messages…</p>
              ) : !conversationStarted ? (
                <Hero
                  date={today}
                  deptLabel={deptLabel}
                  onSuggest={(p) => setInput(p)}
                />
              ) : (
                <div className="space-y-5">
                  {messages.filter((m) => m.id !== 'welcome').map((m) => (
                    <Bubble
                      key={m.id}
                      message={m}
                      speechLang={langCfg.speechLang}
                      voiceMode={voiceMode}
                      onEdit={handleEditMessage}
                      tts={tts}
                    />
                  ))}
                  {isTyping && <TypingBubble />}
                </div>
              )}
            </div>
          </div>

          {showScrollBtn && (
            <button
              onClick={scrollToBottom}
              className="absolute bottom-4 right-4 rounded-full size-10 flex items-center justify-center z-10 transition-transform hover:scale-105"
              style={{ backgroundColor: C.navy, color: '#fff', boxShadow: '0 6px 18px -4px rgba(31,42,56,0.35)' }}
              title="Jump to latest"
            >
              <ChevronDown className="size-4.5" />
            </button>
          )}
        </div>

        {/* Input */}
        <div className="px-5 pb-5 pt-3 flex-shrink-0" style={{ backgroundColor: C.bgPage }}>
          <div className="max-w-3xl mx-auto">
            {listening && (
              <div className="mb-2 flex items-center gap-2 text-xs font-medium" style={{ color: '#c0392b' }}>
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex size-full rounded-full opacity-60 animate-ping" style={{ backgroundColor: '#e74c3c' }} />
                  <span className="relative inline-flex size-2.5 rounded-full" style={{ backgroundColor: '#e74c3c' }} />
                </span>
                Listening… speak now
              </div>
            )}
            {speechError && (
              <div className="mb-2 flex items-center justify-between gap-2 text-xs rounded-md px-3 py-2" style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                <span>{speechError}</span>
                <button onClick={clearError} className="font-bold opacity-70 hover:opacity-100">✕</button>
              </div>
            )}

            <div
              className="rounded-2xl p-2 flex items-end gap-2 transition-shadow focus-within:shadow-lg"
              style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 2px 8px -4px rgba(31,42,56,0.08)' }}
            >
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={listening ? 'Listening…' : 'Ask about your courses, schedule, grades, or anything at IUL…'}
                className="flex-1 min-h-[44px] max-h-40 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 text-sm px-2 py-2.5"
                style={{ color: C.text }}
                rows={1}
              />
              {speechSupported && (
                <button
                  onClick={toggleSpeech}
                  className={cn(
                    'size-10 rounded-xl flex-shrink-0 inline-flex items-center justify-center transition-all',
                    listening && 'animate-pulse',
                  )}
                  style={listening
                    ? { backgroundColor: '#e74c3c', color: '#fff' }
                    : { backgroundColor: C.bgCardSoft, color: C.navy, border: `1px solid ${C.border}` }}
                  title={listening ? 'Stop listening' : 'Voice input'}
                >
                  {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                </button>
              )}
              <button
                onClick={() => void handleSend()}
                disabled={!input.trim() || isTyping}
                className="size-10 rounded-xl flex-shrink-0 inline-flex items-center justify-center transition-all disabled:opacity-40 hover:scale-105 disabled:hover:scale-100"
                style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
                title="Send"
              >
                <Send className="size-4" />
              </button>
            </div>
            <p className="text-[10px] text-center mt-2" style={{ color: C.textMuted }}>
              Your IUL Smart Assistant · answers use your own academic record
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Hero ───────────────────────────────────────────────────────────────────
function Hero({
  date, deptLabel, onSuggest,
}: {
  date: string
  deptLabel: string
  onSuggest: (p: string) => void
}) {
  return (
    <div className="py-2 sm:py-4">
      {/* Centered welcome */}
      <div className="text-center mb-6">
        {/* Student crest */}
        <div
          className="relative inline-flex size-16 rounded-2xl items-center justify-center mb-4"
          style={{ background: `linear-gradient(135deg, ${C.navyDark}, ${C.navy} 55%, ${C.navySoft})`, boxShadow: '0 12px 30px -8px rgba(31,42,56,0.45)' }}
        >
          <GraduationCap className="size-7" style={{ color: C.sand }} />
          <span
            className="absolute -bottom-1.5 -right-1.5 size-7 rounded-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${C.gold}, ${C.goldDark})`, border: `2px solid ${C.bgPage}` }}
          >
            <Sparkles className="size-3.5" style={{ color: '#fff' }} />
          </span>
        </div>

        {/* Portal badge */}
        <div className="flex justify-center mb-3">
          <span
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold"
            style={{ color: C.gold, backgroundColor: C.bgCardSoft, border: `1px solid ${C.border}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: C.gold }} />
            Student Portal
            <span style={{ color: C.textMuted }}>·</span>
            {deptLabel}
          </span>
        </div>

        <p className="text-[13px] font-medium mt-1" style={{ color: C.textBody }}>
          How can I help with your studies today?
        </p>
        <p className="text-xs mt-0.5" style={{ color: C.textMuted }}>{date}</p>
      </div>

      <div className="text-center mb-3 mt-5">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: C.gold }}>
          Start a conversation
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {SUGGESTIONS.map((s) => (
          <SuggestionCard key={s.label} icon={s.icon} label={s.label} prompt={s.prompt} onClick={() => onSuggest(s.prompt)} />
        ))}
      </div>
    </div>
  )
}

function SuggestionCard({
  icon: Icon, label, prompt, onClick,
}: { icon: React.ComponentType<{ className?: string }>; label: string; prompt: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group text-left rounded-lg px-3 py-2.5 transition-all hover:-translate-y-0.5"
      style={{ backgroundColor: C.bgCard, border: `1px solid ${C.border}`, boxShadow: '0 1px 2px rgba(31,42,56,0.04)' }}
    >
      <div className="flex items-start gap-2.5">
        <div className="size-7 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: C.bgCardSoft, color: C.navy }}>
          <Icon className="size-3.5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.18em] uppercase font-semibold" style={{ color: C.gold }}>
            {label}
          </p>
          <p className="text-xs leading-snug mt-0.5" style={{ color: C.textBody }}>
            {prompt}
          </p>
        </div>
      </div>
    </button>
  )
}

// ─── Bubbles ──────────────────────────────────────────────────────────────────
function Bubble({
  message, speechLang, voiceMode, onEdit, tts,
}: {
  message: ChatMessage
  speechLang: string
  voiceMode: boolean
  onEdit?: (message: ChatMessage) => void
  tts: TtsState
}) {
  const isUser = message.role === 'user'
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {/* ignore — clipboard unavailable */}
  }
  const isSpeakingThis = tts.speakingId === message.id

  return (
    <div className={cn('flex gap-3 items-start', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}>
          <Sparkles className="size-3.5" style={{ color: C.sand }} />
        </div>
      )}
      <div className={cn('flex flex-col group', isUser && 'items-end')} style={{ maxWidth: 'min(80%, 36rem)' }}>
        <div
          className="px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words"
          style={isUser
            ? { backgroundColor: C.userBubble, color: '#fff', borderRadius: '18px 18px 6px 18px', boxShadow: '0 2px 6px -2px rgba(31,42,56,0.2)' }
            : { backgroundColor: C.aiBubble, color: C.text, border: `1px solid ${C.border}`, borderRadius: '18px 18px 18px 6px', boxShadow: '0 1px 3px rgba(31,42,56,0.05)' }}
        >
          <FormattedText text={message.content} />
        </div>
        <div
          className={cn(
            'mt-1.5 mx-1 inline-flex items-center gap-2 text-[11px] transition-opacity duration-150',
            'opacity-0 group-hover:opacity-100 focus-within:opacity-100',
          )}
          style={{ color: C.textMuted }}
        >
          <button onClick={handleCopy} className="inline-flex items-center gap-1 hover:underline" title="Copy message">
            {copied ? <><Check className="size-3" /> Copied</> : <><Copy className="size-3" /> Copy</>}
          </button>
          {isUser && onEdit && (
            <button
              onClick={() => onEdit(message)}
              className="inline-flex items-center gap-1 hover:underline"
              title="Edit & resend"
            >
              <Pencil className="size-3" /> Edit
            </button>
          )}
          {!isUser && message.content.length > 30 && !voiceMode && tts.supported && (
            isSpeakingThis ? (
              <>
                {tts.paused ? (
                  <button onClick={tts.resume} className="inline-flex items-center gap-1 hover:underline" title="Resume">
                    <Play className="size-3" /> Resume
                  </button>
                ) : (
                  <button onClick={tts.pause} className="inline-flex items-center gap-1 hover:underline" title="Pause">
                    <Pause className="size-3" /> Pause
                  </button>
                )}
                <button onClick={tts.stop} className="inline-flex items-center gap-1 hover:underline" title="Stop">
                  <Square className="size-3" /> Stop
                </button>
              </>
            ) : (
              <button
                onClick={() => tts.speak(message.id, message.content, speechLang)}
                className="inline-flex items-center gap-1 hover:underline"
                title="Read aloud"
              >
                <Volume2 className="size-3" /> Listen
              </button>
            )
          )}
        </div>
      </div>
      {isUser && (
        <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: C.bgCardSoft, color: C.navy, border: `1px solid ${C.border}` }}>
          <span className="text-xs font-semibold">You</span>
        </div>
      )}
    </div>
  )
}

function FormattedText({ text }: { text: string }) {
  const parts = useMemo(() => {
    const out: Array<{ b: boolean; s: string }> = []
    const re = /\*\*(.+?)\*\*/g
    let i = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      if (m.index > i) out.push({ b: false, s: text.slice(i, m.index) })
      out.push({ b: true, s: m[1] ?? '' })
      i = m.index + m[0].length
    }
    if (i < text.length) out.push({ b: false, s: text.slice(i) })
    return out
  }, [text])
  return (
    <>{parts.map((p, idx) => p.b ? <strong key={idx}>{p.s}</strong> : <span key={idx}>{p.s}</span>)}</>
  )
}

function TypingBubble() {
  return (
    <div className="flex gap-3 items-start">
      <div className="size-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})` }}>
        <Sparkles className="size-3.5" style={{ color: C.sand }} />
      </div>
      <div
        className="px-4 py-3 inline-flex items-center gap-1.5"
        style={{ backgroundColor: C.aiBubble, border: `1px solid ${C.border}`, borderRadius: '18px 18px 18px 6px' }}
      >
        {[0, 150, 300].map((d) => (
          <span key={d} className="size-2 rounded-full animate-bounce" style={{ backgroundColor: C.navySoft, animationDelay: `${d}ms` }} />
        ))}
      </div>
    </div>
  )
}

// ─── Sidebar (sessions drawer) ──────────────────────────────────────────────
function SidebarPanel({
  sessions, activeId, onNew, onSelect, onDelete, profileName, profileSub,
}: {
  sessions: { id: string; title: string }[]
  activeId: string | null
  onNew: () => void
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  profileName: string | null
  profileSub: string | null
}) {
  return (
    <div className="flex flex-col w-full h-full">
      <div className="p-3 border-b" style={{ borderColor: C.borderSoft }}>
        <button
          onClick={onNew}
          className="w-full h-10 rounded-lg inline-flex items-center gap-2 px-3 text-sm font-medium transition-all hover:shadow-md"
          style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}
        >
          <Plus className="size-4" /> New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        {sessions.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="size-6 mx-auto mb-2 opacity-40" style={{ color: C.navy }} />
            <p className="text-xs" style={{ color: C.textMuted }}>Your conversations will appear here.</p>
          </div>
        ) : (
          <div className="mb-3">
            <p className="text-[10px] tracking-[0.2em] uppercase font-semibold px-2 mb-1.5" style={{ color: C.textMuted }}>
              Recent
            </p>
            <ul>
              {sessions.map((s) => (
                <li key={s.id}>
                  <SessionRow
                    active={s.id === activeId}
                    title={s.title}
                    onSelect={() => onSelect(s.id)}
                    onDelete={() => onDelete(s.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {profileName && (
        <div className="p-3 border-t flex items-center gap-2.5" style={{ borderColor: C.borderSoft }}>
          <div className="size-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.navySoft})`, color: '#fff' }}>
            <span className="text-xs font-semibold">
              {profileName.split(' ').map((n) => n[0]).slice(0, 2).join('')}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate" style={{ color: C.navyDark }}>{profileName}</p>
            {profileSub && <p className="text-[11px] truncate" style={{ color: C.textMuted }}>{profileSub}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function SessionRow({ active, title, onSelect, onDelete }: { active: boolean; title: string; onSelect: () => void; onDelete: () => void }) {
  return (
    <div
      className="group flex items-center gap-2 rounded-md px-2.5 py-2 cursor-pointer transition-colors"
      style={active ? { backgroundColor: 'rgba(184, 148, 108, 0.16)' } : {}}
      onClick={onSelect}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.backgroundColor = C.bgHover }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.backgroundColor = '' }}
    >
      <MessageSquare className="size-3.5 flex-shrink-0" style={{ color: active ? C.gold : C.textMuted }} />
      <span
        className="flex-1 text-xs truncate"
        style={{ color: active ? C.navyDark : C.text, fontWeight: active ? 600 : 500 }}
      >
        {title}
      </span>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete() }}
        className="opacity-0 group-hover:opacity-100 transition-opacity size-6 rounded inline-flex items-center justify-center hover:bg-red-50"
        title="Delete chat"
      >
        <Trash2 className="size-3" style={{ color: '#c0392b' }} />
      </button>
    </div>
  )
}

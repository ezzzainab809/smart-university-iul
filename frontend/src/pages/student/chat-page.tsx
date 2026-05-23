import { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { MessageBubble } from '@/components/chat/message-bubble'
import { TypingIndicator } from '@/components/chat/typing-indicator'
import { SuggestionChips } from '@/components/chat/suggestion-chips'
import { SessionSidebar } from '@/components/chat/session-sidebar'
import { useChatSessions, useSendMessage, useDeleteSession } from '@/hooks/queries/use-chat-queries'
import * as chatApi from '@/api/chat'
import { Send, PanelLeftOpen, Mic, MicOff, Volume2, VolumeX, Languages } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ChatMessage } from '@/types'

// ─── Language config ───────────────────────────────────────────────────────
type Language = 'en' | 'ar' | 'fr'

const LANGUAGES: Record<Language, { label: string; flag: string; speechLang: string; instruction: string }> = {
  en: { label: 'English', flag: '🇬🇧', speechLang: 'en-US', instruction: 'Please respond in English.' },
  ar: { label: 'العربية', flag: '🇸🇦', speechLang: 'ar-SA', instruction: 'الرجاء الرد باللغة العربية.' },
  fr: { label: 'Français', flag: '🇫🇷', speechLang: 'fr-FR', instruction: 'Veuillez répondre en français.' },
}

const LANGUAGE_KEY = 'chat-language'

// ─── Speech Recognition Hook ───────────────────────────────────────────────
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
  abort(): void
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

    // Request mic permission first to trigger browser prompt
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      // Stop the stream immediately — we just needed the permission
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
        if (e.error === 'not-allowed') setError('Microphone access denied. Please allow it in browser settings.')
        else if (e.error !== 'aborted') setError('Speech recognition error. Please try again.')
      }

      recognitionRef.current = recognition
      recognition.start()
      setListening(true)
    }).catch(() => {
      setError('Microphone access denied. Click the lock icon in the address bar to allow it.')
    })
  }, [listening, onResult, speechLang])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  const clearError = useCallback(() => setError(null), [])

  return { listening, supported, toggle, error, clearError }
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: "Hello! I'm your IUL Smart Assistant. I can help you with course information, your schedule, degree progress, and much more. What would you like to know?",
  created_at: new Date().toISOString(),
}

const TITLES_KEY = 'chat-session-titles'

function loadTitles(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TITLES_KEY) ?? '{}')
  } catch {
    return {}
  }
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

function truncate(text: string, max = 40) {
  return text.length > max ? text.slice(0, max) + '...' : text
}

const VOICE_MODE_KEY = 'chat-voice-mode'
const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

function speakText(text: string, speechLang: string) {
  if (!ttsSupported) return
  const clean = text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\n+/g, ' ').trim()
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(clean)
  utter.lang = speechLang
  window.speechSynthesis.speak(utter)
}

export default function ChatPage() {
  const { data: apiSessions = [] } = useChatSessions()
  const sendMutation = useSendMessage()
  const deleteMutation = useDeleteSession()

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE])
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

  const setLanguage = (lang: Language) => {
    setLanguageState(lang)
    try { localStorage.setItem(LANGUAGE_KEY, lang) } catch { /* ignore */ }
    if (ttsSupported) window.speechSynthesis.cancel()
  }

  const scrollRef = useRef<HTMLDivElement>(null)

  const toggleVoiceMode = () => {
    setVoiceMode((v) => {
      const next = !v
      try { localStorage.setItem(VOICE_MODE_KEY, next ? '1' : '0') } catch { /* ignore */ }
      if (!next && ttsSupported) window.speechSynthesis.cancel()
      return next
    })
  }

  useEffect(() => {
    return () => { if (ttsSupported) window.speechSynthesis.cancel() }
  }, [])

  const handleSpeechResult = useCallback((text: string) => {
    setInput((prev) => (prev ? prev + ' ' + text : text))
  }, [])
  const { listening, supported: speechSupported, toggle: toggleSpeech, error: speechError, clearError: clearSpeechError } = useSpeechRecognition(handleSpeechResult, langCfg.speechLang)

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }
    }, 50)
  }, [])

  useEffect(() => { scrollToBottom() }, [messages.length, isTyping, scrollToBottom])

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
      // Derive title from first user message if we don't have one
      if (!sessionTitles[sessionId]) {
        const firstUserMsg = msgs.find((m) => m.role === 'user')
        if (firstUserMsg) {
          setTitle(sessionId, truncate(firstUserMsg.content))
        }
      }
    } catch {
      setMessages([WELCOME_MESSAGE])
    } finally {
      setLoadingMessages(false)
    }
  }

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isTyping) return
    setInput('')

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setIsTyping(true)

    try {
      // Prepend language instruction so the AI replies in the chosen language
      const messageWithHint = language === 'en' ? text : `${langCfg.instruction}\n\n${text}`
      const data = await sendMutation.mutateAsync({
        message: messageWithHint,
        sessionId: activeSessionId,
      })
      // New session — save the session ID and title from first message
      if (!activeSessionId && data.session_id) {
        setActiveSessionId(data.session_id)
        setTitle(data.session_id, truncate(text))
      }
      const aiMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: data.response,
        created_at: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, aiMsg])
      if (voiceMode) speakText(data.response, langCfg.speechLang)
    } catch (err) {
      // Surface the real backend error so it's debuggable. Falls back to a
      // generic message if the response has no useful detail.
      let detail = 'unknown error'
      if (err && typeof err === 'object') {
        // axios error shape
        const anyErr = err as { response?: { data?: { detail?: unknown }, status?: number }, message?: string }
        const d = anyErr.response?.data?.detail
        if (typeof d === 'string') detail = d
        else if (Array.isArray(d)) detail = d.map((x: unknown) => (x as { msg?: string })?.msg ?? JSON.stringify(x)).join('; ')
        else if (anyErr.message) detail = anyErr.message
        if (anyErr.response?.status) detail = `${anyErr.response.status}: ${detail}`
      }
      // Also log to the console so we can copy it
      console.error('[chat] send failed:', err)
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant' as const,
          content: `⚠️ Error: ${detail}`,
          created_at: new Date().toISOString(),
        },
      ])
    } finally {
      setIsTyping(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  const handleNewChat = () => {
    setActiveSessionId(null)
    setMessages([WELCOME_MESSAGE])
    setSidebarOpen(false)
  }

  const handleSelectSession = (id: string) => {
    void loadSession(id)
    setSidebarOpen(false)
  }

  const handleDeleteSession = (id: string) => {
    deleteMutation.mutate(id)
    removeTitle(id)
    setSessionTitles((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    if (activeSessionId === id) {
      handleNewChat()
    }
  }

  const sidebarSessions = apiSessions.map((s) => ({
    id: s.session_id,
    title: sessionTitles[s.session_id] ?? `Chat · ${new Date(s.last_message_at).toLocaleDateString()}`,
  }))

  const sidebar = (
    <SessionSidebar
      sessions={sidebarSessions}
      activeId={activeSessionId}
      onNew={handleNewChat}
      onSelect={handleSelectSession}
      onDelete={handleDeleteSession}
    />
  )

  return (
    <div className="flex h-full">
      {/* Desktop session sidebar */}
      <div className="hidden lg:flex w-64 border-r border-border bg-card flex-shrink-0 overflow-hidden">
        {sidebar}
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Chat header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card flex-shrink-0">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="lg:hidden">
                <PanelLeftOpen className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64">
              {sidebar}
            </SheetContent>
          </Sheet>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-foreground">AI Assistant</h2>
            <p className="text-xs text-muted-foreground truncate">Ask me anything about IUL</p>
          </div>
          <div className="relative flex items-center">
            <Languages className="size-4 text-muted-foreground absolute left-2 pointer-events-none" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="h-9 pl-8 pr-2 rounded-md border border-input bg-background text-xs font-medium cursor-pointer hover:bg-accent transition-colors"
              title="Reply language"
            >
              {(Object.keys(LANGUAGES) as Language[]).map((k) => (
                <option key={k} value={k}>{LANGUAGES[k].flag} {LANGUAGES[k].label}</option>
              ))}
            </select>
          </div>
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
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden" ref={scrollRef}>
          <div className="max-w-3xl mx-auto py-4 px-2">
            {loadingMessages ? (
              <p className="text-center text-sm text-muted-foreground py-8">Loading messages...</p>
            ) : (
              <>
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} speechLang={langCfg.speechLang} />
                ))}
                {isTyping && <TypingIndicator />}
                {messages.length <= 1 && !isTyping && (
                  <SuggestionChips onSelect={(text) => { setInput(text) }} />
                )}
              </>
            )}
          </div>
        </div>

        {/* Input area */}
        <div className="border-t border-border bg-card p-4 flex-shrink-0">
          {listening && (
            <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2 text-xs text-red-500 font-medium animate-pulse">
              <span className="size-2 rounded-full bg-red-500" />
              Listening... speak now
            </div>
          )}
          {speechError && (
            <div className="max-w-3xl mx-auto mb-2 flex items-center justify-between gap-2 text-xs text-red-500 bg-red-50 dark:bg-red-950/30 rounded-lg px-3 py-2">
              <span>{speechError}</span>
              <button onClick={clearSpeechError} className="text-red-400 hover:text-red-600 font-bold">✕</button>
            </div>
          )}
          <div className="max-w-3xl mx-auto flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={listening ? 'Listening...' : 'Type or speak a message...'}
              className="min-h-[44px] max-h-32 resize-none"
              rows={1}
            />
            {speechSupported && (
              <Button
                onClick={toggleSpeech}
                variant={listening ? 'destructive' : 'outline'}
                size="icon"
                className={cn('flex-shrink-0', listening && 'animate-pulse')}
                title={listening ? 'Stop listening' : 'Voice input'}
              >
                {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </Button>
            )}
            <Button
              onClick={() => void handleSend()}
              disabled={!input.trim() || isTyping}
              size="icon"
              className="flex-shrink-0"
            >
              <Send className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

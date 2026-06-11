import { useState, useEffect } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bot, User, Volume2, Square, Copy, Check, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { sanitize } from '@/lib/security'
import type { ChatMessage } from '@/types'

function renderContent(content: string) {
  // Convert markdown bold (**text**) to <strong> then sanitize
  const html = content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />')
  return sanitize(html)
}

function stripMarkdown(text: string) {
  return text.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\n+/g, ' ').trim()
}

const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

export function MessageBubble({
  message,
  speechLang = 'en-US',
  onEdit,
}: {
  message: ChatMessage
  speechLang?: string
  onEdit?: (message: ChatMessage) => void
}) {
  const isUser = message.role === 'user'
  const isWelcome = message.id === 'welcome'
  const [speaking, setSpeaking] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    return () => {
      if (speaking) window.speechSynthesis.cancel()
    }
  }, [speaking])

  const toggleSpeak = () => {
    if (!ttsSupported) return
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(stripMarkdown(message.content))
    utter.lang = speechLang
    utter.rate = 1
    utter.pitch = 1
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utter)
    setSpeaking(true)
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {/* clipboard unavailable */}
  }

  return (
    <div className={cn('flex gap-3 px-4 py-3 group', isUser && 'flex-row-reverse')}>
      <Avatar className="size-8 flex-shrink-0">
        <AvatarFallback className={cn(isUser ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
          {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
        </AvatarFallback>
      </Avatar>
      <div className={cn('flex flex-col gap-1 min-w-0', isUser && 'items-end')}>
        <div
          className={cn(
            'max-w-[min(75vw,32rem)] rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words overflow-hidden',
            isUser
              ? 'bg-primary text-primary-foreground rounded-br-md'
              : 'bg-muted text-foreground rounded-bl-md',
          )}
          dangerouslySetInnerHTML={{ __html: renderContent(message.content) }}
        />
        {!isWelcome && (
          <div
            className={cn(
              'flex items-center gap-2 text-xs transition-opacity duration-150',
              'opacity-0 group-hover:opacity-100 focus-within:opacity-100',
            )}
          >
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Copy message"
            >
              {copied
                ? <><Check className="size-3" /> Copied</>
                : <><Copy className="size-3" /> Copy</>}
            </button>
            {isUser && onEdit && (
              <button
                onClick={() => onEdit(message)}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Edit & resend — replaces the assistant's reply"
              >
                <Pencil className="size-3" /> Edit
              </button>
            )}
            {!isUser && ttsSupported && (
              <button
                onClick={toggleSpeak}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 rounded-md transition-colors',
                  speaking
                    ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
                title={speaking ? 'Stop reading' : 'Read aloud'}
              >
                {speaking ? (
                  <><Square className="size-3 fill-current" /> Stop</>
                ) : (
                  <><Volume2 className="size-3" /> Listen</>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

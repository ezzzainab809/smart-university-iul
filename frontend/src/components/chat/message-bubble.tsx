import { useState, useEffect } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bot, User, Volume2, Square } from 'lucide-react'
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

export function MessageBubble({ message, speechLang = 'en-US' }: { message: ChatMessage; speechLang?: string }) {
  const isUser = message.role === 'user'
  const [speaking, setSpeaking] = useState(false)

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

  return (
    <div className={cn('flex gap-3 px-4 py-3', isUser && 'flex-row-reverse')}>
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
        {!isUser && ttsSupported && message.id !== 'welcome' && (
          <button
            onClick={toggleSpeak}
            className={cn(
              'flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors',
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
    </div>
  )
}

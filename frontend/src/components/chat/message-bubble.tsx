import { useState, useEffect, useRef } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bot, User, Volume2, Square, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { sanitize } from '@/lib/security'
import client from '@/api/client'
import type { ChatMessage } from '@/types'

function renderContent(content: string) {
  // Convert markdown bold (**text**) to <strong> then sanitize
  const html = content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />')
  return sanitize(html)
}

export function MessageBubble({ message }: { message: ChatMessage; speechLang?: string }) {
  const isUser = message.role === 'user'
  // Read-aloud uses the backend OpenAI TTS (natural voice from TTS_VOICE), not
  // the browser's robotic speechSynthesis.
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing'>('idle')
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const stop = () => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      if (audio.src) URL.revokeObjectURL(audio.src)
      audioRef.current = null
    }
    setStatus('idle')
  }

  // Stop playback if the component unmounts.
  useEffect(() => () => stop(), [])

  const toggleSpeak = async () => {
    if (status !== 'idle') {
      stop()
      return
    }
    setStatus('loading')
    try {
      // Backend strips markdown and applies the configured voice/model.
      const res = await client.post(
        '/api/voice/tts',
        { text: message.content },
        { responseType: 'blob' },
      )
      const url = URL.createObjectURL(res.data as Blob)
      const audio = new Audio(url)
      audioRef.current = audio
      const cleanup = () => {
        URL.revokeObjectURL(url)
        audioRef.current = null
        setStatus('idle')
      }
      audio.onended = cleanup
      audio.onerror = cleanup
      await audio.play()
      setStatus('playing')
    } catch {
      stop()
    }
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
            'max-w-[min(75%,32rem)] rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words overflow-hidden',
            isUser
              ? 'bg-primary text-primary-foreground rounded-br-md'
              : 'bg-muted text-foreground rounded-bl-md',
          )}
          dangerouslySetInnerHTML={{ __html: renderContent(message.content) }}
        />
        {!isUser && message.id !== 'welcome' && (
          <button
            onClick={toggleSpeak}
            disabled={status === 'loading'}
            className={cn(
              'flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-colors',
              status === 'playing'
                ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
            title={status === 'playing' ? 'Stop reading' : 'Read aloud'}
          >
            {status === 'loading' ? (
              <><Loader2 className="size-3 animate-spin" /> Loading</>
            ) : status === 'playing' ? (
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

import { useState } from 'react'
import { Plus, Trash2, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

const VISIBLE_COUNT = 5

interface Session {
  id: string
  title: string
}

interface SessionSidebarProps {
  sessions: Session[]
  activeId: string | null
  onNew: () => void
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

export function SessionSidebar({ sessions, activeId, onNew, onSelect, onDelete }: SessionSidebarProps) {
  const [expanded, setExpanded] = useState(false)

  const visible = expanded ? sessions : sessions.slice(0, VISIBLE_COUNT)
  const hasMore = sessions.length > VISIBLE_COUNT

  return (
    <div className="flex flex-col h-full">
      {/* New Chat button */}
      <div className="p-3 border-b border-border flex-shrink-0">
        <button
          onClick={onNew}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg border-2 border-dashed border-border text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary hover:bg-primary/5 transition-colors"
        >
          <Plus className="size-4" />
          New Chat
        </button>
      </div>

      {/* Session list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {visible.map((s) => (
          <div
            key={s.id}
            className={cn(
              'group flex items-start gap-2 px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors',
              activeId === s.id ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted',
            )}
            onClick={() => onSelect(s.id)}
          >
            <MessageSquare className="size-4 flex-shrink-0 mt-0.5" />
            <span className="flex-1 break-words leading-snug">{s.title}</span>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(s.id) }}
              className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-0.5"
            >
              <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
            </button>
          </div>
        ))}
        {sessions.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">No conversations yet</p>
        )}
        {hasMore && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center justify-center gap-1.5 w-full py-2 mt-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
          >
            {expanded ? (
              <>Show Less <ChevronUp className="size-3.5" /></>
            ) : (
              <>See More ({sessions.length - VISIBLE_COUNT}) <ChevronDown className="size-3.5" /></>
            )}
          </button>
        )}
      </div>
    </div>
  )
}

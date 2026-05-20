import { Badge } from '@/components/ui/badge'

const SUGGESTIONS = [
  'What is my current GPA?',
  'When is my next exam?',
  'What courses am I enrolled in?',
  'How many credits do I need to graduate?',
  'What are the library hours?',
  'Show my class schedule',
]

export function SuggestionChips({ onSelect }: { onSelect: (text: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 px-4 py-3 overflow-hidden">
      {SUGGESTIONS.map((s) => (
        <Badge
          key={s}
          variant="outline"
          className="cursor-pointer hover:bg-accent transition-colors text-xs py-1.5 px-3 whitespace-nowrap"
          onClick={() => onSelect(s)}
        >
          {s}
        </Badge>
      ))}
    </div>
  )
}

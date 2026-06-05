import { useAdminStats } from '@/hooks/queries/use-admin-queries'
import { Skeleton } from '@/components/ui/skeleton'
import { useNavigate } from 'react-router-dom'
import { MessageSquare, Users, BookOpen, Bell, BarChart2, Upload, Calendar, HelpCircle, ArrowRight } from 'lucide-react'

// ─── Theme tokens ─────────────────────────────────────────────────────────────
const NAVY = 'var(--iul-navy)'
const NAVY_DARK = 'var(--iul-navy-dark)'
const NAVY_SOFT = 'var(--iul-navy-soft)'
const GOLD = 'var(--iul-gold)'
const BORDER = 'var(--iul-border)'
const CARD = 'var(--iul-bg-card)'
const TEXT_MUTED = 'var(--iul-text-muted)'
const GREEN = '#3f7355'
const STEEL = '#4d6b80'
const CLAY = '#b06848'
const tint = (accent: string, pct = 14) => `color-mix(in srgb, ${accent} ${pct}%, ${CARD})`

export default function AdminDashboard() {
  const { data: stats, isLoading } = useAdminStats()
  const navigate = useNavigate()

  const statCards = [
    { icon: Users, label: 'Total Students', value: stats?.total_students, accent: STEEL },
    { icon: BookOpen, label: 'Total Courses', value: stats?.total_courses, accent: GREEN },
    { icon: MessageSquare, label: 'Conversations', value: stats?.total_conversations, accent: GOLD },
    { icon: Bell, label: 'Active Announcements', value: stats?.active_announcements, accent: CLAY },
  ]

  const quickLinks = [
    { icon: BookOpen, label: 'Manage Courses', to: '/courses' },
    { icon: Calendar, label: 'Manage Schedules', to: '/schedules' },
    { icon: Bell, label: 'Announcements', to: '/announcements' },
    { icon: HelpCircle, label: 'FAQs', to: '/faqs' },
    { icon: Upload, label: 'Upload Documents', to: '/documents' },
    { icon: BarChart2, label: 'Analytics', to: '/analytics' },
  ]

  return (
    <div className="h-full overflow-y-auto" style={{ backgroundColor: 'var(--iul-bg-page)' }}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-7">
          <span
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] tracking-[0.22em] uppercase font-semibold mb-3"
            style={{ color: GOLD, backgroundColor: CARD, border: `1px solid ${BORDER}` }}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD }} />
            Administration
          </span>
          <h1 className="font-serif" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.25rem)', color: NAVY_DARK, lineHeight: 1.1 }}>
            Admin <span className="italic" style={{ color: GOLD }}>Dashboard</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>Overview of the Smart University Assistant</p>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          {isLoading
            ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
            : statCards.map(({ icon: Icon, label, value, accent }) => (
                <div
                  key={label}
                  className="relative rounded-2xl p-4 overflow-hidden transition-transform hover:-translate-y-0.5"
                  style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
                >
                  <span className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
                  <div className="flex items-center gap-3">
                    <div
                      className="size-11 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: tint(accent, 16), color: accent, border: `1px solid ${tint(accent, 40)}` }}
                    >
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-2xl font-serif leading-none" style={{ color: NAVY_DARK }}>{value?.toLocaleString() ?? '—'}</p>
                      <p className="text-[10px] tracking-[0.14em] uppercase font-semibold mt-1.5 truncate" style={{ color: TEXT_MUTED }}>{label}</p>
                    </div>
                  </div>
                </div>
              ))}
        </div>

        {/* Quick Links */}
        <h2 className="text-[10px] tracking-[0.26em] uppercase font-semibold mb-3" style={{ color: GOLD }}>Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {quickLinks.map(({ icon: Icon, label, to }) => (
            <button
              key={to}
              onClick={() => navigate(to)}
              className="group relative rounded-2xl p-5 flex flex-col items-center gap-3 text-center transition-all duration-300 hover:-translate-y-1 overflow-hidden"
              style={{ backgroundColor: CARD, border: `1px solid ${BORDER}`, boxShadow: '0 1px 3px rgba(31,42,56,0.04)' }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 16px 34px -18px rgba(31,42,56,0.3)'; e.currentTarget.style.borderColor = tint(GOLD, 55) }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(31,42,56,0.04)'; e.currentTarget.style.borderColor = BORDER }}
            >
              <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-0 group-hover:w-2/3 transition-all duration-500" style={{ backgroundColor: GOLD }} />
              <div
                className="size-12 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
                style={{ background: `linear-gradient(135deg, ${NAVY}, ${NAVY_SOFT})` }}
              >
                <Icon className="size-5" style={{ color: 'var(--iul-sand)' }} />
              </div>
              <span className="text-sm font-semibold" style={{ color: NAVY_DARK }}>{label}</span>
              <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.15em] uppercase font-semibold opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: GOLD }}>
                Open <ArrowRight className="size-3" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

import { useAdminStats } from '@/hooks/queries/use-admin-queries'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useNavigate } from 'react-router-dom'
import { MessageSquare, Users, BookOpen, Bell, BarChart2, Upload, Calendar, HelpCircle } from 'lucide-react'

export default function AdminDashboard() {
  const { data: stats, isLoading } = useAdminStats()
  const navigate = useNavigate()

  const statCards = [
    { icon: Users, label: 'Total Students', value: stats?.total_students, color: 'text-blue-600 bg-blue-50 border-blue-100 dark:bg-blue-900/30 dark:border-blue-800' },
    { icon: BookOpen, label: 'Total Courses', value: stats?.total_courses, color: 'text-green-600 bg-green-50 border-green-100 dark:bg-green-900/30 dark:border-green-800' },
    { icon: MessageSquare, label: 'Conversations', value: stats?.total_conversations, color: 'text-admin-accent bg-orange-50 border-orange-100 dark:bg-orange-900/30 dark:border-orange-800' },
    { icon: Bell, label: 'Active Announcements', value: stats?.active_announcements, color: 'text-purple-600 bg-purple-50 border-purple-100 dark:bg-purple-900/30 dark:border-purple-800' },
  ]

  const quickLinks = [
    { icon: BookOpen, label: 'Manage Courses', to: '/admin/courses' },
    { icon: Calendar, label: 'Manage Schedules', to: '/admin/schedules' },
    { icon: Bell, label: 'Announcements', to: '/admin/announcements' },
    { icon: HelpCircle, label: 'FAQs', to: '/admin/faqs' },
    { icon: Upload, label: 'Upload Documents', to: '/admin/documents' },
    { icon: BarChart2, label: 'Analytics', to: '/admin/analytics' },
  ]

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Overview of the Smart University Assistant</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {isLoading
            ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)
            : statCards.map(({ icon: Icon, label, value, color }) => (
                <Card key={label}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className={`size-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${color}`}>
                      <Icon className="size-5" />
                    </div>
                    <div>
                      <p className="text-xl font-bold text-foreground">{value?.toLocaleString()}</p>
                      <p className="text-xs text-muted-foreground">{label}</p>
                    </div>
                  </CardContent>
                </Card>
              ))
          }
        </div>

        {/* Quick Links */}
        <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {quickLinks.map(({ icon: Icon, label, to }) => (
            <Button
              key={to}
              variant="outline"
              className="h-auto py-4 flex flex-col items-center gap-2"
              onClick={() => navigate(to)}
            >
              <Icon className="size-6 text-admin-accent" />
              <span className="text-sm">{label}</span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}

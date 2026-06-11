export default function HodAnnouncementsPage() {
  return (
    <div className="min-h-full" style={{ backgroundColor: '#f5efe1' }}>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: '#b8946c' }}>
          Department · Broadcasts
        </p>
        <h1 className="font-serif mb-2" style={{ fontSize: 'clamp(1.875rem, 4vw, 2.75rem)', lineHeight: 1.1, color: '#1f2a38' }}>
          Announcements
        </h1>
        <p className="text-sm" style={{ color: '#3f4a59' }}>
          Post and review department-wide announcements — coming next.
        </p>
      </div>
    </div>
  )
}

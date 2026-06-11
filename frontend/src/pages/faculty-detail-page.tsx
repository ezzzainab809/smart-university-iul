import { useEffect } from 'react'
import { Link, useParams, Navigate } from 'react-router-dom'
import { ArrowRight, ArrowLeft, Check, GraduationCap, Briefcase, BookOpen, Phone } from 'lucide-react'
import { IUL } from '@/lib/iul-theme'
import { FACULTIES, getFacultyBySlug } from '@/data/faculties'

import logo from '@/assets/iul/iul.png'
import heroCampus from '@/assets/iul/hero-campus.jpg'

export default function FacultyDetailPage() {
  const { slug } = useParams()
  const faculty = getFacultyBySlug(slug)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [slug])

  if (!faculty) return <Navigate to="/#faculties" replace />

  const Icon = faculty.icon
  const others = FACULTIES.filter((f) => f.slug !== faculty.slug)

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#ffffff', color: IUL.NAVY }}>
      {/* ───────── Top bar ───────── */}
      <header
        className="sticky top-0 z-50"
        style={{
          backgroundColor: 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(12px)',
          borderBottom: `1px solid ${IUL.BORDER}`,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div
              className="size-10 flex items-center justify-center rounded-md"
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL.ACCENT}66` }}
            >
              <img src={logo} alt="IUL" className="h-7 object-contain" />
            </div>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="font-serif text-[15px] tracking-wide" style={{ color: IUL.NAVY }}>
                Islamic University
              </span>
              <span className="text-[10px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL.ACCENT_DARK }}>
                of Lebanon
              </span>
            </div>
          </Link>
          <Link
            to="/#faculties"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-semibold transition-all"
            style={{ color: IUL.NAVY, border: `1px solid ${IUL.NAVY}26` }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = IUL.GOLD
              e.currentTarget.style.backgroundColor = 'rgba(184,148,108,0.08)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = `${IUL.NAVY}26`
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
          >
            <ArrowLeft className="size-3.5" />
            All Faculties
          </Link>
        </div>
      </header>

      {/* ───────── Hero ───────── */}
      <section className="relative overflow-hidden" style={{ backgroundColor: IUL.NAVY_DARK }}>
        <img src={heroCampus} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.18 }} />
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(120deg, ${IUL.NAVY_DARK}f5 0%, ${IUL.NAVY_DARK}e0 55%, ${IUL.NAVY}cc 100%)` }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-[12px] mb-8" style={{ color: 'rgba(255,255,255,0.6)' }}>
            <Link to="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link to="/#faculties" className="hover:text-white transition-colors">Faculties</Link>
            <span>/</span>
            <span style={{ color: IUL.SAND }}>{faculty.name}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-8">
            {/* Icon medallion */}
            <div
              className="size-20 sm:size-24 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${IUL.ACCENT}, ${IUL.ACCENT_DARK})`,
                boxShadow: `0 18px 40px -12px rgba(0,0,0,0.5)`,
                border: `1px solid rgba(255,255,255,0.18)`,
              }}
            >
              <Icon className="size-9 sm:size-11" style={{ color: '#ffffff' }} />
            </div>

            <div>
              <p className="text-[11px] tracking-[0.35em] uppercase font-semibold mb-3" style={{ color: IUL.SAND }}>
                {faculty.eyebrow}
              </p>
              <h1
                className="font-serif font-light leading-[1.05]"
                style={{ fontSize: 'clamp(2.5rem, 6vw, 4.25rem)', color: '#ffffff', letterSpacing: '-0.01em' }}
              >
                {faculty.name}
              </h1>
            </div>
          </div>

          <p className="mt-6 max-w-2xl text-base sm:text-lg leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)' }}>
            {faculty.tagline}
          </p>

          {/* Degree pills */}
          <div className="mt-7 flex flex-wrap gap-2.5">
            {faculty.degrees.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12px] font-semibold tracking-wide"
                style={{
                  color: '#ffffff',
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  border: `1px solid rgba(255,255,255,0.2)`,
                }}
              >
                <GraduationCap className="size-3.5" style={{ color: IUL.SAND }} />
                {d}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Stats strip ───────── */}
      <section style={{ backgroundColor: IUL.NAVY }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-3 divide-x" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
            {faculty.stats.map((s) => (
              <div key={s.label} className="py-7 text-center">
                <p className="text-2xl sm:text-3xl font-serif leading-none" style={{ color: '#ffffff' }}>
                  {s.value}
                </p>
                <p className="text-[10px] tracking-[0.22em] uppercase mt-2 font-semibold" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Overview + Departments ───────── */}
      <section className="py-20 sm:py-24 px-4 sm:px-6" style={{ backgroundColor: IUL.BG_CREAM }}>
        <div className="max-w-7xl mx-auto grid lg:grid-cols-3 gap-12 lg:gap-16">
          {/* Overview */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px w-10" style={{ backgroundColor: IUL.GOLD }} />
              <p className="text-[11px] tracking-[0.4em] uppercase font-semibold" style={{ color: IUL.GOLD_DARK }}>
                Overview
              </p>
            </div>
            <h2 className="font-serif font-light mb-6 leading-tight" style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', color: IUL.NAVY }}>
              A faculty built around you
            </h2>
            {faculty.overview.map((p, i) => (
              <p key={i} className="leading-relaxed mb-4" style={{ color: IUL.TEXT_BODY }}>
                {p}
              </p>
            ))}

            {/* Careers */}
            <div className="mt-10 flex items-center gap-3 mb-5">
              <Briefcase className="size-5" style={{ color: IUL.ACCENT_DARK }} />
              <h3 className="font-serif text-2xl" style={{ color: IUL.NAVY }}>
                Where it leads
              </h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {faculty.careers.map((c) => (
                <div
                  key={c}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg"
                  style={{ backgroundColor: 'rgba(255,255,255,0.7)', border: `1px solid ${IUL.BORDER_WARM}` }}
                >
                  <span
                    className="size-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: `${IUL.GOLD}26` }}
                  >
                    <Check className="size-3.5" style={{ color: IUL.GOLD_DARK }} />
                  </span>
                  <span className="text-sm font-medium" style={{ color: IUL.NAVY }}>
                    {c}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Departments card */}
          <aside>
            <div
              className="rounded-xl overflow-hidden sticky top-24"
              style={{ backgroundColor: '#ffffff', border: `1px solid ${IUL.BORDER}`, boxShadow: '0 20px 50px -24px rgba(18,76,123,0.3)' }}
            >
              <div className="h-1 w-full" style={{ backgroundColor: IUL.GOLD }} />
              <div className="p-6">
                <div className="flex items-center gap-3 mb-5">
                  <BookOpen className="size-5" style={{ color: IUL.ACCENT_DARK }} />
                  <h3 className="font-serif text-xl" style={{ color: IUL.NAVY }}>
                    Departments & Majors
                  </h3>
                </div>
                <ul className="space-y-1">
                  {faculty.departments.map((d, i) => (
                    <li
                      key={d}
                      className="flex items-start gap-3 py-2.5"
                      style={i > 0 ? { borderTop: `1px solid ${IUL.BORDER}` } : undefined}
                    >
                      <span className="font-serif text-sm mt-0.5" style={{ color: `${IUL.ACCENT}` }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm leading-snug" style={{ color: IUL.TEXT_BODY }}>
                        {d}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/#apply"
                  className="mt-6 group flex items-center justify-center gap-2 w-full px-5 py-3 rounded-full text-[12px] font-semibold tracking-[0.15em] uppercase transition-all"
                  style={{ background: `linear-gradient(135deg, ${IUL.NAVY}, ${IUL.ACCENT_DARK})`, color: '#ffffff' }}
                >
                  Apply to this Faculty
                  <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* ───────── Other faculties ───────── */}
      <section className="py-20 px-4 sm:px-6" style={{ backgroundColor: IUL.BG_SKY }}>
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-[11px] tracking-[0.4em] uppercase font-semibold mb-2" style={{ color: IUL.ACCENT_DARK }}>
                Explore More
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl" style={{ color: IUL.NAVY }}>
                Other Faculties
              </h2>
            </div>
            <Link
              to="/#faculties"
              className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold"
              style={{ color: IUL.NAVY }}
            >
              View All <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {others.slice(0, 4).map((f) => {
              const FIcon = f.icon
              return (
                <Link
                  key={f.slug}
                  to={`/faculties/${f.slug}`}
                  className="group rounded-lg p-5 transition-all hover:-translate-y-1"
                  style={{ backgroundColor: '#ffffff', border: `1px solid ${IUL.BORDER}` }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = `${IUL.ACCENT}88`
                    e.currentTarget.style.boxShadow = '0 18px 36px -18px rgba(18,76,123,0.3)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = IUL.BORDER
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                >
                  <div
                    className="size-11 rounded-lg flex items-center justify-center mb-4"
                    style={{ background: `linear-gradient(135deg, ${IUL.NAVY}, ${IUL.ACCENT_DARK})` }}
                  >
                    <FIcon className="size-5" style={{ color: '#ffffff' }} />
                  </div>
                  <h3 className="font-serif text-base leading-tight mb-2" style={{ color: IUL.NAVY }}>
                    {f.name}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] tracking-[0.15em] uppercase font-semibold" style={{ color: IUL.ACCENT_DARK }}>
                    Explore
                    <ArrowRight className="size-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* ───────── CTA / footer ───────── */}
      <footer className="py-14 px-4 sm:px-6 text-white" style={{ backgroundColor: IUL.NAVY_DARK }}>
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-serif text-2xl mb-1">Ready to join {faculty.name}?</h3>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.7)' }}>
              Fall 2026 applications are open. Teaching in Arabic · English · French.
            </p>
          </div>
          <div className="flex gap-3">
            <Link
              to="/#apply"
              className="px-7 py-3 rounded-full font-bold text-sm flex items-center gap-2 transition hover:brightness-105"
              style={{ backgroundColor: IUL.SAND, color: IUL.NAVY_DARK }}
            >
              Apply Now <ArrowRight className="size-4" />
            </Link>
            <a
              href="tel:+96158077116"
              className="px-7 py-3 rounded-full font-semibold text-sm flex items-center gap-2 transition"
              style={{ border: '1px solid rgba(255,255,255,0.4)', color: '#ffffff' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
            >
              <Phone className="size-4" /> Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

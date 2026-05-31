import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap,
  Building2,
  BookOpen,
  Award,
  Users,
  Globe,
  Mail,
  Phone,
  MapPin,
  Menu,
  X,
  ArrowRight,
  Calendar,
  ChevronDown,
  ShieldCheck,
  Scale,
  HeartPulse,
  Palette,
  Plane,
  Briefcase,
  Languages as LanguagesIcon,
  Landmark,
  Cog,
} from 'lucide-react'

// Inline social SVGs (lucide version 1.8.0 doesn't include brand icons)
const SOCIAL_ICONS = {
  facebook: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z"/></svg>
  ),
  twitter: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
  ),
  instagram: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.3-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9-.1-1.3-.1-1.6-.1-4.8s0-3.6.1-4.8c.1-3.3 1.7-4.8 4.9-4.9 1.2-.1 1.6-.1 4.8-.1zM12 0C8.7 0 8.3 0 7.1.1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7C8.3 24 8.7 24 12 24s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0zm0 5.8c-3.4 0-6.2 2.8-6.2 6.2s2.8 6.2 6.2 6.2 6.2-2.8 6.2-6.2S15.4 5.8 12 5.8zm0 10.2c-2.2 0-4-1.8-4-4s1.8-4 4-4 4 1.8 4 4-1.8 4-4 4zm6.4-11.8c-.8 0-1.4.6-1.4 1.4s.6 1.4 1.4 1.4c.8 0 1.4-.6 1.4-1.4s-.7-1.4-1.4-1.4z"/></svg>
  ),
  linkedin: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
  ),
}
import { cn } from '@/lib/utils'

import logo from '@/assets/iul/iul.png'
import c2 from '@/assets/iul/c2.jpg'
import c3 from '@/assets/iul/c3.jpg'
import c4 from '@/assets/iul/c4.jpg'
import c6 from '@/assets/iul/c6.jpg'
import c7 from '@/assets/iul/c7.jpg'
import home2 from '@/assets/iul/home2.jpg'
import home3 from '@/assets/iul/home3.jpg'

// Light theme — Noguchi blue palette
const IUL_NAVY = '#2f3d4d'        // deep navy — headlines, primary buttons, footer
const IUL_NAVY_DARK = '#1f2a38'   // darker navy — hover, footer anchor
const IUL_ACCENT = '#6d8fa3'      // dusty blue — eyebrows, rules, "Learn More"
const IUL_ACCENT_DARK = '#4d6b80' // darker blue — hover
const IUL_SAND = '#dbd0be'        // warm sand — alt section bg, highlight tiles
const BG_CREAM = '#f0ead9'        // soft sand tint — alt section bg
const BG_SKY = '#edf0f2'          // soft blue-grey — alt section bg
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'
const BORDER_WARM = '#e5dcc6'

const HERO_SLIDES = [home2, home3]

const FACULTIES: { name: string; icon: typeof Cog }[] = [
  { name: 'Engineering', icon: Cog },
  { name: 'Sciences & Arts', icon: Palette },
  { name: 'Tourism Sciences', icon: Plane },
  { name: 'Law', icon: Scale },
  { name: 'Economics & Business', icon: Briefcase },
  { name: 'Letters & Human Sciences', icon: LanguagesIcon },
  { name: 'Public Health', icon: HeartPulse },
  { name: 'Political Sciences & IR', icon: Globe },
  { name: 'Islamic Studies', icon: Landmark },
]

const STATS = [
  { value: '555K', unit: 'm²', label: '6 Campuses' },
  { value: '79', label: 'Majors' },
  { value: '9', label: 'Faculties' },
  { value: '18K+', label: 'Students' },
  { value: '1,000+', label: 'Graduates / Year' },
  { value: '30K+', label: 'Alumni since 1996' },
  { value: '75+', label: 'Partnerships' },
]

const CAMPUSES = [
  { name: 'Khaldeh', subtitle: 'Headquarters · P.O.Box 30014', phone: '+961 5 807 711-16', image: c6 },
  { name: 'Wardaniyeh', subtitle: 'Lebanon', phone: '+961 5 807 711-16', image: c4 },
  { name: 'Tyre', subtitle: 'Lebanon', phone: '+961 7 350 710', image: c2 },
  { name: 'Baalbeck', subtitle: 'Lebanon', phone: '+961 8 377 861-4', image: c7 },
]

const NEWS = [
  {
    tag: 'ADMISSIONS',
    date: 'Today',
    title: 'Registration open for Fall 2026 — new programs announced',
    image: c3,
    size: 'large',
  },
  {
    tag: 'RESEARCH',
    date: '2 days ago',
    title: 'IUL research team publishes in international journal on AI in education',
    image: c7,
    size: 'medium',
  },
  {
    tag: 'EVENT',
    date: 'Next week',
    title: 'Annual student science fair across all campuses',
    image: c4,
    size: 'medium',
  },
  {
    tag: 'CTA',
    title: 'JOIN NOW',
    subtitle: 'Apply for the new semester',
    isCta: true,
  },
]

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Faculties', href: '#faculties' },
  { label: 'Campuses', href: '#campuses' },
  { label: 'News', href: '#news' },
  { label: 'Contact', href: '#contact' },
]

export default function HomePage() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [slide, setSlide] = useState(0)
  const [loginOpen, setLoginOpen] = useState(false)
  const loginRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!loginOpen) return
    const onClick = (e: MouseEvent) => {
      if (loginRef.current && !loginRef.current.contains(e.target as Node)) {
        setLoginOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLoginOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [loginOpen])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const id = setInterval(() => setSlide((s) => (s + 1) % HERO_SLIDES.length), 6500)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ backgroundColor: '#ffffff', color: IUL_NAVY }}>
      {/* ───────── Navbar ───────── */}
      <nav
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          scrolled
            ? 'shadow-[0_2px_20px_-4px_rgba(18,76,123,0.12)]'
            : '',
        )}
        style={{
          backgroundColor: scrolled ? 'rgba(255,255,255,0.96)' : 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: scrolled ? `1px solid ${BORDER}` : '1px solid transparent',
        }}
      >
        <div
          className={cn(
            'max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between transition-all duration-300',
            scrolled ? 'py-2.5' : 'py-3.5',
          )}
        >
          {/* Logo + wordmark */}
          <Link to="/" className="flex items-center gap-3 group">
            <div
              className={cn(
                'relative flex items-center justify-center rounded-md transition-all',
                scrolled ? 'size-10' : 'size-11',
              )}
              style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_ACCENT}66` }}
            >
              <img src={logo} alt="IUL" className="h-8 object-contain" />
            </div>
            <div className="hidden sm:flex flex-col leading-none">
              <span className="font-serif text-[15px] tracking-wide" style={{ color: IUL_NAVY }}>
                Islamic University
              </span>
              <span className="text-[10px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL_ACCENT_DARK }}>
                of Lebanon
              </span>
            </div>
          </Link>

          {/* Nav links — gold underline animation on hover */}
          <div className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="relative px-4 py-2 text-[13px] font-semibold tracking-wide transition-colors group"
                style={{ color: IUL_NAVY }}
              >
                {l.label}
                <span
                  className="absolute left-1/2 -translate-x-1/2 bottom-1 h-px w-0 group-hover:w-6 transition-all duration-300"
                  style={{ backgroundColor: IUL_ACCENT }}
                />
              </a>
            ))}
          </div>

          {/* CTAs with vertical divider */}
          <div className="hidden lg:flex items-center gap-4">
            <div className="h-6 w-px" style={{ backgroundColor: BORDER }} />

            {/* Sign In dropdown */}
            <div className="relative" ref={loginRef}>
              <button
                onClick={() => setLoginOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={loginOpen}
                className="flex items-center gap-1.5 text-[13px] font-semibold tracking-wide transition-colors"
                style={{ color: IUL_NAVY }}
              >
                Sign In
                <ChevronDown
                  className="size-3.5 transition-transform"
                  style={{ transform: loginOpen ? 'rotate(180deg)' : undefined }}
                />
              </button>

              {loginOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-3 w-64 rounded-sm overflow-hidden shadow-2xl"
                  style={{
                    backgroundColor: '#ffffff',
                    border: `1px solid ${BORDER}`,
                    boxShadow: `0 20px 50px -12px rgba(18,76,123,0.2), 0 0 0 1px ${IUL_ACCENT}22`,
                  }}
                >
                  <div className="h-px w-full" style={{ backgroundColor: IUL_ACCENT }} />
                  <Link
                    to="/login"
                    onClick={() => setLoginOpen(false)}
                    className="flex items-start gap-3 px-5 py-4 transition-colors group"
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BG_CREAM)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
                  >
                    <div
                      className="size-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                    >
                      <GraduationCap className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold mb-0.5" style={{ color: IUL_NAVY }}>
                        Student Portal
                      </p>
                      <p className="text-[11px] leading-snug" style={{ color: TEXT_MUTED }}>
                        Access chat assistant, schedule &amp; courses
                      </p>
                    </div>
                    <ArrowRight
                      className="size-3.5 mt-2 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all"
                      style={{ color: IUL_ACCENT_DARK }}
                    />
                  </Link>
                  <div className="h-px w-full" style={{ backgroundColor: BORDER }} />
                  <Link
                    to="/professor/login"
                    onClick={() => setLoginOpen(false)}
                    className="flex items-start gap-3 px-5 py-4 transition-colors group"
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BG_CREAM)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
                  >
                    <div
                      className="size-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                    >
                      <BookOpen className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold mb-0.5" style={{ color: IUL_NAVY }}>
                        Professor Portal
                      </p>
                      <p className="text-[11px] leading-snug" style={{ color: TEXT_MUTED }}>
                        Manage courses, students &amp; grades
                      </p>
                    </div>
                    <ArrowRight
                      className="size-3.5 mt-2 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all"
                      style={{ color: IUL_ACCENT_DARK }}
                    />
                  </Link>
                  <div className="h-px w-full" style={{ backgroundColor: BORDER }} />
                  <Link
                    to="/hod/login"
                    onClick={() => setLoginOpen(false)}
                    className="flex items-start gap-3 px-5 py-4 transition-colors group"
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BG_CREAM)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
                  >
                    <div
                      className="size-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                    >
                      <Building2 className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold mb-0.5" style={{ color: IUL_NAVY }}>
                        Department Head Portal
                      </p>
                      <p className="text-[11px] leading-snug" style={{ color: TEXT_MUTED }}>
                        Oversee department faculty &amp; announcements
                      </p>
                    </div>
                    <ArrowRight
                      className="size-3.5 mt-2 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all"
                      style={{ color: IUL_ACCENT_DARK }}
                    />
                  </Link>
                  <div className="h-px w-full" style={{ backgroundColor: BORDER }} />
                  <Link
                    to="/admin/login"
                    onClick={() => setLoginOpen(false)}
                    className="flex items-start gap-3 px-5 py-4 transition-colors group"
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BG_CREAM)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
                  >
                    <div
                      className="size-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                    >
                      <ShieldCheck className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold mb-0.5" style={{ color: IUL_NAVY }}>
                        Admin Portal
                      </p>
                      <p className="text-[11px] leading-snug" style={{ color: TEXT_MUTED }}>
                        Manage courses, schedules &amp; analytics
                      </p>
                    </div>
                    <ArrowRight
                      className="size-3.5 mt-2 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all"
                      style={{ color: IUL_ACCENT_DARK }}
                    />
                  </Link>
                </div>
              )}
            </div>

            <a
              href="#apply"
              className="group px-5 py-2.5 text-[12px] font-semibold tracking-[0.15em] uppercase rounded-sm transition hover:brightness-110 flex items-center gap-2"
              style={{
                backgroundColor: IUL_NAVY,
                color: '#ffffff',
                boxShadow: `0 8px 24px -8px ${IUL_NAVY}66`,
              }}
            >
              Apply Now
              <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform" />
            </a>
          </div>

          <button
            className="lg:hidden p-2 rounded-md"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            style={{ color: IUL_NAVY }}
          >
            {mobileMenuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            className="lg:hidden px-4 py-4 space-y-2"
            style={{ backgroundColor: '#ffffff', borderTop: `1px solid ${BORDER}` }}
          >
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-medium"
                style={{ color: IUL_NAVY }}
              >
                {l.label}
              </a>
            ))}
            <div className="pt-3 mt-2 space-y-2" style={{ borderTop: `1px solid ${BORDER}` }}>
              <p className="text-[10px] tracking-[0.3em] uppercase mb-2" style={{ color: TEXT_MUTED }}>
                Sign In
              </p>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-sm"
                style={{ border: `1px solid ${BORDER}`, color: IUL_NAVY }}
              >
                <GraduationCap className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                <span className="text-sm font-medium">Student Portal</span>
              </Link>
              <Link
                to="/professor/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-sm"
                style={{ border: `1px solid ${BORDER}`, color: IUL_NAVY }}
              >
                <BookOpen className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                <span className="text-sm font-medium">Professor Portal</span>
              </Link>
              <Link
                to="/hod/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-sm"
                style={{ border: `1px solid ${BORDER}`, color: IUL_NAVY }}
              >
                <Building2 className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                <span className="text-sm font-medium">Department Head Portal</span>
              </Link>
              <Link
                to="/admin/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-sm"
                style={{ border: `1px solid ${BORDER}`, color: IUL_NAVY }}
              >
                <ShieldCheck className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                <span className="text-sm font-medium">Admin Portal</span>
              </Link>
              <a
                href="#apply"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold rounded-sm uppercase tracking-wider mt-3"
                style={{ backgroundColor: IUL_NAVY, color: '#ffffff' }}
              >
                Apply Now <ArrowRight className="size-3.5" />
              </a>
            </div>
          </div>
        )}
      </nav>

      {/* ───────── Hero ───────── */}
      <section
        id="home"
        className="relative min-h-screen flex items-center overflow-hidden"
        style={{ backgroundColor: BG_CREAM }}
      >
        {/* Photo on the right side */}
        <div className="absolute inset-0">
          {HERO_SLIDES.map((src, i) => (
            <img
              key={i}
              src={src}
              alt=""
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-[1800ms] ease-in-out"
              style={{ opacity: slide === i ? 1 : 0 }}
            />
          ))}
          {/* White fade from left — text reads on cream, photo peeks on right */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(100deg, ${BG_CREAM} 0%, ${BG_CREAM} 38%, rgba(240,234,217,0.92) 52%, rgba(240,234,217,0.55) 72%, rgba(240,234,217,0.2) 100%)`,
            }}
          />
          {/* Bottom fade into white page */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(to bottom, transparent 70%, #ffffff 100%)`,
            }}
          />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pt-24 sm:pt-20">
          <div className="max-w-2xl lg:max-w-3xl">
            {/* Announcement pill */}
            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-8"
              style={{ border: `1px solid ${IUL_ACCENT}88`, backgroundColor: 'rgba(255,255,255,0.7)' }}
            >
              <span className="size-1.5 rounded-full animate-pulse" style={{ backgroundColor: IUL_ACCENT_DARK }} />
              <span className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ color: IUL_ACCENT_DARK }}>
                Fall 2026 Applications Open
              </span>
            </div>

            {/* Eyebrow with gold bar */}
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px w-10" style={{ backgroundColor: IUL_ACCENT_DARK }} />
              <p className="text-[11px] sm:text-xs tracking-[0.4em] uppercase font-semibold" style={{ color: IUL_ACCENT_DARK }}>
                Est. 1996 · Khaldeh, Lebanon
              </p>
            </div>

            {/* Headline */}
            <h1
              className="font-serif font-light leading-[1.05] mb-6"
              style={{ fontSize: 'clamp(2.5rem, 6.5vw, 5.25rem)', color: IUL_NAVY }}
            >
              Islamic University
              <br />
              of Lebanon
            </h1>

            {/* Lede */}
            <p className="text-base sm:text-lg leading-relaxed max-w-xl mb-3" style={{ color: TEXT_BODY }}>
              A non-profit private institution with educational, administrative and financial autonomy — serving
              Lebanon and the Arab world through research, teaching and community impact.
            </p>

            {/* Motto with thin rule */}
            <div className="flex items-center gap-4 mb-10">
              <div className="h-px flex-1 max-w-[2rem]" style={{ backgroundColor: IUL_ACCENT }} />
              <p className="text-sm italic tracking-wide" style={{ color: TEXT_MUTED }}>
                A University for all citizens of Lebanon &amp; the Arab world
              </p>
            </div>

            {/* Quick stats strip */}
            <div
              className="flex flex-wrap gap-x-10 gap-y-4 pt-6"
              style={{ borderTop: `1px solid ${BORDER_WARM}` }}
            >
              {[
                { v: '9', l: 'Faculties' },
                { v: '79', l: 'Majors' },
                { v: '18K+', l: 'Students' },
                { v: '6', l: 'Campuses' },
              ].map((s) => (
                <div key={s.l}>
                  <p className="text-2xl sm:text-3xl font-serif" style={{ color: IUL_NAVY }}>
                    {s.v}
                  </p>
                  <p
                    className="text-[10px] sm:text-[11px] tracking-[0.25em] uppercase mt-1 font-semibold"
                    style={{ color: TEXT_MUTED }}
                  >
                    {s.l}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Slide indicators */}
        <div className="absolute bottom-8 right-6 sm:right-10 z-10 flex items-center gap-2">
          {HERO_SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setSlide(i)}
              aria-label={`Slide ${i + 1}`}
              className="group flex items-center gap-2"
            >
              <span className="text-[10px] tracking-widest" style={{ color: TEXT_MUTED }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <span
                className="block h-px transition-all duration-500"
                style={{
                  width: slide === i ? '3rem' : '1.25rem',
                  backgroundColor: slide === i ? IUL_NAVY : '#c9d0d9',
                }}
              />
            </button>
          ))}
        </div>

        {/* Scroll cue */}
        <div className="absolute bottom-8 left-6 sm:left-10 z-10 hidden sm:flex items-center gap-3" style={{ color: TEXT_MUTED }}>
          <span className="text-[10px] tracking-[0.3em] uppercase font-semibold">Scroll</span>
          <div className="w-12 h-px" style={{ backgroundColor: '#c9d0d9' }} />
        </div>
      </section>

      {/* ───────── Feature cards ───────── */}
      <section className="relative z-20 px-4 sm:px-6 max-w-7xl mx-auto py-20 sm:py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {[
            {
              num: '01',
              icon: GraduationCap,
              title: 'Scholarships',
              text: 'Merit-based aid for outstanding students across all nine faculties.',
              href: '#apply',
            },
            {
              num: '02',
              icon: Building2,
              title: 'Our Campuses',
              text: 'Six campuses spanning Lebanon — Khaldeh, Wardaniyeh, Tyre and Baalbeck.',
              href: '#campuses',
            },
            {
              num: '03',
              icon: BookOpen,
              title: 'Programs',
              text: '79 majors across nine faculties — Bachelor, Master and PhD degrees.',
              href: '#faculties',
            },
          ].map(({ num, icon: Icon, title, text, href }) => (
            <a
              key={title}
              href={href}
              className="group relative overflow-hidden rounded-sm p-8 flex flex-col transition-all duration-300 hover:-translate-y-1"
              style={{
                backgroundColor: '#ffffff',
                border: `1px solid ${BORDER}`,
                boxShadow: '0 1px 3px rgba(18,76,123,0.04)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = `${IUL_ACCENT}88`
                e.currentTarget.style.boxShadow = `0 12px 32px -8px rgba(18,76,123,0.12)`
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = BORDER
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(18,76,123,0.04)'
              }}
            >
              {/* Gold corner accent — grows on hover */}
              <span
                className="absolute top-0 left-0 h-px transition-all duration-500 group-hover:w-full"
                style={{ width: '3rem', backgroundColor: IUL_ACCENT }}
              />

              {/* Header row: number + icon */}
              <div className="flex items-start justify-between mb-8">
                <span className="font-serif text-4xl leading-none" style={{ color: IUL_ACCENT_DARK }}>
                  {num}
                </span>
                <div
                  className="size-12 rounded-full flex items-center justify-center transition-transform group-hover:rotate-[10deg] group-hover:scale-110"
                  style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                >
                  <Icon className="size-5" style={{ color: IUL_ACCENT_DARK }} />
                </div>
              </div>

              {/* Title + gold rule */}
              <h3 className="text-lg font-serif tracking-wide mb-3" style={{ color: IUL_NAVY }}>
                {title}
              </h3>
              <div
                className="h-px w-8 mb-4 transition-all duration-300 group-hover:w-14"
                style={{ backgroundColor: IUL_ACCENT }}
              />

              {/* Description */}
              <p className="text-sm leading-relaxed mb-6 flex-1" style={{ color: TEXT_BODY }}>
                {text}
              </p>

              {/* Learn more */}
              <div
                className="flex items-center gap-2 text-[11px] tracking-[0.25em] uppercase font-semibold"
                style={{ color: IUL_NAVY }}
              >
                Learn More
                <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* ───────── About ───────── */}
      <section id="about" className="py-24 px-4 sm:px-6" style={{ backgroundColor: BG_CREAM }}>
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs tracking-[0.3em] uppercase mb-4 font-semibold" style={{ color: IUL_ACCENT_DARK }}>
              About IUL
            </p>
            <h2 className="text-4xl sm:text-5xl font-serif mb-6 leading-tight" style={{ color: IUL_NAVY }}>
              Shaping Lebanon's <br />
              future since <span className="italic" style={{ color: IUL_ACCENT_DARK }}>1996</span>
            </h2>
            <p className="leading-relaxed mb-4" style={{ color: TEXT_BODY }}>
              The Islamic University of Lebanon is a non-profit private institution affiliated with the Supreme
              Islamic Shiite Council, established by Law no. 72/67 with educational, administrative, and financial autonomy.
            </p>
            <p className="leading-relaxed mb-4" style={{ color: TEXT_BODY }}>
              Initiated by Imam Sayyed Moussa EL-SADER and fulfilled by Imam Sheikh Mohammad Mahdi Shams Al-Din,
              IUL opened its doors in 1996 with the mission of bringing higher education to the most deprived
              members of society.
            </p>
            <p className="leading-relaxed mb-6" style={{ color: TEXT_BODY }}>
              Today, IUL is a teaching-centered research university headquartered in Khaldeh, with branches in
              Wardaniyeh, Tyre, and Baalbeck — welcoming students from Lebanon, the Arab world, and Europe.
            </p>
            <div className="flex items-center gap-4 pt-4" style={{ borderTop: `1px solid ${BORDER_WARM}` }}>
              <Award className="size-10" style={{ color: IUL_ACCENT_DARK }} />
              <div>
                <p className="font-semibold" style={{ color: IUL_NAVY }}>
                  Ranked #35 in the Arab Region
                </p>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>
                  QS Arab Region University Rankings 2024 · HCERES Accredited (France)
                </p>
              </div>
            </div>
          </div>
          <div className="relative">
            <div
              className="absolute -inset-4 rounded-lg blur-2xl"
              style={{ backgroundColor: `${IUL_NAVY}11` }}
            />
            <img
              src={c6}
              alt="IUL students"
              className="relative rounded-lg shadow-xl w-full object-cover aspect-[4/5]"
              style={{ boxShadow: '0 25px 50px -12px rgba(18,76,123,0.25)' }}
            />
            <div
              className="absolute -bottom-6 -left-6 p-6 rounded-lg hidden sm:block"
              style={{
                backgroundColor: IUL_NAVY,
                color: '#ffffff',
                boxShadow: '0 20px 40px -8px rgba(18,76,123,0.4)',
              }}
            >
              <p className="text-3xl font-bold">30K+</p>
              <p className="text-xs tracking-wider uppercase opacity-85">Alumni Worldwide</p>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Stats bar ───────── */}
      <section
        className="py-16 px-4 sm:px-6"
        style={{ backgroundColor: '#ffffff', borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-8 text-center">
          {STATS.map((s) => (
            <div key={s.label}>
              <p className="text-3xl sm:text-4xl font-bold mb-1" style={{ color: IUL_NAVY }}>
                {s.value}
                {s.unit && (
                  <span className="text-sm ml-1" style={{ color: TEXT_MUTED }}>
                    {s.unit}
                  </span>
                )}
              </p>
              <p className="text-xs tracking-wider uppercase font-semibold" style={{ color: TEXT_MUTED }}>
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── Faculties ───────── */}
      <section id="faculties" className="py-24 px-4 sm:px-6" style={{ backgroundColor: BG_SKY }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs tracking-[0.3em] uppercase mb-3 font-semibold" style={{ color: IUL_ACCENT_DARK }}>
              Islamic University of Lebanon
            </p>
            <h2 className="text-4xl sm:text-5xl font-serif" style={{ color: IUL_NAVY }}>
              Our Faculties
            </h2>
            <div className="w-12 h-0.5 mx-auto mt-4" style={{ backgroundColor: IUL_ACCENT }} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-4">
            {FACULTIES.map(({ name, icon: Icon }) => (
              <div
                key={name}
                className="group relative overflow-hidden rounded-sm p-6 sm:p-8 cursor-pointer transition-all duration-300"
                style={{
                  backgroundColor: '#ffffff',
                  border: `1px solid ${BORDER}`,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = `${IUL_ACCENT}88`
                  e.currentTarget.style.transform = 'translateY(-3px)'
                  e.currentTarget.style.boxShadow = '0 12px 28px -8px rgba(18,76,123,0.15)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = BORDER
                  e.currentTarget.style.transform = ''
                  e.currentTarget.style.boxShadow = ''
                }}
              >
                <div
                  className="size-12 rounded-full flex items-center justify-center mb-4"
                  style={{ border: `1px solid ${IUL_ACCENT}66`, backgroundColor: 'rgba(219,208,190,0.3)' }}
                >
                  <Icon className="size-5" style={{ color: IUL_ACCENT_DARK }} />
                </div>
                <h3 className="text-lg sm:text-xl font-semibold mb-2" style={{ color: IUL_NAVY }}>
                  {name}
                </h3>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>
                  BA · Master · PhD
                </p>
                <ArrowRight
                  className="absolute bottom-4 right-4 size-4 opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: IUL_ACCENT_DARK }}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── News ───────── */}
      <section id="news" className="py-24 px-4 sm:px-6" style={{ backgroundColor: '#ffffff' }}>
        <div className="max-w-7xl mx-auto">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs tracking-[0.3em] uppercase mb-2 font-semibold" style={{ color: IUL_ACCENT_DARK }}>
                Communication Center
              </p>
              <h2 className="text-4xl sm:text-5xl font-serif" style={{ color: IUL_NAVY }}>
                News &amp; Events
              </h2>
            </div>
            <a
              href="#"
              className="hidden sm:flex items-center gap-2 text-sm font-semibold transition"
              style={{ color: IUL_NAVY }}
            >
              View All <ArrowRight className="size-4" />
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {NEWS.map((n, i) => {
              if (n.isCta) {
                return (
                  <a
                    key={i}
                    href="#apply"
                    className="rounded-sm p-6 flex flex-col justify-between min-h-[200px] transition hover:brightness-110"
                    style={{ backgroundColor: IUL_NAVY, color: '#ffffff' }}
                  >
                    <div>
                      <p className="text-xs tracking-wider uppercase opacity-85 mb-2">Info · Fall 2026</p>
                      <h3 className="text-2xl font-bold leading-tight">{n.title}</h3>
                      <p className="text-sm opacity-85 mt-2">{n.subtitle}</p>
                    </div>
                    <button
                      className="mt-4 px-4 py-2 rounded-sm text-xs font-bold w-fit"
                      style={{ backgroundColor: IUL_SAND, color: IUL_NAVY_DARK }}
                    >
                      REGISTRATION
                    </button>
                  </a>
                )
              }
              const isLarge = n.size === 'large'
              return (
                <article
                  key={i}
                  className={cn(
                    'group relative overflow-hidden rounded-sm transition',
                    isLarge && 'md:col-span-2 md:row-span-2',
                  )}
                  style={{ backgroundColor: '#ffffff', border: `1px solid ${BORDER}` }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = `${IUL_ACCENT}88`)}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = BORDER)}
                >
                  {n.image && (
                    <div className={cn('relative overflow-hidden', isLarge ? 'h-64' : 'h-44')}>
                      <img
                        src={n.image}
                        alt={n.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span
                        className="absolute top-3 left-3 text-[10px] font-bold px-2 py-1 rounded-sm tracking-wider"
                        style={{ backgroundColor: IUL_SAND, color: IUL_NAVY_DARK }}
                      >
                        {n.tag}
                      </span>
                    </div>
                  )}
                  <div className="p-4">
                    <p
                      className="text-[10px] tracking-wider uppercase mb-2 font-semibold"
                      style={{ color: TEXT_MUTED }}
                    >
                      {n.date}
                    </p>
                    <h3
                      className={cn('font-semibold leading-snug', isLarge ? 'text-lg' : 'text-sm')}
                      style={{ color: IUL_NAVY }}
                    >
                      {n.title}
                    </h3>
                    <button
                      className="mt-3 text-xs font-semibold flex items-center gap-1 hover:gap-2 transition-all"
                      style={{ color: IUL_NAVY }}
                    >
                      Read More <ArrowRight className="size-3" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ───────── Campuses ───────── */}
      <section id="campuses" className="py-24 px-4 sm:px-6" style={{ backgroundColor: BG_CREAM }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs tracking-[0.3em] uppercase mb-3 font-semibold" style={{ color: IUL_ACCENT_DARK }}>
              Across Lebanon
            </p>
            <h2 className="text-4xl sm:text-5xl font-serif" style={{ color: IUL_NAVY }}>
              Our Campuses
            </h2>
            <div className="w-12 h-0.5 mx-auto mt-4" style={{ backgroundColor: IUL_ACCENT }} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CAMPUSES.map((c) => (
              <div
                key={c.name}
                className="group relative rounded-sm overflow-hidden h-80 cursor-pointer"
                style={{ backgroundColor: IUL_NAVY, border: `1px solid ${BORDER}` }}
              >
                <img
                  src={c.image}
                  alt={c.name}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, ${IUL_NAVY_DARK}f0 0%, ${IUL_NAVY}80 50%, transparent 100%)`,
                  }}
                />
                <div className="relative h-full flex flex-col justify-end p-6 text-white">
                  <MapPin className="size-6 mb-3" style={{ color: IUL_SAND }} />
                  <h3 className="text-2xl font-bold mb-1">{c.name.toUpperCase()}</h3>
                  <p className="text-xs opacity-85 mb-3">{c.subtitle}</p>
                  <p className="text-xs opacity-90 flex items-center gap-1.5">
                    <Phone className="size-3" />
                    {c.phone}
                  </p>
                  <button
                    className="mt-4 text-xs font-semibold px-4 py-2 rounded-sm w-fit transition"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      backdropFilter: 'blur(8px)',
                      border: `1px solid ${IUL_SAND}88`,
                      color: '#ffffff',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = IUL_SAND
                      e.currentTarget.style.color = IUL_NAVY_DARK
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.15)'
                      e.currentTarget.style.color = '#ffffff'
                    }}
                  >
                    Explore Campus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Apply CTA ───────── */}
      <section id="apply" className="relative py-24 px-4 sm:px-6 overflow-hidden">
        <div className="absolute inset-0">
          <img src={c2} alt="" className="w-full h-full object-cover" />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `${IUL_NAVY}ee` }}
          />
        </div>
        <div className="relative max-w-4xl mx-auto text-center text-white">
          <p className="text-xs tracking-[0.3em] uppercase mb-3 font-semibold" style={{ color: IUL_SAND }}>
            9 Faculties · 25 Masters Programs
          </p>
          <h2 className="text-4xl sm:text-6xl font-serif mb-4">
            Upgrade for a <span className="italic" style={{ color: IUL_SAND }}>Better Future</span>
          </h2>
          <p className="opacity-90 max-w-xl mx-auto mb-8">
            Registration dates: Fall Semester — starting September · Spring Semester — starting February.
            Teaching languages: Arabic · English · French.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="mailto:info@iul.edu.lb"
              className="px-8 py-3 rounded-sm font-bold transition hover:brightness-105 flex items-center justify-center gap-2"
              style={{ backgroundColor: IUL_SAND, color: IUL_NAVY_DARK }}
            >
              Apply Now <ArrowRight className="size-4" />
            </a>
            <a
              href="tel:+96158077116"
              className="px-8 py-3 rounded-sm font-semibold transition flex items-center justify-center gap-2"
              style={{ border: '1px solid rgba(255,255,255,0.5)', color: '#ffffff' }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '')}
            >
              <Phone className="size-4" /> +961 5 807 711-16
            </a>
          </div>
        </div>
      </section>

      {/* ───────── Contact / Footer ───────── */}
      <footer
        id="contact"
        className="pt-16 pb-8 px-4 sm:px-6 text-white"
        style={{ backgroundColor: IUL_NAVY_DARK }}
      >
        <div className="max-w-7xl mx-auto">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-12"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}
          >
            {/* Logo + about */}
            <div>
              <img src={logo} alt="IUL" className="h-12 bg-white rounded-md px-2 py-1 mb-4 w-fit" />
              <p className="text-sm leading-relaxed mb-4" style={{ color: 'rgba(255,255,255,0.7)' }}>
                A University for all country citizens and the Arab world.
              </p>
              <div className="flex gap-3">
                {Object.entries(SOCIAL_ICONS).map(([name, svg]) => (
                  <a
                    key={name}
                    href="#"
                    aria-label={name}
                    className="size-9 rounded-full flex items-center justify-center transition"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      border: '1px solid rgba(255,255,255,0.12)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = IUL_SAND
                      e.currentTarget.style.borderColor = IUL_SAND
                      e.currentTarget.style.color = IUL_NAVY_DARK
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'
                      e.currentTarget.style.color = ''
                    }}
                  >
                    {svg}
                  </a>
                ))}
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="font-bold uppercase text-xs tracking-wider mb-4" style={{ color: IUL_SAND }}>
                Quick Links
              </h4>
              <ul className="space-y-2 text-sm [&_a:hover]:text-white" style={{ color: 'rgba(255,255,255,0.7)' }}>
                <li><a href="#about" className="transition">About IUL</a></li>
                <li><a href="#faculties" className="transition">Faculties</a></li>
                <li><a href="#campuses" className="transition">Campuses</a></li>
                <li><a href="#news" className="transition">News &amp; Events</a></li>
                <li><Link to="/login" className="transition">Student Portal</Link></li>
              </ul>
            </div>

            {/* Faculties */}
            <div>
              <h4 className="font-bold uppercase text-xs tracking-wider mb-4" style={{ color: IUL_SAND }}>
                Faculties
              </h4>
              <ul className="space-y-2 text-sm [&_a:hover]:text-white" style={{ color: 'rgba(255,255,255,0.7)' }}>
                {FACULTIES.slice(0, 5).map((f) => (
                  <li key={f.name}>
                    <a href="#faculties" className="transition">
                      {f.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="font-bold uppercase text-xs tracking-wider mb-4" style={{ color: IUL_SAND }}>
                Contact Info
              </h4>
              <ul
                className="space-y-3 text-sm [&_a:hover]:text-white"
                style={{ color: 'rgba(255,255,255,0.75)' }}
              >
                <li className="flex items-start gap-2">
                  <MapPin className="size-4 mt-0.5 flex-shrink-0" style={{ color: IUL_SAND }} />
                  <span>Khaldeh, Lebanon<br />P.O.Box 30014</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="size-4 flex-shrink-0" style={{ color: IUL_SAND }} />
                  <a href="tel:+96158077116" className="transition">+961 5 807 711-16</a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="size-4 flex-shrink-0" style={{ color: IUL_SAND }} />
                  <a href="mailto:info@iul.edu.lb" className="transition">info@iul.edu.lb</a>
                </li>
                <li className="flex items-center gap-2">
                  <Calendar className="size-4 flex-shrink-0" style={{ color: IUL_SAND }} />
                  <span>Mon – Fri · 08:00 – 17:00</span>
                </li>
                <li className="flex items-center gap-2">
                  <Users className="size-4 flex-shrink-0" style={{ color: IUL_SAND }} />
                  <span>President: Prof. Hassan Lakiss</span>
                </li>
              </ul>
            </div>
          </div>

          <div
            className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs [&_a:hover]:text-white"
            style={{ color: 'rgba(255,255,255,0.5)' }}
          >
            <p>© {new Date().getFullYear()} Islamic University of Lebanon. All rights reserved.</p>
            <div className="flex gap-6">
              <a href="#" className="transition">Privacy Policy</a>
              <a href="#" className="transition">Terms of Use</a>
              <a href="#" className="transition">Accessibility</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  GraduationCap,
  Building2,
  BookOpen,
  Award,
  Users,
  Mail,
  Phone,
  MapPin,
  Menu,
  X,
  ArrowRight,
  Calendar,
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
import { FACULTIES } from '@/data/faculties'

import logo from '@/assets/iul/iul.png'
import c2 from '@/assets/iul/c2.jpg'
import c4 from '@/assets/iul/c4.jpg'
import c6 from '@/assets/iul/c6.jpg'
import c7 from '@/assets/iul/c7.jpg'
import heroCampus from '@/assets/iul/hero-campus.jpg'
import heroStudents from '@/assets/iul/hero-students.jpg'
import scholarshipImg from '@/assets/iul/scholarship.jpg'
import campusViewImg from '@/assets/iul/campus-view.jpg'
import programsImg from '@/assets/iul/programs.jpg'
import aboutImg from '@/assets/iul/about.jpg'

// Light theme — Noguchi blue palette
const IUL_NAVY = '#2f3d4d'        // deep navy — headlines, primary buttons, footer
const IUL_NAVY_DARK = '#1f2a38'   // darker navy — hover, footer anchor
const IUL_ACCENT = '#6d8fa3'      // dusty blue — eyebrows, rules, "Learn More"
const IUL_ACCENT_DARK = '#4d6b80' // darker blue — hover
const IUL_SAND = '#dbd0be'        // warm sand — alt section bg, highlight tiles
const IUL_GOLD = '#b8946c'        // warm gold — accents (matches portal AI chat)
const IUL_GOLD_DARK = '#9a7a55'   // deeper gold — hover/contrast
const BG_CREAM = '#f0ead9'        // soft sand tint — alt section bg
const BG_SKY = '#edf0f2'          // soft blue-grey — alt section bg
const TEXT_BODY = '#4a5568'
const TEXT_MUTED = '#6b7280'
const BORDER = '#e5e7eb'
const BORDER_WARM = '#e5dcc6'

const HERO_SLIDES = [heroCampus, heroStudents]

const STATS = [
  { value: '555K', unit: 'm²', label: '4 Campuses' },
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

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Faculties', href: '#faculties' },
  { label: 'Campuses', href: '#campuses' },
  { label: 'Contact', href: '#contact' },
]

// Scroll-reveal wrapper — fades + lifts content in once it enters the viewport.
function Reveal({
  children, className, delay = 0, as: Tag = 'div',
}: {
  children: React.ReactNode
  className?: string
  delay?: number
  as?: 'div' | 'section'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVisible(true); return }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) { setVisible(true); io.disconnect() }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement & HTMLElement>}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : 'translateY(28px)',
        transition: `opacity 700ms ease ${delay}ms, transform 800ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
        willChange: 'opacity, transform',
      }}
    >
      {children}
    </Tag>
  )
}

export default function HomePage() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [slide, setSlide] = useState(0)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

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

          {/* CTAs */}
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Single role-aware sign-in */}
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-[13px] font-semibold tracking-wide transition-all"
              style={{ color: IUL_NAVY, border: `1px solid ${IUL_NAVY}26` }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = IUL_GOLD; e.currentTarget.style.backgroundColor = 'rgba(184,148,108,0.08)' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = `${IUL_NAVY}26`; e.currentTarget.style.backgroundColor = 'transparent' }}
            >
              Sign In
              <ArrowRight className="size-3.5" />
            </Link>

            <a
              href="#apply"
              className="group inline-flex items-center gap-2 px-6 py-2.5 text-[12px] font-semibold tracking-[0.15em] uppercase rounded-full transition-all hover:-translate-y-0.5"
              style={{
                background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})`,
                color: '#ffffff',
                boxShadow: `0 10px 26px -10px ${IUL_NAVY}`,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = `0 16px 30px -10px ${IUL_NAVY}` }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = `0 10px 26px -10px ${IUL_NAVY}` }}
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
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-sm"
                style={{ border: `1px solid ${BORDER}`, color: IUL_NAVY }}
              >
                <GraduationCap className="size-4" style={{ color: IUL_ACCENT_DARK }} />
                <span className="text-sm font-medium">Sign In</span>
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
          {/* White fade from left — text reads on cream, photo shows on right */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(100deg, ${BG_CREAM} 0%, ${BG_CREAM} 30%, rgba(240,234,217,0.85) 44%, rgba(240,234,217,0.35) 60%, rgba(240,234,217,0) 80%)`,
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
          <div className="max-w-xl lg:max-w-2xl lg:-ml-8 xl:-ml-20">
            {/* Announcement pill */}
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-8"
              style={{ border: `1px solid ${IUL_GOLD}66`, backgroundColor: 'rgba(255,255,255,0.75)' }}
            >
              <span className="size-1.5 rounded-full animate-pulse" style={{ backgroundColor: IUL_GOLD }} />
              <span className="text-[11px] tracking-[0.2em] uppercase font-semibold" style={{ color: IUL_GOLD_DARK }}>
                Fall 2026 Applications Open
              </span>
            </div>

            {/* Eyebrow with gold bar */}
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px w-10" style={{ backgroundColor: IUL_GOLD }} />
              <p className="text-[11px] sm:text-xs tracking-[0.4em] uppercase font-semibold" style={{ color: IUL_GOLD_DARK }}>
                Est. 1996 · Khaldeh, Lebanon
              </p>
            </div>

            {/* Headline — navy + gold (matches portal AI chat) */}
            <h1
              className="font-serif font-light leading-[1.04] mb-6"
              style={{ fontSize: 'clamp(2.5rem, 6.5vw, 5.25rem)', color: IUL_NAVY_DARK, letterSpacing: '-0.01em' }}
            >
              Islamic University
              <br />
              <span className="italic font-normal" style={{ color: IUL_GOLD }}>of Lebanon</span>
            </h1>

            {/* Lede */}
            <p className="text-base sm:text-lg leading-relaxed max-w-xl mb-4" style={{ color: TEXT_BODY }}>
              A non-profit private institution with educational, administrative and financial autonomy — serving
              Lebanon and the Arab world through research, teaching and community impact.
            </p>

            {/* Motto with thin rule */}
            <div className="flex items-center gap-4 mb-9">
              <div className="h-px flex-1 max-w-[2rem]" style={{ backgroundColor: IUL_GOLD }} />
              <p className="text-sm italic tracking-wide" style={{ color: TEXT_MUTED }}>
                A University for all citizens of Lebanon &amp; the Arab world
              </p>
            </div>

            {/* Quick stats strip — with dividers */}
            <div
              className="flex flex-wrap items-center pt-7"
              style={{ borderTop: `1px solid ${BORDER_WARM}` }}
            >
              {[
                { v: '9', l: 'Faculties' },
                { v: '79', l: 'Majors' },
                { v: '18K+', l: 'Students' },
                { v: '4', l: 'Campuses' },
              ].map((s, i) => (
                <div
                  key={s.l}
                  className="px-7 first:pl-0"
                  style={i > 0 ? { borderLeft: `1px solid ${BORDER_WARM}` } : undefined}
                >
                  <p className="text-3xl sm:text-4xl font-serif leading-none" style={{ color: IUL_NAVY }}>
                    {s.v}
                  </p>
                  <p
                    className="text-[10px] sm:text-[11px] tracking-[0.25em] uppercase mt-2 font-semibold"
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

      {/* ───────── Feature cards — image-backed ───────── */}
      <section className="relative z-20 px-4 sm:px-6 max-w-7xl mx-auto py-20 sm:py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {[
            {
              num: '01',
              icon: GraduationCap,
              eyebrow: 'Admissions',
              title: 'Scholarships',
              text: 'Merit-based aid for outstanding students across all nine faculties.',
              href: '#apply',
              image: scholarshipImg,
            },
            {
              num: '02',
              icon: Building2,
              eyebrow: 'Locations',
              title: 'Our Campuses',
              text: 'Four campuses spanning Lebanon — Khaldeh, Wardaniyeh, Tyre and Baalbeck.',
              href: '#campuses',
              image: campusViewImg,
            },
            {
              num: '03',
              icon: BookOpen,
              eyebrow: 'Academics',
              title: 'Programs',
              text: '79 majors across nine faculties — Bachelor, Master and PhD degrees.',
              href: '#faculties',
              image: programsImg,
            },
          ].map(({ num, icon: Icon, eyebrow, title, text, href, image }, i) => (
            <Reveal key={title} delay={i * 120}>
              <a
                href={href}
                className="group relative block overflow-hidden rounded-sm h-[420px] transition-all duration-300 hover:-translate-y-1.5"
                style={{ boxShadow: '0 10px 30px -14px rgba(18,76,123,0.28)' }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 26px 50px -18px rgba(18,76,123,0.5)' }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 10px 30px -14px rgba(18,76,123,0.28)' }}
              >
                {/* Photo */}
                <img
                  src={image}
                  alt={title}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                />
                {/* Navy gradient for legibility */}
                <div
                  className="absolute inset-0"
                  style={{ background: `linear-gradient(to top, ${IUL_NAVY_DARK}f5 0%, ${IUL_NAVY_DARK}b3 34%, ${IUL_NAVY}40 66%, rgba(31,42,56,0.15) 100%)` }}
                />
                {/* Gold top bar grows on hover */}
                <span
                  className="absolute top-0 left-0 h-1 transition-all duration-500 group-hover:w-full z-10"
                  style={{ width: '3.5rem', backgroundColor: IUL_SAND }}
                />

                {/* Top row: number + glass icon */}
                <div className="absolute top-5 left-6 right-6 flex items-start justify-between z-10">
                  <span className="font-serif text-3xl leading-none" style={{ color: 'rgba(255,255,255,0.92)' }}>
                    {num}
                  </span>
                  <div
                    className="size-11 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                    style={{ backgroundColor: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.28)', backdropFilter: 'blur(6px)' }}
                  >
                    <Icon className="size-5" style={{ color: '#ffffff' }} />
                  </div>
                </div>

                {/* Bottom content */}
                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 z-10">
                  <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: IUL_SAND }}>
                    {eyebrow}
                  </p>
                  <h3 className="text-2xl font-serif mb-3" style={{ color: '#ffffff' }}>
                    {title}
                  </h3>
                  <div
                    className="h-px w-8 mb-3 transition-all duration-300 group-hover:w-16"
                    style={{ backgroundColor: IUL_SAND }}
                  />
                  <p className="text-[13px] leading-relaxed mb-5 max-w-xs" style={{ color: 'rgba(255,255,255,0.82)' }}>
                    {text}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] tracking-[0.25em] uppercase font-semibold" style={{ color: '#ffffff' }}>
                    Learn More
                    <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────── About ───────── */}
      <section id="about" className="relative py-24 sm:py-28 px-4 sm:px-6 overflow-hidden" style={{ backgroundColor: BG_CREAM }}>
        {/* Oversized faint watermark year */}
        <span
          aria-hidden
          className="pointer-events-none select-none absolute -top-4 left-2 font-serif leading-none hidden lg:block"
          style={{ fontSize: '13rem', color: `${IUL_NAVY}0a`, letterSpacing: '-0.03em' }}
        >
          1996
        </span>

        <div className="relative max-w-7xl mx-auto grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">
          {/* ── Text ── */}
          <div>
            {/* Eyebrow with gold bar */}
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px w-10" style={{ backgroundColor: IUL_GOLD }} />
              <p className="text-[11px] tracking-[0.4em] uppercase font-semibold" style={{ color: IUL_GOLD_DARK }}>
                About IUL
              </p>
            </div>

            <h2
              className="font-serif font-light mb-6 leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', color: IUL_NAVY, letterSpacing: '-0.01em' }}
            >
              Shaping Lebanon's
              <br />
              future since <span className="italic" style={{ color: IUL_GOLD }}>1996</span>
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
            <p className="leading-relaxed mb-8" style={{ color: TEXT_BODY }}>
              Today, IUL is a teaching-centered research university headquartered in Khaldeh, with branches in
              Wardaniyeh, Tyre, and Baalbeck — welcoming students from Lebanon, the Arab world, and Europe.
            </p>

            {/* Quick facts strip */}
            <div className="flex flex-wrap items-center mb-8">
              {[
                { v: '1996', l: 'Established' },
                { v: '9', l: 'Faculties' },
                { v: '4', l: 'Campuses' },
              ].map((s, i) => (
                <div
                  key={s.l}
                  className="px-6 first:pl-0"
                  style={i > 0 ? { borderLeft: `1px solid ${BORDER_WARM}` } : undefined}
                >
                  <p className="text-3xl font-serif leading-none" style={{ color: IUL_NAVY }}>
                    {s.v}
                  </p>
                  <p className="text-[10px] tracking-[0.25em] uppercase mt-2 font-semibold" style={{ color: TEXT_MUTED }}>
                    {s.l}
                  </p>
                </div>
              ))}
            </div>

            {/* Accreditation badge — card */}
            <div
              className="flex items-center gap-4 p-4 rounded-lg"
              style={{ backgroundColor: 'rgba(255,255,255,0.65)', border: `1px solid ${BORDER_WARM}` }}
            >
              <div
                className="size-12 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: `linear-gradient(135deg, ${IUL_NAVY}, ${IUL_ACCENT_DARK})`, boxShadow: `0 8px 18px -8px ${IUL_NAVY}` }}
              >
                <Award className="size-6" style={{ color: '#ffffff' }} />
              </div>
              <div>
                <p className="font-semibold text-sm" style={{ color: IUL_NAVY }}>
                  Internationally Ranked &amp; Accredited
                </p>
                <p className="text-xs leading-snug" style={{ color: TEXT_MUTED }}>
                  Featured in QS &amp; THE World University Rankings · 5-year HCERES Accreditation (France)
                </p>
              </div>
            </div>
          </div>

          {/* ── Image ── */}
          <div className="relative">
            {/* Offset gold frame peeking out behind */}
            <div
              className="absolute inset-0 translate-x-4 translate-y-4 rounded-lg hidden sm:block"
              style={{ border: `1px solid ${IUL_GOLD}80` }}
            />
            {/* Soft navy glow */}
            <div className="absolute -inset-4 rounded-lg blur-2xl" style={{ backgroundColor: `${IUL_NAVY}11` }} />

            <img
              src={aboutImg}
              alt="IUL students in class"
              className="relative rounded-lg w-full object-cover aspect-[4/5]"
              style={{ boxShadow: '0 25px 50px -12px rgba(18,76,123,0.3)' }}
            />

            {/* Est. 1996 seal — top right */}
            <div
              className="absolute -top-5 -right-5 size-24 rounded-full hidden sm:flex flex-col items-center justify-center"
              style={{ backgroundColor: IUL_SAND, color: IUL_NAVY_DARK, boxShadow: '0 14px 32px -8px rgba(18,76,123,0.4)' }}
            >
              <span className="text-[9px] tracking-[0.3em] uppercase font-semibold opacity-80">Est.</span>
              <span className="font-serif text-2xl leading-none mt-0.5">1996</span>
            </div>

            {/* 30K+ alumni badge — bottom left */}
            <div
              className="absolute -bottom-6 -left-6 px-6 py-5 rounded-lg hidden sm:block"
              style={{ backgroundColor: IUL_NAVY, color: '#ffffff', boxShadow: '0 20px 40px -8px rgba(18,76,123,0.45)' }}
            >
              <p className="text-3xl font-serif leading-none">30K+</p>
              <p className="text-[10px] tracking-[0.25em] uppercase mt-1.5 opacity-85">Alumni Worldwide</p>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Stats band — navy with photo backdrop ───────── */}
      <section className="relative px-4 sm:px-6 py-20 overflow-hidden" style={{ backgroundColor: IUL_NAVY_DARK }}>
        {/* Faint campus photo + navy wash */}
        <img src={c7} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.16 }} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${IUL_NAVY_DARK}f5 0%, ${IUL_NAVY_DARK}d9 60%, ${IUL_NAVY}cc 100%)` }} />

        <div className="relative max-w-7xl mx-auto">
          <Reveal className="text-center mb-12">
            <p className="text-xs tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: IUL_SAND }}>
              By the Numbers
            </p>
            <h2 className="text-3xl sm:text-4xl font-serif" style={{ color: '#ffffff' }}>
              A university at scale
            </h2>
            <div className="w-12 h-0.5 mx-auto mt-4" style={{ backgroundColor: IUL_SAND }} />
          </Reveal>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-y-10 gap-x-6">
            {STATS.map((s, i) => (
              <Reveal key={s.label} delay={i * 70} className="text-center">
                <p className="text-4xl sm:text-5xl font-serif leading-none mb-2" style={{ color: '#ffffff' }}>
                  {s.value}
                  {s.unit && (
                    <span className="text-base ml-1 font-sans" style={{ color: IUL_SAND }}>
                      {s.unit}
                    </span>
                  )}
                </p>
                <p className="text-[10px] tracking-[0.22em] uppercase font-semibold" style={{ color: 'rgba(255,255,255,0.6)' }}>
                  {s.label}
                </p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Faculties ───────── */}
      <section id="faculties" className="py-24 px-4 sm:px-6" style={{ backgroundColor: BG_SKY }}>
        <div className="max-w-7xl mx-auto">
          <Reveal className="text-center mb-14">
            {/* Pill badge — matches the Dean's Assistant hero */}
            <div className="flex justify-center mb-5">
              <span
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] sm:text-[11px] tracking-[0.22em] uppercase font-semibold"
                style={{ color: IUL_GOLD_DARK, backgroundColor: '#ffffff', border: `1px solid ${BORDER_WARM}` }}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: IUL_GOLD }} />
                Nine Faculties · One University
              </span>
            </div>

            {/* Serif headline — navy + gold (matches portal AI hero) */}
            <h2
              className="font-serif font-light leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', color: IUL_NAVY, letterSpacing: '-0.01em' }}
            >
              Our <span className="italic" style={{ color: IUL_GOLD }}>Faculties</span>
            </h2>

            {/* Gold diamond rule */}
            <div className="flex items-center justify-center gap-3 my-5">
              <span className="h-px w-10" style={{ backgroundColor: BORDER_WARM }} />
              <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
              <span className="h-px w-10" style={{ backgroundColor: BORDER_WARM }} />
            </div>

            <p className="max-w-2xl mx-auto text-sm leading-relaxed" style={{ color: TEXT_BODY }}>
              From Engineering to Law, Public Health to Islamic Studies — IUL offers Bachelor, Master and
              PhD degrees across nine faculties under the LMD system.
            </p>
          </Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
            {FACULTIES.map(({ slug, name, icon: Icon, tagline }, i) => (
              <Reveal key={slug} delay={(i % 3) * 90 + Math.floor(i / 3) * 60}>
                <Link
                  to={`/faculties/${slug}`}
                  className="group relative flex flex-col overflow-hidden rounded-lg p-6 sm:p-7 h-full transition-all duration-300"
                  style={{
                    backgroundColor: '#ffffff',
                    border: `1px solid ${BORDER_WARM}`,
                    boxShadow: '0 1px 3px rgba(18,76,123,0.04)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)'
                    e.currentTarget.style.boxShadow = '0 22px 44px -16px rgba(31,42,56,0.28)'
                    e.currentTarget.style.borderColor = `${IUL_GOLD}88`
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = ''
                    e.currentTarget.style.boxShadow = '0 1px 3px rgba(18,76,123,0.04)'
                    e.currentTarget.style.borderColor = BORDER_WARM
                  }}
                >
                  {/* Gold top bar grows on hover */}
                  <span
                    className="absolute top-0 left-0 h-1 transition-all duration-500 group-hover:w-full"
                    style={{ width: '2.5rem', backgroundColor: IUL_GOLD }}
                  />

                  <div className="flex items-start justify-between mb-5">
                    {/* Navy crest tile w/ sand icon + gold corner — matches the Dean's Assistant crest */}
                    <div className="relative">
                      <div
                        className="size-14 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
                        style={{
                          background: `linear-gradient(135deg, ${IUL_NAVY_DARK}, ${IUL_NAVY} 55%, ${IUL_ACCENT_DARK})`,
                          boxShadow: '0 10px 24px -8px rgba(31,42,56,0.5)',
                        }}
                      >
                        <Icon className="size-6" style={{ color: IUL_SAND }} />
                      </div>
                      <span
                        className="absolute -bottom-1 -right-1 size-4 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{ background: `linear-gradient(135deg, ${IUL_GOLD}, ${IUL_GOLD_DARK})`, border: '2px solid #ffffff' }}
                      />
                    </div>
                    {/* Faculty index */}
                    <span className="font-serif text-3xl leading-none" style={{ color: `${IUL_ACCENT}66` }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-xl font-serif mb-2 leading-tight" style={{ color: IUL_NAVY }}>
                    {name}
                  </h3>
                  <div className="h-px w-8 mb-3 transition-all duration-300 group-hover:w-14" style={{ backgroundColor: IUL_GOLD }} />
                  <p className="text-[13px] leading-relaxed mb-5 flex-1" style={{ color: TEXT_BODY }}>
                    {tagline}
                  </p>
                  <div className="flex items-center justify-between pt-3" style={{ borderTop: `1px solid ${BORDER_WARM}` }}>
                    <span
                      className="text-[11px] tracking-[0.18em] uppercase font-semibold transition-colors"
                      style={{ color: IUL_GOLD_DARK }}
                    >
                      Explore Faculty
                    </span>
                    <ArrowRight
                      className="size-4 group-hover:translate-x-1 transition-transform"
                      style={{ color: IUL_GOLD_DARK }}
                    />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Campuses ───────── */}
      <section id="campuses" className="py-24 px-4 sm:px-6" style={{ backgroundColor: BG_CREAM }}>
        <div className="max-w-7xl mx-auto">
          <Reveal className="text-center mb-14">
            {/* Pill badge — matches the Dean's Assistant hero */}
            <div className="flex justify-center mb-5">
              <span
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] sm:text-[11px] tracking-[0.22em] uppercase font-semibold"
                style={{ color: IUL_GOLD_DARK, backgroundColor: 'rgba(255,255,255,0.65)', border: `1px solid ${BORDER_WARM}` }}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: IUL_GOLD }} />
                Across Lebanon
              </span>
            </div>

            {/* Serif headline — navy + gold (matches portal AI hero) */}
            <h2
              className="font-serif font-light leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', color: IUL_NAVY, letterSpacing: '-0.01em' }}
            >
              Our <span className="italic" style={{ color: IUL_GOLD }}>Campuses</span>
            </h2>

            {/* Gold diamond rule */}
            <div className="flex items-center justify-center gap-3 my-5">
              <span className="h-px w-10" style={{ backgroundColor: BORDER_WARM }} />
              <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
              <span className="h-px w-10" style={{ backgroundColor: BORDER_WARM }} />
            </div>

            <p className="max-w-2xl mx-auto text-sm leading-relaxed" style={{ color: TEXT_BODY }}>
              Four campuses serving students nationwide — headquartered in Khaldeh, with branches in
              Wardaniyeh, Tyre and Baalbeck.
            </p>
          </Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CAMPUSES.map((c, i) => (
              <Reveal key={c.name} delay={i * 100} className="h-80">
              <div
                className="group relative rounded-lg overflow-hidden h-full cursor-pointer transition-all duration-300 hover:-translate-y-1.5"
                style={{ backgroundColor: IUL_NAVY, boxShadow: '0 10px 30px -14px rgba(31,42,56,0.4)' }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 26px 50px -18px rgba(31,42,56,0.55)' }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 10px 30px -14px rgba(31,42,56,0.4)' }}
              >
                <img
                  src={c.image}
                  alt={c.name}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-[900ms] ease-out"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, ${IUL_NAVY_DARK}f5 0%, ${IUL_NAVY_DARK}b3 40%, ${IUL_NAVY}40 70%, transparent 100%)`,
                  }}
                />
                {/* Gold top bar grows on hover */}
                <span
                  className="absolute top-0 left-0 h-1 transition-all duration-500 group-hover:w-full z-10"
                  style={{ width: '2.5rem', backgroundColor: IUL_GOLD }}
                />
                <div className="relative h-full flex flex-col justify-end p-6 text-white">
                  {/* Glass pin tile */}
                  <div
                    className="size-11 rounded-full flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110"
                    style={{ backgroundColor: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.28)', backdropFilter: 'blur(6px)' }}
                  >
                    <MapPin className="size-5" style={{ color: IUL_SAND }} />
                  </div>
                  <h3 className="text-2xl font-serif mb-1" style={{ letterSpacing: '0.02em' }}>{c.name.toUpperCase()}</h3>
                  <div className="h-px w-8 mb-3 transition-all duration-300 group-hover:w-16" style={{ backgroundColor: IUL_GOLD }} />
                  <p className="text-[11px] tracking-[0.18em] uppercase font-semibold mb-2.5" style={{ color: IUL_SAND }}>{c.subtitle}</p>
                  <p className="text-xs opacity-90 flex items-center gap-1.5">
                    <Phone className="size-3" />
                    {c.phone}
                  </p>
                  <button
                    className="mt-4 inline-flex items-center gap-2 text-[11px] tracking-[0.15em] uppercase font-semibold px-4 py-2 rounded-md w-fit transition-all group-hover:gap-3"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.15)',
                      backdropFilter: 'blur(8px)',
                      border: `1px solid ${IUL_SAND}88`,
                      color: '#ffffff',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = `linear-gradient(135deg, ${IUL_GOLD}, ${IUL_GOLD_DARK})`
                      e.currentTarget.style.borderColor = IUL_GOLD_DARK
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.15)'
                      e.currentTarget.style.borderColor = `${IUL_SAND}88`
                    }}
                  >
                    Explore Campus <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
              </Reveal>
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
        className="relative pt-16 pb-8 px-4 sm:px-6 text-white overflow-hidden"
        style={{ background: `linear-gradient(180deg, ${IUL_NAVY_DARK} 0%, #18222e 100%)` }}
      >
        {/* Gold top hairline */}
        <span
          className="absolute top-0 left-0 right-0 h-0.5"
          style={{ background: `linear-gradient(90deg, transparent, ${IUL_GOLD}, transparent)` }}
        />
        {/* Faint watermark year */}
        <span
          aria-hidden
          className="pointer-events-none select-none absolute -bottom-8 right-4 font-serif leading-none hidden lg:block"
          style={{ fontSize: '11rem', color: 'rgba(255,255,255,0.03)', letterSpacing: '-0.03em' }}
        >
          1996
        </span>

        <div className="relative max-w-7xl mx-auto">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-12"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}
          >
            {/* Logo + about */}
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div
                  className="flex items-center justify-center rounded-md size-11 flex-shrink-0"
                  style={{ backgroundColor: '#ffffff', boxShadow: `0 0 0 1px ${IUL_GOLD}66` }}
                >
                  <img src={logo} alt="IUL" className="h-8 object-contain" />
                </div>
                <div className="flex flex-col leading-none">
                  <span className="font-serif text-[15px] tracking-wide text-white">Islamic University</span>
                  <span className="text-[10px] tracking-[0.3em] uppercase mt-1" style={{ color: IUL_SAND }}>
                    of Lebanon
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed mb-5" style={{ color: 'rgba(255,255,255,0.7)' }}>
                A University for all citizens of Lebanon and the Arab world — research, teaching and community
                impact since 1996.
              </p>
              <div className="flex gap-2.5">
                {Object.entries(SOCIAL_ICONS).map(([name, svg]) => (
                  <a
                    key={name}
                    href="#"
                    aria-label={name}
                    className="size-9 rounded-full flex items-center justify-center transition-all"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.06)',
                      border: '1px solid rgba(255,255,255,0.12)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = `linear-gradient(135deg, ${IUL_GOLD}, ${IUL_GOLD_DARK})`
                      e.currentTarget.style.borderColor = IUL_GOLD
                      e.currentTarget.style.color = '#fff'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.06)'
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'
                      e.currentTarget.style.color = ''
                      e.currentTarget.style.transform = ''
                    }}
                  >
                    {svg}
                  </a>
                ))}
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="flex items-center gap-2 font-semibold uppercase text-[11px] tracking-[0.22em] mb-4" style={{ color: IUL_GOLD }}>
                <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
                Quick Links
              </h4>
              <ul className="space-y-2.5 text-sm" style={{ color: 'rgba(255,255,255,0.7)' }}>
                {[
                  { label: 'About IUL', href: '#about' },
                  { label: 'Faculties', href: '#faculties' },
                  { label: 'Campuses', href: '#campuses' },
                ].map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="inline-flex items-center gap-2 transition-colors hover:text-white group">
                      <span className="h-px w-0 group-hover:w-3 transition-all duration-300" style={{ backgroundColor: IUL_GOLD }} />
                      {l.label}
                    </a>
                  </li>
                ))}
                <li>
                  <Link to="/login" className="inline-flex items-center gap-2 transition-colors hover:text-white group">
                    <span className="h-px w-0 group-hover:w-3 transition-all duration-300" style={{ backgroundColor: IUL_GOLD }} />
                    Student Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Faculties */}
            <div>
              <h4 className="flex items-center gap-2 font-semibold uppercase text-[11px] tracking-[0.22em] mb-4" style={{ color: IUL_GOLD }}>
                <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
                Faculties
              </h4>
              <ul className="space-y-2.5 text-sm" style={{ color: 'rgba(255,255,255,0.7)' }}>
                {FACULTIES.slice(0, 5).map((f) => (
                  <li key={f.name}>
                    <a href="#faculties" className="inline-flex items-center gap-2 transition-colors hover:text-white group">
                      <span className="h-px w-0 group-hover:w-3 transition-all duration-300" style={{ backgroundColor: IUL_GOLD }} />
                      {f.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="flex items-center gap-2 font-semibold uppercase text-[11px] tracking-[0.22em] mb-4" style={{ color: IUL_GOLD }}>
                <span className="h-1.5 w-1.5 rotate-45" style={{ backgroundColor: IUL_GOLD }} />
                Contact Info
              </h4>
              <ul
                className="space-y-3 text-sm [&_a:hover]:text-white"
                style={{ color: 'rgba(255,255,255,0.75)' }}
              >
                <li className="flex items-start gap-2.5">
                  <MapPin className="size-4 mt-0.5 flex-shrink-0" style={{ color: IUL_GOLD }} />
                  <span>Khaldeh, Lebanon<br />P.O.Box 30014</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="size-4 flex-shrink-0" style={{ color: IUL_GOLD }} />
                  <a href="tel:+96158077116" className="transition">+961 5 807 711-16</a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="size-4 flex-shrink-0" style={{ color: IUL_GOLD }} />
                  <a href="mailto:info@iul.edu.lb" className="transition">info@iul.edu.lb</a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Calendar className="size-4 flex-shrink-0" style={{ color: IUL_GOLD }} />
                  <span>Mon – Fri · 08:00 – 17:00</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Users className="size-4 flex-shrink-0" style={{ color: IUL_GOLD }} />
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

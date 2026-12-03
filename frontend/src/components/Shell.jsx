import { useEffect, useState } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from './fx'
import CommandMenu from './CommandMenu'
import Intro from './Intro'
import { useScroll } from '../lib/scroll'
import { cx } from '../lib/utils'

const LINKS = [
  { to: '/', label: 'Overview', no: '01' },
  { to: '/employees', label: 'People', no: '02' },
  { to: '/attendance', label: 'Attendance', no: '03' },
]

// Freezes the page that was on screen when it mounted. Without this,
// the old page would instantly swap to the new one while it fades out.
function FrozenOutlet() {
  const outlet = useOutlet()
  const [frozen] = useState(outlet)
  return frozen
}

// The app frame: sidebar on desktop, top bar + full screen menu on phones,
// and an animated swap between pages.
export default function Shell() {
  const location = useLocation()
  const { scrollTop, lock } = useScroll()
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  // Close the mobile menu whenever the route changes
  useEffect(() => setMenuOpen(false), [location.pathname])

  // Freeze the page behind the mobile menu
  useEffect(() => (menuOpen ? lock() : undefined), [menuOpen, lock])

  // Ctrl+K or Cmd+K opens the quick search from anywhere
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Every path is its own page for the transition, so /employees and
  // /employees/4 animate between each other too.
  const pageKey = location.pathname

  return (
    <div className="min-h-screen lg:pl-[260px]">
      <Intro />
      <div className="grain" aria-hidden />

      {/* ---------- Desktop sidebar ---------- */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col bg-ink p-6 text-paper lg:flex">
        <Brand />
        <nav className="mt-14 space-y-1">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className="group relative block">
              {({ isActive }) => (
                <span className={cx('relative z-10 flex items-center gap-4 rounded-xl px-4 py-3 transition-colors', isActive ? 'text-ink' : 'text-paper/60 hover:text-paper')}>
                  {isActive && (
                    <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-xl bg-lime" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                  )}
                  <span className="font-mono text-[11px] opacity-70">{l.no}</span>
                  <span className="text-[15px] font-medium">{l.label}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={() => setPaletteOpen(true)}
          className="mt-8 flex items-center justify-between rounded-xl border border-paper/15 px-4 py-3 text-left text-[13px] text-paper/60 transition hover:border-paper/40 hover:text-paper"
        >
          Quick search
          <kbd className="rounded-md border border-paper/20 px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
        </button>

        <div className="mt-auto">
          <p className="font-serif text-[28px] italic leading-[1.05] text-paper/90">
            People first,
            <br />
            paperwork last.
          </p>
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-paper/40">HRMS Lite / v2.0</p>
        </div>
      </aside>

      {/* ---------- Mobile top bar ---------- */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line/70 bg-paper/85 px-4 py-3 backdrop-blur-md lg:hidden">
        <Brand dark />
        <div className="flex items-center gap-2">
          <button onClick={() => setPaletteOpen(true)} className="grid h-10 w-10 place-items-center rounded-full border border-line" aria-label="Search">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="relative z-50 grid h-10 w-10 place-items-center rounded-full bg-ink text-paper"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <span className="relative block h-3 w-4">
              <motion.span className="absolute left-0 top-0 h-[1.5px] w-4 bg-current" animate={menuOpen ? { rotate: 45, y: 5.5 } : { rotate: 0, y: 0 }} />
              <motion.span className="absolute bottom-0 left-0 h-[1.5px] w-4 bg-current" animate={menuOpen ? { rotate: -45, y: -5.5 } : { rotate: 0, y: 0 }} />
            </span>
          </button>
        </div>
      </header>

      {/* ---------- Mobile full screen menu ---------- */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-[45] flex flex-col bg-ink px-6 pb-10 pt-24 text-paper lg:hidden"
            initial={{ clipPath: 'circle(0% at calc(100% - 36px) 32px)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 36px) 32px)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 36px) 32px)' }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <button
              onClick={() => setMenuOpen(false)}
              className="absolute right-4 top-3 grid h-10 w-10 place-items-center rounded-full bg-lime text-ink"
              aria-label="Close menu"
            >
              <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.6" /></svg>
            </button>
            <nav className="space-y-2">
              {LINKS.map((l, i) => (
                <div key={l.to} className="overflow-hidden">
                  <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.7, ease: EASE }}>
                    <NavLink to={l.to} end={l.to === '/'} className={({ isActive }) => cx('flex items-baseline gap-4 py-1', isActive ? 'text-lime' : 'text-paper')}>
                      <span className="font-mono text-xs opacity-60">{l.no}</span>
                      <span className="font-serif text-6xl">{l.label}</span>
                    </NavLink>
                  </motion.div>
                </div>
              ))}
            </nav>
            <motion.p
              className="mt-auto font-mono text-[11px] uppercase tracking-[0.16em] text-paper/40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.5 } }}
            >
              HRMS Lite / People first
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- Page area with route transitions ---------- */}
      <main className="mx-auto w-full max-w-[1240px] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <AnimatePresence mode="wait" onExitComplete={scrollTop}>
          <motion.div
            key={pageKey}
            initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -12, filter: 'blur(4px)', transition: { duration: 0.25 } }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <FrozenOutlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <CommandMenu open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}

// Logo mark + name
function Brand({ dark = false }) {
  return (
    <NavLink to="/" className="flex items-center gap-3">
      <span className={cx('relative grid h-9 w-9 place-items-center rounded-xl', dark ? 'bg-ink' : 'bg-paper')}>
        <span className={cx('font-serif text-xl italic leading-none', dark ? 'text-paper' : 'text-ink')}>h</span>
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-lime ring-2 ring-ink" />
      </span>
      <span className="text-[17px] font-semibold tracking-tight">
        HRMS <span className="font-serif text-[19px] font-normal italic">Lite</span>
      </span>
    </NavLink>
  )
}

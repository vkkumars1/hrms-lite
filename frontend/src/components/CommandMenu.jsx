import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Avatar } from './ui'
import { EASE } from './fx'
import { api } from '../lib/api'
import { useScroll } from '../lib/scroll'
import { cx } from '../lib/utils'

const PAGES = [
  { label: 'Overview', hint: 'Dashboard', to: '/' },
  { label: 'People', hint: 'All employees', to: '/employees' },
  { label: 'Add a new person', hint: 'Action', to: '/employees?new=1' },
  { label: 'Take roll call', hint: 'Action', to: '/attendance' },
  { label: 'Attendance records', hint: 'History', to: '/attendance?tab=records' },
]

// Quick search (Ctrl/Cmd + K). Type to find a page or a person,
// move with the arrow keys and press Enter to jump there.
export default function CommandMenu({ open, onClose }) {
  const navigate = useNavigate()
  const { lock } = useScroll()
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState([])
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  // Load people fresh every time the menu opens
  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    const unlock = lock()
    api.employees.list().then(setPeople).catch(() => setPeople([]))
    setTimeout(() => inputRef.current?.focus(), 50)
    return unlock
  }, [open, lock])

  // Filter pages and people by the typed text
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pages = PAGES.filter((p) => p.label.toLowerCase().includes(q))
    const found = people
      .filter((p) => !q || [p.full_name, p.employee_id, p.department, p.email].some((v) => v.toLowerCase().includes(q)))
      .slice(0, 6)
      .map((p) => ({ label: p.full_name, hint: `${p.employee_id} / ${p.department}`, to: `/employees/${p.id}`, person: true }))
    return [...pages, ...found]
  }, [query, people])

  useEffect(() => setActive(0), [query])

  const go = (item) => {
    if (!item) return
    onClose()
    navigate(item.to)
  }

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      go(results[active])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Quick search">
          <motion.div className="absolute inset-0 bg-ink/45 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-card shadow-2xl"
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <div className="flex items-center gap-3 border-b border-line px-5">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-mute"><circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" /></svg>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKey}
                placeholder="Search people or jump to a page"
                className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-mute"
                aria-label="Search"
              />
              <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 font-mono text-[10px] text-mute sm:block">ESC</kbd>
            </div>

            <ul className="max-h-[50vh] overflow-y-auto p-2" data-lenis-prevent>
              {results.length === 0 && <li className="px-4 py-8 text-center text-sm text-mute">Nothing matches "{query}"</li>}
              {results.map((r, i) => (
                <li key={r.to + r.label}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={cx('relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left', i === active && 'text-ink')}
                  >
                    {i === active && <motion.span layoutId="cmd-active" className="absolute inset-0 -z-0 rounded-2xl bg-paper" transition={{ duration: 0.18 }} />}
                    <span className="relative flex w-full items-center gap-3">
                      {r.person ? (
                        <Avatar name={r.label} size={30} />
                      ) : (
                        <span className="grid h-[30px] w-[30px] place-items-center rounded-full border border-line font-mono text-[11px] text-mute">/</span>
                      )}
                      <span className="flex-1 truncate text-[14px] font-medium">{r.label}</span>
                      <span className="truncate font-mono text-[11px] text-mute">{r.hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

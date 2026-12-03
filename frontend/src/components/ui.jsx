import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from './fx'
import { useMedia, useScroll } from '../lib/scroll'
import { cx, initials, toneFor } from '../lib/utils'

// Button with three looks. "ink" is the main action, "ghost" is quiet,
// "danger" is for deletes. Press feedback comes from whileTap.
export function Button({ variant = 'ink', size = 'md', className, loading, children, ...props }) {
  const looks = {
    ink: 'bg-ink text-paper hover:bg-ink-soft',
    lime: 'bg-lime text-ink hover:brightness-95',
    ghost: 'border border-line bg-card text-ink hover:border-ink/40',
    danger: 'bg-coral text-white hover:brightness-95',
  }
  const sizes = { sm: 'h-9 px-3.5 text-[13px]', md: 'h-11 px-5 text-[14px]', icon: 'h-10 w-10' }
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      className={cx(
        'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        looks[variant],
        sizes[size],
        className,
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </motion.button>
  )
}

// Round avatar with the person's initials on a stable pastel tone
export function Avatar({ name, size = 40, className }) {
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-mono font-medium text-ink', className)}
      style={{ width: size, height: size, background: toneFor(name), fontSize: size * 0.34 }}
      aria-hidden
    >
      {initials(name)}
    </span>
  )
}

// Present / absent pill
export function StatusPill({ status }) {
  const present = status === 'present'
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider',
        present ? 'bg-moss/10 text-moss' : 'bg-coral/10 text-coral',
      )}
    >
      <span className={cx('h-1.5 w-1.5 rounded-full', present ? 'bg-moss' : 'bg-coral')} />
      {status}
    </span>
  )
}

// Grey placeholder block shown while data loads
export function Skeleton({ className }) {
  return <div className={cx('shimmer rounded-xl', className)} />
}

// Label + input + error message, used by every form
export function Field({ label, error, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        {hint && <span className="font-mono text-[11px] text-mute">{hint}</span>}
      </span>
      {children}
      <AnimatePresence>
        {error && (
          <motion.span
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="block overflow-hidden pt-1.5 text-[12px] text-coral"
          >
            {error}
          </motion.span>
        )}
      </AnimatePresence>
    </label>
  )
}

// Friendly empty state with an optional action
export function Empty({ title, text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 grid h-16 w-16 place-items-center rounded-full border border-dashed border-ink/25">
        <span className="font-serif text-3xl italic text-mute">0</span>
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-mute">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

// Error box with a retry button
export function ErrorState({ error, onRetry }) {
  return (
    <div className="panel flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="eyebrow text-coral">Something went wrong</p>
        <p className="mt-1 text-[15px]">{error?.message}</p>
      </div>
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={() => onRetry()}>
          Try again
        </Button>
      )}
    </div>
  )
}

// Sheet: slides in from the right on desktop and up from the bottom on phones.
// Closes on Escape or backdrop click, and pauses smooth scroll while open.
export function Sheet({ open, onClose, title, eyebrow, children }) {
  const { lock } = useScroll()
  const desktop = useMedia('(min-width: 640px)')
  const hidden = desktop ? { x: '105%', y: 0 } : { x: 0, y: '100%' }

  useEffect(() => {
    if (!open) return
    const unlock = lock()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      unlock()
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, lock])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-card shadow-2xl sm:m-3 sm:max-h-none sm:max-w-[460px] sm:rounded-3xl"
            initial={hidden}
            animate={{ x: 0, y: 0 }}
            exit={hidden}
            transition={{ duration: 0.55, ease: EASE }}
          >
            <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-line sm:hidden" />
            <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-5 sm:pt-7">
              <div>
                {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                <h2 className="mt-1 font-serif text-[34px] leading-none">{title}</h2>
              </div>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-line transition hover:rotate-90 hover:border-ink" aria-label="Close">
                <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.6" /></svg>
              </button>
            </div>
            <div className="overflow-y-auto px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]" data-lenis-prevent>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

// Confirm dialog for destructive actions like delete
export function Confirm({ open, title, text, confirmLabel = 'Delete', onConfirm, onClose, busy }) {
  const { lock } = useScroll()

  useEffect(() => {
    if (!open) return
    const unlock = lock()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      unlock()
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, lock])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="relative w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <p className="eyebrow text-coral">Careful</p>
            <h3 className="mt-1 font-serif text-3xl leading-tight">{title}</h3>
            <p className="mt-2 text-sm text-mute">{text}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" loading={busy} onClick={onConfirm} autoFocus>
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

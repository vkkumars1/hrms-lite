import { useEffect, useRef } from 'react'
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'

// My own small motion kit. Each effect is a few lines on top of
// framer-motion, so there is no heavy UI library in the bundle.

const EASE = [0.22, 1, 0.36, 1]

// SplitText: every word rises out of a mask, one after another.
// Used for page titles so each page "writes itself" when it opens.
export function SplitText({ text, className, delay = 0, stagger = 0.06, as: Tag = 'span' }) {
  const words = String(text).split(' ')
  return (
    <Tag className={className} aria-label={text}>
      {words.map((word, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-bottom">
          <motion.span
            className="inline-block will-change-transform"
            initial={{ y: '110%', rotate: 4 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: delay + i * stagger }}
          >
            {word}
            {i < words.length - 1 && ' '}
          </motion.span>
        </span>
      ))}
    </Tag>
  )
}

// CountUp: animates a number from 0 (or its last value) to the new value
// once it scrolls into view. Writes straight to the DOM, so no re-renders.
export function CountUp({ value = 0, duration = 1.4, suffix = '', className }) {
  const ref = useRef(null)
  const from = useRef(0)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!inView || !ref.current) return
    if (reduce) {
      ref.current.textContent = value + suffix
      return
    }
    const controls = animate(from.current, value, {
      duration,
      ease: EASE,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = Math.round(v) + suffix
      },
    })
    from.current = value
    return () => controls.stop()
  }, [inView, value, duration, suffix, reduce])

  return (
    <span ref={ref} className={className}>
      0{suffix}
    </span>
  )
}

// Spotlight: a card that lights up under the mouse.
// We only update two CSS variables, the glow itself is pure CSS (see index.css).
export function Spotlight({ as: Tag = 'div', className = '', color, children, ...rest }) {
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`)
  }
  return (
    <Tag onMouseMove={onMove} className={`spotlight ${className}`} style={color ? { '--spot': color } : undefined} {...rest}>
      {children}
    </Tag>
  )
}

// Magnetic: the child leans toward the cursor and springs back on leave.
// Only on devices with a real mouse, touch screens get a normal button.
export function Magnetic({ children, strength = 0.3, className = '' }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 220, damping: 16, mass: 0.4 })
  const sy = useSpring(y, { stiffness: 220, damping: 16, mass: 0.4 })

  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    x.set((e.clientX - (r.left + r.width / 2)) * strength)
    y.set((e.clientY - (r.top + r.height / 2)) * strength)
  }
  const reset = () => {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div className={`inline-flex ${className}`} style={{ x: sx, y: sy }} onPointerMove={onMove} onPointerLeave={reset}>
      {children}
    </motion.div>
  )
}

// Reveal: fades and lifts a block the first time it enters the screen.
export function Reveal({ children, delay = 0, y = 24, className, as = 'div' }) {
  const M = motion[as]
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </M>
  )
}

// Stagger helpers for lists: parent orchestrates, each child rises in turn.
export const listParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.1 } },
}
export const listChild = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
}

export { EASE }

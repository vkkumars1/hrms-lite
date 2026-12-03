import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { EASE } from './fx'

// Opening screen: a big counter runs to 100, then the dark panel lifts
// away like a curtain. Shown once per browser tab so it never gets annoying.
export default function Intro() {
  const [show, setShow] = useState(() => !sessionStorage.getItem('intro-seen'))
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!show) return
    sessionStorage.setItem('intro-seen', '1')
    const start = performance.now()
    let frame
    // Ease out so the number slows down near 100
    const tick = (now) => {
      const t = Math.min((now - start) / 1300, 1)
      setCount(Math.round((1 - Math.pow(1 - t, 3)) * 100))
      if (t < 1) frame = requestAnimationFrame(tick)
      else setTimeout(() => setShow(false), 250)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [show])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-ink p-6 text-paper sm:p-10"
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          initial={{ clipPath: 'inset(0 0 0% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-paper/50">
            <span>HRMS Lite</span>
            <span>People / Attendance</span>
          </div>

          <div className="overflow-hidden">
            <motion.h1
              className="font-serif text-[18vw] leading-[0.85] sm:text-[12vw]"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              transition={{ duration: 1, ease: EASE }}
            >
              Hello <span className="italic text-lime">team</span>
            </motion.h1>
          </div>

          <div className="flex items-end justify-between">
            <div className="h-px w-1/2 overflow-hidden bg-paper/15">
              <div className="h-full bg-lime" style={{ width: `${count}%` }} />
            </div>
            <span className="font-mono text-5xl tabular-nums sm:text-7xl">{String(count).padStart(3, '0')}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

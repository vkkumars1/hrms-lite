import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'

// Smooth scrolling for the whole app, powered by Lenis.
// Pages can call scrollTop() after a route change, and modals call lock()
// so the page behind them does not move.

const ScrollContext = createContext({ lock: () => () => {}, scrollTop: () => {} })

export function ScrollProvider({ children }) {
  const lenisRef = useRef(null)
  const locks = useRef(0)

  useEffect(() => {
    // Skip smooth scroll for people who asked their OS for less motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4) })
    lenisRef.current = lenis

    let frame
    const loop = (time) => {
      lenis.raf(time)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  // Counts open modals so two stacked modals do not unlock each other.
  const lock = useCallback(() => {
    locks.current += 1
    lenisRef.current?.stop()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      locks.current -= 1
      if (locks.current === 0) {
        lenisRef.current?.start()
        document.documentElement.style.overflow = ''
      }
    }
  }, [])

  const scrollTop = useCallback(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true })
    else window.scrollTo(0, 0)
  }, [])

  return <ScrollContext.Provider value={{ lock, scrollTop }}>{children}</ScrollContext.Provider>
}

export const useScroll = () => useContext(ScrollContext)

// True while a CSS media query matches, updates on resize.
export function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

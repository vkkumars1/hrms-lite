import { motion } from 'framer-motion'
import { SplitText, EASE } from './fx'

// Big editorial page title used at the top of every page.
// "index" is the small numbered label, "title" animates word by word
// and the words listed in "italic" are set in the serif italic face.
export default function PageHeader({ index, eyebrow, title, italic = [], aside, children }) {
  return (
    <header className="mb-10 flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <motion.p className="eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
          <span className="text-ink">{index}</span> / {eyebrow}
        </motion.p>
        <h1 className="mt-3 text-[44px] font-semibold leading-[0.95] tracking-[-0.035em] sm:text-[64px] lg:text-[76px]">
          {title.split(' ').map((w, i) => (
            <SplitText key={i} text={w + ' '} delay={0.05 + i * 0.07} className={italic.includes(w) ? 'font-serif font-normal italic tracking-normal' : ''} />
          ))}
        </h1>
        {children && (
          <motion.div className="mt-4 max-w-xl text-[15px] text-mute" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.7, ease: EASE }}>
            {children}
          </motion.div>
        )}
      </div>
      {aside && (
        <motion.div className="shrink-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.7, ease: EASE }}>
          {aside}
        </motion.div>
      )}
    </header>
  )
}

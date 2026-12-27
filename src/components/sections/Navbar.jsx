import { useState, useEffect, useRef, useCallback } from 'react'
import { Menu, X, ArrowRight, ExternalLink, Globe } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const links = [
  { label: 'Blog',       href: 'https://blog.sibansal.dev', external: true },
  { label: 'Projects',   href: '#projects' },
  { label: 'Experience', href: '#experience' },
  { label: 'Playground', href: 'https://playground.sibansal.dev', external: true },
  { label: 'Skills',     href: '#skills' },
  { label: 'About',      href: '#about' },
]

export default function Navbar({ onViewWorld }) {
  const [isOpen, setIsOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const timerRef = useRef(null)

  // Reset the 5-second timer on click or interaction
  const resetTimer = useCallback(() => {
    setIsVisible(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      if (!isOpen) {
        setIsVisible(false)
      }
    }, 5000)
  }, [isOpen])

  // Manage timer on mount and when mobile menu opens/closes
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true)
      if (timerRef.current) clearTimeout(timerRef.current)
    } else {
      resetTimer()
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [isOpen, resetTimer])

  // Reveal when hovering/touching top of screen or scrolling up
  useEffect(() => {
    let lastScrollY = window.scrollY

    const handleMouseMove = (e) => {
      if (e.clientY <= 70) {
        resetTimer()
      }
    }

    const handleTouchStart = (e) => {
      if (e.touches && e.touches[0] && e.touches[0].clientY <= 70) {
        resetTimer()
      }
    }

    const handleScroll = () => {
      const currentScrollY = window.scrollY
      if (currentScrollY < lastScrollY || currentScrollY <= 50) {
        resetTimer()
      }
      lastScrollY = currentScrollY
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [resetTimer])

  return (
    <>
      {/* Invisible trigger area at top of viewport */}
      <div
        className="fixed top-0 left-0 right-0 h-4 z-40 pointer-events-auto"
        onMouseEnter={resetTimer}
        onTouchStart={resetTimer}
      />

      <header
        onClick={resetTimer}
        className={`fixed top-0 left-0 right-0 z-50 pt-3 md:pt-4 px-4 sm:px-6 pointer-events-none transition-all duration-300 ease-in-out ${
          isVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
        }`}
      >
        <div className="max-w-5xl mx-auto rounded-2xl border border-slate-800/80 bg-bg/90 backdrop-blur-xl shadow-2xl px-4 sm:px-6 py-2.5 md:py-3 pointer-events-auto relative">
        <nav className="flex justify-between items-center gap-4">
          {/* Brand Logo */}
          <a
            href="#home"
            onClick={() => setIsOpen(false)}
            className="text-base sm:text-lg font-bold text-white flex items-center gap-2.5 group"
          >
            <div className="w-8 h-8 bg-primary rounded-lg flex items-end justify-center overflow-hidden shadow-sm group-hover:bg-accent-500 transition-colors">
              <img src="/favicon.svg" alt="" width={32} height={32} className="w-full h-full" />
            </div>
            <span className="tracking-tight whitespace-nowrap">Simran Bansal</span>
          </a>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex gap-6 text-sm font-medium text-slate-400">
            {links.map(l => (
              <a
                key={l.label}
                href={l.href}
                {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                className="hover:text-primary transition-colors"
              >
                {l.label}
              </a>
            ))}
          </div>

          {/* Desktop CTA */}
          <div className="hidden lg:flex items-center gap-2">
          <button
            type="button"
            onClick={onViewWorld}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/50 text-accent-300 text-sm font-medium whitespace-nowrap hover:bg-primary/15 hover:text-white transition-colors"
          >
            <Globe className="w-4 h-4" /> View World
          </button>
          <a
            href="#contact"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium whitespace-nowrap hover:bg-accent-500 transition-colors shadow-[0_0_16px_rgba(83,142,151,0.3)]"
          >
            Get in Touch
          </a>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={isOpen}
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </nav>

        {/* Mobile Animated Dropdown */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="lg:hidden absolute top-full left-0 right-0 mt-2 p-3 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-800 shadow-2xl flex flex-col gap-1 z-50"
            >
              {links.map(l => (
                <a
                  key={l.label}
                  href={l.href}
                  onClick={() => setIsOpen(false)}
                  {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors flex items-center justify-between"
                >
                  <span>{l.label}</span>
                  {l.external ? (
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-600" />
                  )}
                </a>
              ))}

              <div className="pt-2 mt-1 border-t border-slate-800/80 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => { setIsOpen(false); onViewWorld() }}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-primary/50 text-accent-300 text-sm font-semibold"
                >
                  <Globe className="w-4 h-4" /> View World
                </button>
                <a
                  href="#contact"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-accent-500 shadow-[0_0_16px_rgba(83,142,151,0.3)] transition-all"
                >
                  Get in Touch
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  </>
)
}
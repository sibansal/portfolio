import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Trophy, Lock, X, RotateCcw, Minimize2, Sparkles } from 'lucide-react'
import Doodle from './Doodle'
import { connect, track } from './track'
import { handleEvent, onNotify, useGame, setPref, resetProgress } from './store'
import { ACHIEVEMENTS, SECTIONS, levelFor } from './achievements'

const PIXEL_COLORS = ['#FFB648', '#A9EBD8', '#FF7352', '#F6F1E7', '#54AFA3', '#3F3C52']
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

const isCoarse = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

const sectionLines = (coarse) => ({
  home: coarse ? 'Tap the role pill up top to open my terminal.' : 'Psst, press ` anywhere to open my terminal.',
  exploration: 'Areas I keep poking at. A bit like you poking me.',
  projects: "My builds! 'Load More Work' shows the full list.",
  experience: 'The career log: Neutrinos, Nokia, freelance.',
  skills: 'My toolbox. Yes, Claude Code made the cut.',
  about: 'The human behind the doodle.',
  contact: 'Say hi! Reaching out unlocks a big achievement.',
})

const pokeLines = (coarse) => [
  'Hey, that tickles!',
  'I run on coffee and conventional commits.',
  coarse ? 'Tap me really fast for a secret.' : 'Try ↑ ↑ ↓ ↓ ← → ← → B A.',
  'Every section you explore is worth XP.',
  'I write code, not CSS... okay, also CSS.',
  'Open my terminal and type `achievements`.',
  'Ship it? Only after the PoC works.',
]

function makeBurst(count = 14) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const dist = 38 + Math.random() * 34
    return {
      dx: `${Math.cos(angle) * dist}px`,
      dy: `${Math.sin(angle) * dist - 18}px`,
      r: `${Math.round(Math.random() * 270)}deg`,
      color: PIXEL_COLORS[i % PIXEL_COLORS.length],
      size: 4 + Math.round(Math.random() * 4),
    }
  })
}

export default function GameLayer() {
  const game = useGame()
  const lvl = levelFor(game.xp)
  const [mood, setMood] = useState('idle')
  const [bubble, setBubble] = useState(null)
  const [toastQueue, setToastQueue] = useState([])
  const [floats, setFloats] = useState([])
  const [bursts, setBursts] = useState([])
  const [panelOpen, setPanelOpen] = useState(false)
  const coarse = useRef(isCoarse()).current
  const moodTimer = useRef(0)
  const bubbleTimer = useRef(0)
  const taps = useRef([])
  const panelRef = useRef(null)
  const shellRef = useRef(null)

  const say = useCallback((text, ms = 4200) => {
    clearTimeout(bubbleTimer.current)
    setBubble({ text, id: Date.now() })
    bubbleTimer.current = setTimeout(() => setBubble(null), ms)
  }, [])

  const react = useCallback((m, ms = 1400) => {
    clearTimeout(moodTimer.current)
    setMood(m)
    moodTimer.current = setTimeout(() => setMood('idle'), ms)
  }, [])

  const burst = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = Date.now() + Math.random()
    setBursts((b) => [...b, { id, pieces: makeBurst() }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1000)
  }, [])

  // Route tracked events into the store
  useEffect(() => connect(handleEvent), [])

  // Turn store notifications into UI feedback
  useEffect(() => {
    const lines = sectionLines(coarse)
    return onNotify((n) => {
      if (n.kind === 'xp') {
        const id = Date.now() + Math.random()
        setFloats((f) => [...f, { id, text: `+${n.amount} XP` }])
        setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1300)
        if (lines[n.section]) say(lines[n.section])
      } else if (n.kind === 'achievement' || n.kind === 'level') {
        setToastQueue((q) => [...q, { ...n, id: Date.now() + Math.random() }])
        react('happy', 1800)
        burst()
      } else if (n.kind === 'party') {
        say(n.on ? 'Party mode: ON. Shades on.' : 'Party mode: off. Back to work.')
        burst()
      }
    })
  }, [coarse, say, react, burst])

  // Advance the toast queue
  useEffect(() => {
    if (!toastQueue.length) return
    const t = setTimeout(() => setToastQueue((q) => q.slice(1)), 3200)
    return () => clearTimeout(t)
  }, [toastQueue])

  // Visit + greeting
  useEffect(() => {
    const firstTime = Object.keys(game.unlocked).length === 0
    track('visit')
    let greeted = false
    try {
      greeted = sessionStorage.getItem('sb-doodle-greeted') === '1'
      sessionStorage.setItem('sb-doodle-greeted', '1')
    } catch {}
    if (greeted) return
    const t = setTimeout(() => {
      say(firstTime ? "Hi! I'm Doodle-Simran. Poke me, explore, and earn XP." : `Welcome back, ${levelFor(game.xp).name}!`, 5200)
      react('wink', 1600)
    }, 1800)
    return () => clearTimeout(t)
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Section discovery: a section counts once it crosses the middle of the screen
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && track('section', { id: e.target.id })),
      { rootMargin: '-45% 0px -45% 0px' },
    )
    SECTIONS.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  // Outbound links (delegated, so sections need no changes)
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest?.('a[href]')
      if (!a) return
      const href = a.getAttribute('href') || ''
      if (href.includes('blog.sibansal.dev')) track('blog')
      else if (href.startsWith('mailto:') || href.includes('topmate.io')) track('reach_out')
      else if (/github\.com|linkedin\.com|t\.me\//.test(href)) track('social')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  // Konami code (keyboard / TV remotes with a keyboard)
  useEffect(() => {
    let i = 0
    const onKey = (e) => {
      const tag = e.target.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea') return
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      i = key === KONAMI[i] ? i + 1 : key === KONAMI[0] ? 1 : 0
      if (i === KONAMI.length) {
        i = 0
        track('cheat')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close panel on Escape / outside click
  useEffect(() => {
    if (!panelOpen) return
    const onKey = (e) => e.key === 'Escape' && setPanelOpen(false)
    const onDown = (e) => {
      if (!shellRef.current?.contains(e.target)) setPanelOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [panelOpen])

  const poke = () => {
    track('poke')
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 2000), now]
    if (taps.current.length >= 5) {
      taps.current = []
      track('cheat')
      return
    }
    const lines = pokeLines(coarse)
    react(Math.random() < 0.5 ? 'surprised' : 'happy', 900)
    say(lines[Math.floor(Math.random() * lines.length)], 3200)
  }

  const toast = toastQueue[0]
  const ringR = 46
  const ringC = 2 * Math.PI * ringR

  if (game.minimized) {
    return (
      <button
        type="button"
        onClick={() => setPref({ minimized: false })}
        className="fixed z-40 right-3 bottom-3 sm:right-5 sm:bottom-5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#080e1a]/90 backdrop-blur border border-accent-500/40 text-[11px] font-mono text-accent-300 hover:text-white hover:border-accent-400 transition-colors shadow-lg"
        aria-label={`Show doodle. Level ${lvl.level}, ${game.xp} XP`}
      >
        <Trophy className="w-3.5 h-3.5" />
        Lv{lvl.level} · {game.xp} XP
      </button>
    )
  }

  return (
    <div ref={shellRef} className="fixed z-40 right-3 bottom-3 sm:right-5 sm:bottom-5 flex flex-col items-end gap-2 pointer-events-none">
      {/* Notifications: achievement toasts take priority over chatter */}
      <div aria-live="polite" className="flex flex-col items-end gap-2">
        <AnimatePresence mode="wait">
          {toast ? (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-3 max-w-[260px] px-3.5 py-2.5 rounded-xl bg-[#080e1a]/95 backdrop-blur border border-accent-500/40 shadow-[0_12px_40px_-8px_rgba(83,142,151,0.45)]"
            >
              <div className="w-9 h-9 shrink-0 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center text-accent-300">
                {toast.kind === 'level' ? <Sparkles className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-[0.18em] font-mono text-accent-400">
                  {toast.kind === 'level' ? 'Level up' : 'Achievement unlocked'}
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {toast.kind === 'level' ? `Lv${toast.level.level} · ${toast.level.name}` : toast.achievement.name}
                </div>
                {toast.kind === 'achievement' && (
                  <div className="text-[11px] text-slate-400 font-mono">+{toast.achievement.xp} XP · {toast.achievement.desc}</div>
                )}
              </div>
            </motion.div>
          ) : bubble ? (
            <motion.div
              key={bubble.id}
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="relative max-w-[230px] px-3 py-2 rounded-xl rounded-br-sm bg-[#080e1a]/95 backdrop-blur border border-slate-700/80 text-xs text-slate-200 leading-relaxed shadow-xl"
            >
              {bubble.text}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Achievements panel */}
      <AnimatePresence>
        {panelOpen && (
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-label="Achievements"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto w-[min(20rem,calc(100vw-1.5rem))] max-h-[min(30rem,70vh)] flex flex-col rounded-2xl bg-[#080e1a]/95 backdrop-blur-xl border border-accent-500/30 shadow-[0_25px_60px_-12px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            <div className="px-4 pt-4 pb-3 border-b border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.18em] font-mono text-accent-400">Level {lvl.level}</div>
                  <div className="text-base font-bold text-white">{lvl.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label="Close achievements"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <motion.div className="h-full bg-primary" initial={false} animate={{ width: `${Math.round(lvl.progress * 100)}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-500">
                <span>{game.xp} XP</span>
                <span>
                  {game.sections.length}/{SECTIONS.length} sections · {Object.keys(game.unlocked).length}/{ACHIEVEMENTS.length} unlocked
                </span>
              </div>
            </div>
            <ul className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
              {ACHIEVEMENTS.map((a) => {
                const got = Boolean(game.unlocked[a.id])
                const hidden = a.secret && !got
                return (
                  <li key={a.id} className={`flex items-center gap-3 px-2 py-2 rounded-lg ${got ? 'bg-primary/10' : ''}`}>
                    <div
                      className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center border ${
                        got ? 'bg-primary/20 border-primary/40 text-accent-300' : 'bg-slate-900 border-slate-800 text-slate-600'
                      }`}
                    >
                      {got ? <Trophy className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-medium truncate ${got ? 'text-white' : 'text-slate-400'}`}>{hidden ? '???' : a.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{hidden ? 'Secret achievement' : a.desc}</div>
                    </div>
                    <span className={`text-[11px] font-mono ${got ? 'text-accent-300' : 'text-slate-600'}`}>+{a.xp}</span>
                  </li>
                )
              })}
            </ul>
            <div className="px-3 py-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset all XP and achievements?')) resetProgress()
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelOpen(false)
                  setPref({ minimized: true })
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <Minimize2 className="w-3.5 h-3.5" /> Hide doodle
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Doodle with XP ring */}
      <div className="relative pointer-events-auto w-16 h-16 sm:w-[76px] sm:h-[76px]">
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={ringR} fill="none" stroke="rgba(83,142,151,0.18)" strokeWidth="4" />
          <circle
            cx="50"
            cy="50"
            r={ringR}
            fill="none"
            stroke="#79AAB2"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={ringC}
            strokeDashoffset={ringC * (1 - lvl.progress)}
            style={{ transition: 'stroke-dashoffset .6s ease-out' }}
          />
        </svg>

        <motion.button
          type="button"
          onClick={poke}
          whileHover={{ scale: 1.06, rotate: -3 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 400, damping: 15 }}
          aria-label="Poke the doodle"
          className="absolute inset-[5px] rounded-full overflow-hidden border border-accent-500/40 shadow-[0_8px_30px_-6px_rgba(83,142,151,0.6)] bg-[radial-gradient(circle_at_50%_38%,#54AFA3_0%,#2B8580_55%,#17595A_100%)]"
        >
          <Doodle mood={mood} party={game.party} />
        </motion.button>

        {/* level chip → achievements */}
        <button
          type="button"
          onClick={() => setPanelOpen((o) => !o)}
          aria-label={`Achievements. Level ${lvl.level}, ${game.xp} XP`}
          aria-expanded={panelOpen}
          className="absolute -left-2 -bottom-1 min-h-[24px] px-2 rounded-full bg-[#060b11] border border-accent-500/50 text-[10px] font-mono font-semibold text-accent-300 hover:text-white hover:border-accent-400 transition-colors shadow"
        >
          Lv{lvl.level}
        </button>

        {/* +XP floaters and pixel bursts */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {floats.map((f) => (
            <span key={f.id} className="xp-float absolute left-1/2 -top-2 -translate-x-1/2 text-[11px] font-mono font-bold text-accent-300 whitespace-nowrap">
              {f.text}
            </span>
          ))}
          {bursts.map((b) =>
            b.pieces.map((p, i) => (
              <span
                key={`${b.id}-${i}`}
                className="pixel-burst absolute left-1/2 top-1/2"
                style={{ '--dx': p.dx, '--dy': p.dy, '--r': p.r, width: p.size, height: p.size, background: p.color }}
              />
            )),
          )}
        </div>
      </div>
    </div>
  )
}

// Full-screen overlay: the 3D canvas plus its HUD, journal map and story panels.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ExternalLink, Map as MapIcon, X, ArrowUp, HelpCircle, Car, Volume2, VolumeX } from 'lucide-react'
import { createWorld } from './engine'
import { isMuted } from './audio'
import { ISLAND_RADIUS, stops, zones } from './content'
import { RING_RADIUS } from './layout'
import { track } from '@/game/track'

const KEY = 'sb-world-v1'
const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return { found: saved.found.filter((id) => stops.some((s) => s.id === id)), intro: !!saved.intro }
  } catch {
    return { found: [], intro: false }
  }
}

const button = 'inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-bg/85 backdrop-blur px-3 py-2 text-xs font-medium text-slate-200 hover:border-primary hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-primary/60'

export default function WorldMode({ onExit }) {
  const hostRef = useRef(null)
  const worldRef = useRef(null)
  const [saved, setSaved] = useState(load)
  const [nearby, setNearby] = useState(null)
  const [zoneId, setZoneId] = useState('home')
  const [car, setCar] = useState('')
  const [muted, setMuted] = useState(isMuted)
  const [openId, setOpenId] = useState(null)
  const [overlay, setOverlay] = useState(() => (load().intro ? null : 'intro'))
  const [failed, setFailed] = useState(false)
  const touch = useMemo(() => window.matchMedia('(pointer: coarse)').matches, [])

  const open = useCallback((id) => {
    setOpenId(id)
    worldRef.current?.chime()
    setSaved((s) => (s.found.includes(id) ? s : { ...s, found: [...s.found, id] }))
    const stop = stops.find((x) => x.id === id)
    const section = zones.find((z) => z.id === stop.zone).section
    if (section) track('section', { id: section })
    if (id === 'blog') track('blog')
  }, [])

  useEffect(() => {
    try {
      worldRef.current = createWorld(hostRef.current, {
        onNearby: setNearby,
        onZone: setZoneId,
        onInteract: open,
        onCar: setCar,
        lowPower: touch,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      })
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      worldRef.current?.dispose()
      worldRef.current = null
    }
  }, [open, touch])

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved))
    } catch {
      // storage disabled: progress just won't persist
    }
    worldRef.current?.markFound(saved.found)
  }, [saved])

  useEffect(() => worldRef.current?.setPaused(Boolean(openId || overlay)), [openId, overlay])
  useEffect(() => worldRef.current?.setMuted(muted), [muted])

  const closeAll = useCallback(() => {
    setOpenId(null)
    setOverlay(null)
    setSaved((s) => (s.intro ? s : { ...s, intro: true }))
    document.activeElement?.blur()
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (openId || overlay) closeAll()
        else onExit()
      } else if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey) {
        setOpenId(null)
        setOverlay((o) => (o === 'map' ? null : 'map'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openId, overlay, closeAll, onExit])

  const stop = stops.find((s) => s.id === openId)
  const near = stops.find((s) => s.id === nearby)
  const zone = zones.find((z) => z.id === zoneId)
  const complete = saved.found.length === stops.length

  return (
    <div role="dialog" aria-modal="true" aria-label="3D world view of the portfolio" className="fixed inset-0 z-[100] bg-bg select-none overflow-hidden">
      <div ref={hostRef} className="absolute inset-0" />

      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-slate-300 text-sm max-w-sm">
            This browser couldn&apos;t start 3D graphics (WebGL). Everything in the world is also on the classic site.
          </p>
          <button type="button" className={button} onClick={onExit}>Back to the site</button>
        </div>
      )}

      {!failed && (
        <>
          <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-bg/90 to-transparent pointer-events-none" />
          <div className="absolute top-0 inset-x-0 p-3 flex items-start justify-between gap-2 pointer-events-none">
            <button type="button" className={`${button} pointer-events-auto`} onClick={onExit}>
              <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Classic view</span>
            </button>
            <div className="text-center pt-1 min-w-0" aria-live="polite">
              <div className="text-sm sm:text-base font-bold text-white drop-shadow truncate">{zone?.name ?? 'Sunset Bay'}</div>
              <div className="text-[11px] font-mono text-accent-200 drop-shadow">
                {saved.found.length}/{stops.length} discovered{complete && ' · all found!'}
              </div>
            </div>
            <div className="flex gap-2 pointer-events-auto">
              <button type="button" className={button} onClick={(e) => { e.currentTarget.blur(); setMuted((m) => !m) }} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={muted}>
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button type="button" className={button} onClick={() => setOverlay('intro')} aria-label="How to play">
                <HelpCircle className="w-4 h-4" />
              </button>
              <button type="button" className={button} onClick={() => { setOpenId(null); setOverlay('map') }}>
                <MapIcon className="w-4 h-4" /> <span className="hidden sm:inline">Map (M)</span>
              </button>
            </div>
          </div>

          {(near || car) && !openId && !overlay && (
            <div className="absolute inset-x-0 bottom-44 sm:bottom-8 flex flex-col sm:flex-row items-center justify-center gap-2 px-3 pointer-events-none">
              {near && (
                <button
                  type="button"
                  onClick={() => open(near.id)}
                  className="pointer-events-auto max-w-full truncate rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(83,142,151,0.6)]"
                >
                  {touch ? 'Discover' : 'Press E to discover'}: {near.title}
                </button>
              )}
              {car && (
                <button type="button" onClick={(e) => { e.currentTarget.blur(); worldRef.current?.toggleCar() }} className={`${button} pointer-events-auto rounded-full px-5 py-3 text-sm`}>
                  <Car className="w-4 h-4" />
                  {car === 'driving' ? 'Get out' : 'Sit in car'}{!touch && ' (F)'}
                </button>
              )}
            </div>
          )}

          {touch && !openId && !overlay && <TouchControls worldRef={worldRef} driving={car === 'driving'} />}
          {!touch && !openId && !overlay && !near && !car && (
            <p className="absolute bottom-3 inset-x-0 text-center text-[11px] font-mono text-slate-300/80 pointer-events-none">
              WASD / arrows move · Shift run · Space jump · F sit in car · drag to look · Esc leave
            </p>
          )}
          {!touch && !openId && !overlay && !near && car === 'driving' && (
            <p className="absolute bottom-3 inset-x-0 text-center text-[11px] font-mono text-slate-300/80 pointer-events-none">
              W / S drive and reverse · A / D steer · Space handbrake · H horn
            </p>
          )}

          {stop && <StoryPanel stop={stop} onClose={closeAll} />}
          {overlay === 'intro' && <Intro touch={touch} onClose={closeAll} />}
          {overlay === 'map' && (
            <WorldMap
              found={saved.found}
              position={worldRef.current?.position()}
              onClose={closeAll}
              onTravel={(id) => { worldRef.current?.travel(id); closeAll() }}
            />
          )}
        </>
      )}
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-2xl border border-slate-700 bg-bg/95 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button type="button" className={button} onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Intro({ touch, onClose }) {
  return (
    <Modal title="Welcome, wanderer" onClose={onClose}>
      <img src="/favicon.svg" alt="" width={64} height={64} className="w-16 h-16 rounded-xl bg-primary mb-3" />
      <p className="text-sm text-slate-300 leading-relaxed mb-3">
        Sunset Bay is Simran&apos;s portfolio. Walk or drive the avenues, head up to a landmark and discover what it holds:
        projects, skills, career and more.
      </p>
      <ul className="text-xs text-slate-400 space-y-1.5 mb-4 list-disc pl-4">
        {(touch
          ? ['Left stick to walk or drive', 'Stand by a car and tap “Sit in car”', 'Drag the screen to look, pinch to zoom', 'Tap “Discover” near a marker']
          : ['WASD or arrows to walk, Shift to run, Space to jump', 'F to sit in a car, Space is the handbrake, H is the horn', 'Drag to look around, scroll to zoom', 'E to discover, M for the map and fast travel']
        ).map((t) => <li key={t}>{t}</li>)}
      </ul>
      <button type="button" autoFocus onClick={onClose} className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white hover:bg-accent-500">
        Start exploring
      </button>
    </Modal>
  )
}

function StoryPanel({ stop, onClose }) {
  return (
    <aside
      aria-label={stop.title}
      className="absolute inset-x-0 bottom-0 max-h-[70%] sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[26rem] overflow-y-auto select-text border-t sm:border-t-0 sm:border-l border-slate-700 bg-bg/95 backdrop-blur-xl p-5 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-accent-400 mb-1">{stop.kicker}</div>
          <h2 className="text-xl font-bold text-white leading-snug">{stop.heading ?? stop.title}</h2>
        </div>
        <button type="button" className={button} onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></button>
      </div>
      <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
        {stop.body?.map((p) => <p key={p}>{p}</p>)}
        {stop.sections?.map((s) => (
          <div key={s.label}>
            <h3 className="text-xs font-semibold text-white uppercase tracking-wider mb-1">{s.label}</h3>
            <p className="text-slate-400">{s.text}</p>
          </div>
        ))}
        {stop.bullets && (
          <ul className="list-disc pl-4 space-y-1.5 marker:text-primary">
            {stop.bullets.map((b) => <li key={b}>{b}</li>)}
          </ul>
        )}
        {stop.tags && (
          <div className="flex flex-wrap gap-2">
            {stop.tags.map((t) => (
              <span key={t} className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-accent-200">{t}</span>
            ))}
          </div>
        )}
        {stop.links?.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {stop.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={button}>
                {l.label} <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}

// North-up map: fast travel plus a checklist of what's left to find.
function WorldMap({ found, position, onTravel, onClose }) {
  const R = ISLAND_RADIUS + 6
  return (
    <Modal title="Map & journal" onClose={onClose}>
      <svg viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} className="w-full max-w-[18rem] mx-auto mb-3" aria-hidden="true">
        <circle r={ISLAND_RADIUS} fill="#3a2350" stroke="#f0c896" strokeWidth="2" />
        {zones.slice(1).map((z) => <line key={z.id} x2={z.x} y2={z.z} stroke="#4a5578" strokeWidth="4" />)}
        <circle r={RING_RADIUS} fill="none" stroke="#4a5578" strokeWidth="4" />
        {zones.map((z) => (
          <circle key={z.id} cx={z.x} cy={z.z} r="5" fill={z.color} className="cursor-pointer" onClick={() => onTravel(z.id)} />
        ))}
        {position && <circle cx={position.x} cy={position.z} r="2.6" fill="#fff" stroke="#000" />}
      </svg>
      <p className="text-[11px] text-slate-500 text-center mb-3">Pick a place to travel there.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {zones.map((z) => {
          const mine = stops.filter((s) => s.zone === z.id)
          const count = mine.filter((s) => found.includes(s.id)).length
          return (
            <button key={z.id} type="button" className={`${button} justify-between`} onClick={() => onTravel(z.id)}>
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: z.color }} />
                {z.name}
              </span>
              <span className="font-mono text-slate-400 flex items-center gap-1">
                {count === mine.length && <Check className="w-3 h-3 text-emerald-400" />}
                {count}/{mine.length}
              </span>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

function TouchControls({ worldRef, driving }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2)
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2)
    const len = Math.max(1, Math.hypot(x, y))
    x /= len
    y /= len
    setKnob({ x, y })
    worldRef.current?.setStick(x, y)
  }
  const end = () => {
    setKnob({ x: 0, y: 0 })
    worldRef.current?.setStick(0, 0)
  }
  useEffect(() => () => {
    worldRef.current?.setStick(0, 0)
    worldRef.current?.setHandbrake(false)
  }, [worldRef])

  return (
    <>
      <div
        className="absolute left-5 bottom-6 w-32 h-32 rounded-full border border-slate-500/60 bg-bg/50 touch-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div
          className="absolute left-1/2 top-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-primary/90 pointer-events-none"
          style={{ transform: `translate(${knob.x * 40}px, ${knob.y * 40}px)` }}
        />
      </div>
      <button
        type="button"
        aria-label={driving ? 'Handbrake' : 'Jump'}
        className="absolute right-6 bottom-10 w-16 h-16 rounded-full border border-slate-500/60 bg-bg/60 text-white flex items-center justify-center touch-none"
        onPointerDown={() => (driving ? worldRef.current?.setHandbrake(true) : worldRef.current?.jump())}
        onPointerUp={() => worldRef.current?.setHandbrake(false)}
        onPointerCancel={() => worldRef.current?.setHandbrake(false)}
      >
        {driving ? <span className="text-xs font-bold">BRAKE</span> : <ArrowUp className="w-6 h-6" />}
      </button>
    </>
  )
}

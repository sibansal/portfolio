import { useEffect, useRef } from 'react'

const INK = '#0b0b12'

// Ink-outlined doodle of the avatar. Pupils follow the pointer via direct DOM
// transforms (no React re-renders); blink, float and draw-on are CSS animations.
export default function Doodle({ mood = 'idle', party = false }) {
  const rootRef = useRef(null)
  const pupilsRef = useRef(null)

  useEffect(() => {
    let raf = 0
    let px = 0
    let py = 0
    const update = () => {
      raf = 0
      const el = rootRef.current
      const pupils = pupilsRef.current
      if (!el || !pupils) return
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height * 0.44
      const dx = px - cx
      const dy = py - cy
      const dist = Math.hypot(dx, dy) || 1
      const pull = Math.min(dist / 220, 1)
      pupils.style.transform = `translate(${((dx / dist) * 3.2 * pull).toFixed(2)}px, ${((dy / dist) * 2.2 * pull).toFixed(2)}px)`
    }
    const onMove = (e) => {
      px = e.clientX
      py = e.clientY
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const surprised = mood === 'surprised'
  const happy = mood === 'happy' || mood === 'wink'
  const ink = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' }

  return (
    <svg ref={rootRef} viewBox="0 0 120 120" className="doodle-draw w-full h-full" aria-hidden="true">
      {/* floating pixels, like the hair breaking up in the portrait */}
      <g className={party ? 'doodle-float doodle-float-fast' : 'doodle-float'}>
        <rect x="82" y="12" width="7" height="7" fill="#FFB648" {...ink} strokeWidth="1.6" />
        <rect x="92" y="22" width="5" height="5" fill="#A9EBD8" {...ink} strokeWidth="1.4" />
        <rect x="88" y="4" width="4" height="4" fill="#FF7352" />
        <rect x="97" y="13" width="4" height="4" fill="#F6F1E7" />
      </g>

      {/* shoulders, shirt, collar */}
      <path className="ink" pathLength="1" d="M8 124 Q14 102 40 96 L60 106 L80 96 Q106 102 112 124 Z" fill="#2A2D38" {...ink} />
      <path className="ink" pathLength="1" d="M46 97 L60 120 L74 97 L60 106 Z" fill="#F6F1E7" {...ink} strokeWidth="1.8" />

      {/* ears + face */}
      <path className="ink" pathLength="1" d="M33 52 Q26 52 28 62 Q30 70 35 68" fill="#C98259" {...ink} />
      <path className="ink" pathLength="1" d="M87 52 Q94 52 92 62 Q90 70 85 68" fill="#A9643F" {...ink} />
      <path className="ink" pathLength="1" d="M34 46 Q36 20 60 20 Q84 20 86 46 L86 70 Q82 96 60 98 Q38 96 34 70 Z" fill="#E9AD82" {...ink} />
      <path d="M60 21 Q84 20 86 46 L86 70 Q82 96 60 98 Z" fill="#CC8860" opacity=".55" />

      {/* beard + mouth */}
      <path
        className="ink"
        pathLength="1"
        d="M35 58 L37 72 Q42 94 60 98 Q78 94 83 72 L85 58 L81 59 Q79 76 71 79 Q66 73 60 73 Q54 73 49 79 Q41 76 39 59 Z"
        fill="#1B1A24"
        {...ink}
      />
      {surprised ? (
        <ellipse cx="60" cy="83" rx="3.2" ry="4" fill="#7E3A30" stroke={INK} strokeWidth="1.6" />
      ) : happy ? (
        <path d="M51 80 Q60 91 69 80 Z" fill="#D9785F" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      ) : (
        <path d="M53 81 Q60 86 67 81" fill="none" stroke="#D9785F" strokeWidth="3" strokeLinecap="round" />
      )}

      {/* hair */}
      <path
        className="ink"
        pathLength="1"
        d="M33 52 Q28 24 46 15 Q60 7 76 12 Q93 18 88 52 L85 41 Q84 30 74 28 Q60 34 46 28 Q38 32 36 42 Z"
        fill="#15151F"
        {...ink}
      />
      <path d="M46 28 Q50 16 70 13 Q58 22 58 31 Q52 31 46 28 Z" fill="#3F3C52" />

      {/* brows */}
      <g style={{ transform: surprised ? 'translateY(-3px)' : 'none', transition: 'transform .2s' }}>
        <path d="M40 42 L55 40" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M65 40 L80 42" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      </g>

      {/* lenses */}
      <rect x="38" y="46" width="20" height="14" rx="4.5" fill={party ? '#15151F' : '#EAF8F3'} />
      <rect x="62" y="46" width="20" height="14" rx="4.5" fill={party ? '#15151F' : '#DDF0EB'} />

      {/* eyes: blink wrapper (CSS) > pointer-tracking group (JS) */}
      {!party && (
        <g className="doodle-blink">
          <g ref={pupilsRef} style={{ transition: 'transform .12s ease-out' }}>
            {mood === 'wink' ? (
              <path d="M44 54 Q48 50 52 54" fill="none" stroke="#2B1A16" strokeWidth="2.4" strokeLinecap="round" />
            ) : (
              <circle cx="48" cy="53" r={surprised ? 3.4 : 2.8} fill="#2B1A16" />
            )}
            <circle cx="72" cy="53" r={surprised ? 3.4 : 2.8} fill="#2B1A16" />
          </g>
        </g>
      )}
      {party && (
        <g stroke="#A9EBD8" strokeWidth="1.6" strokeLinecap="round">
          <path d="M42 50 L47 49" />
          <path d="M66 50 L71 49" />
        </g>
      )}

      {/* frames */}
      <g fill="none" stroke="#7A3216" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <rect className="ink" pathLength="1" x="38" y="46" width="20" height="14" rx="4.5" />
        <rect className="ink" pathLength="1" x="62" y="46" width="20" height="14" rx="4.5" />
        <path d="M58 51 Q60 49 62 51 M38 50 L33 49 M82 50 L87 49" />
      </g>
    </svg>
  )
}

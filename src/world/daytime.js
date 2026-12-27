// Time of day: the visitor's local clock, unless the URL overrides it for testing.
//   ?dark=true  night      ?dark=false  midday      ?hour=18.5  any hour (0-24)
import * as THREE from 'three'

export function currentHour(search = window.location.search, now = new Date()) {
  const params = new URLSearchParams(search)
  const hour = parseFloat(params.get('hour'))
  if (hour >= 0 && hour <= 24) return hour
  if (params.get('dark') === 'true') return 22.5
  if (params.get('dark') === 'false') return 13
  return now.getHours() + now.getMinutes() / 60
}

// sky colours and light levels at key moments; everything in between is blended
const NIGHT = { top: '#02040d', mid: '#0a1230', horizon: '#232a4d', sun: '#aebfff', light: 0.85, hemiSky: '#8496da', ground: '#262640', hemi: 1.15, night: 1, exposure: 1.12, env: 0.7 }
const DAWN = { top: '#2b4a8c', mid: '#8b86bd', horizon: '#ffb08a', sun: '#ffb27a', light: 1.7, hemiSky: '#ffd0c4', ground: '#5a4a58', hemi: 0.9, night: 0.35, exposure: 1, env: 0.8 }
const DAY = { top: '#1f64c8', mid: '#5fa4e8', horizon: '#c4def2', sun: '#fff0d0', light: 2.6, hemiSky: '#bcd8ff', ground: '#7a6a58', hemi: 0.75, night: 0, exposure: 0.78, env: 0.7 }
const SUNSET = { top: '#1c1a55', mid: '#8a3577', horizon: '#ff8246', sun: '#ff9a4d', light: 2.1, hemiSky: '#ffb3c4', ground: '#4a3560', hemi: 0.95, night: 0.45, exposure: 1.02, env: 0.85 }
const KEYS = [[0, NIGHT], [5, NIGHT], [6.5, DAWN], [8.5, DAY], [16.5, DAY], [18.4, SUNSET], [20.2, NIGHT], [24, NIGHT]]

export function lighting(hour) {
  const i = Math.max(0, KEYS.findIndex(([h]) => h >= hour) - 1)
  const [h0, a] = KEYS[i]
  const [h1, b] = KEYS[i + 1]
  const t = THREE.MathUtils.smoothstep(hour, h0, h1)
  const out = {}
  for (const key of Object.keys(a)) {
    out[key] = typeof a[key] === 'string' ? new THREE.Color(a[key]).lerp(new THREE.Color(b[key]), t) : THREE.MathUtils.lerp(a[key], b[key], t)
  }
  // the sun rises north-east and sets north-west over the beach; the moon takes over after dark
  const day = (hour - 5.8) / (19.4 - 5.8)
  out.isDay = day > 0 && day < 1
  if (out.isDay) {
    const azimuth = Math.PI * (0.25 + 0.5 * day)
    const height = 0.05 + Math.sin(Math.PI * day) ** 2 * 0.95
    out.sunDir = new THREE.Vector3(Math.cos(azimuth) * Math.cos(height), Math.sin(height), -Math.sin(azimuth) * Math.cos(height))
  } else {
    out.sunDir = new THREE.Vector3(0.5, 0.75, -0.43).normalize()
  }
  return out
}

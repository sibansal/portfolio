// City geometry shared by the scenery, the physics and the map.
import { zones } from './content'

export const RING_RADIUS = 67
export const ROAD_HALF = 4.2
export const PLAZA = { home: 15, zone: 13.5 }
export const pools = [
  { x: 23, z: 15, r: 6.5 },
  { x: -11.5, z: -26, r: 6 },
  { x: -22, z: 12, r: 5.5 },
]

export function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax
  const dz = bz - az
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(px - ax - dx * t, pz - az - dz * t)
}

// true when a circle of radius `pad` at (x, z) is off every road, plaza and pool
export function isFree(x, z, pad) {
  return (
    zones.every((q) => Math.hypot(x - q.x, z - q.z) > (q.id === 'home' ? PLAZA.home : PLAZA.zone) + pad) &&
    zones.slice(1).every((q) => {
      const len = Math.hypot(q.x, q.z)
      return distToSegment(x, z, 0, 0, (q.x / len) * RING_RADIUS, (q.z / len) * RING_RADIUS) > ROAD_HALF + pad
    }) &&
    pools.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + 1 + pad) &&
    Math.abs(Math.hypot(x, z) - RING_RADIUS) > ROAD_HALF + pad
  )
}

// Push a circle out of round and box obstacles; returns the contact normal if it touched.
export function collide(pos, radius, circles, boxes) {
  let hit = null
  for (const c of circles) {
    const dx = pos.x - c.x
    const dz = pos.z - c.z
    const min = c.r + radius
    const d = Math.hypot(dx, dz)
    if (d < min && d > 0.001) {
      hit = { x: dx / d, z: dz / d }
      pos.x = c.x + hit.x * min
      pos.z = c.z + hit.z * min
    }
  }
  for (const b of boxes) {
    const dx = pos.x - b.x
    const dz = pos.z - b.z
    const ox = b.hw + radius - Math.abs(dx)
    const oz = b.hd + radius - Math.abs(dz)
    if (ox > 0 && oz > 0) {
      if (ox < oz) {
        hit = { x: Math.sign(dx) || 1, z: 0 }
        pos.x += hit.x * ox
      } else {
        hit = { x: 0, z: Math.sign(dz) || 1 }
        pos.z += hit.z * oz
      }
    }
  }
  return hit
}

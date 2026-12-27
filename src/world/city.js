// Sunset Bay, the 80s beach city around the landmarks: streets, buildings, palms and traffic.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ISLAND_RADIUS, zones } from './content'
import { PLAZA, RING_RADIUS, ROAD_HALF, isFree } from './layout'
import { mat, mesh, textTexture } from './builders'
import { DRIVER, PASSENGER, carModel, seat, setCarLights } from './car'
import { look, person } from './people'
import { facade, frond, repeated, shopfront, surfaces, waveNormals } from './textures'
import { projects } from '@/data/projects'

const NEON = ['#2ff3e0', '#ff4fa3', '#b46bff', '#ffb347', '#ff6f61']
const PASTEL = ['#ffb3c7', '#9fe8d8', '#ffd6a5', '#a9d4ff', '#fff0c2', '#d9b8ff']
const TOWER = ['#c9dcef', '#e8d9c8', '#b9d8d2', '#d9c3d6']
const HOTELS = ['HOTEL AZURE', 'CORAL TIDE', 'PALMERA', 'NEON LAGOON', 'LA MAREA', 'OCEAN VOGUE', 'THE PEACH ROOM']
// the outer skyline opens up to the north so the sun sets over a beach
const isShore = (x, z) => z < 0 && Math.abs(x) < -z * 0.75
const UP = new THREE.Vector3(0, 1, 0)

// Curved trunk and arching leaf blades, merged so a whole boulevard is two draw calls.
function palmGeometry() {
  const trunk = mergeGeometries(
    Array.from({ length: 6 }, (_, i) =>
      new THREE.CylinderGeometry(0.15 - i * 0.012, 0.2 - i * 0.012, 1.06, 10).rotateZ(-i * 0.045).translate(i * i * 0.028, 0.5 + i, 0)),
  )
  const crown = mergeGeometries(
    Array.from({ length: 11 }, (_, i) => {
      const blade = new THREE.PlaneGeometry(3.2, 1.15, 10, 2).rotateX(-Math.PI / 2).translate(1.6, 0, 0)
      const p = blade.attributes.position
      const lift = i % 3 === 0 ? 0.75 : i % 3 === 1 ? 0.25 : -0.15
      for (let v = 0; v < p.count; v++) {
        const t = p.getX(v) / 3.2
        p.setY(v, lift * t * 2 - t * t * 1.9 - Math.abs(p.getZ(v)) * 0.35)
      }
      blade.computeVertexNormals()
      return blade.rotateY((i / 11) * Math.PI * 2 + (i % 2) * 0.2).translate(0.8, 6.05, 0)
    }),
  )
  return { trunk, crown }
}

const dummy = new THREE.Object3D()
function instanced(geometry, material, spots, scene, place) {
  const im = new THREE.InstancedMesh(geometry, material, spots.length)
  spots.forEach((s, i) => {
    dummy.position.set(0, 0, 0)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    place(dummy, s, i)
    dummy.updateMatrix()
    im.setMatrixAt(i, dummy.matrix)
  })
  scene.add(im)
  return im
}

export function buildCity(scene, { rand, lowPower }) {
  const boxes = []
  const circles = []

  const tex = surfaces(rand)
  const ground = (map, rx, ry, extra) => new THREE.MeshStandardMaterial({ map: repeated(map, rx, ry), roughness: 0.9, ...extra })

  // ground slab, sea, beach and streets
  mesh(new THREE.CylinderGeometry(ISLAND_RADIUS + 3, ISLAND_RADIUS - 4, 5, 96), mat('#8d8478', { roughness: 0.95 }), 0, -2.52, 0, scene).castShadow = false
  const flat = (geo, material, x, y, z, rotY = 0) => {
    const m = mesh(geo, material, x, y, z, scene)
    m.rotation.set(-Math.PI / 2, 0, rotY)
    m.castShadow = false
    return m
  }
  flat(new THREE.CircleGeometry(ISLAND_RADIUS + 3, 96), ground(tex.paving, 40, 40), 0, 0, 0)
  const surf = new THREE.Mesh(new THREE.TorusGeometry(ISLAND_RADIUS + 3.4, 0.3, 6, 128), new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 1 }))
  surf.rotation.x = Math.PI / 2
  surf.position.y = -1.45
  scene.add(surf)
  const ripples = waveNormals()
  ripples.repeat.set(46, 46)
  const sea = new THREE.Mesh(new THREE.CircleGeometry(320, 64), new THREE.MeshPhysicalMaterial({ color: '#0e4a66', roughness: 0.12, metalness: 0.35, normalMap: ripples, normalScale: new THREE.Vector2(0.5, 0.5) }))
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -1.6
  scene.add(sea)
  flat(new THREE.RingGeometry(RING_RADIUS + ROAD_HALF + 1, ISLAND_RADIUS + 2.6, 64, 1, Math.PI / 2 - 0.65, 1.3), ground(tex.sand, 30, 30), 0, 0.02, 0)
  // parks
  const skills = zones.find((z) => z.id === 'skills')
  flat(new THREE.CircleGeometry(12.5, 48), ground(tex.grass, 8, 8), skills.x, 0.025, skills.z)

  const asphalt = ground(tex.asphalt, 2, 16, { roughness: 0.82, envMapIntensity: 0.5 })
  const kerb = mat('#d8d3ca', { roughness: 0.85 })
  const walk = ground(tex.sidewalk, 1, 26)
  const yellow = mat('#e5b73b', { roughness: 0.7 })
  const white = mat('#e9e9e4', { roughness: 0.7 })
  const dashes = []
  const stripes = []
  zones.slice(1).forEach((z, i) => {
    const angle = Math.atan2(z.x, z.z)
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    flat(new THREE.PlaneGeometry(ROAD_HALF * 2, RING_RADIUS), asphalt, (sin * RING_RADIUS) / 2, 0.04 + i * 0.001, (cos * RING_RADIUS) / 2, angle)
    // pavements and kerbs run between the plaza and the zone, and on to the ring road
    const reach = Math.hypot(z.x, z.z)
    ;[[17, reach - PLAZA.zone], [reach + PLAZA.zone, RING_RADIUS - ROAD_HALF]].forEach(([from, to]) => {
      if (to - from < 2) return
      const mid = (from + to) / 2
      for (const side of [-1, 1]) {
        const at = (off) => [sin * mid + cos * side * off, cos * mid - sin * side * off]
        const [wx, wz] = at(ROAD_HALF + 1.15)
        flat(new THREE.PlaneGeometry(1.9, to - from), walk, wx, 0.09, wz, angle)
        const [kx, kz] = at(ROAD_HALF + 0.1)
        mesh(new THREE.BoxGeometry(0.22, 0.16, to - from), kerb, kx, 0.08, kz, scene).rotation.y = angle
      }
      for (let d = from; d < to - 2; d += 4) dashes.push({ x: sin * d, z: cos * d, a: angle })
    })
    // zebra crossings at each end
    for (const d of [15.5, reach - PLAZA.zone + 1]) {
      for (let off = -3.4; off <= 3.4; off += 0.97) stripes.push({ x: sin * d + cos * off, z: cos * d - sin * off, a: angle })
    }
  })
  flat(new THREE.RingGeometry(RING_RADIUS - ROAD_HALF, RING_RADIUS + ROAD_HALF, 160), ground(tex.asphalt, 32, 32, { roughness: 0.82, envMapIntensity: 0.5 }), 0, 0.055, 0)
  for (const r of [RING_RADIUS - ROAD_HALF, RING_RADIUS + ROAD_HALF]) flat(new THREE.RingGeometry(r - 0.12, r + 0.12, 160), white, 0, 0.065, 0)
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * Math.PI * 2
    dashes.push({ x: Math.sin(a) * RING_RADIUS, z: Math.cos(a) * RING_RADIUS, a: a + Math.PI / 2 })
  }
  const paintMark = (w, d, material, spots) => instanced(new THREE.BoxGeometry(w, 0.02, d), material, spots, scene, (o, s) => {
    o.position.set(s.x, 0.07, s.z)
    o.rotation.y = s.a
  })
  paintMark(0.16, 2, yellow, dashes)
  paintMark(0.5, 2.2, white, stripes)
  zones.forEach((z) => {
    const r = z.id === 'home' ? 12 : 8
    flat(new THREE.CircleGeometry(r, 64), ground(tex.sidewalk, r / 2.5, r / 2.5), z.x, 0.11, z.z)
    mesh(new THREE.TorusGeometry(r, 0.14, 8, 72), kerb, z.x, 0.1, z.z, scene).rotation.x = Math.PI / 2
  })

  // towers: low inside the ring road so the camera can see, tall beyond it
  const lots = []
  const step = lowPower ? 11 : 9
  for (let gx = -ISLAND_RADIUS; gx <= ISLAND_RADIUS; gx += step) {
    for (let gz = -ISLAND_RADIUS; gz <= ISLAND_RADIUS; gz += step) {
      const x = gx + (rand() - 0.5) * 2.5
      const z = gz + (rand() - 0.5) * 2.5
      const w = 4 + rand() * 2.5
      const d = 4 + rand() * 2.5
      const r = Math.hypot(x, z)
      if (r > ISLAND_RADIUS - 4 || !isFree(x, z, Math.hypot(w, d) / 2) || (r > RING_RADIUS && isShore(x, z))) continue
      const outer = r > RING_RADIUS
      const h = outer ? [16, 24, 34, 46][Math.floor(rand() * 4)] : [4, 6, 8, 11][Math.floor(rand() * 4)]
      lots.push({ x, z, w, d, h, style: Math.floor(rand() * 4), neon: NEON[Math.floor(rand() * NEON.length)] })
      boxes.push({ x, z, hw: w / 2, hd: d / 2, h })
    }
  }
  const facades = { deco: facade(rand, 'deco'), flat: facade(rand, 'flat'), glass: facade(rand, 'glass') }
  const styleOf = (l) => (l.h >= 16 ? (l.style % 2 ? 'glass' : 'flat') : l.style === 3 ? 'flat' : 'deco')
  const groups = new Map()
  const color = new THREE.Color()
  lots.forEach((l, i) => {
    const palette = l.h >= 16 ? TOWER : PASTEL
    l.paint = palette[(i + l.style) % palette.length]
    const key = `${l.h}-${styleOf(l)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(l)
  })
  const facadeMaterials = []
  groups.forEach((list) => {
    const { h } = list[0]
    const style = styleOf(list[0])
    const geo = new THREE.BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = geo.attributes.uv
    const normal = geo.attributes.normal
    for (let i = 0; i < uv.count; i++) {
      // roofs sample a single plain texel
      if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, 0.005, 0.005)
      else uv.setXY(i, uv.getX(i), uv.getY(i) * (h / 12))
    }
    const [map, emissiveMap] = facades[style]
    const glassy = style === 'glass'
    const material = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', roughness: glassy ? 0.12 : 0.75, metalness: glassy ? 0.75 : 0.05 })
    facadeMaterials.push(material)
    const im = instanced(geo, material, list, scene, (d, l) => {
      d.position.set(l.x, 0, l.z)
      d.scale.set(l.w, 1, l.d)
    })
    im.castShadow = im.receiveShadow = true
    list.forEach((l, i) => im.setColorAt(i, color.set(l.paint)))
  })
  // shops at street level, with awnings
  const shop = shopfront(rand)
  const shopMaterial = new THREE.MeshStandardMaterial({ map: shop, emissiveMap: shop, emissive: '#ffffff', roughness: 0.4 })
  const low = lots.filter((l) => l.h < 16)
  instanced(new THREE.BoxGeometry(1, 2.4, 1).translate(0, 1.2, 0), shopMaterial, low, scene, (d, l) => {
    d.position.set(l.x, 0, l.z)
    d.scale.set(l.w + 0.14, 1, l.d + 0.14)
  })
  const awnings = instanced(new THREE.BoxGeometry(1, 0.18, 1), mat('#ffffff', { roughness: 0.7 }), low, scene, (d, l) => {
    d.position.set(l.x, 2.55, l.z)
    d.scale.set(l.w + 0.9, 1, l.d + 0.9)
  })
  low.forEach((l, i) => awnings.setColorAt(i, color.set(NEON[i % NEON.length]).lerp(new THREE.Color('#ffffff'), 0.25)))
  // rooftop plant and parapets
  const units = lots.flatMap((l) => [0, 1].map((i) => ({ x: l.x + (i ? 0.28 : -0.22) * l.w, z: l.z + (i ? -0.2 : 0.26) * l.d, y: l.h, s: 0.6 + rand() * 0.6 })))
  instanced(new THREE.BoxGeometry(1, 0.6, 1).translate(0, 0.3, 0), mat('#9a9ca2', { metalness: 0.5, roughness: 0.5 }), units, scene, (d, u) => {
    d.position.set(u.x, u.y, u.z)
    d.scale.setScalar(u.s)
  })

  // stepped deco crowns, and a fin rising up the face that looks to the centre
  const crowns = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('#ffffff', { roughness: 0.6 }), lots, scene, (d, l) => {
    d.position.set(l.x, l.h, l.z)
    d.scale.set(l.w * 0.55, 1.1, l.d * 0.55)
  })
  const fins = instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('#ffffff', { roughness: 0.6 }), lots, scene, (d, l) => {
    const onX = Math.abs(l.x) > Math.abs(l.z)
    d.position.set(l.x - (onX ? (Math.sign(l.x) * l.w) / 2 : 0), 0, l.z - (onX ? 0 : (Math.sign(l.z) * l.d) / 2))
    d.scale.set(onX ? 0.35 : 0.9, l.h + 2.2, onX ? 0.9 : 0.35)
  })
  lots.forEach((l, i) => {
    color.set(l.paint)
    crowns.setColorAt(i, color)
    fins.setColorAt(i, color.set(PASTEL[(i + 2) % PASTEL.length]))
  })
  // a neon outline around each roof edge
  const bar = (w, d, x, z) => new THREE.BoxGeometry(w, 0.16, d).translate(x, 0, z)
  const frame = mergeGeometries([bar(1, 0.05, 0, 0.475), bar(1, 0.05, 0, -0.475), bar(0.05, 0.9, 0.475, 0), bar(0.05, 0.9, -0.475, 0)])
  const trims = instanced(frame, new THREE.MeshBasicMaterial(), lots, scene, (d, l) => {
    d.position.set(l.x, l.h + 0.08, l.z)
    d.scale.set(l.w + 0.12, 1, l.d + 0.12)
  })
  const lightTrims = (night) => {
    lots.forEach((l, i) => trims.setColorAt(i, color.set(l.neon).multiplyScalar(THREE.MathUtils.lerp(0.55, i % 3 ? 0.9 : 1.8, night))))
    trims.instanceColor.needsUpdate = true
  }

  const signBoard = (lines, tone, w, h) => {
    const map = textTexture(lines, { width: 768, height: Math.round((768 * h) / w), bg: '#1b0f33', border: tone })
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) }))
  }
  // mount a sign on the face of a building that looks towards the centre
  const hang = (sign, l, y) => {
    const onX = Math.abs(l.x) > Math.abs(l.z)
    sign.position.set(l.x - (onX ? Math.sign(l.x) * (l.w / 2 + 0.55) : 0), y, l.z - (onX ? 0 : Math.sign(l.z) * (l.d / 2 + 0.55)))
    sign.rotation.y = onX ? (-Math.sign(l.x) * Math.PI) / 2 : l.z > 0 ? Math.PI : 0
    scene.add(sign)
  }
  const hotels = lots.filter((l) => l.h >= 6 && l.h < 16)
  HOTELS.forEach((name, i) => {
    const l = hotels[Math.floor((i / HOTELS.length) * hotels.length)]
    const tone = NEON[i % NEON.length]
    if (l) hang(signBoard([{ text: name, size: 110, color: tone }], tone, l.w * 0.95, 1.3), l, l.h - 1.2)
  })
  const welcome = signBoard([{ text: 'SUNSET BAY', size: 120, color: '#ff7ac0' }], '#2ff3e0', 16, 3.6)
  welcome.position.set(-19, 6, -81)
  welcome.rotation.y = 0.23
  scene.add(welcome)
  ;[-25.5, -12.5].forEach((x) => mesh(new THREE.CylinderGeometry(0.2, 0.25, 4.4, 8), mat('#f4ece6'), x, 2.2, welcome.position.z - 0.2 + (x + 19) * -0.23, scene))

  // billboards advertising the projects, on the skyline facing the centre
  const tall = lots.filter((l) => l.h >= 16 && Math.hypot(l.x, l.z) < RING_RADIUS + 14)
  projects.forEach((p, i) => {
    const l = tall[Math.floor((i / projects.length) * tall.length)]
    const tone = NEON[i % NEON.length]
    if (l) hang(signBoard([{ text: p.title.split(' — ')[0], size: 80, color: tone }, { text: p.source, size: 30, color: '#ffe9f2', weight: 500 }], tone, 9, 3), l, Math.min(l.h - 3, 13))
  })

  // street lamps with painted light pools, far cheaper than real lights
  const lamps = []
  zones.slice(1).forEach((z, i) => {
    const a = Math.atan2(z.x, z.z)
    for (let d = 18; d < RING_RADIUS - 6; d += 10) {
      const side = (Math.round(d / 10) + i) % 2 ? 1 : -1
      const x = Math.sin(a) * d + Math.cos(a) * side * (ROAD_HALF + 0.5)
      const zz = Math.cos(a) * d - Math.sin(a) * side * (ROAD_HALF + 0.5)
      if (Math.hypot(x - z.x, zz - z.z) > PLAZA.zone - 2) lamps.push({ x, z: zz, color: NEON[i % NEON.length] })
    }
  })
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + 0.05
    lamps.push({ x: Math.sin(a) * (RING_RADIUS + ROAD_HALF + 0.6), z: Math.cos(a) * (RING_RADIUS + ROAD_HALF + 0.6), color: '#ffd9a0' })
  }
  instanced(new THREE.CylinderGeometry(0.09, 0.13, 4.4, 6).translate(0, 2.2, 0), mat('#5b6270', { metalness: 0.8, roughness: 0.35 }), lamps, scene, (d, l) => d.position.set(l.x, 0, l.z))
  const bulbs = instanced(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshBasicMaterial(), lamps, scene, (d, l) => d.position.set(l.x, 4.45, l.z))
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 64
  const g = glowCanvas.getContext('2d')
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const pool = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })
  const spill = instanced(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), pool, lamps, scene, (d, l) => d.position.set(l.x, 0.09, l.z))
  const lightLamps = (night) => {
    lamps.forEach((l, i) => bulbs.setColorAt(i, color.set(l.color).multiplyScalar(0.7 + night * 2)))
    bulbs.instanceColor.needsUpdate = true
    pool.opacity = 0.55 * night
  }
  lamps.forEach((l, i) => {
    spill.setColorAt(i, color.set(l.color))
    circles.push({ x: l.x, z: l.z, r: 0.2 })
  })

  // palms along the avenues, in the gaps and down the beach
  const trees = []
  const addPalm = (x, z, s) => {
    const clearOfBlocks = boxes.every((b) => Math.abs(x - b.x) > b.hw + 0.8 || Math.abs(z - b.z) > b.hd + 0.8)
    if (clearOfBlocks && trees.every((t) => Math.hypot(x - t.x, z - t.z) > 2.5)) trees.push({ x, z, s, a: rand() * 6.3 })
  }
  zones.slice(1).forEach((z) => {
    const a = Math.atan2(z.x, z.z)
    for (let d = 23; d < RING_RADIUS - 6; d += 10) {
      for (const side of [-1, 1]) {
        const x = Math.sin(a) * d + Math.cos(a) * side * (ROAD_HALF + 1.6)
        const zz = Math.cos(a) * d - Math.sin(a) * side * (ROAD_HALF + 1.6)
        if (isFree(x, zz, 0.5)) addPalm(x, zz, 0.85 + rand() * 0.3)
      }
    }
  })
  for (let tries = 0; trees.length < (lowPower ? 70 : 140) && tries < 4000; tries++) {
    const a = rand() * Math.PI * 2
    const r = 14 + Math.sqrt(rand()) * (ISLAND_RADIUS - 16)
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (isFree(x, z, 1)) addPalm(x, z, 0.7 + rand() * 0.6)
  }
  const palm = palmGeometry()
  const plant = (d, t) => {
    d.position.set(t.x, 0, t.z)
    d.rotation.y = t.a
    d.scale.setScalar(t.s)
  }
  const trunks = instanced(palm.trunk, new THREE.MeshStandardMaterial({ map: repeated(tex.bark, 1, 1), roughness: 1 }), trees, scene, plant)
  const leaves = instanced(palm.crown, new THREE.MeshStandardMaterial({ map: frond(), alphaTest: 0.4, roughness: 0.7, side: THREE.DoubleSide }), trees, scene, plant)
  trunks.castShadow = leaves.castShadow = true
  trees.forEach((t) => circles.push({ x: t.x, z: t.z, r: 0.35 * t.s }))

  // beach umbrellas
  for (let i = 0; i < 14; i++) {
    const a = -0.55 + (i / 13) * 1.1
    const r = 78 + (i % 3) * 6
    const x = Math.sin(a) * r
    const z = -Math.cos(a) * r
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 6), mat('#f4ece6'), x, 1.1, z, scene)
    mesh(new THREE.ConeGeometry(1.6, 0.7, 10), mat(NEON[i % NEON.length]), x, 2.4, z, scene)
    circles.push({ x, z, r: 0.2 })
  }

  // sweeping searchlights
  const beams = [[-78, -20], [70, 52], [-40, 74]].map(([x, z], i) => {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(6, 110, 16, 1, true).rotateX(Math.PI).translate(0, 55, 0),
      new THREE.MeshBasicMaterial({ color: NEON[i], transparent: true, opacity: 0.04, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    )
    beam.position.set(x, 0, z)
    scene.add(beam)
    return beam
  })

  // traffic on the ring road, every car with someone at the wheel
  const beamSpill = new THREE.MeshBasicMaterial({ map: pool.map, color: '#ffe9c0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const traffic = Array.from({ length: lowPower ? 4 : 8 }, (_, i) => {
    const car = carModel(PASTEL[i % PASTEL.length])
    seat(car, person(look(i + 3)), DRIVER, true)
    if (i % 3 === 0) seat(car, person(look(i + 9)), PASSENGER, false)
    const ahead = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 9).rotateX(-Math.PI / 2), beamSpill)
    ahead.position.set(0, 0.12, 6.5)
    car.group.add(ahead)
    scene.add(car.group)
    const dir = i % 2 ? 1 : -1
    return { car, dir, a: (i / 8) * Math.PI * 2, speed: 9 + rand() * 6, lane: RING_RADIUS + dir * 2, x: 0, z: 0, r: 2 }
  })


  return {
    boxes,
    circles,
    traffic,
    // 0 = midday, 1 = deep night
    setNight(night) {
      facadeMaterials.forEach((m) => { m.emissiveIntensity = night * night * 1.1 })
      shopMaterial.emissiveIntensity = 0.12 + night * 0.75
      beamSpill.opacity = 0.6 * night
      lightTrims(night)
      lightLamps(night)
      beams.forEach((b) => { b.visible = night > 0.6 })
      traffic.forEach((c) => setCarLights(c.car, night))
    },
    update(t, dt) {
      ripples.offset.set(t * 0.006, t * 0.011)
      traffic.forEach((c) => {
        c.a += (c.dir * c.speed * dt) / c.lane
        c.x = Math.sin(c.a) * c.lane
        c.z = Math.cos(c.a) * c.lane
        c.car.group.position.set(c.x, 0, c.z)
        c.car.group.rotation.y = c.a + (c.dir * Math.PI) / 2
        c.car.wheels.forEach((w) => w.rotateOnAxis(UP, c.speed * dt * 2))
      })
      beams.forEach((b, i) => {
        b.rotation.z = Math.sin(t * 0.35 + i * 2) * 0.35
        b.rotation.x = Math.cos(t * 0.27 + i) * 0.3
      })
    },
  }
}

// Sunset Bay, the 80s beach city around the landmarks: sky, streets, deco blocks, palms and traffic.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ISLAND_RADIUS, zones } from './content'
import { PLAZA, RING_RADIUS, ROAD_HALF, isFree } from './layout'
import { mat, mesh, textTexture } from './builders'
import { carModel } from './car'
import { projects } from '@/data/projects'

const NEON = ['#2ff3e0', '#ff4fa3', '#b46bff', '#ffb347', '#ff6f61']
const PASTEL = ['#ffb3c7', '#9fe8d8', '#ffd6a5', '#a9d4ff', '#fff0c2', '#d9b8ff']
const DUSK = ['#5f7fb8', '#8a62a8', '#3f8f9c', '#b0688a']
const HOTELS = ['HOTEL AZURE', 'CORAL TIDE', 'PALMERA', 'NEON LAGOON', 'LA MAREA', 'OCEAN VOGUE', 'THE PEACH ROOM']
// the outer skyline opens up to the north so the sun sets over a beach
const isShore = (x, z) => z < 0 && Math.abs(x) < -z * 0.75
const UP = new THREE.Vector3(0, 1, 0)

export function skyDome() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 v;
        void main(){
          vec3 dir = normalize(v);
          float h = dir.y;
          vec3 horizon = vec3(1.0, 0.33, 0.16), band = vec3(0.78, 0.1, 0.33), mid = vec3(0.22, 0.045, 0.33), top = vec3(0.022, 0.012, 0.11);
          vec3 c = mix(horizon, band, smoothstep(0.0, 0.11, h));
          c = mix(c, mid, smoothstep(0.08, 0.27, h));
          c = mix(c, top, smoothstep(0.24, 0.75, h));
          // a low sun, sliced by widening stripes towards the sea
          vec3 sunDir = normalize(vec3(0.0, 0.095, -1.0));
          float d = distance(dir, sunDir);
          c += vec3(0.5, 0.12, 0.08) * exp(-d * 5.0);
          if (d < 0.15) {
            float y = (dir.y - sunDir.y) / 0.15;
            float gap = y < 0.15 ? step(fract(y * 6.0), clamp(0.1 - y * 0.45, 0.0, 0.6)) : 0.0;
            vec3 sunColor = mix(vec3(1.0, 0.12, 0.36), vec3(1.0, 0.82, 0.25), smoothstep(-1.0, 0.8, y));
            c = mix(c, sunColor * 1.15, (1.0 - gap) * smoothstep(0.15, 0.145, d));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  )
}

// An art-deco facade: ribbon windows between pale bands. Returns the wall paint
// (tinted per building) and the matching glow of the windows left lit.
function facadeTextures(rand, lit) {
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    return [c, c.getContext('2d')]
  }
  const [wall, w] = canvas()
  const [glowMap, g] = canvas()
  w.fillStyle = '#f4ece6'
  w.fillRect(0, 0, 64, 128)
  g.fillStyle = '#000000'
  g.fillRect(0, 0, 64, 128)
  for (let y = 5; y < 124; y += 12) {
    w.fillStyle = '#ffffff'
    w.fillRect(0, y - 3, 64, 2)
    for (let x = 4; x < 60; x += 14) {
      w.fillStyle = '#2b2a55'
      w.fillRect(x, y, 12, 6)
      if (rand() > 0.6) {
        g.fillStyle = rand() > 0.25 ? lit : '#ffe9c4'
        g.fillRect(x, y, 12, 6)
      }
    }
  }
  return [wall, glowMap].map((c) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = THREE.NearestFilter
    return t
  })
}

// Curved trunk and drooping fronds, merged so a whole boulevard is two draw calls.
function palmGeometry() {
  const trunk = mergeGeometries(
    Array.from({ length: 6 }, (_, i) =>
      new THREE.CylinderGeometry(0.15 - i * 0.012, 0.19 - i * 0.012, 1.05, 6).rotateZ(-i * 0.045).translate(i * i * 0.028, 0.5 + i, 0)),
  )
  const crown = mergeGeometries(
    Array.from({ length: 8 }, (_, i) =>
      new THREE.ConeGeometry(0.42, 2.7, 4).rotateZ(-Math.PI / 2).scale(1, 0.14, 1).translate(1.3, 0, 0)
        .rotateZ(i % 2 ? -0.42 : -0.12).rotateY((i / 8) * Math.PI * 2).translate(0.78, 6.05, 0)),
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

  // ground slab, sea, beach and streets
  mesh(new THREE.CylinderGeometry(ISLAND_RADIUS + 3, ISLAND_RADIUS - 4, 5, 72), mat('#6d5570', { roughness: 0.85 }), 0, -2.5, 0, scene).castShadow = false
  const surf = new THREE.Mesh(new THREE.TorusGeometry(ISLAND_RADIUS + 3.4, 0.35, 6, 128), new THREE.MeshBasicMaterial({ color: '#ffe3ee' }))
  surf.rotation.x = Math.PI / 2
  surf.position.y = -1.45
  scene.add(surf)
  const sea = new THREE.Mesh(new THREE.CircleGeometry(320, 48), mat('#3a2a72', { roughness: 0.16, metalness: 0.8 }))
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -1.6
  scene.add(sea)
  const beach = mesh(new THREE.RingGeometry(RING_RADIUS + ROAD_HALF + 1, ISLAND_RADIUS + 2.6, 64, 1, Math.PI / 2 - 0.65, 1.3), mat('#f0c896', { roughness: 1 }), 0, 0.02, 0, scene)
  beach.rotation.x = -Math.PI / 2
  beach.castShadow = false

  const flat = (geo, material, x, y, z, rotY = 0) => {
    const m = mesh(geo, material, x, y, z, scene)
    m.rotation.set(-Math.PI / 2, 0, rotY)
    m.castShadow = false
    return m
  }
  const asphalt = mat('#2c2745', { roughness: 0.45, metalness: 0.3 })
  const paving = mat('#c98f9c', { roughness: 0.7, metalness: 0.1 })
  const dashes = []
  zones.slice(1).forEach((z, i) => {
    const angle = Math.atan2(z.x, z.z)
    flat(new THREE.PlaneGeometry(ROAD_HALF * 2, RING_RADIUS), asphalt, (Math.sin(angle) * RING_RADIUS) / 2, 0.015 + i * 0.001, (Math.cos(angle) * RING_RADIUS) / 2, angle)
    for (let d = 17; d < RING_RADIUS - 5; d += 4) {
      const x = Math.sin(angle) * d
      const zz = Math.cos(angle) * d
      if (Math.hypot(x - z.x, zz - z.z) > PLAZA.zone) dashes.push({ x, z: zz, a: angle })
    }
  })
  flat(new THREE.RingGeometry(RING_RADIUS - ROAD_HALF, RING_RADIUS + ROAD_HALF, 128), asphalt, 0, 0.03, 0)
  for (let i = 0; i < 100; i++) {
    const a = (i / 100) * Math.PI * 2
    dashes.push({ x: Math.sin(a) * RING_RADIUS, z: Math.cos(a) * RING_RADIUS, a: a + Math.PI / 2 })
  }
  instanced(new THREE.BoxGeometry(0.18, 0.02, 1.7), new THREE.MeshBasicMaterial({ color: '#f6d9a8' }), dashes, scene, (d, s) => {
    d.position.set(s.x, 0.055, s.z)
    d.rotation.y = s.a
  })
  zones.forEach((z) => {
    const r = z.id === 'home' ? 12 : 8
    flat(new THREE.CircleGeometry(r, 48), paving, z.x, 0.06, z.z)
    const halo = flat(new THREE.RingGeometry(r - 0.18, r, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(z.color).multiplyScalar(1.4) }), z.x, 0.075, z.z)
    halo.receiveShadow = false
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
  const facades = ['#ff9ecb', '#5ff0e0', '#ffc46b', '#c49bff'].map((c) => facadeTextures(rand, c))
  const groups = new Map()
  lots.forEach((l) => {
    const key = `${l.h}-${l.style}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(l)
  })
  const color = new THREE.Color()
  const paint = (l, i) => (l.h >= 16 ? DUSK : PASTEL)[(i + l.style) % (l.h >= 16 ? DUSK : PASTEL).length]
  lots.forEach((l, i) => { l.paint = paint(l, i) })
  groups.forEach((list) => {
    const { h, style } = list[0]
    const geo = new THREE.BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = geo.attributes.uv
    const normal = geo.attributes.normal
    for (let i = 0; i < uv.count; i++) {
      // roofs sample a single plain texel
      if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01)
      else uv.setXY(i, uv.getX(i), uv.getY(i) * (h / 12))
    }
    const [map, emissiveMap] = facades[style]
    const material = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.55, metalness: 0.15 })
    const im = instanced(geo, material, list, scene, (d, l) => {
      d.position.set(l.x, 0, l.z)
      d.scale.set(l.w, 1, l.d)
    })
    list.forEach((l, i) => im.setColorAt(i, color.set(l.paint)))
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
  lots.forEach((l, i) => trims.setColorAt(i, color.set(l.neon).multiplyScalar(i % 3 ? 0.9 : 1.8)))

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
  instanced(new THREE.CylinderGeometry(0.09, 0.13, 4.4, 6).translate(0, 2.2, 0), mat('#3a4157', { metalness: 0.7, roughness: 0.3 }), lamps, scene, (d, l) => d.position.set(l.x, 0, l.z))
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
  lamps.forEach((l, i) => {
    bulbs.setColorAt(i, color.set(l.color).multiplyScalar(2.6))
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
  instanced(palm.trunk, mat('#8a5a48'), trees, scene, plant)
  instanced(palm.crown, mat('#1f9c7a', { emissive: '#0a3f38', emissiveIntensity: 0.7, side: THREE.DoubleSide }), trees, scene, plant)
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

  // stars and sweeping searchlights
  const stars = new Float32Array(900 * 3)
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() * 0.5 + 0.22, rand() - 0.5).normalize().multiplyScalar(300)
    stars.set([v.x, v.y, v.z], i * 3)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3))
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffe3f2', size: 0.8, fog: false, transparent: true, opacity: 0.6 })))
  const beams = [[-78, -20], [70, 52], [-40, 74]].map(([x, z], i) => {
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(6, 110, 16, 1, true).rotateX(Math.PI).translate(0, 55, 0),
      new THREE.MeshBasicMaterial({ color: NEON[i], transparent: true, opacity: 0.04, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    )
    beam.position.set(x, 0, z)
    scene.add(beam)
    return beam
  })

  // self-driving traffic on the ring road
  const traffic = Array.from({ length: lowPower ? 4 : 8 }, (_, i) => {
    const car = carModel(NEON[i % NEON.length])
    scene.add(car.group)
    const dir = i % 2 ? 1 : -1
    return { car, dir, a: (i / 8) * Math.PI * 2, speed: 9 + rand() * 6, lane: RING_RADIUS + dir * 2, x: 0, z: 0, r: 1.8 }
  })

  return {
    boxes,
    circles,
    traffic,
    update(t, dt) {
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

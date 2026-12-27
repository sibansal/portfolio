// Low-poly models, assembled from primitives so the world ships no model files.
import * as THREE from 'three'

const materials = new Map()
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || {})
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra }))
  }
  return materials.get(key)
}
export const glow = (color, intensity = 0.9) => mat(color, { emissive: color, emissiveIntensity: intensity })

export function mesh(geometry, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  parent?.add(m)
  return m
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const cyl = (top, bottom, h, seg = 8) => new THREE.CylinderGeometry(top, bottom, h, seg)
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg)
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d)
const octa = (r) => new THREE.OctahedronGeometry(r)

// Text drawn on a canvas, for signs and floating labels.
export function textTexture(lines, { width = 512, height = 128, bg = 'rgba(6,19,22,0.82)', border = '#538e97' } = {}) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const g = c.getContext('2d')
  g.fillStyle = bg
  g.strokeStyle = border
  g.lineWidth = 6
  g.beginPath()
  g.roundRect(3, 3, width - 6, height - 6, 24)
  g.fill()
  g.stroke()
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const rowH = height / (lines.length + 0.4)
  lines.forEach((line, i) => {
    let size = line.size || 44
    const font = () => `${line.weight || 700} ${size}px ui-sans-serif, system-ui, sans-serif`
    g.font = font()
    while (g.measureText(line.text).width > width - 40 && size > 14) {
      size -= 2
      g.font = font()
    }
    g.fillStyle = line.color || '#ffffff'
    g.fillText(line.text, width / 2, rowH * (i + 0.7))
  })
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function label(text, color, scale = 1) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textTexture([{ text }], { border: color }), color: '#d4d4d4', depthWrite: false, fog: false }),
  )
  sprite.scale.set(4 * scale, 1 * scale, 1)
  return sprite
}

export function wanderer() {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  const legs = [-0.22, 0.22].map((x) => {
    const hip = new THREE.Group()
    hip.position.set(x, 0.62, 0)
    mesh(box(0.24, 0.6, 0.26), mat('#2a2d38'), 0, -0.3, 0, hip)
    mesh(box(0.28, 0.16, 0.4), mat('#5a3d2b'), 0, -0.56, 0.06, hip)
    body.add(hip)
    return hip
  })
  mesh(cyl(0.3, 0.52, 0.85, 7), mat('#538e97'), 0, 1.02, 0, body) // cloak
  mesh(ico(0.34, 1), mat('#f0c5a0'), 0, 1.72, 0, body) // head
  const hood = mesh(cone(0.44, 0.62, 7), mat('#37666d'), 0, 2.06, -0.08, body)
  hood.rotation.x = -0.22
  ;[-0.12, 0.12].forEach((x) => mesh(ico(0.045, 0), mat('#10151c'), x, 1.75, 0.31, body))
  const scarf = mesh(new THREE.TorusGeometry(0.28, 0.09, 6, 10), mat('#ff8a65'), 0, 1.45, 0, body)
  scarf.rotation.x = Math.PI / 2
  mesh(box(0.55, 0.6, 0.28), mat('#8a5a34'), 0, 1.12, -0.48, body) // backpack
  mesh(cyl(0.12, 0.12, 0.68, 7), mat('#c9a96a'), 0, 1.5, -0.48, body).rotation.z = Math.PI / 2

  const arms = [-0.45, 0.45].map((x) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(x, 1.35, 0)
    mesh(box(0.18, 0.6, 0.2), mat('#437882'), 0, -0.26, 0, shoulder)
    body.add(shoulder)
    return shoulder
  })
  // lantern in the right hand
  mesh(box(0.2, 0.26, 0.2), glow('#ffb648', 0.7), 0, -0.72, 0.06, arms[1])
  const lamp = new THREE.PointLight('#ffb648', 6, 9, 2)
  lamp.position.set(0, -0.7, 0.2)
  arms[1].add(lamp)

  return { root, body, legs, arms, lamp }
}

// Each builder returns { group, radius (collision), height (label), update? }
const builders = {
  sign() {
    const g = new THREE.Group()
    ;[-1.7, 1.7].forEach((x) => mesh(cyl(0.14, 0.18, 2.8), mat('#6b4a32'), x, 1.4, 0, g))
    const face = textTexture(
      [
        { text: 'SIMRAN BANSAL', size: 64 },
        { text: 'R&D-Focused Full-Stack Engineer', size: 34, color: '#9cc2c8', weight: 500 },
      ],
      { width: 768, height: 256, bg: '#10262b' },
    )
    mesh(box(4, 1.4, 0.2), mat('#6b4a32'), 0, 2.3, 0, g)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.26), new THREE.MeshBasicMaterial({ map: face, color: '#d4d4d4' }))
    plate.position.set(0, 2.3, 0.11)
    g.add(plate)
    return { group: g, radius: 2, height: 3.8 }
  },

  crystals() {
    const g = new THREE.Group()
    const gems = ['#a9ebd8', '#66d9e8', '#ffb648', '#b7a6ff'].map((c, i) => {
      const x = (i - 1.5) * 1.3
      mesh(cyl(0.4, 0.55, 0.6, 6), mat('#44535a'), x, 0.3, 0, g)
      const gem = mesh(octa(0.45), glow(c, 0.6), x, 1.4, 0, g)
      gem.scale.y = 1.5
      return gem
    })
    return {
      group: g,
      radius: 2.4,
      height: 3,
      update: (t) => gems.forEach((gem, i) => {
        gem.rotation.y = t + i
        gem.position.y = 1.45 + Math.sin(t * 1.6 + i) * 0.14
      }),
    }
  },

  portal(stop) {
    const g = new THREE.Group()
    mesh(cyl(1.5, 1.7, 0.25, 12), mat('#44535a'), 0, 0.12, 0, g)
    const ring = mesh(new THREE.TorusGeometry(1.25, 0.18, 8, 24), glow(stop.color, 0.7), 0, 1.6, 0, g)
    const veil = new THREE.Mesh(
      new THREE.CircleGeometry(1.1, 24),
      new THREE.MeshBasicMaterial({ color: stop.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide }),
    )
    veil.position.y = 1.6
    g.add(veil)
    return {
      group: g,
      radius: 1.4,
      height: 3.6,
      update: (t) => {
        ring.rotation.z = t * 0.6
        veil.material.opacity = 0.25 + Math.sin(t * 2.4) * 0.1
      },
    }
  },

  // A pier-side pavilion whose floating emblem hints at what the project does.
  project(stop) {
    const g = new THREE.Group()
    mesh(cyl(2.1, 2.4, 0.5, 6), mat('#5d6f73'), 0, 0.25, 0, g)
    mesh(cyl(1, 1.2, 1.1, 6), mat('#2d4a50'), 0, 1.05, 0, g)
    const e = new THREE.Group()
    e.position.y = 2.7
    g.add(e)
    const emblems = [
      () => [[-0.35, 0.3, 1], [0.45, 0.3, 0.6], [0.45, -0.3, 0.6], [-0.35, -0.4, 0.5]].forEach(([x, y, s], i) =>
        mesh(box(s, s, s * 0.7), mat(['#ff8a65', '#ffb648', '#7ddc9a', '#66d9e8'][i]), x, y, 0, e)),
      () => [[-0.3, 0.25, 0.65, '#7ddc9a'], [0.45, -0.3, 0.5, '#66d9e8']].forEach(([x, y, r, c]) => {
        mesh(ico(r, 1), mat(c), x, y, 0, e).scale.z = 0.55
        mesh(cone(0.18, 0.4, 4), mat(c), x - r * 0.6, y - r * 0.8, 0, e).rotation.z = 2.4
      }),
      () => {
        ;[[0, 0.1, 0.55], [-0.55, -0.1, 0.4], [0.55, -0.1, 0.42]].forEach(([x, y, r]) => mesh(ico(r, 1), mat('#dcebed'), x, y, 0, e))
        mesh(new THREE.TorusGeometry(1, 0.08, 6, 24, Math.PI * 1.5), glow('#66d9e8'), 0, 0, 0, e)
      },
      () => [[-0.8, -0.3], [-0.3, 0.35], [0.25, -0.1], [0.85, 0.45], [0.4, -0.65]].forEach(([x, y], i) =>
        mesh(octa(i === 2 ? 0.34 : 0.2), glow('#ffe08a'), x, y, 0, e)),
      () => [0.6, 1.1, 0.8, 1.6].forEach((h, i) => mesh(box(0.3, h, 0.3), mat(i % 2 ? '#ffb648' : '#79aab2'), (i - 1.5) * 0.42, h / 2 - 0.7, 0, e)),
      () => [-0.5, 0, 0.5].forEach((y) => {
        mesh(box(1.4, 0.36, 0.9), mat('#44535a'), 0, y, 0, e)
        mesh(box(0.16, 0.12, 0.05), glow('#e8d35f'), 0.45, y, 0.47, e)
      }),
      () => {
        mesh(new THREE.TorusGeometry(0.65, 0.22, 6, 9), mat('#7ddc9a'), 0, 0, 0, e)
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          mesh(box(0.28, 0.28, 0.3), mat('#7ddc9a'), Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0, e).rotation.z = a
        }
      },
    ]
    emblems[stop.variant % emblems.length]()
    return {
      group: g,
      radius: 2.2,
      height: 4.6,
      update: (t) => {
        e.rotation.y = Math.sin(t * 0.7 + stop.variant) * 0.7
        e.position.y = 2.7 + Math.sin(t * 1.3 + stop.variant) * 0.15
      },
    }
  },

  tree(stop) {
    const g = new THREE.Group()
    mesh(cyl(0.4, 0.65, 2.6, 7), mat('#6b4a32'), 0, 1.3, 0, g)
    ;[[0, 3.5, 0, 1.6], [-1, 2.9, 0.3, 1], [1, 3, -0.3, 1.05]].forEach(([x, y, z, r]) => mesh(ico(r, 0), mat('#3f8f68'), x, y, z, g))
    const orbit = new THREE.Group()
    g.add(orbit)
    stop.tags.forEach((_, i) => {
      const a = (i / stop.tags.length) * Math.PI * 2
      mesh(ico(0.16, 0), glow('#c8ffd4'), Math.cos(a) * 2.3, 2.4 + (i % 3) * 0.7, Math.sin(a) * 2.3, orbit)
    })
    return { group: g, radius: 0.8, height: 5.8, update: (t) => { orbit.rotation.y = t * 0.35 } }
  },

  tower(stop) {
    const g = new THREE.Group()
    const floors = 2 + stop.variant * 2
    const glass = mat('#2a5680', { metalness: 0.85, roughness: 0.12 })
    for (let i = 0; i < floors; i++) {
      mesh(box(2.2, 0.8, 2.2), glass, 0, 0.45 + i, 0, g)
      mesh(box(2.34, 0.14, 2.34), glow(i % 2 ? '#ff8a65' : '#ffd9a0', 1.1), 0, 0.92 + i, 0, g)
    }
    mesh(cyl(0.06, 0.06, 1.4, 6), mat('#aeb8cc'), 0, floors + 0.7, 0, g)
    const beacon = mesh(ico(0.16), glow('#ff3b55', 2), 0, floors + 1.45, 0, g)
    return { group: g, radius: 1.7, height: floors + 2.6, update: (t) => { beacon.visible = Math.sin(t * 3 + stop.variant) > -0.3 } }
  },

  // a glass-fronted modern house
  studio() {
    const g = new THREE.Group()
    const wall = mat('#dfe4ee', { roughness: 0.6 })
    mesh(box(5.2, 2.4, 3.4), wall, 0, 1.2, -1.6, g)
    mesh(box(3.4, 1.8, 3), mat('#39425c'), 0.9, 3.3, -1.8, g)
    mesh(box(5.6, 0.18, 4), mat('#1a1f2e'), 0, 2.45, -1.5, g)
    mesh(box(3.8, 0.16, 3.4), mat('#1a1f2e'), 0.9, 4.28, -1.8, g)
    mesh(box(2.6, 1.7, 0.08), glow('#ffd9a0', 0.8), 0.9, 1.1, 0.12, g)
    mesh(box(2.6, 1.1, 0.08), glow('#8ad8ff', 0.7), 0.9, 3.3, -0.26, g)
    mesh(box(0.9, 1.7, 0.1), mat('#1a1f2e'), -1.4, 0.85, 0.14, g)
    mesh(box(5.6, 0.08, 0.08), glow('#38e1ff', 1.6), 0, 2.45, 0.52, g)
    return { group: g, radius: 3, height: 5.6 }
  },

  // a broadcast mast that pulses signal rings, with a mailbox at its foot
  antenna() {
    const g = new THREE.Group()
    const steel = mat('#8b95ad', { metalness: 0.8, roughness: 0.3 })
    mesh(cyl(1.5, 1.8, 0.5, 8), mat('#2a3148'), 0, 0.25, 0, g)
    mesh(cyl(0.12, 0.7, 9, 4), steel, 0, 4.9, 0, g)
    for (let i = 0; i < 4; i++) mesh(box(1.7 - i * 0.32, 0.08, 0.08), steel, 0, 2 + i * 2, 0, g)
    mesh(ico(0.35, 1), glow('#4dffb0', 2), 0, 9.6, 0, g)
    const rings = [0, 1, 2].map(() => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.04, 6, 48),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#4dffb0').multiplyScalar(2), transparent: true, depthWrite: false }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.y = 9.6
      g.add(ring)
      return ring
    })
    mesh(cyl(0.08, 0.08, 1, 6), steel, 2.2, 0.5, 1, g)
    mesh(box(0.8, 0.55, 0.55), mat('#538e97'), 2.2, 1.2, 1, g)
    mesh(box(0.08, 0.5, 0.25), glow('#ff7352', 1), 2.66, 1.45, 1, g)
    return {
      group: g,
      radius: 1.8,
      height: 11,
      update: (t) => rings.forEach((ring, i) => {
        const p = (t * 0.45 + i / 3) % 1
        ring.scale.setScalar(0.5 + p * 4)
        ring.material.opacity = 1 - p
      }),
    }
  },

  banners(stop) {
    const g = new THREE.Group()
    const colors = ['#538e97', '#c05b43', '#6d5bb5', '#3f8f68', '#b58a2e']
    const flags = stop.tags.map((name, i) => {
      // arc behind the stone, flags turned towards whoever walks in from camp
      const a = Math.PI * (1.08 + (i / (stop.tags.length - 1)) * 0.84)
      const pole = new THREE.Group()
      pole.position.set(Math.cos(a) * 10, 0, Math.sin(a) * 10 + 3)
      pole.rotation.y = (Math.PI * 1.5 - a) * 0.6
      mesh(cyl(0.08, 0.1, 4.2, 6), mat('#c9a96a'), 0, 2.1, 0, pole)
      const map = textTexture([{ text: name }], { bg: colors[i % colors.length], border: '#ffffff55' })
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map, color: '#d4d4d4', side: THREE.DoubleSide }))
      flag.position.set(0, 3.7, 0.12)
      pole.add(flag)
      g.add(pole)
      return flag
    })
    mesh(ico(0.9), mat('#6d7b80'), 0, 0.6, 0, g)
    g.rotation.y = Math.atan2(-stop.x, -stop.z)
    return {
      group: g,
      radius: 1,
      height: 2.6,
      update: (t) => flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2 + i) * 0.18 }),
    }
  },

  obelisk(stop) {
    const g = new THREE.Group()
    mesh(box(1.1, 0.3, 1.1), mat('#44535a'), 0, 0.15, 0, g)
    mesh(cyl(0.25, 0.45, 2.2, 4), mat('#6d7b80'), 0, 1.4, 0, g)
    const shapes = [ico(0.4), octa(0.45), box(0.55, 0.55, 0.55), new THREE.TorusGeometry(0.34, 0.12, 6, 12), new THREE.TetrahedronGeometry(0.5), new THREE.DodecahedronGeometry(0.4), new THREE.TorusKnotGeometry(0.28, 0.09, 40, 6), ico(0.4, 1)]
    const rune = mesh(shapes[stop.variant % shapes.length], glow('#66d9e8', 0.55), 0, 3.1, 0, g)
    return {
      group: g,
      radius: 0.7,
      height: 4.3,
      update: (t) => {
        rune.rotation.set(t * 0.5, t * 0.8, 0)
        rune.position.y = 3.1 + Math.sin(t * 1.5 + stop.variant) * 0.12
      },
    }
  },

  step(stop) {
    const g = new THREE.Group()
    const h = 0.6 + stop.variant * 0.6
    mesh(cyl(1.5, 1.7, h, 6), mat('#6d7b80'), 0, h / 2, 0, g)
    const map = textTexture([{ text: `0${stop.variant + 1}`, size: 90, color: '#e8d35f' }], { width: 256, height: 128 })
    const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#d4d4d4' }))
    plate.scale.set(1.4, 0.7, 1)
    plate.position.y = h + 0.8
    g.add(plate)
    return { group: g, radius: 1.6, height: h + 2.2 }
  },
}

export const build = (stop) => builders[stop.kind](stop)

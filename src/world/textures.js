// Surface textures painted on canvases, so the city needs no image downloads.
import * as THREE from 'three'

export function canvasTexture(w, h, paint, { color = true } = {}) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

function grain(g, w, h, rand, amount, count) {
  for (let i = 0; i < count; i++) {
    const v = rand() > 0.5 ? 255 : 0
    g.fillStyle = `rgba(${v},${v},${v},${rand() * amount})`
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2)
  }
}

export function surfaces(rand) {
  const flat = (base, amount, extra) => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    grain(g, w, h, rand, amount, 5000)
    extra?.(g, w, h)
  })
  const joints = (step, style) => (g, w, h) => {
    g.strokeStyle = style
    g.lineWidth = 2
    for (let x = 0; x <= w; x += step) g.strokeRect(x, -2, 0.1, h + 4)
    for (let y = 0; y <= h; y += step) g.strokeRect(-2, y, w + 4, 0.1)
  }
  return {
    asphalt: flat('#3b3d42', 0.22),
    paving: flat('#a8a29a', 0.14, joints(64, 'rgba(60,55,50,0.45)')),
    sidewalk: flat('#c2bbb0', 0.14, joints(128, 'rgba(70,64,58,0.5)')),
    sand: flat('#e3c79a', 0.16),
    grass: flat('#4f7f3c', 0.3),
    bark: flat('#8a6a50', 0.2, (g, w, h) => {
      g.fillStyle = 'rgba(40,24,14,0.5)'
      for (let y = 0; y < h; y += 26) g.fillRect(0, y, w, 7)
    }),
  }
}

export function repeated(texture, x, y) {
  const t = texture.clone()
  t.repeat.set(x, y)
  t.needsUpdate = true
  return t
}

// Tileable ripples for the sea.
export function waveNormals() {
  return canvasTexture(128, 128, (g, w, h) => {
    const image = g.createImageData(w, h)
    const k = (Math.PI * 2) / w
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = Math.cos(k * (3 * x + y)) * 0.3 + Math.cos(k * (7 * x - 4 * y)) * 0.18
        const dy = Math.cos(k * (x + 4 * y)) * 0.3 + Math.cos(k * (5 * y + 6 * x)) * 0.15
        image.data.set([128 + dx * 110, 128 + dy * 110, 255, 255], (y * w + x) * 4)
      }
    }
    g.putImageData(image, 0, 0)
  }, { color: false })
}

// One facade tile is four storeys by four bays. Returns the paint and the night glow.
export function facade(rand, style) {
  const lit = []
  const wall = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = style === 'glass' ? '#51677d' : '#e9e4dc'
    g.fillRect(0, 0, w, h)
    grain(g, w, h, rand, 0.08, 2500)
    for (let floor = 0; floor < 4; floor++) {
      for (let bay = 0; bay < 4; bay++) {
        const x = bay * 64
        const y = floor * 128
        const box = style === 'glass' ? [x + 3, y + 8, 58, 112] : style === 'deco' ? [x + 4, y + 34, 56, 58] : [x + 13, y + 26, 38, 74]
        const sky = g.createLinearGradient(0, box[1], 0, box[1] + box[3])
        const tone = rand() * 20
        sky.addColorStop(0, `rgb(${120 + tone},${160 + tone},${195 + tone})`)
        sky.addColorStop(1, `rgb(${30 + tone},${48 + tone},${70 + tone})`)
        g.fillStyle = sky
        g.fillRect(...box)
        g.strokeStyle = style === 'glass' ? '#2a3848' : '#6d6a66'
        g.lineWidth = 3
        g.strokeRect(...box)
        g.fillStyle = g.strokeStyle
        g.fillRect(box[0] + box[2] / 2 - 1, box[1], 2, box[3])
        if (style === 'deco') {
          // balcony rail
          g.fillStyle = '#ffffff'
          g.fillRect(x, y + 96, 64, 9)
          g.fillStyle = 'rgba(0,0,0,0.25)'
          g.fillRect(x, y + 105, 64, 7)
        }
        if (style === 'flat') {
          g.fillStyle = 'rgba(0,0,0,0.3)'
          g.fillRect(box[0] - 3, box[1] + box[3], box[2] + 6, 6)
        }
        if (rand() > 0.55) lit.push([box, rand() > 0.3 ? '#ffd79a' : '#cfe6ff', 0.55 + rand() * 0.45])
      }
    }
  })
  const glow = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    lit.forEach(([box, color, alpha]) => {
      g.globalAlpha = alpha
      g.fillStyle = color
      g.fillRect(...box)
    })
  })
  return [wall, glow]
}

export function shopfront(rand) {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#3a3440'
    g.fillRect(0, 0, w, h)
    for (let x = 8; x < w; x += 62) {
      const glass = g.createLinearGradient(0, 24, 0, h)
      glass.addColorStop(0, '#ffe7bd')
      glass.addColorStop(1, '#8a6a4a')
      g.fillStyle = glass
      g.fillRect(x, 30, 52, 88)
      g.fillStyle = '#241f2c'
      g.fillRect(x + 25, 30, 3, 88)
      for (let i = 0; i < 6; i++) g.fillRect(x + 4 + rand() * 40, 80 + rand() * 24, 6, 14 + rand() * 10)
    }
  })
}

export function frond() {
  return canvasTexture(256, 96, (g) => {
    g.strokeStyle = '#4c7a2e'
    g.lineCap = 'round'
    for (let x = 4; x < 246; x += 9) {
      const reach = 46 * Math.sin((x / 256) * Math.PI) ** 0.6
      g.strokeStyle = x % 18 === 4 ? '#3f7d32' : '#57933a'
      g.lineWidth = 6
      for (const side of [-1, 1]) {
        g.beginPath()
        g.moveTo(x, 48)
        g.quadraticCurveTo(x + 14, 48 + side * reach * 0.6, x + 26, 48 + side * reach)
        g.stroke()
      }
    }
    g.strokeStyle = '#8a9a48'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(0, 48)
    g.lineTo(250, 48)
    g.stroke()
  })
}

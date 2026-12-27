// The site mascot (see game/Doodle.jsx) in 3D: the character you play in the world.
import * as THREE from 'three'
import { mat, mesh, glow } from './builders'
import { person } from './people'
import { bake } from './bake'

// same palette as the doodle and favicon
const SKIN = '#e9ad82'
const HAIR = '#15151f'
const SHINE = '#3f3c52'
const BEARD = '#1b1a24'
const FRAME = '#7a3216'
const JACKET = '#454b62' // lifted from the doodle's #2a2d38, which renders black
const LAPEL = '#2a2d38'
const SHIRT = '#f6f1e7'

const sphere = (r, ...arc) => new THREE.SphereGeometry(r, 20, 14, ...arc)
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const soft = (color) => mat(color, { roughness: 0.7 })

function face(head) {
  head.clear()
  mesh(sphere(0.23), soft(SKIN), 0, 0, 0, head).scale.set(0.98, 1.06, 1)
  ;[-0.23, 0.23].forEach((x) => mesh(sphere(0.055), soft('#c98259'), x, -0.01, 0, head))

  // beard wraps the front of the jaw, with a moustache over a smile
  const beard = mesh(sphere(0.242, 0, Math.PI, Math.PI * 0.57, Math.PI * 0.43), soft(BEARD), 0, -0.005, 0.004, head)
  beard.scale.set(1, 1.18, 1.03)
  mesh(new THREE.CapsuleGeometry(0.026, 0.11, 4, 8), soft(BEARD), 0, -0.082, 0.232, head).rotation.z = Math.PI / 2
  mesh(box(0.085, 0.022, 0.02), soft('#d9785f'), 0, -0.125, 0.262, head)
  mesh(sphere(0.038), soft('#d9996e'), 0, -0.035, 0.228, head)

  // eyes, brows and the rectangular frames
  ;[-0.092, 0.092].forEach((x) => {
    mesh(sphere(0.024), soft('#2b1a16'), x, 0.025, 0.218, head)
    mesh(box(0.11, 0.028, 0.03), soft(HAIR), x, 0.108, 0.214, head)
    const rim = (w, h, dx, dy) => mesh(box(w, h, 0.022), soft(FRAME), x + dx, 0.025 + dy, 0.252, head)
    rim(0.152, 0.02, 0, 0.05)
    rim(0.152, 0.02, 0, -0.05)
    rim(0.02, 0.1, -0.067, 0)
    rim(0.02, 0.1, 0.067, 0)
    mesh(box(0.012, 0.014, 0.25), soft(FRAME), Math.sign(x) * 0.232, 0.055, 0.125, head)
  })
  mesh(box(0.04, 0.016, 0.02), soft(FRAME), 0, 0.04, 0.252, head)

  // hair down the back of the head
  mesh(sphere(0.244, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * 0.38), soft(HAIR), 0, 0.005, -0.006, head).scale.set(1.01, 1.06, 1.02)

  // swept-up hair with a highlight
  mesh(sphere(0.248, 0, Math.PI * 2, 0, Math.PI * 0.5), soft(HAIR), 0, 0.045, -0.012, head).rotation.x = -0.34
  mesh(sphere(0.15), soft(HAIR), -0.02, 0.215, 0.055, head).scale.set(1.35, 0.72, 1.1)
  mesh(sphere(0.11), soft(HAIR), 0.1, 0.225, 0.085, head).scale.set(1.2, 0.8, 1)
  mesh(sphere(0.085), soft(SHINE), -0.07, 0.275, 0.1, head).scale.set(1.6, 0.45, 0.9)
}

function outfit(body) {
  const panel = (points, color, z) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }), soft(color), 0, 0, z, body)
  }
  mesh(new THREE.TorusGeometry(0.095, 0.03, 8, 20), soft(SHIRT), 0, 1.66, 0, body).rotation.x = Math.PI / 2 // collar
  panel([[-0.12, 1.62], [0.12, 1.62], [0, 1.24]], SHIRT, 0.19)
  panel([[-0.17, 1.62], [-0.1, 1.64], [-0.005, 1.26], [-0.1, 1.42]], LAPEL, 0.205)
  panel([[0.17, 1.62], [0.1, 1.64], [0.005, 1.26], [0.1, 1.42]], LAPEL, 0.205)
}

export function mascot() {
  const p = person({ skin: SKIN, hair: HAIR, shirt: JACKET, pants: '#23252f' })
  face(p.head)
  // slightly larger head, like the doodle, so it reads from the chase camera
  p.head.scale.setScalar(1.25)
  p.head.position.y = 2.02
  outfit(p.body)

  // the floating pixels that break away from the hair
  const pixels = new THREE.Group()
  const bits = [['#ffb648', 0.09, 0.3, 2.33], ['#a9ebd8', 0.065, 0.42, 2.21], ['#ff7352', 0.05, 0.36, 2.45], ['#f6f1e7', 0.045, 0.48, 2.36]].map(([color, size, x, y]) => {
    const bit = mesh(box(size, size, size), glow(color, 0.8), x, y, 0, pixels)
    bit.userData = { keep: true, y }
    return bit
  })
  p.body.add(pixels)

  // a soft light so the character stays readable at night
  const lamp = new THREE.PointLight('#ffd9a8', 6, 8, 2)
  lamp.position.set(0, 1.6, 0.9)
  p.body.add(lamp)
  bake(p.root)

  return {
    ...p,
    lamp,
    float(t) {
      bits.forEach((bit, i) => {
        bit.position.y = bit.userData.y + Math.sin(t * 2.2 + i * 1.7) * 0.035
        bit.rotation.set(t * 0.8 + i, t + i, 0)
      })
    },
  }
}

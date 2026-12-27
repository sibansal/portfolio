// A long 80s-style convertible. Nobody leaves one empty: see `seat`.
import * as THREE from 'three'
import { mat, mesh } from './builders'
import { sitPose } from './people'
import { bake } from './bake'

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const lamp = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })

// extrude a side profile (z along the car, y up) across the car's width
function slab(points, width, bevel = 0.07) {
  const shape = new THREE.Shape()
  points(shape)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16 })
  return geo.rotateY(-Math.PI / 2).translate(width / 2 - bevel, 0, 0)
}
const outline = (list) => (s) => list.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)))

export const DRIVER = { x: 0.45, z: -0.45 }
export const PASSENGER = { x: -0.45, z: -0.45 }

export function seat(model, p, spot, driving) {
  model.group.add(p.root)
  p.root.position.set(spot.x, -0.2, spot.z)
  p.root.rotation.set(0, 0, 0)
  sitPose(p, driving)
}

export function carModel(color) {
  const group = new THREE.Group()
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.22 })
  const chrome = mat('#eef1f8', { metalness: 1, roughness: 0.12 })
  const trim = mat('#17181d', { metalness: 0.2, roughness: 0.65 })
  const leather = mat('#e8ddc8', { roughness: 0.55 })

  // lower hull with wheel arches
  mesh(slab((s) => {
    s.moveTo(-2.38, 0.45)
    s.lineTo(-2.04, 0.4)
    s.absarc(-1.45, 0.46, 0.57, Math.PI, 0, true)
    s.lineTo(0.88, 0.38)
    s.absarc(1.45, 0.46, 0.57, Math.PI, 0, true)
    s.lineTo(2.34, 0.42)
    s.quadraticCurveTo(2.45, 0.6, 2.36, 0.8)
    s.lineTo(-2.4, 0.8)
    s.lineTo(-2.38, 0.45)
  }, 2.06), paint, 0, 0, 0, group)
  mesh(slab(outline([[0.55, 0.76], [2.36, 0.76], [2.28, 0.92], [1.5, 1.02], [0.55, 1.08]]), 2.02), paint, 0, 0, 0, group) // bonnet
  mesh(slab(outline([[-2.4, 0.76], [-1.12, 0.76], [-1.14, 1.08], [-2.34, 1.12]]), 2.02), paint, 0, 0, 0, group) // boot
  ;[-0.93, 0.93].forEach((x) => {
    mesh(slab(outline([[-1.2, 0.76], [0.65, 0.76], [0.62, 1.04], [-1.18, 1.06]]), 0.18, 0.05), paint, x, 0, 0, group)
    mesh(box(0.05, 0.04, 3.9), chrome, x * 1.12, 0.79, 0, group)
    mesh(slab(outline([[-2.42, 1.06], [-1.55, 1.08], [-2.42, 1.3]]), 0.1, 0.02), paint, x, 0, 0, group) // tail fin
  })
  mesh(box(1.7, 0.06, 1.75), trim, 0, 0.8, -0.28, group) // cockpit floor
  mesh(box(1.72, 0.2, 0.3), trim, 0, 1, 0.5, group) // dashboard
  ;[DRIVER.x, PASSENGER.x].forEach((x) => mesh(box(0.66, 0.66, 0.16), leather, x, 1.08, -0.92, group).rotation.x = -0.14)
  const wheelRim = mesh(new THREE.TorusGeometry(0.23, 0.035, 8, 24), trim, DRIVER.x, 1.2, 0.2, group)
  wheelRim.rotation.x = -0.4

  const glass = new THREE.MeshPhysicalMaterial({ color: '#bfe0f5', transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0.1, depthWrite: false })
  const screen = mesh(box(1.78, 0.5, 0.03), glass, 0, 1.3, 0.66, group)
  screen.rotation.x = -0.55
  screen.castShadow = false
  ;[-0.9, 0.9].forEach((x) => mesh(box(0.05, 0.56, 0.05), chrome, x, 1.3, 0.66, group).rotation.x = -0.55)
  mesh(box(1.84, 0.04, 0.05), chrome, 0, 1.53, 0.52, group)
  mesh(box(2.16, 0.2, 0.18), chrome, 0, 0.55, 2.4, group)
  mesh(box(2.16, 0.2, 0.18), chrome, 0, 0.55, -2.4, group)
  mesh(box(1.1, 0.16, 0.04), chrome, 0, 0.72, 2.4, group) // grille

  const head = lamp('#fff4dc', 1)
  ;[-0.74, 0.74].forEach((x) => mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 18), head, x, 0.7, 2.43, group).rotation.x = Math.PI / 2)
  const tail = lamp('#ff2d3f', 1)
  ;[-0.7, 0.7].forEach((x) => mesh(box(0.46, 0.14, 0.05), tail, x, 0.74, -2.47, group))

  bake(group) // body panels, before the wheels and passengers are added
  const tyre = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 28)
  const wheels = []
  const steer = []
  ;[[-0.98, 1.45], [0.98, 1.45], [-0.98, -1.45], [0.98, -1.45]].forEach(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.46, z)
    const wheel = mesh(tyre, trim, 0, 0, 0, pivot)
    wheel.rotation.z = Math.PI / 2
    mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.34, 24), leather, 0, 0, 0, wheel) // whitewall
    mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 20), chrome, 0, 0, 0, wheel)
    mesh(box(0.34, 0.38, 0.07), trim, 0, 0, 0, wheel)
    bake(wheel)
    group.add(pivot)
    wheels.push(wheel)
    if (i < 2) steer.push(pivot)
  })
  return { group, wheels, steer, tail, head }
}

export function setCarLights(car, night, braking = false) {
  car.head.color.set('#fff4dc').multiplyScalar(0.55 + night * 2.6)
  car.tail.color.set('#ff2d3f').multiplyScalar(braking ? 3.5 : 0.45 + night)
}

const MAX = 30

// Arcade handling: throttle along the nose, sideways grip that the handbrake releases.
export function drive(car, { throttle, steer, brake }, dt) {
  const fx = Math.sin(car.heading)
  const fz = Math.cos(car.heading)
  let forward = car.vx * fx + car.vz * fz
  let side = car.vx * -fz + car.vz * fx
  const braking = throttle !== 0 && Math.sign(throttle) !== Math.sign(forward) && Math.abs(forward) > 0.5
  forward += throttle * (braking ? 34 : 19) * dt
  forward *= Math.exp(-(brake ? 1.6 : throttle ? 0.35 : 1.1) * dt)
  forward = THREE.MathUtils.clamp(forward, -10, MAX)
  side *= Math.exp(-(brake ? 1.3 : 8) * dt)
  car.heading -= steer * THREE.MathUtils.clamp(forward / 9, -1, 1) * (brake ? 2.9 : 2) * dt
  car.vx = fx * forward - fz * side
  car.vz = fz * forward + fx * side
  car.x += car.vx * dt
  car.z += car.vz * dt
  return { forward, side, braking: braking || brake }
}

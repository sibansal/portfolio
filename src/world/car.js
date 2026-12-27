// A long 80s-style convertible, so the wanderer can be seen sitting in it.
import * as THREE from 'three'
import { mat, mesh } from './builders'

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
const lamp = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })

export function carModel(color) {
  const group = new THREE.Group()
  const paint = mat(color, { metalness: 0.7, roughness: 0.25, flatShading: false })
  const trim = mat('#12151f', { metalness: 0.4, roughness: 0.4 })
  mesh(box(2.1, 0.42, 4), paint, 0, 0.66, 0, group)
  const chrome = mat('#e8ecf6', { metalness: 1, roughness: 0.15 })
  mesh(box(2.2, 0.18, 0.22), chrome, 0, 0.56, 2.08, group)
  mesh(box(2.2, 0.18, 0.22), chrome, 0, 0.56, -2.08, group)
  mesh(box(2.14, 0.06, 3.9), chrome, 0, 0.74, 0, group).scale.x = 1.002
  ;[-0.98, 0.98].forEach((x) => mesh(box(0.14, 0.22, 0.9), paint, x, 1.33, -1.55, group)) // tail fins
  mesh(box(1.96, 0.32, 1.3), paint, 0, 1, 1.32, group) // bonnet
  mesh(box(1.96, 0.42, 0.85), paint, 0, 1.04, -1.56, group) // boot
  ;[-0.96, 0.96].forEach((x) => mesh(box(0.18, 0.36, 1.8), paint, x, 1.02, -0.22, group))
  const screen = mesh(box(1.8, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.3, metalness: 0.9, roughness: 0.05 }), 0, 1.42, 0.64, group)
  screen.rotation.x = -0.45
  ;[-0.45, 0.45].forEach((x) => mesh(box(0.66, 0.66, 0.18), trim, x, 1.16, -1.06, group))
  mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 14), trim, 0.45, 1.26, 0.4, group).rotation.x = -0.4
  ;[-0.68, 0.68].forEach((x) => mesh(box(0.45, 0.16, 0.06), lamp('#dff3ff', 2.6), x, 0.78, 2.02, group))
  const tail = lamp('#ff2d4a', 1.4)
  ;[-0.68, 0.68].forEach((x) => mesh(box(0.5, 0.14, 0.06), tail, x, 0.82, -2.02, group))
  const neon = mesh(box(2.16, 0.07, 3.6), lamp(color, 2), 0, 0.44, 0, group)
  neon.castShadow = false

  const wheels = []
  const steer = []
  ;[[-1.05, 1.3], [1.05, 1.3], [-1.05, -1.3], [1.05, -1.3]].forEach(([x, z], i) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.46, z)
    const wheel = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 14), trim, 0, 0, 0, pivot)
    wheel.rotation.z = Math.PI / 2
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.38, 14), mat('#fdf6ee'), 0, 0, 0, wheel) // whitewall
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 10), chrome, 0, 0, 0, wheel)
    mesh(box(0.3, 0.42, 0.06), trim, 0, 0, 0, wheel)
    group.add(pivot)
    wheels.push(wheel)
    if (i < 2) steer.push(pivot)
  })
  return { group, wheels, steer, tail }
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

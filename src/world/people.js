// Jointed people built from capsules: the wanderer and everyone behind a wheel.
import * as THREE from 'three'
import { mat, mesh } from './builders'
import { bake } from './bake'

const capsule = (r, length) => new THREE.CapsuleGeometry(r, length, 4, 12)
const sphere = (r) => new THREE.SphereGeometry(r, 16, 12)
const soft = (color) => mat(color, { roughness: 0.75 })
const HIP = 0.95

const LOOKS = {
  skin: ['#f1c7a5', '#d9a078', '#b57a54', '#8a5638', '#f5d3b8'],
  hair: ['#1c1412', '#3a2416', '#6b4424', '#b98a4a', '#2b2b30'],
  shirt: ['#2fa6a0', '#e2557b', '#f0b34a', '#4a6fd0', '#f4f1ea', '#7a54b8', '#d9534a'],
  pants: ['#2a3148', '#4b4038', '#23262e', '#5a6f8f'],
}
const pick = (list, i) => list[i % list.length]
export const look = (i) => ({
  skin: pick(LOOKS.skin, i * 3 + 1),
  hair: pick(LOOKS.hair, i * 2),
  shirt: pick(LOOKS.shirt, i),
  pants: pick(LOOKS.pants, i + 1),
  longHair: i % 3 === 1,
  shades: i % 4 === 2,
})

export function person({ skin, hair, shirt, pants, longHair, shades }) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  const legs = []
  const knees = []
  ;[-0.17, 0.17].forEach((x) => {
    const hip = new THREE.Group()
    hip.position.set(x, HIP, 0)
    mesh(capsule(0.13, 0.26), soft(pants), 0, -0.23, 0, hip)
    const knee = new THREE.Group()
    knee.position.y = -0.46
    mesh(capsule(0.11, 0.26), soft(pants), 0, -0.21, 0, knee)
    mesh(capsule(0.1, 0.14), soft('#2b1f1a'), 0, -0.43, 0.08, knee).rotation.x = Math.PI / 2
    hip.add(knee)
    body.add(hip)
    legs.push(hip)
    knees.push(knee)
  })

  mesh(capsule(0.28, 0.34), soft(shirt), 0, 1.3, 0, body).scale.z = 0.72
  mesh(capsule(0.24, 0.08), soft(pants), 0, 1, 0, body).scale.z = 0.75
  mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 12), soft(skin), 0, 1.72, 0, body)

  const head = new THREE.Group()
  head.position.y = 1.95
  body.add(head)
  mesh(sphere(0.23), soft(skin), 0, 0, 0, head).scale.set(0.95, 1.08, 1)
  mesh(new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), soft(hair), 0, 0.04, -0.015, head).rotation.x = -0.28
  if (longHair) mesh(capsule(0.19, 0.2), soft(hair), 0, -0.1, -0.1, head).scale.z = 0.6
  ;[-0.085, 0.085].forEach((x) => mesh(sphere(0.028), soft('#171310'), x, 0.02, 0.215, head))
  mesh(sphere(0.038), soft(skin), 0, -0.04, 0.225, head)
  if (shades) mesh(new THREE.BoxGeometry(0.34, 0.075, 0.03), mat('#10131a', { metalness: 0.9, roughness: 0.15 }), 0, 0.025, 0.235, head)

  const arms = [-0.39, 0.39].map((x) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(x, 1.52, 0)
    mesh(capsule(0.095, 0.2), soft(shirt), 0, -0.17, 0, shoulder)
    mesh(capsule(0.075, 0.26), soft(skin), 0, -0.48, 0, shoulder)
    mesh(sphere(0.085), soft(skin), 0, -0.68, 0, shoulder)
    body.add(shoulder)
    return shoulder
  })

  bake(root)
  return { root, body, head, legs, knees, arms }
}

// Fold into a car seat; `driving` reaches for the wheel.
export function sitPose(p, driving) {
  p.body.position.y = 0
  p.legs.forEach((leg) => { leg.rotation.x = -1.45 })
  p.knees.forEach((knee) => { knee.rotation.x = 1.3 })
  p.arms.forEach((arm, i) => { arm.rotation.set(driving ? -1.05 : -0.35, 0, driving ? (i ? -0.12 : 0.12) : 0) })
  p.head.rotation.set(0, 0, 0)
}
export function standPose(p) {
  p.legs.forEach((leg) => { leg.rotation.x = 0 })
  p.knees.forEach((knee) => { knee.rotation.x = 0 })
  p.arms.forEach((arm) => arm.rotation.set(0, 0, 0))
  p.head.rotation.set(0, 0, 0)
}

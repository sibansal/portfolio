// Physics toys: a particle system, wave-simulated pools and knock-about objects.
import * as THREE from 'three'
import { pools } from './layout'
import { mat, mesh } from './builders'
import { canvasTexture } from './textures'

// Sparks, droplets and smoke share one buffer. Each has gravity, drag and can bounce.
export function createParticles(scene, max) {
  const pos = new Float32Array(max * 3)
  const col = new Float32Array(max * 4)
  const size = new Float32Array(max)
  const list = Array.from({ length: max }, () => ({ life: 0 }))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('tint', new THREE.BufferAttribute(col, 4))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { scale: { value: 600 } },
    vertexShader: `
      attribute vec4 tint; attribute float size; uniform float scale; varying vec4 vTint;
      void main(){
        vTint = tint;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(vTint.rgb, vTint.a * (1.0 - d * d));
        #include <colorspace_fragment>
      }`,
  })
  const points = new THREE.Points(geo, material)
  points.frustumCulled = false
  scene.add(points)
  let next = 0
  const tmp = new THREE.Color()

  return {
    material,
    emit({ x, y, z, vx = 0, vy = 0, vz = 0, color, size: s = 0.2, life = 1, gravity = 9.8, drag = 0.2, bounce = 0.35, alpha = 1, glow = 1.5 }) {
      const p = list[next]
      next = (next + 1) % max
      tmp.set(color).multiplyScalar(glow)
      Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, gravity, drag, bounce, alpha, s, r: tmp.r, g: tmp.g, b: tmp.b })
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = list[i]
        if (p.life <= 0) {
          size[i] = 0
          continue
        }
        p.life -= dt
        const k = Math.exp(-p.drag * dt)
        p.vx *= k
        p.vz *= k
        p.vy = p.vy * k - p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        if (p.y < 0.05 && p.vy < 0) {
          p.y = 0.05
          p.vy *= -p.bounce
          p.vx *= 0.7
          p.vz *= 0.7
        }
        const fade = Math.max(0, p.life / p.max)
        pos.set([p.x, p.y, p.z], i * 3)
        col.set([p.r, p.g, p.b, p.alpha * Math.min(1, fade * 2)], i * 4)
        size[i] = p.s
      }
      geo.attributes.position.needsUpdate = true
      geo.attributes.tint.needsUpdate = true
      geo.attributes.size.needsUpdate = true
    },
  }
}

// A height-field fluid: each cell is pulled towards its neighbours, so ripples
// travel, reflect off the rim and interfere.
function createPool(scene, { x, z, r }, n) {
  let now = new Float32Array(n * n)
  let prev = new Float32Array(n * n)
  const inside = new Uint8Array(n * n)
  const cell = (r * 2) / (n - 1)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      inside[j * n + i] = i > 0 && j > 0 && i < n - 1 && j < n - 1 && Math.hypot(i * cell - r, j * cell - r) < r ? 1 : 0
    }
  }
  const geo = new THREE.PlaneGeometry(r * 2, r * 2, n - 1, n - 1).rotateX(-Math.PI / 2)
  const position = geo.attributes.position
  const colors = new Float32Array(n * n * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  // drop the triangles outside the circular basin
  const index = []
  const all = geo.index.array
  for (let i = 0; i < all.length; i += 3) {
    const tri = [all[i], all[i + 1], all[i + 2]]
    if (tri.every((v) => Math.hypot(position.getX(v), position.getZ(v)) <= r + cell * 0.5)) index.push(...tri)
  }
  geo.setIndex(index)
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.08, transparent: true, opacity: 0.92, envMapIntensity: 1.8 }))
  water.position.set(x, 0.32, z)
  water.frustumCulled = false
  scene.add(water)
  const rim = mesh(new THREE.TorusGeometry(r + 0.15, 0.22, 8, 64), mat('#38415a', { metalness: 0.6, roughness: 0.3 }), x, 0.2, z, scene)
  rim.rotation.x = Math.PI / 2
  const edge = new THREE.Mesh(new THREE.TorusGeometry(r + 0.4, 0.05, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#38e1ff').multiplyScalar(2) }))
  edge.rotation.x = Math.PI / 2
  edge.position.set(x, 0.1, z)
  scene.add(edge)

  return {
    x,
    z,
    r,
    disturb(wx, wz, radius, amount) {
      const ci = Math.round((wx - x + r) / cell)
      const cj = Math.round((wz - z + r) / cell)
      const span = Math.ceil(radius / cell)
      for (let j = cj - span; j <= cj + span; j++) {
        for (let i = ci - span; i <= ci + span; i++) {
          if (i < 0 || j < 0 || i >= n || j >= n || !inside[j * n + i]) continue
          const d = Math.hypot(i - ci, j - cj) / (span || 1)
          if (d <= 1) now[j * n + i] -= amount * (Math.cos(d * Math.PI) * 0.5 + 0.5)
        }
      }
    },
    step() {
      for (let k = 0; k < n * n; k++) {
        if (!inside[k]) continue
        // outside cells mirror this one, which makes waves bounce off the wall
        const h = now[k]
        const sum = (inside[k - 1] ? now[k - 1] : h) + (inside[k + 1] ? now[k + 1] : h) + (inside[k - n] ? now[k - n] : h) + (inside[k + n] ? now[k + n] : h)
        prev[k] = (sum / 2 - prev[k]) * 0.986
      }
      ;[now, prev] = [prev, now]
    },
    draw() {
      for (let k = 0; k < n * n; k++) {
        const h = THREE.MathUtils.clamp(now[k], -0.28, 0.5)
        position.setY(k, h)
        const crest = Math.min(1, Math.abs(h) * 7)
        colors[k * 3] = 0.015 + crest * 0.15
        colors[k * 3 + 1] = 0.12 + crest * 0.6
        colors[k * 3 + 2] = 0.22 + crest * 0.7
      }
      position.needsUpdate = true
      geo.attributes.color.needsUpdate = true
      geo.computeVertexNormals()
    },
  }
}

export const createPools = (scene, lowPower) => pools.map((p) => createPool(scene, p, lowPower ? 44 : 80))

// Cones and balls that get knocked flying by the wanderer or a car.
export function createProps(scene, spots) {
  const stripe = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(0.7) })
  const skin = canvasTexture(256, 128, (g, w, h) => {
    ;['#e8413c', '#ffffff', '#2a7fd4', '#ffffff', '#f5c22b', '#ffffff'].forEach((c, i) => {
      g.fillStyle = c
      g.fillRect((i * w) / 6, 0, w / 6 + 1, h)
    })
  })
  const beachBall = new THREE.MeshStandardMaterial({ map: skin, roughness: 0.35 })
  return spots.map(({ x, z, ball }) => {
    const group = new THREE.Group()
    if (ball) {
      mesh(new THREE.SphereGeometry(0.42, 24, 16), beachBall, 0, 0, 0, group)
    } else {
      mesh(new THREE.ConeGeometry(0.36, 0.95, 10), mat('#ff7a2f', { emissive: '#7a2a00' }), 0, 0, 0, group)
      mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.14, 10), stripe, 0, 0, 0, group)
    }
    scene.add(group)
    const r = ball ? 0.42 : 0.45
    group.position.set(x, r, z)
    return { group, r, ball, x, y: r, z, vx: 0, vy: 0, vz: 0 }
  })
}

export function stepProps(props, movers, circles, boxes, collide, dt, onHit) {
  for (const p of props) {
    for (const m of movers) {
      const dx = p.x - m.x
      const dz = p.z - m.z
      const d = Math.hypot(dx, dz)
      const min = p.r + m.r
      if (d >= min || d < 0.001 || p.y > 2.2) continue
      const nx = dx / d
      const nz = dz / d
      const push = Math.max(0, (m.vx - p.vx) * nx + (m.vz - p.vz) * nz)
      if (push > 1) onHit(Math.min(1, push / 12))
      p.vx += nx * (push * 1.3 + 1)
      p.vz += nz * (push * 1.3 + 1)
      p.vy += Math.min(9, push * (p.ball ? 0.45 : 0.3))
      p.x = m.x + nx * min
      p.z = m.z + nz * min
    }
    p.vy -= 18 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.z += p.vz * dt
    if (p.y <= p.r) {
      if (p.vy < -3) onHit(Math.min(0.5, -p.vy / 20))
      p.y = p.r
      p.vy = p.vy < -2 ? -p.vy * (p.ball ? 0.7 : 0.35) : 0
      const friction = Math.exp(-(p.ball ? 0.6 : 3.5) * dt)
      p.vx *= friction
      p.vz *= friction
    }
    const hit = collide(p, p.r, circles, boxes)
    if (hit) {
      const into = p.vx * hit.x + p.vz * hit.z
      if (into < 0) {
        p.vx -= 1.7 * into * hit.x
        p.vz -= 1.7 * into * hit.z
      }
    }
    const speed = Math.hypot(p.vx, p.vz)
    p.group.position.set(p.x, p.y, p.z)
    if (speed > 0.05) {
      p.group.rotation.x += (p.vz * dt) / p.r
      p.group.rotation.z -= (p.vx * dt) / p.r
    }
    // a resting cone stands back up
    if (!p.ball && speed < 0.4 && p.y <= p.r + 0.01) {
      p.group.rotation.x *= 0.9
      p.group.rotation.z *= 0.9
    }
  }
}

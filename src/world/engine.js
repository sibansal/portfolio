// The 3D world: scene, movement, driving, camera, effects and discovery detection.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ISLAND_RADIUS, SPAWN, stops, zones } from './content'
import { build, glow, label, mesh, wanderer } from './builders'
import { createAudio } from './audio'
import { buildCity, skyDome } from './city'
import { carModel, drive } from './car'
import { createParticles, createPools, createProps, stepProps } from './fx'
import { collide, pools as poolSpots } from './layout'

const WALK = 8
const RUN = 14
const STEP = 1 / 60

// deterministic scatter so the city looks the same on every visit
function seeded(seed) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const PARKED = [
  { x: 5.5, z: 8, heading: Math.PI, color: '#ff5fa2' },
  { x: 3.5, z: -31, heading: Math.PI, color: '#35d6c8' },
  { x: -30, z: 6, heading: -Math.PI / 2, color: '#fff0c2' },
]

export function createWorld(container, { onNearby, onZone, onInteract, onCar, lowPower, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, powerPreference: 'high-performance' })
  const ratio = Math.min(window.devicePixelRatio, lowPower ? 1.4 : 1.75)
  renderer.setPixelRatio(ratio)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = !lowPower
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.domElement.style.touchAction = 'none'
  renderer.domElement.style.display = 'block'
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#a04a7e', 75, 290)
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 600)
  scene.add(skyDome())

  // a few coloured panels give glass, paint and water something to reflect
  const studio = new THREE.Scene()
  studio.background = new THREE.Color('#4a2360')
  ;[['#2ff3e0', 8, 3, 4], ['#ff4fa3', -8, 2, 3], ['#ffc46b', 0, 2, -8], ['#b46bff', -3, 8, 2]].forEach(([c, x, y, z]) => {
    const panel = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) }))
    panel.position.set(x, y, z)
    studio.add(panel)
  })
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(studio, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.7
  pmrem.dispose()

  scene.add(new THREE.HemisphereLight('#ffb3d0', '#4a3a78', 1.5))
  const sun = new THREE.DirectionalLight('#ffb27a', 2)
  sun.castShadow = !lowPower
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 100 })
  scene.add(sun, sun.target)
  ;[['#2ff3e0', -9, -6], ['#ff4fa3', 9, 6]].forEach(([c, x, z]) => {
    const l = new THREE.PointLight(c, 45, 26, 2)
    l.position.set(x, 6, z)
    scene.add(l)
  })

  const audio = createAudio()
  const rand = seeded(7)
  const city = buildCity(scene, { rand, lowPower })
  const pools = createPools(scene, lowPower)
  const particles = createParticles(scene, lowPower ? 1200 : 3500)

  const zoneTitles = zones.map((z) => {
    const title = label(z.name, z.color, 2.2)
    title.position.set(z.x, 11, z.z)
    scene.add(title)
    return { sprite: title, zone: z }
  })

  // landmarks
  const colliders = [...city.circles]
  const items = stops.map((stop) => {
    const model = build(stop)
    model.group.position.set(stop.x, 0, stop.z)
    scene.add(model.group)
    colliders.push({ x: stop.x, z: stop.z, r: model.radius })
    const name = label(stop.title, zones.find((z) => z.id === stop.zone).color, 0.85)
    name.position.set(stop.x, model.height, stop.z)
    scene.add(name)
    const marker = mesh(new THREE.OctahedronGeometry(0.28), glow('#ffb648', 1.8), stop.x, model.height + 1, stop.z, scene)
    marker.castShadow = false
    return { stop, model, name, marker, reach: model.radius + 2.4 }
  })

  const spots = [
    ...Array.from({ length: 9 }, (_, i) => ({ x: -9 + (i % 3) * 1.1, z: 6 + Math.floor(i / 3) * 1.1 })),
    ...[[-4, 14], [0, 15.5], [4, 14]].map(([x, z], i) => ({ x, z, ball: true, color: ['#38e1ff', '#ff4fa3', '#4dffb0'][i] })),
    ...[[2, -20], [-2, -22], [26, -19], [31, 6], [-2, 30], [2, 33], [-24, 2], [-20, -18]].map(([x, z], i) => ({ x, z, ball: i % 3 === 0, color: '#a98bff' })),
  ]
  const props = createProps(scene, spots)

  const cars = PARKED.map((p) => {
    const model = carModel(p.color)
    scene.add(model.group)
    model.group.position.set(p.x, 0, p.z)
    model.group.rotation.y = p.heading
    return { ...model, x: p.x, z: p.z, heading: p.heading, vx: 0, vz: 0 }
  })
  const headlight = new THREE.SpotLight('#dff0ff', 220, 45, 0.55, 0.6, 1.8)
  headlight.position.set(0, 1.4, 1.8)
  headlight.target.position.set(0, 0, 14)
  cars[0].group.add(headlight, headlight.target)

  // wanderer
  const hero = wanderer()
  hero.root.position.set(SPAWN.x, 0, SPAWN.z)
  hero.root.rotation.y = Math.PI
  scene.add(hero.root)

  const composer = lowPower ? null : new EffectComposer(renderer)
  if (composer) {
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.4, 0.9))
    composer.addPass(new OutputPass())
  }

  const keys = new Set()
  const stick = { x: 0, y: 0 }
  const cam = { yaw: 0, pitch: 0.3, dist: 12, dragged: 0 }
  const look = new THREE.Vector3(SPAWN.x, 1.5, SPAWN.z)
  let velY = 0
  let stride = 0
  let paused = false
  let nearby = null
  let zoneId = null
  let riding = null
  let nearCar = null
  let carState = ''
  let handbrake = false
  let celebrating = 0

  const jump = () => {
    if (paused || riding || hero.root.position.y > 0) return
    velY = 8
    audio.play('jump')
  }

  const sit = (car) => {
    riding = car
    audio.play('door')
    audio.play('ignition')
    car.group.add(hero.root, headlight, headlight.target)
    hero.root.position.set(0.45, 0.28, -0.6)
    hero.root.rotation.set(0, 0, 0)
    hero.body.position.y = 0
    hero.lamp.intensity = 1
    hero.legs.forEach((leg) => { leg.rotation.x = -1.5 })
    hero.arms.forEach((arm) => { arm.rotation.x = -1.15 })
  }
  const standUp = () => {
    const car = riding
    audio.play('door')
    riding = null
    hero.lamp.intensity = 6
    scene.add(hero.root)
    // step out on the driver's side
    const pos = hero.root.position
    pos.set(car.x + Math.cos(car.heading) * 2.1, 0, car.z - Math.sin(car.heading) * 2.1)
    collide(pos, 0.45, colliders, city.boxes)
    hero.root.rotation.set(0, car.heading, 0)
    car.vx = car.vz = 0
    velY = 0
  }
  const toggleCar = () => {
    if (paused) return
    if (riding) standUp()
    else if (nearCar) sit(nearCar)
  }

  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const onControl = e.target.closest?.('button, a')
    if (paused || (onControl && (e.code === 'Space' || e.code === 'Enter'))) return
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault()
    keys.add(e.code)
    if (e.code === 'Space') jump()
    if (e.code === 'KeyF' && !e.repeat) toggleCar()
    if (e.code === 'KeyH' && !e.repeat && riding) audio.play('horn')
    if ((e.code === 'KeyE' || e.code === 'Enter') && nearby && !e.repeat) onInteract(nearby)
  }
  const onKeyUp = (e) => keys.delete(e.code)
  const onBlur = () => keys.clear()

  const pointers = new Map()
  let pinch = 0
  const zoom = (d) => { cam.dist = THREE.MathUtils.clamp(cam.dist + d, 6, 24) }
  const onPointerDown = (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    renderer.domElement.setPointerCapture(e.pointerId)
    pinch = 0
  }
  const onPointerMove = (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    const next = { x: e.clientX, y: e.clientY }
    pointers.set(e.pointerId, next)
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch) zoom((pinch - d) * 0.05)
      pinch = d
      return
    }
    cam.dragged = 1.5
    cam.yaw -= (next.x - prev.x) * 0.006
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + (next.y - prev.y) * 0.004, 0.12, 1.2)
  }
  const onPointerUp = (e) => {
    pointers.delete(e.pointerId)
    pinch = 0
  }
  const onWheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY * 0.01)
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  const el = renderer.domElement
  el.addEventListener('pointerdown', onPointerDown)
  el.addEventListener('pointermove', onPointerMove)
  el.addEventListener('pointerup', onPointerUp)
  el.addEventListener('pointercancel', onPointerUp)
  el.addEventListener('wheel', onWheel, { passive: false })

  const resize = () => {
    const w = container.clientWidth
    const h = container.clientHeight || 1
    renderer.setSize(w, h)
    composer?.setPixelRatio(ratio)
    composer?.setSize(w, h)
    camera.aspect = w / h
    camera.fov = w < h ? 68 : 55
    camera.updateProjectionMatrix()
    particles.material.uniforms.scale.value = (h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360))
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  const burst = (x, y, z, color, count, power) => {
    if (count > 50) audio.play('firework', 1, 0.15)
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(power * (0.4 + Math.random() * 0.6))
      particles.emit({ x, y, z, vx: v.x, vy: v.y + power * 0.35, vz: v.z, color, size: 0.22, life: 0.9 + Math.random(), gravity: 7, drag: 0.9, glow: 3 })
    }
  }

  // one fixed step of everything that must behave the same at any frame rate
  let tick = 0
  const walker = { x: 0, z: 0, vx: 0, vz: 0, r: 0.5 }
  let wet = false
  const simulate = () => {
    tick++
    const pos = hero.root.position
    if (!reducedMotion) {
      // fountains in the middle of each pool; droplets ripple the water where they land
      poolSpots.forEach((p, i) => {
        for (let k = 0; k < (lowPower ? 1 : 3); k++) {
          const a = Math.random() * Math.PI * 2
          const out = 0.6 + Math.random() * 1.6
          particles.emit({ x: p.x, y: 0.5, z: p.z, vx: Math.cos(a) * out, vy: 7 + Math.random() * 2.5, vz: Math.sin(a) * out, color: '#7fdcff', size: 0.16, life: 1.45, drag: 0.15, bounce: 0, alpha: 0.75 })
        }
        if (tick % 7 === 0) {
          const a = Math.random() * Math.PI * 2
          const d = 1 + Math.random() * 2.4
          pools[i].disturb(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.5, 0.07)
        }
      })
    }
    const body = riding || walker
    const speed = Math.hypot(body.vx, body.vz)
    const inWater = (riding || pos.y <= 0.4) && poolSpots.some((p) => Math.hypot(body.x - p.x, body.z - p.z) < p.r)
    // a big splash on the way in, then lighter slosh while moving through
    if (inWater && !wet) audio.play('splash', riding ? 1 : 0.6, 0.3)
    else if (inWater && speed > 1) audio.play('splash', riding ? 0.5 : 0.25, riding ? 0.35 : 0.45)
    wet = inWater
    pools.forEach((pool) => {
      if (speed < 1 || Math.hypot(body.x - pool.x, body.z - pool.z) > pool.r || (!riding && pos.y > 0.4)) return
      pool.disturb(body.x, body.z, riding ? 1.7 : 0.7, Math.min(0.11, speed * 0.008))
      for (let i = 0; i < Math.min(6, speed / 4); i++) {
        particles.emit({ x: body.x + (Math.random() - 0.5) * 2, y: 0.4, z: body.z + (Math.random() - 0.5) * 2, vx: body.vx * 0.25 + (Math.random() - 0.5) * 3, vy: 2 + Math.random() * (speed / 5), vz: body.vz * 0.25 + (Math.random() - 0.5) * 3, color: '#a8e8ff', size: 0.2, life: 0.8, bounce: 0 })
      }
    })
    pools.forEach((pool) => {
      if (Math.hypot(pos.x - pool.x, pos.z - pool.z) < 90 || riding) pool.step()
    })
    if (celebrating > 0 && tick % 24 === 0) {
      celebrating--
      burst(body.x + (Math.random() - 0.5) * 24, 10 + Math.random() * 7, body.z + (Math.random() - 0.5) * 24, ['#38e1ff', '#ff4fa3', '#ffc14d', '#4dffb0'][celebrating % 4], 90, 9)
    }
    particles.update(STEP)
  }

  let last = performance.now()
  let time = 0
  let lag = 0
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    time += dt
    const down = (...codes) => codes.some((c) => keys.has(c))
    const pos = hero.root.position

    let ix = stick.x + (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0)
    let iz = stick.y + (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0)
    if (down('KeyQ')) { cam.yaw += dt * 1.8; cam.dragged = 1 }
    if (down('KeyR')) { cam.yaw -= dt * 1.8; cam.dragged = 1 }
    cam.dragged = Math.max(0, cam.dragged - dt)

    const motion = reducedMotion ? 0 : time
    city.update(motion, reducedMotion ? 0 : dt)

    if (riding) {
      const car = riding
      const input = paused
        ? { throttle: 0, steer: 0, brake: true }
        : { throttle: THREE.MathUtils.clamp(-iz, -1, 1), steer: THREE.MathUtils.clamp(ix, -1, 1), brake: handbrake || down('Space') }
      const state = drive(car, input, dt)
      const before = Math.hypot(car.vx, car.vz)
      // two circles, nose and tail, approximate the body
      for (const end of [1.2, -1.2]) {
        const probe = { x: car.x + Math.sin(car.heading) * end, z: car.z + Math.cos(car.heading) * end }
        const from = { ...probe }
        const others = [...colliders, ...city.traffic, ...cars.filter((c) => c !== car).map((c) => ({ x: c.x, z: c.z, r: 1.6 }))]
        const hit = collide(probe, 1.1, others, city.boxes)
        if (!hit) continue
        car.x += probe.x - from.x
        car.z += probe.z - from.z
        const into = car.vx * hit.x + car.vz * hit.z
        if (into < 0) {
          car.vx -= 1.4 * into * hit.x
          car.vz -= 1.4 * into * hit.z
          if (into < -3) audio.play('crash', Math.min(1, -into / 18), 0.25)
          if (before > 6) burst(probe.x - hit.x, 0.9, probe.z - hit.z, '#ffb648', 18, 5)
        }
      }
      const edge = Math.hypot(car.x, car.z)
      if (edge > ISLAND_RADIUS - 1) {
        car.x *= (ISLAND_RADIUS - 1) / edge
        car.z *= (ISLAND_RADIUS - 1) / edge
        car.vx *= 0.5
        car.vz *= 0.5
      }
      car.group.position.set(car.x, 0, car.z)
      car.group.rotation.y = car.heading
      car.wheels.forEach((w) => w.rotateY(state.forward * dt * 2.1))
      car.steer.forEach((s) => { s.rotation.y = -input.steer * 0.45 })
      car.tail.color.set('#ff2d4a').multiplyScalar(state.braking ? 4 : 1.4)
      audio.drive(true, Math.min(1, Math.abs(state.forward) / 30), input.throttle, Math.min(1, Math.max(0, Math.abs(state.side) - 3) / 6))
      // tyre smoke when sliding
      if (Math.abs(state.side) > 4) {
        particles.emit({ x: car.x - Math.sin(car.heading) * 1.6, y: 0.2, z: car.z - Math.cos(car.heading) * 1.6, vx: (Math.random() - 0.5) * 2, vy: 1.4, vz: (Math.random() - 0.5) * 2, color: '#9aa4c4', size: 0.9, life: 0.7, gravity: -0.5, drag: 1.5, alpha: 0.3, glow: 0.6 })
      }
      // swing in behind the car unless the player is looking around
      if (!cam.dragged && state.forward > -1) {
        const turn = car.heading + Math.PI - cam.yaw
        cam.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3.5)
      }
    } else {
      const amount = paused ? 0 : Math.min(Math.hypot(ix, iz), 1)
      walker.vx = walker.vz = 0
      if (amount > 0.05) {
        const len = Math.hypot(ix, iz)
        ix /= len
        iz /= len
        const sin = Math.sin(cam.yaw)
        const cos = Math.cos(cam.yaw)
        const dx = ix * cos + iz * sin
        const dz = iz * cos - ix * sin
        const speed = (down('ShiftLeft', 'ShiftRight') ? RUN : WALK) * amount
        walker.vx = dx * speed
        walker.vz = dz * speed
        pos.x += walker.vx * dt
        pos.z += walker.vz * dt
        const turn = Math.atan2(dx, dz) - hero.root.rotation.y
        hero.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14)
        const before = Math.floor(stride / Math.PI)
        stride += speed * dt * 1.4
        if (pos.y === 0 && Math.floor(stride / Math.PI) !== before) audio.play('step')
        // follow the walking direction when steering sideways
        cam.yaw -= ix * dt * 0.7 * amount
      }
      collide(pos, 0.45, [...colliders, ...city.traffic, ...cars.map((c) => ({ x: c.x, z: c.z, r: 1.5 }))], city.boxes)
      const edge = Math.hypot(pos.x, pos.z)
      if (edge > ISLAND_RADIUS) pos.multiplyScalar(ISLAND_RADIUS / edge)
      velY -= 24 * dt
      if (pos.y > 0 && pos.y + velY * dt <= 0 && velY < -4) audio.play('land')
      pos.y = Math.max(0, pos.y + velY * dt)
      if (pos.y === 0) velY = 0
      walker.x = pos.x
      walker.z = pos.z
      audio.drive(false)

      const swing = amount > 0.05 ? Math.sin(stride) * 0.7 : 0
      hero.legs[0].rotation.x = swing
      hero.legs[1].rotation.x = -swing
      hero.arms[0].rotation.x = -swing * 0.8
      hero.arms[1].rotation.x = swing * 0.4 - 0.25
      hero.body.position.y = amount > 0.05 ? Math.abs(Math.cos(stride)) * 0.08 : Math.sin(time * 2) * 0.02
    }

    const body = riding || walker
    stepProps(props, [{ x: body.x, z: body.z, vx: body.vx, vz: body.vz, r: riding ? 1.9 : 0.5 }], colliders, city.boxes, collide, dt, (strength) => audio.play('bounce', strength, 0.09))

    lag += dt
    while (lag >= STEP) {
      simulate()
      lag -= STEP
    }
    pools.forEach((pool) => pool.draw())
    audio.ambience(Math.max(0, ...poolSpots.map((p) => 1 - Math.hypot(body.x - p.x, body.z - p.z) / 26)))

    // chase camera, pulled in when a building would block the view
    const py = riding ? 0 : pos.y
    look.lerp(new THREE.Vector3(body.x, py * 0.5 + 1.8, body.z), 1 - Math.pow(riding ? 0.00001 : 0.001, dt))
    const reach = cam.dist + (riding ? Math.hypot(body.vx, body.vz) * 0.12 : 0)
    const dir = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch))
    let free = reach
    for (let d = 2; d < reach; d += 0.5) {
      const x = look.x + dir.x * d
      const y = look.y + dir.y * d
      const z = look.z + dir.z * d
      if (city.boxes.some((b) => y < b.h + 0.5 && Math.abs(x - b.x) < b.hw + 0.4 && Math.abs(z - b.z) < b.hd + 0.4)) {
        free = d - 0.6
        break
      }
    }
    camera.position.copy(look).addScaledVector(dir, free)
    camera.lookAt(look)
    sun.position.set(body.x - 26, 24, body.z + 14)
    sun.target.position.set(body.x, 0, body.z)

    let best = null
    let bestGap = Infinity
    items.forEach((item) => {
      const d = Math.hypot(body.x - item.stop.x, body.z - item.stop.z)
      item.model.update?.(motion)
      item.name.visible = d < 24
      item.marker.visible = d < 60
      item.marker.rotation.y = motion * 2
      const gap = d - item.reach - (riding ? 2 : 0)
      if (gap < 0 && gap < bestGap) {
        best = item
        bestGap = gap
      }
    })
    const id = best?.stop.id ?? null
    if (id !== nearby) {
      nearby = id
      onNearby(id)
    }
    nearCar = riding ? null : cars.find((c) => Math.hypot(pos.x - c.x, pos.z - c.z) < 4) ?? null
    const status = riding ? 'driving' : nearCar ? 'near' : ''
    if (status !== carState) {
      carState = status
      onCar(status)
    }
    const here = zones.find((z) => Math.hypot(body.x - z.x, body.z - z.z) < (z.id === 'home' ? 15 : 14))?.id ?? null
    if (here !== zoneId) {
      zoneId = here
      onZone(here)
    }
    // zone names are signposts for afar; up close the HUD already says where you are
    zoneTitles.forEach(({ sprite, zone }) => {
      sprite.visible = Math.hypot(body.x - zone.x, body.z - zone.z) > 24
    })
    if (composer) composer.render()
    else renderer.render(scene, camera)
  })

  let known = null
  return {
    jump,
    toggleCar,
    setMuted: audio.setMuted,
    chime: () => audio.play('discover'),
    setHandbrake(value) {
      handbrake = value
    },
    setPaused(value) {
      paused = value
      if (value) keys.clear()
    },
    setStick(x, y) {
      stick.x = x
      stick.y = y
    },
    markFound(ids) {
      items.forEach((item) => {
        const found = ids.includes(item.stop.id)
        item.marker.material = found ? glow('#4dffb0', 0.5) : glow('#ffb648', 1.8)
        item.marker.scale.setScalar(found ? 0.55 : 1)
        // fireworks for each new discovery
        if (found && known && !known.includes(item.stop.id) && !reducedMotion) {
          burst(item.stop.x, item.model.height + 1.5, item.stop.z, zones.find((z) => z.id === item.stop.zone).color, 110, 7)
        }
      })
      if (known && known.length < items.length && ids.length === items.length && !reducedMotion) celebrating = 30
      known = ids
    },
    travel(zoneTarget) {
      const z = zones.find((q) => q.id === zoneTarget)
      const len = Math.hypot(z.x, z.z)
      // arrive on the road, just short of the zone, looking into it
      const ux = len ? z.x / len : 0
      const uz = len ? z.z / len : -1
      const x = len ? z.x - ux * 12.5 : SPAWN.x
      const zz = len ? z.z - uz * 12.5 : SPAWN.z
      const heading = Math.atan2(ux, uz)
      if (riding) {
        Object.assign(riding, { x, z: zz, heading, vx: 0, vz: 0 })
      } else {
        hero.root.position.set(x, 0, zz)
        hero.root.rotation.y = heading
        walker.x = x
        walker.z = zz
      }
      cam.yaw = heading + Math.PI
      look.set(x, 1.8, zz)
    },
    position: () => (riding ? { x: riding.x, z: riding.z } : { x: hero.root.position.x, z: hero.root.position.z }),
    dispose() {
      renderer.setAnimationLoop(null)
      audio.dispose()
      observer.disconnect()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      // shared materials stay cached for the next visit; three re-uploads them on demand
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
      environment.dispose()
      composer?.passes.forEach((p) => p.dispose?.())
      composer?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      el.remove()
    },
  }
}

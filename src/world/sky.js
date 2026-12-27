// Sky dome with drifting clouds, a sun or moon, and stars after dark.
import * as THREE from 'three'

export function createSky() {
  const uniforms = {
    top: { value: new THREE.Color() },
    mid: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    night: { value: 0 },
    moon: { value: 0 },
    time: { value: 0 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top, mid, horizon, sunColor, sunDir;
      uniform float night, moon, time;
      varying vec3 v;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      float fbm(vec2 p){
        float a = 0.5, s = 0.0;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.3; a *= 0.5; }
        return s;
      }
      void main(){
        vec3 dir = normalize(v);
        float h = max(dir.y, 0.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.18, 0.8, h));
        float facing = max(dot(dir, sunDir), 0.0);
        // haze glowing around the light
        c += sunColor * (pow(facing, 8.0) * 0.22 + pow(facing, 90.0) * 0.4) * (1.0 - moon * 0.8);
        float disc = smoothstep(mix(0.99925, 0.99955, moon), mix(0.99945, 0.99968, moon), facing);
        float crater = 1.0 - moon * 0.35 * fbm(dir.xy * 140.0);
        c = mix(c, sunColor * mix(3.2, 1.5, moon) * crater, disc);
        // stars
        vec2 cell = vec2(atan(dir.z, dir.x), asin(dir.y)) * 180.0;
        float star = step(0.992, hash(floor(cell))) * smoothstep(0.45, 0.1, length(fract(cell) - 0.5));
        c += star * smoothstep(0.55, 1.0, night) * smoothstep(0.05, 0.3, h) * (0.6 + 0.4 * sin(time * 2.0 + hash(floor(cell)) * 40.0));
        // clouds on a flat layer high above
        vec2 uv = dir.xz / (dir.y + 0.12) * 1.6 + vec2(time * 0.008, time * 0.003);
        float cover = smoothstep(0.48, 0.82, fbm(uv)) * smoothstep(0.02, 0.2, dir.y);
        vec3 lit = mix(mix(horizon, vec3(1.0), 0.75), horizon * 0.9 + sunColor * 0.25, smoothstep(0.0, 0.5, night));
        lit = mix(lit, mid * 0.9 + 0.02, smoothstep(0.6, 1.0, night));
        lit += sunColor * pow(facing, 6.0) * 0.35 * (1.0 - night);
        c = mix(c, lit, cover * 0.85);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), material)
  mesh.frustumCulled = false
  return {
    mesh,
    apply(light) {
      uniforms.top.value.copy(light.top)
      uniforms.mid.value.copy(light.mid)
      uniforms.horizon.value.copy(light.horizon)
      uniforms.sunColor.value.copy(light.sun)
      uniforms.sunDir.value.copy(light.sunDir)
      uniforms.night.value = light.night
      uniforms.moon.value = light.isDay ? 0 : 1
    },
    tick(t) {
      uniforms.time.value = t
    },
  }
}

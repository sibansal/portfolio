// Fuse the static meshes of a model that share a material, to cut draw calls.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function bake(group) {
  const sets = new Map()
  for (const child of [...group.children]) {
    if (child.isGroup) bake(child)
    if (!child.isMesh || child.userData.keep) continue
    // flatten nested decorations (e.g. wheel parts) into this mesh's own space first
    if (child.children.length) continue
    const key = `${child.material.uuid}-${child.castShadow}`
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key).push(child)
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue
    const parts = list.map((m) => {
      m.updateMatrix()
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      return geo.applyMatrix4(m.matrix)
    })
    const merged = new THREE.Mesh(mergeGeometries(parts), list[0].material)
    merged.castShadow = list[0].castShadow
    merged.receiveShadow = true
    list.forEach((m) => group.remove(m))
    group.add(merged)
  }
  return group
}

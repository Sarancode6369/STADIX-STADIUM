import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3 } from 'three'
import { crowdUniforms } from '../../match/store.js'
import { BLOCKS } from '../geometry.js'
import { noRaycast } from '../shapes.jsx'
import { bakeImpostors, cardGeometry, makeCardMaterial } from './impostors.js'
import { flagGeometry, makeFlagMaterial, makePoleMaterial, makeScarfMaterial, poleGeometry, scarfGeometry } from './extras.js'
import { loadPeople, makeGeometry, makePersonMaterial, makePoseTexture } from './models.js'
import { fillStadium, makeFan, makeRandom } from './people.js'
import { useAsset } from '../../quality/useAsset.js'

// Detail by distance from the camera, in metres, with a ceiling on how many get it, comes from the
// graphics profile (quality/profiles.js). Beyond `mid`, and past the ceilings, a spectator is a
// picture of the same person.

/** An instanced mesh whose per-person data is rewritten as the camera moves. */
function batch(geometry, material, capacity) {
  const own = geometry.clone()
  own.boundingSphere = geometry.boundingSphere.clone()
  const fan = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage)
  const shirt = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage)
  own.setAttribute('aFan', fan)
  own.setAttribute('aShirt', shirt)
  const mesh = new InstancedMesh(own, material, capacity)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.raycast = noRaycast
  mesh.count = 0
  return mesh
}

function add(mesh, person, matrix = person.matrix) {
  const i = mesh.count++
  mesh.instanceMatrix.array.set(matrix, i * 16)
  mesh.geometry.attributes.aFan.array.set(person.fan, i * 4)
  mesh.geometry.attributes.aShirt.array.set(person.shirt, i * 3)
  const model = mesh.geometry.attributes.aModel
  if (model) model.array[i] = person.model
}

function commit(mesh) {
  mesh.visible = mesh.count > 0
  const { aFan, aShirt, aModel } = mesh.geometry.attributes
  for (const attribute of [mesh.instanceMatrix, aFan, aShirt, aModel].filter(Boolean)) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, Math.max(1, mesh.count) * attribute.itemSize)
    attribute.needsUpdate = true
  }
}

/** Where a scarf or a flag pole sits, relative to its holder's seat. */
function held(person, height, forward) {
  const matrix = Float32Array.from(person.matrix)
  const [x, y, z] = person.position
  matrix[12] = x - Math.sin(person.yaw) * forward
  matrix[13] = y + height * person.size
  matrix[14] = z - Math.cos(person.yaw) * forward
  return matrix
}

export default function Crowd({ exclude, limits, lod, neighbours, onLoaded }) {
  // A failed download still opens the stadium.
  const assets = useAsset('Spectators', loadPeople, onLoaded)
  const gl = useThree((state) => state.gl)

  const scene = useMemo(() => {
    if (!assets) return null
    const { manifest, blob, textures } = assets
    const models = manifest.people.map((person, index) => ({ ...person, index }))
    const made = []
    const keep = (thing) => (made.push(thing), thing)
    // Disposing an instanced mesh leaves its geometry behind, so both are listed.
    const keepMesh = (mesh) => (made.push(mesh.geometry), keep(mesh))
    const poses = models.map((model) => keep(makePoseTexture(blob, model, manifest)))
    const pictures = keep(bakeImpostors(gl, assets, poses, limits.atlas < 4096))
    const detailed = models.map((model) =>
      model.lods.map((lod, level) => {
        const geometry = keep(makeGeometry(blob, lod))
        const material = keep(makePersonMaterial(textures[model.index], poses[model.index], crowdUniforms))
        // Room is shared between the models, with some slack for an uneven mix.
        return keepMesh(batch(geometry, material, Math.ceil(((level ? limits.midMax : limits.nearMax) * 2) / models.length)))
      }),
    )
    const people = fillStadium(models, limits.share)
    const extra = (geometry, material, capacity) => keepMesh(batch(keep(geometry), keep(material), capacity))
    const holders = people.filter((p) => p.role === 2 || p.role === 3).length + 1
    const far = extra(cardGeometry(), makeCardMaterial(pictures, crowdUniforms), people.length + 200)
    const picture = new InstancedBufferAttribute(new Float32Array(people.length + 200), 1).setUsage(DynamicDrawUsage)
    far.geometry.setAttribute('aModel', picture)
    const scarves = extra(scarfGeometry(), makeScarfMaterial(crowdUniforms), holders)
    const flags = extra(flagGeometry(), makeFlagMaterial(crowdUniforms), holders)
    const poles = extra(poleGeometry(), makePoleMaterial(crowdUniforms), holders)
    const byBlock = new Map(BLOCKS.map((b) => [b.key, b]))
    return { models, detailed, people, far, scarves, flags, poles, made, byBlock }
  }, [assets, limits, gl])

  useEffect(() => { if (scene) onLoaded?.() }, [scene, onLoaded])

  useEffect(() => () => scene?.made.forEach((thing) => thing.dispose?.()), [scene])

  // Booked seats around you in the seated view: they stay in their seats so the pitch stays in sight.
  const beside = useMemo(() => {
    if (!scene || !neighbours.length) return []
    const random = makeRandom(31)
    const block = scene.byBlock.get(exclude)
    return neighbours.map((seat) => makeFan(seat, block, random, scene.models, { calm: true }))
  }, [scene, neighbours, exclude])

  const last = useRef({ position: new Vector3(Infinity, 0, 0), direction: new Vector3(), fov: 0, key: null, at: 0 })
  const tools = useMemo(() => ({ frustum: new Frustum(), matrix: new Matrix4(), sphere: new Sphere(), direction: new Vector3() }), [])

  useFrame(({ camera }) => {
    if (!scene) return
    const seen = last.current
    camera.getWorldDirection(tools.direction)
    const moved = camera.position.distanceTo(seen.position) > 1.2 || tools.direction.dot(seen.direction) < 0.996 || Math.abs(camera.fov - seen.fov) > 1
    const key = `${lod}|${exclude}|${beside.length}|${beside[0]?.position}`
    const changed = key !== seen.key || seen.scene !== scene
    // While the camera is travelling, a few times a second is plenty.
    if (!changed && (!moved || performance.now() - seen.at < 160)) return
    seen.at = performance.now()
    seen.position.copy(camera.position)
    seen.direction.copy(tools.direction)
    seen.fov = camera.fov
    seen.key = key
    seen.scene = scene

    tools.frustum.setFromProjectionMatrix(tools.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const meshes = [...scene.detailed.flat(), scene.far, scene.scarves, scene.flags, scene.poles]
    for (const mesh of meshes) mesh.count = 0

    // Find who is close enough, and on screen, to be worth drawing in detail.
    const close = []
    const rest = []
    const { x, y, z } = camera.position
    // The frame-rate monitor can pull the detail distances in without rebuilding anything.
    const reach = { near: limits.near * lod, nearMax: limits.nearMax * lod, mid: limits.mid * lod, midMax: limits.midMax * lod }
    const consider = (person) => {
      const [px, py, pz] = person.position
      const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2
      tools.sphere.center.set(px, py + 1, pz)
      tools.sphere.radius = 3
      if (d < reach.mid ** 2 && tools.frustum.intersectsSphere(tools.sphere)) close.push([d, person])
      else rest.push(person)
    }
    for (const person of scene.people) if (person.block !== exclude) consider(person)
    for (const person of beside) consider(person)

    close.sort((a, b) => a[0] - b[0])
    let nearCount = 0
    let midCount = 0
    for (const [d, person] of close) {
      const [near, mid] = scene.detailed[person.model]
      if (d < reach.near ** 2 && nearCount < reach.nearMax && near.count < near.instanceMatrix.count) {
        add(near, person)
        nearCount += 1
      } else if (midCount < reach.midMax && mid.count < mid.instanceMatrix.count) {
        add(mid, person)
        midCount += 1
      } else rest.push(person)
    }
    for (const person of rest) add(scene.far, person)

    for (const list of [scene.people, beside]) {
      for (const person of list) {
        if (person.block === exclude && list === scene.people) continue
        if (person.role === 2) add(scene.scarves, person, held(person, 1.93, 0.33))
        if (person.role === 3) {
          add(scene.flags, person, held(person, 1.9, 0.3))
          add(scene.poles, person, held(person, 1.9, 0.3))
        }
      }
    }
    meshes.forEach(commit)
    if (import.meta.env.DEV) {
      window.__crowd = {
        total: scene.far.count + scene.detailed.flat().reduce((n, m) => n + m.count, 0),
        near: scene.detailed.reduce((n, [m]) => n + m.count, 0),
        mid: scene.detailed.reduce((n, [, m]) => n + m.count, 0),
      }
    }
  })

  if (!scene) return null
  return (
    <group name="crowd">
      {[...scene.detailed.flat(), scene.far, scene.scarves, scene.flags, scene.poles].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}

// The people in the hospitality boxes: the same characters as the crowd, sitting and watching.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D, Vector3 } from 'three'
import { crowdUniforms } from '../../match/store.js'
import { noRaycast } from '../shapes.jsx'
import { CHAIRS, CHAIR_Z, SOFA, VIP, inBox } from '../vipPlan.js'
import { loadPeople, makeGeometry, makePersonMaterial, makePoseTexture } from './models.js'
import { useAsset } from '../../quality/useAsset.js'
import { makeRandom } from './people.js'

const DRESS = ['#1d2230', '#f1f2f4', '#3b4250', '#6e1f27', '#101114', '#b9a27c']
const NEAR = 26 // metres within which a guest is drawn in full detail

/** Seats taken in each box, with who sits there. */
function seatGuests(models) {
  const random = makeRandom(53)
  const adults = models.filter((m) => !m.child)
  const spots = [...CHAIRS.map((x) => [x, CHAIR_Z]), [SOFA.x - 0.55, SOFA.z], [SOFA.x + 0.55, SOFA.z]]
  const guests = []
  let next = 0
  for (let box = 0; box < VIP.count; box += 1) {
    for (const [x, z] of spots) {
      if (random() < 0.2) continue // a few places are free
      const { point, yaw } = inBox(box, x, 0, z)
      // Stepping through the characters keeps neighbours different.
      const model = adults[(next += 5) % adults.length]
      const dummy = new Object3D()
      dummy.position.set(...point)
      dummy.rotation.set(0, yaw + (random() - 0.5) * 0.3, 0)
      dummy.scale.setScalar(0.96 + random() * 0.07)
      dummy.updateMatrix()
      const smart = random() < 0.45
      const colour = new Color(DRESS[Math.floor(random() * DRESS.length)])
      guests.push({
        model: model.index,
        position: new Vector3(...point),
        matrix: dummy.matrix.clone(),
        // Seed, neutral (they do not leap up at goals), recoloured or not, stays seated.
        fan: [random(), 2, smart ? 1 : 0, 1],
        shirt: [colour.r, colour.g, colour.b],
      })
    }
  }
  return guests
}

export default function VipGuests({ compact }) {
  const assets = useAsset('VIP guests', loadPeople)

  const scene = useMemo(() => {
    if (!assets) return null
    const { manifest, blob, textures } = assets
    const models = manifest.people.map((person, index) => ({ ...person, index }))
    const guests = seatGuests(models)
    const made = []
    const meshes = new Map()
    for (const index of new Set(guests.map((g) => g.model))) {
      const room = guests.filter((g) => g.model === index).length
      const poses = makePoseTexture(blob, models[index], manifest)
      made.push(poses)
      meshes.set(index, models[index].lods.map((lod) => {
        const geometry = makeGeometry(blob, lod)
        geometry.setAttribute('aFan', new InstancedBufferAttribute(new Float32Array(room * 4), 4))
        geometry.setAttribute('aShirt', new InstancedBufferAttribute(new Float32Array(room * 3), 3))
        const material = makePersonMaterial(textures[index], poses, crowdUniforms)
        const mesh = new InstancedMesh(geometry, material, room)
        mesh.frustumCulled = false
        mesh.raycast = noRaycast
        mesh.count = 0
        made.push(geometry, material, mesh)
        return mesh
      }))
    }
    return { guests, meshes, made }
  }, [assets])

  useEffect(() => () => scene?.made.forEach((thing) => thing.dispose()), [scene])

  const last = useRef({ position: new Vector3(Infinity, 0, 0), scene: null })
  useFrame(({ camera }) => {
    if (!scene) return
    if (last.current.scene === scene && camera.position.distanceTo(last.current.position) < 2) return
    last.current.scene = scene
    last.current.position.copy(camera.position)
    const all = [...scene.meshes.values()].flat()
    for (const mesh of all) mesh.count = 0
    const reach = compact ? NEAR * 0.6 : NEAR
    for (const guest of scene.guests) {
      const mesh = scene.meshes.get(guest.model)[guest.position.distanceTo(camera.position) < reach ? 0 : 1]
      const i = mesh.count++
      mesh.setMatrixAt(i, guest.matrix)
      mesh.geometry.attributes.aFan.array.set(guest.fan, i * 4)
      mesh.geometry.attributes.aShirt.array.set(guest.shirt, i * 3)
    }
    for (const mesh of all) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      mesh.geometry.attributes.aFan.needsUpdate = true
      mesh.geometry.attributes.aShirt.needsUpdate = true
    }
  })

  if (!scene) return null
  return (
    <group name="vip-guests">
      {[...scene.meshes.values()].flat().map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}

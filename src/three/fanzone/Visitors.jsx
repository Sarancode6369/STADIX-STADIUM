// Supporters outside the ground, made from the same characters as the crowd: walking the routes,
// standing in small groups, talking.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color, DataTexture, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, NearestFilter,
  Object3D, RGBAFormat, Vector3,
} from 'three'
import { loadPeople, makeGeometry, skinning } from '../crowd/models.js'
import { makeRandom } from '../crowd/people.js'
import { fetchJson, fetchPacked } from '../../quality/assets.js'
import { useAsset } from '../../quality/useAsset.js'
import { noRaycast } from '../shapes.jsx'
import { useDiscs, usePool } from '../nightTextures.js'
import { BASE, FOUNTAINS, SIDES, walkways } from './plan.js'

const base = `${import.meta.env.BASE_URL}crowd/`
const WALK = 0
const IDLE = 1
const TALK = 2
const DRESS = ['#c4101a', '#c4101a', '#c4101a', '#f1f2f4', '#1d2230', '#1c4fd6', '#b9a27c', '#3b4250']
const NEAR = 32

/** Where everyone is: walkers with a route, and groups facing into their own middle. */
function population(models, compact) {
  const random = makeRandom(29)
  const people = []
  let next = 0
  const add = (extra) => {
    const model = models[(next += 7) % models.length]
    const colour = new Color(DRESS[Math.floor(random() * DRESS.length)])
    people.push({
      model: model.index,
      scale: 0.96 + random() * 0.07,
      shirt: [colour.r, colour.g, colour.b],
      jersey: random() < 0.6 ? 1 : 0,
      phase: random(),
      child: model.child,
      female: model.female,
      ...extra,
    })
  }
  const routes = walkways()
  for (const route of routes) {
    const points = route.points
    const legs = points.slice(1).map((q, i) => Math.hypot(q[0] - points[i][0], q[1] - points[i][1]))
    const length = legs.reduce((a, b) => a + b, 0)
    const every = (route.id.startsWith('gate') ? 3 : route.id.startsWith('plaza') ? 6 : 6.5) * (compact ? 2 : 1)
    for (let d = 0; d < length; d += every) {
      add({ route: { points, legs, length }, start: d + random() * every, side: (random() - 0.5) * 1.8, back: random() < 0.4 })
    }
  }
  const group = (x, z, count, y = 0.06, spread = 0.75) => {
    const turn = random() * Math.PI * 2
    for (let i = 0; i < count; i += 1) {
      const a = turn + (i / count) * Math.PI * 2
      const at = [x + Math.cos(a) * spread, y, z + Math.sin(a) * spread]
      // The models face their own -z.
      add({ at, yaw: Math.atan2(Math.cos(a), Math.sin(a)) + (random() - 0.5) * 0.5, clip: random() < 0.55 ? TALK : IDLE })
    }
  }
  const spot = () => 2 + Math.floor(random() * (compact ? 2 : 4))
  for (const side of SIDES) {
    const gathering = [
      [32, 176], [34.5, 188], [39, 203], [44, 216], [28, 181], [35, 208], [26, 219], [40, 225], [21, 224], [29, 214], [42, 196], [33, 171],
      [24, 202], [30, 185], [46, 224], [23, 176],
    ]
    for (const [x, z] of compact ? gathering.filter((_, i) => i % 2 === 0) : gathering) group(side * (x + random() * 1.5 - 0.7), z + random() * 1.5 - 0.7, spot())
  }
  // Watching the fountains.
  for (const [x, z] of FOUNTAINS) for (let i = 0; i < (compact ? 3 : 7); i += 1) {
    const a = random() * Math.PI * 2
    add({ at: [x + Math.cos(a) * 4.3, 0.06, z + Math.sin(a) * 4.3], yaw: Math.atan2(Math.cos(a), Math.sin(a)), clip: IDLE })
  }
  // Waiting at the ticket gates, and inside the glass hall.
  for (const x of [-11, -7, -3, 1, 5, 9]) for (let k = 0; k < (compact ? 1 : 3); k += 1) {
    add({ at: [x + (random() - 0.5) * 0.4, 0.06, BASE + 45.6 + k * 0.75], yaw: (random() - 0.5) * 0.3, clip: IDLE })
  }
  for (const [x, z] of [[-9, 42], [-3, 41.9], [4, 42.1], [10, 41.8]]) group(x, BASE + z, compact ? 2 : 3, 0.08, 0.55)
  for (const x of [-4, 1.5, 7]) group(x, BASE + 41.3, 2, 5.65, 0.45)
  return people
}

const vertex = /* glsl */ `
${skinning}
attribute float aCloth;
attribute vec3 aShirt;
attribute vec4 aAnim; // clip, phase, frames a second, jersey
uniform float uTime;
varying vec3 vShirt;
varying float vCloth;

void play() {
  float f;
  float a;
  float b;
  if (aAnim.x < 0.5) {
    // A stride runs round and round.
    f = mod(uTime * aAnim.z + aAnim.y * 24.0, 24.0);
    a = floor(f);
    b = mod(a + 1.0, 24.0);
  } else {
    // Standing loops play forwards then backwards, so they never jump.
    f = mod(uTime * aAnim.z + aAnim.y * 46.0, 46.0);
    f = f > 23.0 ? 46.0 - f : f;
    a = floor(f);
    b = min(23.0, a + 1.0);
  }
  int clip = int(aAnim.x) * 24;
  addFrame(clip + int(a), 1.0 - (f - a));
  addFrame(clip + int(b), f - a);
}
`

function material(map, poses, clock, night) {
  const made = new MeshLambertMaterial({ map, alphaTest: 0.45, side: DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: night })
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPose: { value: poses }, uTime: clock })
    shader.vertexShader = `${vertex}${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', `play();
  vec3 objectNormal = normalize(vec3(dot(boneX.xyz, normal), dot(boneY.xyz, normal), dot(boneZ.xyz, normal)));
  vShirt = aShirt;
  vCloth = aCloth * aAnim.w;`)
      .replace('#include <begin_vertex>', `vec4 rest = vec4(position, 1.0);
  vec3 transformed = vec3(dot(boneX, rest), dot(boneY, rest), dot(boneZ, rest));`)
    shader.fragmentShader = `varying vec3 vShirt;\nvarying float vCloth;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  float shade = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vShirt * (0.55 + shade * 1.6), smoothstep(0.35, 0.65, vCloth));`,
    )
  }
  made.customProgramCacheKey = () => 'stadix-visitor'
  return made
}

let walking = null
const loadWalking = () => {
  walking ??= Promise.all([
    fetchJson(`${base}walk.json`),
    fetchPacked('Visitors', `${base}walk.pack`, `${base}walk.bin`, 739000),
  ]).catch((error) => { walking = null; throw error })
  return walking
}
const loadVisitors = () => Promise.all([loadPeople(), loadWalking()])

export default function Visitors({ compact, night, animate }) {
  const assets = useAsset('Visitors', loadVisitors)
  const clock = useRef({ value: 0 })

  const scene = useMemo(() => {
    if (!assets) return null
    const [{ manifest, blob, textures }, [meta, loops]] = assets
    const models = manifest.people.map((person, index) => ({ ...person, index }))
    const people = population(models, compact)
    const made = []
    const meshes = new Map()
    const materials = []
    for (const index of new Set(people.map((q) => q.model))) {
      const mine = people.filter((q) => q.model === index)
      const poses = new DataTexture(new Uint16Array(loops, meta.people[index].anim, meta.bones * 3 * meta.frames * meta.clips.length * 4), meta.bones * 3, meta.frames * meta.clips.length, RGBAFormat, HalfFloatType)
      poses.minFilter = poses.magFilter = NearestFilter
      poses.needsUpdate = true
      made.push(poses)
      meshes.set(index, models[index].lods.map((lod) => {
        const geometry = makeGeometry(blob, lod)
        geometry.setAttribute('aAnim', new InstancedBufferAttribute(new Float32Array(mine.length * 4), 4))
        geometry.setAttribute('aShirt', new InstancedBufferAttribute(new Float32Array(mine.length * 3), 3))
        const surface = material(textures[index], poses, clock.current, 0)
        const mesh = new InstancedMesh(geometry, surface, mine.length)
        mesh.frustumCulled = false
        mesh.raycast = noRaycast
        materials.push(surface)
        made.push(geometry, surface, mesh)
        return mesh
      }))
    }
    for (const q of people) {
      // Stride length goes with the legs: children take shorter ones.
      q.speed = q.child ? 0.8 : q.female ? 1.2 : 1.05
      const rate = q.route ? (24 / meta.people[q.model].stride) * q.scale ** -1 : 6 + q.phase * 3
      q.anim = [q.route ? WALK : q.clip, q.phase, rate, q.jersey]
    }
    return { people, meshes, made, materials }
  }, [assets, compact])
  useEffect(() => () => scene?.made.forEach((thing) => thing.dispose()), [scene])
  // After dark the people pick up light from the plaza around them.
  useEffect(() => { scene?.materials.forEach((m) => { m.emissiveIntensity = night ? 0.3 : 0 }) }, [scene, night])

  const shadowMap = usePool()
  const dummy = useMemo(() => new Object3D(), [])
  const shadowRef = useRef(null)
  const unit = useMemo(() => [{ x: 0, z: 0, w: 1 }], [])
  const disc = useDiscs(unit)
  const eye = useMemo(() => new Vector3(), [])

  useFrame(({ camera }, delta) => {
    if (!scene) return
    if (animate) clock.current.value += Math.min(delta, 0.1)
    const time = clock.current.value
    const all = [...scene.meshes.values()].flat()
    for (const mesh of all) mesh.count = 0
    const reach = compact ? NEAR * 0.6 : NEAR
    scene.people.forEach((q, i) => {
      let x
      let y = 0.06
      let z
      let yaw
      if (q.route) {
        const { points, legs, length } = q.route
        const round = (q.start + time * q.speed) % (length * 2)
        let d = round < length ? round : length * 2 - round
        let dir = round < length ? 1 : -1
        if (q.back) { d = length - d; dir = -dir }
        let leg = 0
        while (leg < legs.length - 1 && d > legs[leg]) d -= legs[leg++]
        const [ax, az] = points[leg]
        const [bx, bz] = points[leg + 1]
        const nx = (bx - ax) / legs[leg]
        const nz = (bz - az) / legs[leg]
        // Keep to one side of the walk, so the two directions pass each other.
        const lane = q.side * dir
        x = ax + nx * d - nz * lane
        z = az + nz * d + nx * lane
        yaw = Math.atan2(-nx * dir, -nz * dir)
      } else {
        ;[x, y, z] = q.at
        yaw = q.yaw
      }
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.setScalar(q.scale)
      dummy.updateMatrix()
      const near = eye.set(x, y, z).distanceToSquared(camera.position) < reach * reach
      const mesh = scene.meshes.get(q.model)[near ? 0 : 1]
      const slot = mesh.count++
      mesh.setMatrixAt(slot, dummy.matrix)
      mesh.geometry.attributes.aAnim.array.set(q.anim, slot * 4)
      mesh.geometry.attributes.aShirt.array.set(q.shirt, slot * 3)
      dummy.position.set(x + 0.15, y + 0.04, z + 0.15)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(1.15)
      dummy.updateMatrix()
      shadowRef.current?.setMatrixAt(i, dummy.matrix)
    })
    for (const mesh of all) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      mesh.geometry.attributes.aAnim.needsUpdate = true
      mesh.geometry.attributes.aShirt.needsUpdate = true
    }
    if (shadowRef.current) shadowRef.current.instanceMatrix.needsUpdate = true
  })

  if (!scene) return null
  return (
    <group name="visitors">
      {[...scene.meshes.values()].flat().map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
      <instancedMesh ref={shadowRef} args={[disc, undefined, scene.people.length]} frustumCulled={false} raycast={noRaycast}>
        <meshBasicMaterial map={shadowMap} color="#000000" transparent opacity={0.55} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}

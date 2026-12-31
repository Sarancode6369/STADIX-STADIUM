// Far seats show pictures of the same people: at load, every character is rendered from several
// angles in several poses, and a distant spectator is one card showing the matching picture.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial,
  OrthographicCamera, SRGBColorSpace, Scene, ShaderMaterial, Sphere, Vector3, WebGLRenderTarget,
} from 'three'
import { makeGeometry, skinning } from './models.js'
import { behaviour } from './shaders.js'

const AZIMUTHS = 8
const ELEVATIONS = [8, 33, 62]
// [clip, frame] for each pictured pose.
const POSES = [[0, 0], [1, 9], [2, 7], [3, 11], [4, 7], [5, 12], [7, 6], [8, 0]]
const HALF_W = 0.66
const HALF_H = 1.2
const CENTRE = 1.15

const bakeMaterial = () => new ShaderMaterial({
  side: DoubleSide,
  uniforms: { uPose: { value: null }, uRow: { value: 0 }, uMap: { value: null }, uMask: { value: false } },
  vertexShader: /* glsl */ `
${skinning}
uniform float uRow;
attribute float aCloth;
varying vec2 vAt;
varying vec3 vNormalView;
varying float vCloth;
void main() {
  addFrame(int(uRow), 1.0);
  vec4 rest = vec4(position, 1.0);
  vec3 posed = vec3(dot(boneX, rest), dot(boneY, rest), dot(boneZ, rest));
  vNormalView = normalMatrix * vec3(dot(boneX.xyz, normal), dot(boneY.xyz, normal), dot(boneZ.xyz, normal));
  vAt = uv;
  vCloth = aCloth;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(posed, 1.0);
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D uMap;
uniform bool uMask;
varying vec2 vAt;
varying vec3 vNormalView;
varying float vCloth;
void main() {
  vec4 colour = texture2D(uMap, vAt);
  if (colour.a < 0.45) discard;
  float facing = abs(normalize(vNormalView).z);
  gl_FragColor = uMask ? vec4(step(0.5, vCloth), 0.0, 0.0, 1.0) : vec4(colour.rgb * (0.62 + 0.5 * facing), 1.0);
}`,
})

/** Renders the atlas of pictures, and a second one marking which pixels are shirt. */
export function bakeImpostors(renderer, { manifest, blob, textures }, poses, compact) {
  // Phones get a smaller sheet of pictures (and never more than the graphics chip allows).
  const size = Math.min(renderer.capabilities.maxTextureSize, compact ? 3072 : 4096)
  const scale = size / (compact ? 3072 : 4096)
  const cellW = Math.floor((compact ? 32 : 44) * scale)
  const cellH = Math.floor((compact ? 58 : 80) * scale)
  const columns = Math.floor(size / cellW)
  const scene = new Scene()
  const camera = new OrthographicCamera(-HALF_W, HALF_W, HALF_H, -HALF_H, 0.1, 20)
  const material = bakeMaterial()
  const mesh = new Mesh(new BufferGeometry(), material)
  mesh.frustumCulled = false
  scene.add(mesh)

  const target = (scale, colorSpace) => {
    const made = new WebGLRenderTarget(size * scale, size * scale, { generateMipmaps: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
    if (colorSpace) made.texture.colorSpace = colorSpace
    made.scissorTest = true
    return made
  }
  const atlas = target(1, SRGBColorSpace)
  const mask = target(0.5)

  const autoClear = renderer.autoClear
  const previous = renderer.getRenderTarget()
  const alpha = renderer.getClearAlpha()
  renderer.autoClear = false
  renderer.setClearAlpha(0)
  for (const rt of [atlas, mask]) {
    rt.viewport.set(0, 0, rt.width, rt.height)
    rt.scissor.copy(rt.viewport)
    renderer.setRenderTarget(rt)
    renderer.clear()
  }

  const total = manifest.people.length * POSES.length * ELEVATIONS.length * AZIMUTHS
  let cell = 0
  manifest.people.forEach((person, m) => {
    mesh.geometry = makeGeometry(blob, person.lods[1])
    material.uniforms.uMap.value = textures[m]
    material.uniforms.uPose.value = poses[m]
    for (const [clip, frame] of POSES) {
      material.uniforms.uRow.value = clip * manifest.frames + frame
      for (const elevation of ELEVATIONS) {
        const e = (elevation * Math.PI) / 180
        for (let a = 0; a < AZIMUTHS; a += 1) {
          // Azimuth 0 looks at the person's face (they face -z).
          const turn = (a / AZIMUTHS) * Math.PI * 2
          camera.position.set(-Math.sin(turn) * Math.cos(e) * 6, CENTRE + Math.sin(e) * 6, -Math.cos(turn) * Math.cos(e) * 6)
          camera.lookAt(0, CENTRE, 0)
          const x = (cell % columns) * cellW
          const y = Math.floor(cell / columns) * cellH
          cell += 1
          // Mipmaps are made once, after the last picture.
          atlas.texture.generateMipmaps = mask.texture.generateMipmaps = cell === total
          for (const [rt, half, isMask] of [[atlas, 1, false], [mask, 0.5, true]]) {
            rt.viewport.set(x * half, y * half, cellW * half, cellH * half)
            rt.scissor.copy(rt.viewport)
            material.uniforms.uMask.value = isMask
            renderer.setRenderTarget(rt)
            renderer.render(scene, camera)
          }
        }
      }
    }
    mesh.geometry.dispose()
  })
  atlas.texture.generateMipmaps = mask.texture.generateMipmaps = false
  renderer.setRenderTarget(previous)
  renderer.setClearAlpha(alpha)
  renderer.autoClear = autoClear
  material.dispose()
  return { atlas, mask, columns, cell: [cellW / size, cellH / size], dispose: () => { atlas.dispose(); mask.dispose() } }
}

export function cardGeometry() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geometry.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.boundingSphere = new Sphere(new Vector3(), 1000)
  return geometry
}

export function makeCardMaterial(pictures, uniforms) {
  const material = new MeshLambertMaterial({ map: pictures.atlas.texture, alphaTest: 0.4, alphaToCoverage: true })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uShirtMask: { value: pictures.mask.texture } })
    shader.vertexShader = `${behaviour}
attribute float aModel;
attribute vec3 aShirt;
varying vec3 vShirt;
varying float vJersey;
${shader.vertexShader}`
      .replace('#include <defaultnormal_vertex>', `
  // The person's place, facing and size.
  vec3 seatAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
  vec3 ahead = -normalize(instanceMatrix[2].xyz);
  float tall = length(instanceMatrix[1].xyz);
  float now, before, blend;
  fanState(now, before, blend);
  float mood = goalMood();
  float card = now < 4.5 ? now : now < 6.5 ? 5.0 : now < 7.5 ? 6.0 : now < 8.5 ? 7.0 : 4.0;
  if (mood > 0.5) card = aFan.w > 1.5 && aFan.w < 3.5 ? 7.0 : (sin(uTime * 7.0 + aFan.x * 40.0) > 0.0 ? 6.0 : 5.0);
  vec3 middle = seatAt + vec3(0.0, ${CENTRE.toFixed(2)} * tall, 0.0);
  middle.y += abs(sin(uTime * 6.5 + aFan.x * 6.28)) * 0.24 * mood * min(1.0, uCheer * 1.6);
  middle.x += sin(uTime * 1.4 + aFan.x * 30.0) * 0.025;
  vec3 eye = normalize(cameraPosition - middle);
  float turn = atan(dot(eye, vec3(ahead.z, 0.0, -ahead.x)), dot(eye, ahead));
  float azimuth = mod(floor(turn / 6.2831853 * ${AZIMUTHS}.0 + 0.5), ${AZIMUTHS}.0);
  float lift = degrees(asin(clamp(eye.y, -1.0, 1.0)));
  float elevation = lift < 20.0 ? 0.0 : lift < 47.0 ? 1.0 : 2.0;
  float number = ((aModel * ${POSES.length}.0 + card) * ${ELEVATIONS.length}.0 + elevation) * ${AZIMUTHS}.0 + azimuth;
  float row = floor((number + 0.5) / ${pictures.columns}.0);
  vec2 corner = vec2(number - row * ${pictures.columns}.0, row);
  vShirt = aShirt;
  vJersey = aFan.z;
  // Lit as a figure facing the pitch, a little from above.
  vec3 transformedNormal = normalize((viewMatrix * vec4(normalize(ahead * 0.55 + vec3(0.0, 0.85, 0.0)), 0.0)).xyz);`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>')
      .replace('#include <project_vertex>', `
  vec4 mvPosition = viewMatrix * vec4(middle, 1.0);
  mvPosition.xy += position.xy * vec2(${HALF_W.toFixed(2)}, ${HALF_H.toFixed(2)}) * tall;
  // Drawn a little nearer along the line of sight, so seat backs do not slice through legs.
  mvPosition.xyz *= 1.0 - 0.45 / max(2.0, length(mvPosition.xyz));
  gl_Position = projectionMatrix * mvPosition;
  vMapUv = (corner + uv) * vec2(${pictures.cell[0]}, ${pictures.cell[1]});`)
    shader.fragmentShader = `uniform sampler2D uShirtMask;\nvarying vec3 vShirt;\nvarying float vJersey;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  float cloth = texture2D(uShirtMask, vMapUv).r * vJersey;
  float shade = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vShirt * (0.55 + shade * 1.6), smoothstep(0.3, 0.7, cloth));`,
    )
  }
  material.customProgramCacheKey = () => 'stadix-card'
  return material
}

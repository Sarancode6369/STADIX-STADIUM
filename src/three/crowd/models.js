// Loads the baked spectators: skinned meshes, their textures and the skeletal pose loops.
import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, HalfFloatType, MeshLambertMaterial, NearestFilter,
  RGBAFormat, SRGBColorSpace, Sphere, TextureLoader, Vector3,
} from 'three'
import { behaviour } from './shaders.js'
import { canUnpack, fetchJson, fetchPacked, retrying } from '../../quality/assets.js'
import { qualityStore } from '../../quality/store.js'

const base = `${import.meta.env.BASE_URL}crowd/`
let pending = null

export function loadPeople() {
  const lite = qualityStore.get().liteAssets
  const name = lite ? 'people-lite' : 'people'
  pending ??= Promise.all([
    fetchJson(`${base}${name}.json`),
    fetchPacked('Spectators', `${base}${name}.pack`, `${base}people.bin`, lite ? 2456000 : 4468000),
  ]).then(async ([manifest, blob]) => {
    // Without gzip support the full file comes down, so it needs the full manifest too.
    if (lite && !canUnpack()) manifest = await fetchJson(`${base}people.json`)
    const loader = new TextureLoader()
    const textures = await Promise.all(manifest.people.map((_, i) => retrying(() => loader.loadAsync(`${base}t${i}${lite ? '.lite' : ''}.webp`))))
    for (const texture of textures) {
      texture.flipY = false
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = lite ? 2 : 4
    }
    return { manifest, blob, textures }
  }).catch((error) => {
    pending = null
    throw error
  })
  return pending
}

export function makeGeometry(blob, lod) {
  const n = lod.vertices
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(blob, lod.position, n * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Int8Array(blob, lod.normal, n * 4).slice(), 4, true))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(blob, lod.uv, n * 2), 2))
  geometry.setAttribute('aCloth', new BufferAttribute(new Uint8Array(blob, lod.cloth, n), 1, true))
  geometry.setAttribute('aJoints', new BufferAttribute(new Uint8Array(blob, lod.joints, n * 4), 4))
  geometry.setAttribute('aWeights', new BufferAttribute(new Uint8Array(blob, lod.weights, n * 4), 4, true))
  geometry.setIndex(new BufferAttribute(new Uint16Array(blob, lod.index, lod.indexCount), 1))
  geometry.boundingSphere = new Sphere(new Vector3(), 1000)
  return geometry
}

/** One row per frame, three texels (a 3×4 matrix) per bone. */
export function makePoseTexture(blob, person, manifest) {
  const rows = manifest.clips.length * manifest.frames
  const width = manifest.bones * 3
  const texture = new DataTexture(new Uint16Array(blob, person.anim, width * rows * 4), width, rows, RGBAFormat, HalfFloatType)
  texture.minFilter = texture.magFilter = NearestFilter
  texture.needsUpdate = true
  return texture
}

/** GLSL: skins the vertex to one stored frame, weighted into three running matrix rows. */
export const skinning = /* glsl */ `
uniform highp sampler2D uPose;
attribute vec4 aJoints;
attribute vec4 aWeights;
vec4 boneX = vec4(0.0);
vec4 boneY = vec4(0.0);
vec4 boneZ = vec4(0.0);

void addFrame(int row, float weight) {
  for (int i = 0; i < 4; i++) {
    float w = aWeights[i] * weight;
    if (w <= 0.0) continue;
    int x = int(aJoints[i]) * 3;
    boneX += texelFetch(uPose, ivec2(x, row), 0) * w;
    boneY += texelFetch(uPose, ivec2(x + 1, row), 0) * w;
    boneZ += texelFetch(uPose, ivec2(x + 2, row), 0) * w;
  }
}
`

const pose = /* glsl */ `
${skinning}
attribute float aCloth;
attribute vec3 aShirt;
varying vec3 vShirt;
varying float vCloth;

const float FRAMES = 24.0;

// Clips play forwards then backwards, so there is never a jump at the seam.
void addClip(float clip, float weight) {
  float rate = clip < 1.5 ? 4.5 : clip < 2.5 ? 13.0 : clip < 3.5 ? 7.0 : clip < 4.5 ? 13.0 : clip < 6.5 ? 9.0 : clip < 7.5 ? 16.0 : clip < 8.5 ? 8.0 : 10.0;
  float cycle = 2.0 * (FRAMES - 1.0);
  float t = mod(uTime * rate * (0.85 + 0.3 * fract(aFan.x * 7.0)) + aFan.x * cycle * 3.0, cycle);
  float f = t > FRAMES - 1.0 ? cycle - t : t;
  float a = floor(f);
  int row = int(clip * FRAMES + a);
  addFrame(row, (1.0 - (f - a)) * weight);
  addFrame(row + (a < FRAMES - 1.0 ? 1 : 0), (f - a) * weight);
}
`

const solve = /* glsl */ `
  float now, before, blend;
  fanState(now, before, blend);
  float mood = goalMood();
  if (mood < 0.999) {
    addClip(now, blend * (1.0 - mood));
    if (blend < 0.999) addClip(before, (1.0 - blend) * (1.0 - mood));
  }
  if (mood > 0.001) {
    float pick = hash(aFan.x * 29.0);
    float joy = aFan.w > 1.5 && aFan.w < 3.5 ? 8.0 : (pick < 0.5 ? 7.0 : (pick < 0.8 ? 6.0 : 4.0));
    addClip(joy, mood);
  }
`

/** A lit, textured material for one person; `uniforms` carries the shared clock and goal. */
export function makePersonMaterial(map, poseTexture, uniforms) {
  const material = new MeshLambertMaterial({ map, alphaTest: 0.45, side: DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uPose: { value: poseTexture } })
    shader.vertexShader = `${behaviour}${pose}${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', `${solve}
  vec3 objectNormal = normalize(vec3(dot(boneX.xyz, normal), dot(boneY.xyz, normal), dot(boneZ.xyz, normal)));
  vShirt = aShirt;
  vCloth = aCloth * aFan.z;`)
      .replace('#include <begin_vertex>', `vec4 rest = vec4(position, 1.0);
  vec3 transformed = vec3(dot(boneX, rest), dot(boneY, rest), dot(boneZ, rest));
  transformed.y += abs(sin(uTime * 6.5 + aFan.x * 6.28)) * 0.24 * mood * min(1.0, uCheer * 1.6);`)
    shader.fragmentShader = `varying vec3 vShirt;\nvarying float vCloth;\n${shader.fragmentShader}`.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
  // Jerseys keep the folds of the real clothing and take the team colour.
  float shade = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vShirt * (0.55 + shade * 1.6), smoothstep(0.35, 0.65, vCloth));`,
    )
  }
  material.customProgramCacheKey = () => 'stadix-person'
  return material
}

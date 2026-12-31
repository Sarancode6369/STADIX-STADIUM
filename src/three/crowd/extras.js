// Scarves and flags in the two team colours. No crests, names or third-party marks.
import { BoxGeometry, DoubleSide, MeshLambertMaterial, PlaneGeometry, Sphere, Vector3 } from 'three'
import { behaviour } from './shaders.js'

const bounded = (geometry) => {
  geometry.boundingSphere = new Sphere(new Vector3(), 1000)
  return geometry
}
export const scarfGeometry = () => bounded(new PlaneGeometry(1, 0.17, 12, 1))
export const flagGeometry = () => bounded(new PlaneGeometry(1.5, 0.95, 10, 4).translate(0.75, 0, 0))
export const poleGeometry = () => bounded(new BoxGeometry(0.035, 1.9, 0.035).translate(0, 0.45, 0))

function material(uniforms, key, deform, paint) {
  const made = new MeshLambertMaterial({ side: DoubleSide })
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `${behaviour}
attribute vec3 aShirt;
varying vec3 vShirt;
varying vec2 vAt;
${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
  vShirt = aShirt;
  float now, before, blend;
  fanState(now, before, blend);
  float held = max(mix(step(7.5, before) * step(before, 8.5), step(7.5, now) * step(now, 8.5), blend), goalMood());
  ${deform}`)
    shader.fragmentShader = `varying vec3 vShirt;\nvarying vec2 vAt;\n${shader.fragmentShader}`.replace('#include <color_fragment>', paint)
  }
  made.customProgramCacheKey = () => key
  return made
}

export const makeScarfMaterial = (uniforms) =>
  material(uniforms, 'stadix-scarf', `
  vAt = transformed.xy;
  float sway = sin(uTime * 2.6 + aFan.x * 20.0);
  transformed.x += sway * 0.1;
  transformed.y += sin(transformed.x * 7.0 + uTime * 6.0 + aFan.x * 9.0) * 0.025;
  transformed *= held;`,
  `diffuseColor.rgb = mod(floor((vAt.x + 0.5) * 8.0), 2.0) < 0.5 ? vShirt : vec3(0.85);`)

export const makeFlagMaterial = (uniforms) =>
  material(uniforms, 'stadix-flag', `
  vAt = transformed.xy;
  float along = transformed.x / 1.5;
  float swing = sin(uTime * 2.2 + aFan.x * 20.0);
  transformed.z += sin(transformed.x * 4.2 - uTime * 7.0 + aFan.x * 9.0) * 0.17 * along;
  transformed.y += 1.05 + sin(transformed.x * 3.0 - uTime * 5.0) * 0.06 * along;
  transformed.x += swing * transformed.y * 0.22;`,
  `diffuseColor.rgb = abs(vAt.y) < 0.16 ? vec3(0.85) : vShirt;`)

export const makePoleMaterial = (uniforms) =>
  material(uniforms, 'stadix-pole', `
  vAt = transformed.xy;
  transformed.x += sin(uTime * 2.2 + aFan.x * 20.0) * transformed.y * 0.22;`,
  `diffuseColor.rgb = vec3(0.6);`)

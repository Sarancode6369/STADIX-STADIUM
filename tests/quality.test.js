// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchBytes, retrying, unpack } from '../src/quality/assets.js'
import { createController } from '../src/quality/controller.js'
import { chooseTier } from '../src/quality/detect.js'
import { readNetwork } from '../src/quality/network.js'
import { PROFILES, STEPS, pixelRatio, sceneSettings } from '../src/quality/profiles.js'
import { gzipSync } from 'node:zlib'

const gaming = { webgl: true, renderer: 'ANGLE (NVIDIA GeForce RTX 3070)', maxTexture: 32768, cores: 16, memory: 8, cpu: 400, handheld: false, pixels: 3.7e6 }
const laptop = { webgl: true, renderer: 'ANGLE (Intel Iris Xe Graphics)', maxTexture: 16384, cores: 8, memory: 8, cpu: 200, handheld: false, pixels: 2.1e6 }
const cheapPhone = { webgl: true, renderer: 'Mali-G52', maxTexture: 8192, cores: 8, memory: 3, cpu: 60, handheld: true, pixels: 2.6e6 }
const flagshipPhone = { webgl: true, renderer: 'Apple M2', maxTexture: 16384, cores: 8, memory: 8, cpu: 350, handheld: true, pixels: 3.2e6 }

test('device signals pick a tier', () => {
  assert.equal(chooseTier(gaming).tier, 'ultra')
  assert.equal(chooseTier(laptop).tier, 'high')
  assert.equal(chooseTier(cheapPhone).tier, 'performance')
  assert.equal(chooseTier(flagshipPhone).tier, 'high', 'touch devices are not put on Ultra automatically')
  assert.equal(chooseTier({ webgl: false }).tier, 'performance')
  assert.equal(chooseTier({ ...gaming, renderer: 'Google SwiftShader' }).tier, 'performance')
  assert.equal(chooseTier({ webgl: true }).tier, 'high', 'unknown hardware counts as average')
})

test('the network is read as a hint and may be missing', () => {
  assert.deepEqual(readNetwork(null), { known: false, slow: false })
  assert.equal(readNetwork({ effectiveType: '3g', downlink: 1.4 }).slow, true)
  assert.equal(readNetwork({ effectiveType: '4g', downlink: 1.5 }).slow, true)
  assert.equal(readNetwork({ effectiveType: '4g', downlink: 9 }).slow, false)
  assert.equal(readNetwork({ effectiveType: '4g', downlink: 10, saveData: true }).slow, true)
})

test('pixel ratio stays inside each tier budget', () => {
  const fourK = { width: 3840, height: 2160, devicePixelRatio: 2 }
  assert.equal(pixelRatio('ultra', 0, fourK), 1)
  assert.equal(pixelRatio('ultra', 0, { width: 1280, height: 720, devicePixelRatio: 2 }), 2)
  assert.equal(pixelRatio('high', 0, { width: 1280, height: 720, devicePixelRatio: 2 }), 1.5)
  assert.equal(pixelRatio('performance', 0, { width: 390, height: 844, devicePixelRatio: 3 }), 1)
  assert.ok(pixelRatio('performance', STEPS.length - 1, { width: 390, height: 844, devicePixelRatio: 3 }) >= 0.6)
})

test('profiles get heavier from Performance to Ultra', () => {
  const [low, mid, top] = ['performance', 'high', 'ultra'].map((t) => PROFILES[t].scene)
  for (const key of ['keyShadow', 'kit', 'anisotropy', 'spots']) assert.ok(low[key] <= mid[key] && mid[key] <= top[key], key)
  assert.ok(low.crowd.nearMax < mid.crowd.nearMax && mid.crowd.nearMax < top.crowd.nearMax)
  assert.equal(sceneSettings('high', true).compact, true)
  assert.equal(sceneSettings('high', false).compact, false)
})

const run = (controller, fps, from, windows) => {
  let step = controller.state.step
  for (let i = 0; i < windows; i += 1) step = controller.sample(fps, from + i * 2000)
  return step
}

test('a steady slow frame rate lowers quality one step at a time', () => {
  const c = createController()
  assert.equal(run(c, 22, 0, 2), 0, 'two slow windows are not enough')
  assert.equal(run(c, 22, 4000, 1), 1)
  assert.equal(run(c, 22, 6000, 4), 1, 'rests after a change')
  assert.equal(run(c, 22, 14000, 3), 2)
})

test('brief dips and a middling frame rate change nothing', () => {
  const c = createController()
  for (let i = 0; i < 60; i += 1) c.sample(i % 3 === 0 ? 20 : 45, i * 2000)
  assert.equal(c.state.step, 0)
})

test('a very poor start drops two steps at once', () => {
  assert.equal(createController().sample(6, 0), 2)
})

test('quality comes back gradually, but not to a step that failed twice', () => {
  const c = createController()
  run(c, 20, 0, 3) // 0 -> 1
  assert.equal(run(c, 60, 20000, 7), 1)
  assert.equal(run(c, 60, 34000, 1), 0)
  run(c, 20, 60000, 3) // 0 fails again
  assert.equal(c.state.step, 1)
  assert.equal(run(c, 60, 90000, 20), 1)
})

const reply = (body, status = 200) => new Response(body, { status })

test('a failed download is tried again', async () => {
  let calls = 0
  const data = await fetchBytes('x', { delay: 1, fetcher: async () => { calls += 1; if (calls < 3) throw new Error('network'); return reply('stadium') } })
  assert.equal(calls, 3)
  assert.equal(new TextDecoder().decode(data), 'stadium')
})

test('retries end, and a missing file is not asked for twice', async () => {
  let calls = 0
  await assert.rejects(fetchBytes('x', { delay: 1, fetcher: async () => { calls += 1; throw new Error('down') } }))
  assert.equal(calls, 4)
  calls = 0
  await assert.rejects(fetchBytes('x', { delay: 1, fetcher: async () => { calls += 1; return reply('', 404) } }))
  assert.equal(calls, 1)
  calls = 0
  await assert.rejects(retrying(async () => { calls += 1; throw new Error('no') }, { delay: 1 }))
  assert.equal(calls, 3)
})

test('gzipped data is unpacked, and already unpacked data is left alone', async () => {
  const plain = Buffer.from('the oval stadium')
  const packed = gzipSync(plain)
  const toArray = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
  assert.equal(Buffer.from(await unpack(toArray(packed))).toString(), 'the oval stadium')
  assert.equal(Buffer.from(await unpack(toArray(plain))).toString(), 'the oval stadium')
})

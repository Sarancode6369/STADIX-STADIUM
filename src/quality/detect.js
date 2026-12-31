// Works out what the device can do. The network is deliberately not part of this: a fast phone on a
// slow line still gets good graphics, only its downloads are smaller (see network.js).

/** Asks WebGL what it is running on, then gives the context back. */
function probeGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' })
    if (!gl) return { webgl: false }
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const result = {
      webgl: true,
      renderer: String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
      maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return result
  } catch {
    return { webgl: false }
  }
}

/** Millions of simple float operations a second, from a few milliseconds of work. */
function probeCpu() {
  const start = performance.now()
  let sum = 0
  let done = 0
  while (performance.now() - start < 8) {
    for (let i = 1; i < 20000; i += 1) sum += Math.sqrt(i) * 0.5
    done += 20000
  }
  const ms = performance.now() - start
  return sum > 0 ? done / ms / 1000 : 0
}

export function readSignals() {
  return {
    ...probeGpu(),
    cores: navigator.hardwareConcurrency,
    memory: navigator.deviceMemory, // Chromium only, and never reported above 8
    handheld: window.matchMedia('(pointer: coarse)').matches,
    pixels: screen.width * screen.height * (window.devicePixelRatio || 1) ** 2,
    cpu: probeCpu(),
  }
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i
const STRONG = /(rtx|radeon rx|radeon pro|arc a\d|apple m\d|geforce gtx 1[0-9]{3}|quadro)/i
const WEAK = /(mali-[4t]|mali-g[35]\d\b|adreno \(tm\) [345]\d\d|adreno [345]\d\d|powervr|videocore|hd graphics [2-5]?\d{3}\b|gma )/i

/** The starting tier and the reasons for it. Unknown values count as average, not as bad. */
export function chooseTier(s) {
  if (!s.webgl) return { tier: 'performance', reasons: ['WebGL 2 is not available'] }
  if (SOFTWARE.test(s.renderer ?? '')) return { tier: 'performance', reasons: ['graphics are drawn in software'] }
  if (s.maxTexture && s.maxTexture < 4096) return { tier: 'performance', reasons: ['small maximum texture size'] }
  if (s.memory && s.memory <= 2) return { tier: 'performance', reasons: [`${s.memory} GB of memory`] }

  let score = 0
  const reasons = []
  const add = (points, why) => {
    score += points
    reasons.push(why)
  }
  if (STRONG.test(s.renderer ?? '')) add(2, 'strong graphics processor')
  if (WEAK.test(s.renderer ?? '')) add(-2, 'basic graphics processor')
  if (s.cores >= 8) add(1, `${s.cores} processor threads`)
  else if (s.cores && s.cores <= 4) add(-1, `only ${s.cores} processor threads`)
  if (s.memory >= 8) add(1, '8 GB of memory or more')
  else if (s.memory && s.memory <= 4) add(-1, `${s.memory} GB of memory`)
  if (s.cpu >= 250) add(1, 'fast processor')
  else if (s.cpu && s.cpu < 80) add(-1, 'slow processor')
  if (s.pixels > 7e6 && !STRONG.test(s.renderer ?? '')) add(-1, 'very high screen resolution')

  if (score <= -2) return { tier: 'performance', reasons }
  // Ultra is never picked automatically on a touch device: heat and battery make it a poor default.
  if (score >= 3 && !s.handheld) return { tier: 'ultra', reasons }
  return { tier: 'high', reasons }
}

// The three graphics profiles, and the lighter steps the frame-rate monitor can take inside one.
// `scene` is what gets built; changing it rebuilds parts of the stadium, so it only follows the tier.
// `dpr`, `budget` and the step table are cheap to change while running.
const scene = (values) => Object.freeze(values)

export const PROFILES = {
  ultra: {
    label: 'Ultra',
    dpr: 3,
    budget: 8.3e6, // most pixels drawn per frame (about 4K)
    scene: scene({
      compact: false, keyShadow: 4096, floodShadows: true, spots: 8, washes: 4, areaLights: true, kit: 1024,
      anisotropy: 16, effects: true,
      crowd: { share: 0.98, near: 26, nearMax: 320, mid: 48, midMax: 1100, atlas: 4096 },
    }),
  },
  high: {
    label: 'High',
    dpr: 1.5,
    budget: 4e6,
    scene: scene({
      compact: false, keyShadow: 2048, floodShadows: false, spots: 8, washes: 4, areaLights: true, kit: 768,
      anisotropy: 8, effects: true,
      crowd: { share: 0.98, near: 17, nearMax: 220, mid: 36, midMax: 800, atlas: 4096 },
    }),
  },
  performance: {
    label: 'Performance',
    dpr: 1,
    budget: 1.3e6,
    scene: scene({
      compact: true, keyShadow: 1024, floodShadows: false, spots: 4, washes: 1, areaLights: false, kit: 512,
      anisotropy: 2, effects: false,
      crowd: { share: 0.95, near: 9, nearMax: 40, mid: 30, midMax: 320, atlas: 3072 },
    }),
  },
}

/** Phones and tablets on High keep the lighter layout they have always had. */
const HANDHELD_HIGH = scene({
  ...PROFILES.high.scene, compact: true, keyShadow: 1024, spots: 4, washes: 1, areaLights: false, kit: 512,
  crowd: { share: 0.95, near: 11, nearMax: 60, mid: 36, midMax: 450, atlas: 3072 },
})

/** Lighter steps inside a tier, gentlest first. */
export const STEPS = [
  { dpr: 1, lod: 1, effects: true, floodShadows: true },
  { dpr: 0.85, lod: 0.75, effects: true, floodShadows: true },
  { dpr: 0.72, lod: 0.55, effects: true, floodShadows: false },
  { dpr: 0.6, lod: 0.4, effects: false, floodShadows: false },
]

export const TIERS_ORDER = ['performance', 'high', 'ultra']

export function sceneSettings(tier, handheld) {
  return tier === 'high' && handheld ? HANDHELD_HIGH : PROFILES[tier].scene
}

/** Device pixels per CSS pixel to render at. */
export function pixelRatio(tier, step, { width, height, devicePixelRatio }) {
  const { dpr, budget } = PROFILES[tier]
  const fits = Math.sqrt(budget / Math.max(1, width * height))
  const base = Math.min(devicePixelRatio || 1, dpr, Math.max(1, fits))
  return Math.round(Math.max(0.6, base * STEPS[step].dpr) * 100) / 100
}

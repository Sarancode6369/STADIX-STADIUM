// GLSL shared by every level of detail, so a spectator does the same thing near and far.
// Clips, in the order they were baked:
// 0 sit, 1 look around, 2 seated clap, 3 talk, 4 standing clap, 5 wave, 6 cheer, 7 fists up, 8 arms overhead, 9 chat
export const behaviour = /* glsl */ `
uniform float uTime;
uniform float uCheer;
uniform float uTeam;
attribute vec4 aFan; // seed 0..1, team (0 home, 1 away, 2 neutral), wears a jersey, role

float hash(float n) { return fract(sin(n) * 43758.5453); }

float pickClip(float slot) {
  float r = hash(aFan.x * 91.7 + slot * 17.31);
  if (aFan.w > 3.5) return r < 0.72 ? 3.0 : (r < 0.8 ? 9.0 : (r < 0.9 ? 2.0 : 0.0)); // chatting with a neighbour
  if (aFan.w > 2.5) return 8.0;                        // holding a flag
  if (aFan.w > 1.5) return r < 0.75 ? 8.0 : 0.0;       // holding a scarf
  if (aFan.w > 0.5) return r < 0.5 ? 0.0 : (r < 0.8 ? 1.0 : 2.0); // stays seated
  if (r < 0.37) return 0.0;
  if (r < 0.66) return 1.0;
  if (r < 0.78) return 2.0;
  if (r < 0.87) return 3.0;
  if (r < 0.91) return 4.0;
  if (r < 0.94) return 5.0;
  if (r < 0.96) return 6.0;
  if (r < 0.98) return 7.0;
  return 9.0;
}

/** The clip now, the one before it, and how far the change has got. */
void fanState(out float now, out float before, out float blend) {
  float period = 6.0 + aFan.x * 5.0;
  float t = uTime / period + aFan.x * 13.0;
  float slot = floor(t);
  now = pickClip(slot);
  before = pickClip(slot - 1.0);
  blend = smoothstep(0.0, 0.7 / period, fract(t));
}

/** 0..1: how much this spectator is caught up in a goal for their side. */
float goalMood() {
  float mine = 1.0 - step(0.5, abs(aFan.y - uTeam));
  float keen = step(hash(aFan.x * 53.0), aFan.y > 1.5 ? 0.0 : 0.93);
  return mine * keen * (1.0 - step(0.5, aFan.w) * step(aFan.w, 1.5)) * smoothstep(0.02 + aFan.x * 0.16, 0.3 + aFan.x * 0.16, uCheer);
}
`

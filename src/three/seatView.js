export const EYE_HEIGHT = 1.2 // metres above the step the seat stands on

/** Where a spectator's eyes are in this seat, and which way they face: towards the centre spot. */
export function seatView(seat) {
  const [x, y, z] = seat.position
  const radius = Math.hypot(x, z)
  const [tx, tz] = [-x / radius, -z / radius]
  const eye = [x + tx * 0.05, y + EYE_HEIGHT, z + tz * 0.05]
  return {
    eye,
    yaw: Math.atan2(x, z),
    // Look a little above the centre spot so the far stand and roof stay in frame.
    pitch: Math.atan2(-eye[1], radius) * 0.7,
    // A point just in front of and above the seat, used to fly in and out cleanly.
    approach: [eye[0] + tx * 7, eye[1] + 2, eye[2] + tz * 7],
  }
}

// A compact football simulation: formations, possession, passing, shooting, keeping and restarts.
// Pure JavaScript with its own ball physics, so it can be run and checked without a renderer.
// The pitch runs along z (goals at z = ±52.5) and is 68 wide along x.

export const HALF_W = 34
export const HALF_L = 52.5
export const BALL_R = 0.11
const GOAL_HALF = 3.66
const BAR = 2.44
const G = 9.81
const CLOCK_RATE = 12 // match seconds per real second, so a half lasts under four minutes

// u is across the pitch, w runs from a team's own goal (-) to the one it attacks (+).
const FORMATION = [
  ['GK', 1, 0, -50],
  ['DF', 2, -23, -30], ['DF', 4, -8, -35], ['DF', 5, 8, -35], ['DF', 3, 23, -30],
  ['MF', 8, -15, -12], ['MF', 6, 0, -20], ['MF', 10, 15, -10],
  ['FW', 11, -21, 8], ['FW', 9, 0, 14], ['FW', 7, 21, 8],
]

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

export function createMatch(seed = 11) {
  let state = seed
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  const rand = (a, b) => a + random() * (b - a)

  const players = [0, 1].flatMap((team) =>
    FORMATION.map(([role, number, u, w], i) => ({
      id: team * 11 + i, team, role, number, u, w, x: 0, z: 0, vx: 0, vz: 0, heading: 0,
      action: null, t: 0, cooldown: 0, pace: rand(0.93, 1.07), intent: 'walk',
    })),
  )
  const ball = { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, owner: null, target: null, lastTouch: players[9], shot: null, held: 0, spin: 0 }
  const match = {
    players, ball, score: [0, 0], clock: 0, half: 1, phase: 'kickoff', phaseTime: 0, restart: null, scorer: null,
    events: [], stats: { passes: 0, shots: 0, saves: 0, goals: 0, tackles: 0, headers: 0, corners: 0, goalKicks: 0, throwIns: 0 },
    cheer: 0,
  }
  const dirOf = (team) => (team === 0 ? 1 : -1) * (match.half === 1 ? 1 : -1)
  const home = (p, u = p.u, w = p.w) => ({ x: u * dirOf(p.team), z: w * dirOf(p.team) })
  const mates = (p) => players.filter((q) => q.team === p.team && q !== p)
  const foes = (team) => players.filter((q) => q.team !== team)
  const nearest = (list, point) => list.reduce((best, q) => (!best || dist(q, point) < dist(best, point) ? q : best), null)
  const keeper = (team) => players[team * 11]
  const busy = (p) => p.action !== null

  function place() {
    for (const p of players) {
      const spot = home(p, p.u, Math.min(p.w, p.role === 'FW' ? -1.5 : p.w))
      Object.assign(p, spot, { vx: 0, vz: 0, action: null, t: 0, heading: dirOf(p.team) > 0 ? 0 : Math.PI })
    }
  }

  function setupKickoff(team) {
    match.phase = 'kickoff'
    match.phaseTime = 0
    Object.assign(ball, { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, owner: null, target: null, shot: null })
    match.restart = { kind: 'kickoff', team, taker: players[team * 11 + 9], x: 0, z: 0 }
  }

  function act(p, kind, duration, data) {
    p.action = { kind, duration, ...data }
    p.t = 0
  }

  // ---- kicking ----
  /** Velocity for the ball to reach `to`: rolling along the ground, or in the air. */
  function aim(to, loft) {
    const dx = to.x - ball.x
    const dz = to.z - ball.z
    const d = Math.max(0.5, Math.hypot(dx, dz))
    if (loft) {
      const tf = 0.5 + d / 27
      return { vx: (dx / tf) * 1.08, vz: (dz / tf) * 1.08, vy: (G * tf) / 2 }
    }
    const speed = clamp(Math.sqrt(16 + 2 * 3 * d), 7, 23)
    return { vx: (dx / d) * speed, vz: (dz / d) * speed, vy: 0 }
  }

  function kick(p, to, { loft = false, shot = false, receiver = null } = {}) {
    p.heading = Math.atan2(to.x - p.x, to.z - p.z)
    act(p, 'kick', 0.8, { contact: 0.3, done: false, to, loft, shot, receiver })
  }

  function launch(p) {
    const a = p.action
    let v
    if (a.shot) {
      const dx = a.to.x - ball.x
      const dz = a.to.z - ball.z
      const d = Math.hypot(dx, dz)
      const speed = rand(21, 29)
      const t = d / speed
      v = { vx: (dx / d) * speed * (1 + 0.02 * t), vz: (dz / d) * speed * (1 + 0.02 * t), vy: clamp((a.to.y - ball.y + 0.5 * G * t * t) / t, 0.3, 11) }
      ball.shot = { team: p.team, seen: false, saved: false }
      match.stats.shots += 1
    } else {
      v = aim(a.to, a.loft)
      ball.shot = null
      match.stats.passes += 1
    }
    Object.assign(ball, v, { owner: null, target: a.receiver, lastTouch: p })
    p.cooldown = 0.7
  }

  function shoot(p) {
    const goalZ = dirOf(p.team) * HALF_L
    const wide = random() < 0.2
    const x = (random() < 0.5 ? -1 : 1) * (wide ? rand(3.9, 6.5) : rand(0.8, 3.3))
    kick(p, { x, y: random() < 0.12 ? rand(2.7, 3.8) : rand(0.2, 2), z: goalZ }, { shot: true })
  }

  /** How clear the straight path to a team mate is. */
  function laneClearance(from, to, team) {
    const dx = to.x - from.x
    const dz = to.z - from.z
    const len2 = dx * dx + dz * dz || 1
    let clear = 8
    for (const q of foes(team)) {
      const k = clamp(((q.x - from.x) * dx + (q.z - from.z) * dz) / len2, 0.08, 1)
      clear = Math.min(clear, Math.hypot(q.x - from.x - dx * k, q.z - from.z - dz * k))
    }
    return clear
  }

  function choosePass(p, options = mates(p)) {
    const dir = dirOf(p.team)
    let best = null
    for (const q of options) {
      if (busy(q)) continue
      const d = dist(p, q)
      if (d < 5 || d > 46) continue
      const open = Math.min(8, dist(nearest(foes(p.team), q), q))
      const forward = (q.z - p.z) * dir
      const score = forward * 0.22 + open * 0.8 + laneClearance(p, q, p.team) * 1.3 - d * 0.07 - (q.role === 'GK' ? 7 : 0) + rand(0, 3)
      if (!best || score > best.score) best = { q, score, d }
    }
    return best
  }

  function pass(p, forced) {
    const choice = forced ? { q: forced, d: dist(p, forced) } : choosePass(p)
    if (!choice) return false
    const lead = choice.d / 17
    const to = { x: clamp(choice.q.x + choice.q.vx * lead, -HALF_W + 1, HALF_W - 1), z: clamp(choice.q.z + choice.q.vz * lead, -HALF_L + 1, HALF_L - 1) }
    const loft = choice.d > 30 || (choice.d > 14 && laneClearance(p, choice.q, p.team) < 1.5)
    kick(p, to, { loft, receiver: choice.q })
    return true
  }

  function decide(p) {
    const dir = dirOf(p.team)
    const goal = { x: 0, z: dir * HALF_L }
    const range = dist(p, goal)
    const pressure = dist(nearest(foes(p.team), p), p)
    if (p.role === 'GK') {
      if (ball.held > 1.6 && !pass(p)) kick(p, { x: rand(-15, 15), z: dir * 8 }, { loft: true })
      return
    }
    if (range < 29 && Math.abs(p.x) < 21 && (range < 18 || random() < 0.2)) return shoot(p)
    // A wide player near the byline crosses for a header.
    if (Math.abs(p.x) > 17 && p.z * dir > 28 && random() < 0.4) {
      const box = nearest(mates(p).filter((q) => q.role !== 'GK'), { x: 0, z: dir * 43 })
      return kick(p, { x: clamp(box.x, -8, 8), z: dir * rand(40, 46) }, { loft: true, receiver: box })
    }
    if ((pressure < 3.2 && ball.held > 0.35) || (ball.held > 1.4 && random() < 0.16) || ball.held > 3.6) pass(p)
  }

  // ---- where everyone wants to be ----
  function supportSpot(p) {
    const dir = dirOf(p.team)
    const owner = ball.owner ?? ball.lastTouch
    const attacking = owner.team === p.team
    const ballW = ball.z * dir
    const ballU = ball.x * dir
    let w = p.w + ballW * (p.role === 'DF' ? 0.55 : p.role === 'MF' ? 0.65 : 0.55) + (attacking ? 10 : -3)
    let u = p.u * (attacking ? 1.08 : 0.82) + ballU * 0.25
    if (p.role === 'DF') w = Math.min(w, attacking ? 14 : ballW - 4)
    if (p.role === 'FW' && attacking) w = Math.min(w + 6, 44)
    w = clamp(w, -46, 45)
    u = clamp(u, -HALF_W + 2, HALF_W - 2)
    const spot = home(p, u, w)
    // Defenders and midfielders pick up the nearest opponent in their own half.
    if (!attacking && p.role !== 'FW' && w < 2) {
      const mark = nearest(foes(p.team).filter((q) => q.role !== 'GK'), spot)
      if (dist(mark, spot) < 11) {
        spot.x = spot.x * 0.3 + mark.x * 0.7
        spot.z = spot.z * 0.3 + (mark.z - dir * 1.4) * 0.7
      }
    }
    return spot
  }

  function keeperSpot(p) {
    const own = -dirOf(p.team) * HALF_L
    const dz = ball.z - own
    const d = Math.hypot(ball.x, dz) || 1
    const off = clamp(d * 0.09, 0.7, 4.5)
    return { x: clamp((ball.x / d) * off, -3, 3), z: own + (dz / d) * off }
  }

  /** First point along the ball's path this player can get to. */
  function intercept(p) {
    let { x, z, vx, vz, y, vy } = ball
    for (let t = 0; t < 3; t += 0.15) {
      if (y < 2.2 && Math.hypot(x - p.x, z - p.z) <= 6.6 * t + 0.6) break
      x += vx * 0.15
      z += vz * 0.15
      y = Math.max(BALL_R, y + vy * 0.15)
      vy -= G * 0.15
      if (y <= BALL_R) { vx *= 0.94; vz *= 0.94; vy = 0 }
    }
    return { x: clamp(x, -HALF_W, HALF_W), z: clamp(z, -HALF_L, HALF_L) }
  }

  function move(p, goal, speed, dt) {
    let dx = goal.x - p.x
    let dz = goal.z - p.z
    const d = Math.hypot(dx, dz)
    // Ease off on arrival, and stand still rather than shuffle.
    const want = d < 0.35 ? 0 : Math.min(speed * p.pace, d * 2.2 + 0.4)
    dx = d ? (dx / d) * want : 0
    dz = d ? (dz / d) * want : 0
    for (const q of players) {
      if (q === p) continue
      const ex = p.x - q.x
      const ez = p.z - q.z
      const e = Math.hypot(ex, ez)
      if (e < 1.3 && e > 0.001) { dx += (ex / e) * (1.3 - e) * 2.5; dz += (ez / e) * (1.3 - e) * 2.5 }
    }
    const ax = dx - p.vx
    const az = dz - p.vz
    const a = Math.hypot(ax, az)
    const limit = 8 * dt
    p.vx += a > limit ? (ax / a) * limit : ax
    p.vz += a > limit ? (az / a) * limit : az
    p.x = clamp(p.x + p.vx * dt, -HALF_W - 3, HALF_W + 3)
    p.z = clamp(p.z + p.vz * dt, -HALF_L - 2, HALF_L + 2)
    // Face the way you run; when slow, watch the ball.
    const v = Math.hypot(p.vx, p.vz)
    const face = v > 1 ? Math.atan2(p.vx, p.vz) : Math.atan2(ball.x - p.x, ball.z - p.z)
    turn(p, face, dt)
  }

  function turn(p, to, dt) {
    const diff = Math.atan2(Math.sin(to - p.heading), Math.cos(to - p.heading))
    p.heading += clamp(diff, -9 * dt, 9 * dt)
  }

  // ---- actions in progress ----
  function advance(p, dt) {
    const a = p.action
    p.t += dt
    if (a.kind === 'kick' && !a.done && p.t >= a.contact) {
      a.done = true
      if (Math.hypot(ball.x - p.x, ball.z - p.z) < 1.9 && ball.y < 1) launch(p)
    }
    // Momentum carries through slides, dives and jumps; a kick plants the standing foot.
    const keep = a.kind === 'kick' ? 0.86 : a.kind === 'slide' ? 0.965 : a.kind === 'dive' ? 0.96 : 0.93
    const k = keep ** (dt * 60)
    p.vx *= k
    p.vz *= k
    p.x += p.vx * dt
    p.z += p.vz * dt
    if (p.t >= a.duration) p.action = null
  }

  function gain(p) {
    ball.owner = p
    ball.lastTouch = p
    ball.target = null
    ball.shot = null
    ball.held = 0
  }

  function tackle(p) {
    const owner = ball.owner
    const d = dist(p, owner)
    const slide = d > 1.25 && random() < 0.6
    const dx = (ball.x - p.x) / (d || 1)
    const dz = (ball.z - p.z) / (d || 1)
    p.heading = Math.atan2(dx, dz)
    if (slide) { p.vx = dx * 5.5; p.vz = dz * 5.5 }
    act(p, slide ? 'slide' : 'tackle', slide ? 1.5 : 0.6, {})
    p.cooldown = slide ? 3.5 : 2.4
    match.stats.tackles += 1
    if (random() < 0.45) {
      if (owner.action?.kind === 'kick') owner.action = null
      owner.cooldown = 1
      ball.owner = null
      ball.lastTouch = p
      ball.vx = dx * rand(3, 8) + rand(-3, 3)
      ball.vz = dz * rand(3, 8) + rand(-3, 3)
      ball.vy = rand(0, 2)
    }
  }

  function keeping(p) {
    const own = -dirOf(p.team) * HALF_L
    const coming = ball.shot && ball.shot.team !== p.team && ball.vz * -dirOf(p.team) > 4
    if (coming && !busy(p)) {
      const t = (p.z - ball.z) / ball.vz
      if (t > 0 && t < 0.55 && !ball.shot.seen) {
        ball.shot.seen = true
        const x = ball.x + ball.vx * t
        const y = Math.max(0.2, ball.y + ball.vy * t - 0.5 * G * t * t)
        const reach = x - p.x
        if (Math.abs(reach) < 5.5 && y < 3 && Math.abs(x) < 4.8) {
          const lunge = clamp(Math.abs(reach) - 0.7, 0, 2.6)
          p.vx = (Math.sign(reach) * lunge) / Math.max(0.28, t)
          p.vz = 0
          p.heading = dirOf(p.team) > 0 ? 0 : Math.PI
          // Which of the keeper's own sides the ball is on.
          const side = Math.sign(reach) * dirOf(p.team) || 1
          act(p, 'dive', 1.5, { side, height: y, amount: clamp(Math.abs(reach) / 2.2, 0, 1), reach: Math.abs(reach) })
        }
      }
    }
    // Saving: the ball arrives within arm's length of a diving or standing keeper.
    const near = Math.hypot(ball.x - p.x, ball.z - p.z)
    const stretch = p.action?.kind === 'dive' ? 1.7 : 1.05
    if (ball.shot && ball.shot.team !== p.team && !ball.shot.saved && near < stretch && ball.y < 2.7) {
      ball.shot.saved = true
      if (random() < 0.72) {
        match.stats.saves += 1
        ball.lastTouch = p
        const speed = Math.hypot(ball.vx, ball.vz)
        if (speed < 25 && random() < 0.55) {
          gain(p)
        } else {
          ball.shot = null
          // Pushed away, sometimes round the post for a corner.
          const behind = random() < 0.55
          ball.vx = (ball.x > p.x ? 1 : -1) * rand(behind ? 9 : 5, 13)
          ball.vz = dirOf(p.team) * (behind ? -rand(3, 6) : rand(1, 9))
          ball.vy = rand(1, 4)
        }
        match.cheer = Math.max(match.cheer, 0.45)
      }
    }
    // Loose balls in the box are the keeper's.
    if (!ball.owner && !ball.shot && !busy(p) && p.cooldown <= 0 && ball.lastTouch !== p && Math.abs(ball.x) < 20 && Math.abs(ball.z - own) < 16 && near < 1.3 && ball.y < 2.6) gain(p)
  }

  // ---- ball ----
  function physics(dt) {
    if (ball.owner) {
      const p = ball.owner
      const v = Math.hypot(p.vx, p.vz)
      ball.held += dt
      if (p.role === 'GK' && !p.action) {
        ball.x = p.x + Math.sin(p.heading) * 0.35
        ball.z = p.z + Math.cos(p.heading) * 0.35
        ball.y = 1.05
      } else {
        // Dribbling: little touches ahead of the stride.
        ball.spin += dt * v * 2.1
        const lead = p.action ? 0.55 : 0.55 + Math.max(0, Math.sin(ball.spin)) * Math.min(0.7, v * 0.12)
        const tx = p.x + Math.sin(p.heading) * lead
        const tz = p.z + Math.cos(p.heading) * lead
        const k = 1 - 0.001 ** (dt * 2)
        ball.x += (tx - ball.x) * k
        ball.z += (tz - ball.z) * k
        ball.y = BALL_R
      }
      ball.vx = p.vx
      ball.vz = p.vz
      ball.vy = 0
      return
    }
    const air = ball.y > BALL_R + 0.02
    const drag = 1 - (air ? 0.08 : 0.05) * dt
    ball.vx *= drag
    ball.vz *= drag
    if (air || ball.vy > 0) ball.vy -= G * dt
    else {
      // Rolling resistance of grass.
      const v = Math.hypot(ball.vx, ball.vz)
      const next = Math.max(0, v - 2.6 * dt)
      if (v) { ball.vx *= next / v; ball.vz *= next / v }
    }
    const before = { x: ball.x, y: ball.y, z: ball.z }
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    ball.z += ball.vz * dt
    if (ball.y < BALL_R) {
      ball.y = BALL_R
      if (ball.vy < -1.2) {
        ball.vy *= -0.56
        ball.vx *= 0.82
        ball.vz *= 0.82
      } else ball.vy = 0
    }
    // Posts and crossbar.
    if (Math.abs(before.z) < HALF_L && Math.abs(ball.z) >= HALF_L) {
      const post = Math.abs(Math.abs(ball.x) - GOAL_HALF) < 0.18 && ball.y < BAR + 0.1
      const bar = Math.abs(ball.y - BAR) < 0.18 && Math.abs(ball.x) < GOAL_HALF
      if (post || bar) {
        ball.z = before.z
        ball.vz *= -0.55
        if (post) ball.vx += rand(-4, 4)
        else ball.vy -= 2
        ball.shot = null
        match.cheer = Math.max(match.cheer, 0.6)
      }
    }
    // Bodies deflect fast balls.
    const speed = Math.hypot(ball.vx, ball.vz)
    if (speed > 11 && ball.y < 1.8) {
      for (const p of players) {
        if (p.role === 'GK' || p === ball.lastTouch || p === ball.target) continue
        if (Math.hypot(p.x - ball.x, p.z - ball.z) < 0.55) {
          ball.vx = -ball.vx * 0.25 + rand(-4, 4)
          // A block in the box often skews behind.
          const skew = Math.abs(p.z) > 36 && random() < 0.5
          ball.vz = skew ? Math.sign(p.z) * rand(6, 11) : -ball.vz * 0.25 + rand(-4, 4)
          if (skew) ball.vx = (ball.x >= 0 ? 1 : -1) * rand(5, 10)
          ball.vy = rand(0.5, 3)
          ball.lastTouch = p
          ball.shot = null
          break
        }
      }
    }
  }

  function contests(dt) {
    if (ball.owner) {
      for (const p of foes(ball.owner.team)) {
        if (busy(p) || p.cooldown > 0 || p.role === 'GK') continue
        const d = dist(p, ball)
        if (d < 2.1 && ball.owner.role !== 'GK' && random() < dt * 1.7) return tackle(p)
      }
      return
    }
    // Headers.
    if (ball.y > 1.45 && ball.y < 2.55) {
      const p = players.find((q) => q.role !== 'GK' && !busy(q) && q.cooldown <= 0 && q !== ball.lastTouch && Math.hypot(q.x - ball.x, q.z - ball.z) < 1.25)
      if (p) {
        const dir = dirOf(p.team)
        const atGoal = p.z * dir > 36
        const mate = choosePass(p)?.q
        const to = atGoal ? { x: rand(-3.3, 3.3), z: dir * HALF_L } : mate ?? { x: p.x, z: p.z + dir * 14 }
        const d = Math.hypot(to.x - ball.x, to.z - ball.z) || 1
        const s = atGoal ? 15 : 10
        Object.assign(ball, { vx: ((to.x - ball.x) / d) * s, vz: ((to.z - ball.z) / d) * s, vy: atGoal ? -0.5 : 2.5, lastTouch: p, target: atGoal ? null : mate ?? null })
        ball.shot = atGoal ? { team: p.team, seen: false, saved: false } : null
        p.heading = Math.atan2(to.x - p.x, to.z - p.z)
        act(p, 'header', 0.85, {})
        p.cooldown = 1
        match.stats.headers += 1
        return
      }
    }
    // Control a loose ball.
    if (ball.y < 1.2) {
      let best = null
      for (const p of players) {
        if (busy(p) || p.cooldown > 0 || p.role === 'GK') continue
        const d = dist(p, ball)
        const reach = p === ball.target ? 1.15 : 0.8
        if (d < reach && (!best || d < best.d)) best = { p, d }
      }
      if (best && (Math.hypot(ball.vx, ball.vz) < 19 || best.p === ball.target)) gain(best.p)
    }
  }

  // ---- restarts, goals, clock ----
  function boundaries() {
    if (Math.abs(ball.z) > HALF_L + BALL_R) {
      const end = Math.sign(ball.z)
      const attacking = dirOf(0) === end ? 0 : 1
      if (Math.abs(ball.x) < GOAL_HALF && ball.y < BAR && !ball.owner) return goal(attacking)
      const defending = 1 - attacking
      if (ball.lastTouch.team === defending) {
        const x = (ball.x >= 0 ? 1 : -1) * (HALF_W - 0.3)
        const taker = players[attacking * 11 + (ball.x * dirOf(attacking) >= 0 ? 10 : 8)]
        match.stats.corners += 1
        restart('corner', attacking, x, end * (HALF_L - 0.3), taker)
      } else {
        match.stats.goalKicks += 1
        restart('goalkick', defending, (ball.x >= 0 ? 1 : -1) * 5, end * (HALF_L - 5.5), keeper(defending))
      }
    } else if (Math.abs(ball.x) > HALF_W + BALL_R) {
      const team = 1 - ball.lastTouch.team
      const x = Math.sign(ball.x) * (HALF_W - 0.1)
      const z = clamp(ball.z, -HALF_L + 2, HALF_L - 2)
      match.stats.throwIns += 1
      restart('throwin', team, x, z, nearest(players.filter((p) => p.team === team && p.role !== 'GK'), { x, z }))
    }
  }

  function restart(kind, team, x, z, taker) {
    match.phase = 'restart'
    match.phaseTime = 0
    match.restart = { kind, team, x, z, taker }
    ball.owner = null
    ball.shot = null
    ball.target = null
  }

  function goal(team) {
    match.score[team] += 1
    match.stats.goals += 1
    match.phase = 'goal'
    match.phaseTime = 0
    const last = ball.lastTouch
    match.scorer = last.team === team ? last : players[team * 11 + 9]
    ball.shot = null
    match.cheer = 1
    match.events.push({ kind: 'goal', team, number: match.scorer.number, clock: match.clock })
  }

  function step(dt) {
    match.phaseTime += dt
    match.cheer = Math.max(0, match.cheer - dt * (match.phase === 'goal' ? 0.03 : 0.25))
    for (const p of players) p.cooldown -= dt
    const stopped = match.phase === 'halftime' || match.phase === 'fulltime'
    if (match.phase === 'play' || match.phase === 'restart') match.clock += dt * CLOCK_RATE

    if (match.phase === 'play' && match.clock >= match.half * 2700) {
      match.phase = match.half === 1 ? 'halftime' : 'fulltime'
      match.phaseTime = 0
      ball.owner = null
      Object.assign(ball, { vx: 0, vy: 0, vz: 0 })
    }
    if (stopped && match.phaseTime > 8) {
      if (match.phase === 'halftime') {
        match.half = 2
        match.clock = 2700
        setupKickoff(1)
      } else {
        match.half = 1
        match.clock = 0
        match.score = [0, 0]
        setupKickoff(0)
      }
    }
    if (match.phase === 'goal' && match.phaseTime > 9) setupKickoff(1 - match.scorer.team)

    // Who presses, and who covers.
    const chasers = [0, 1].map((team) =>
      players.filter((p) => p.team === team && p.role !== 'GK' && !busy(p)).sort((a, b) => dist(a, ball) - dist(b, ball)),
    )

    for (const p of players) {
      if (busy(p)) {
        advance(p, dt)
        continue
      }
      if (match.phase === 'play') {
        if (ball.owner === p) {
          if (p.role === 'GK') {
            move(p, { x: p.x, z: -dirOf(p.team) * (HALF_L - 7) }, 1.6, dt)
          } else {
            const dir = dirOf(p.team)
            const threat = nearest(foes(p.team), p)
            const inFront = (threat.z - p.z) * dir > -1 && dist(threat, p) < 6
            const goalX = Math.abs(p.x) > 17 && p.z * dir < 36 ? p.x : p.x * 0.6
            move(p, { x: clamp(goalX + (inFront ? (p.x >= threat.x ? 6 : -6) : 0), -HALF_W + 2, HALF_W - 2), z: clamp(p.z + dir * 9, -HALF_L + 5, HALF_L - 5) }, 5.2, dt)
          }
          if (p.t <= 0) {
            decide(p)
            p.t = 0.22
          }
          p.t -= dt
        } else if (p.role === 'GK') {
          const loose = !ball.owner && !ball.shot && Math.abs(ball.z + dirOf(p.team) * HALF_L) < 13 && Math.abs(ball.x) < 16 && chasers[p.team][0] && dist(p, ball) < dist(chasers[1 - p.team][0], ball) + 1
          move(p, loose ? intercept(p) : keeperSpot(p), loose ? 6 : 3.5, dt)
        } else if (ball.target === p) {
          move(p, intercept(p), 6.8, dt)
        } else if (!ball.owner && chasers[p.team][0] === p && (!ball.target || ball.target.team !== p.team)) {
          move(p, intercept(p), 6.9, dt)
        } else if (ball.owner && ball.owner.team !== p.team && chasers[p.team][0] === p) {
          move(p, { x: ball.x + ball.owner.vx * 0.3, z: ball.z + ball.owner.vz * 0.3 }, 6.4, dt)
        } else if (ball.owner && ball.owner.team !== p.team && chasers[p.team][1] === p) {
          move(p, { x: ball.x * 0.85, z: ball.z - dirOf(p.team) * 5 }, 5.2, dt)
        } else {
          const spot = supportSpot(p)
          const d = dist(p, spot)
          move(p, spot, d > 12 ? 5.6 : d > 5 ? 3.3 : 1.6, dt)
        }
      } else if (match.phase === 'goal') {
        const scorer = match.scorer
        if (p.team === scorer.team && p.role !== 'GK') {
          const corner = { x: (scorer.x >= 0 ? 1 : -1) * 26, z: dirOf(scorer.team) * 45 }
          const spot = p === scorer ? corner : { x: corner.x + Math.cos(p.id * 2.4) * 2.6, z: corner.z + Math.sin(p.id * 2.4) * 2.6 }
          if (match.phaseTime > 5.5 || dist(p, spot) < 1.2) {
            p.vx *= 0.8
            p.vz *= 0.8
            act(p, 'cheer', Math.max(1, 9 - match.phaseTime), {})
          } else move(p, spot, p === scorer ? 6 : 6.4, dt)
        } else move(p, home(p), 1.5, dt)
      } else {
        // Restarts, kickoff and the breaks: walk or jog into place.
        const r = match.restart
        let spot
        let speed = 3.2
        if (stopped) { spot = { x: -HALF_W - 1, z: (p.id - 11) * 1.4 }; speed = 1.5 }
        else if (p === r.taker) {
          spot = { x: r.x - (r.kind === 'kickoff' ? 0.3 : Math.sign(r.x) * -0.3), z: r.z - dirOf(r.team) * 0.55 }
          speed = 6
        } else if (match.phase === 'kickoff') {
          spot = home(p, p.u, Math.min(p.w, p.role === 'FW' ? -1.5 : p.w))
          if (p.team !== r.team && Math.hypot(spot.x, spot.z) < 10) spot.z = -dirOf(p.team) * 10
          if (p === players[r.team * 11 + 6]) spot = { x: 3, z: -dirOf(r.team) * 7 }
          speed = dist(p, spot) > 10 ? 4.5 : 1.8
        } else if (r.kind === 'corner' && p.role !== 'GK' && (p.role !== 'DF' || p.team !== r.team)) {
          const end = Math.sign(r.z)
          spot = { x: ((p.id % 7) - 3) * 2.6, z: end * (HALF_L - 6 - (p.id % 3) * 3.4) }
          speed = 5.5
        } else if (p.role === 'GK') spot = keeperSpot(p)
        else spot = supportSpot(p)
        move(p, spot, speed, dt)
      }
    }

    if (match.phase === 'kickoff' || match.phase === 'restart') {
      const r = match.restart
      Object.assign(ball, { x: r.x, y: BALL_R, z: r.z, vx: 0, vy: 0, vz: 0 })
      const settled = match.phase !== 'kickoff' || players.every((p) => dist(p, home(p)) < 26)
      if ((match.phaseTime > 2 && dist(r.taker, ball) < 1 && settled) || match.phaseTime > 8) {
        const p = r.taker
        if (dist(p, ball) > 1) Object.assign(p, { x: r.x, z: r.z - dirOf(r.team) * 0.6 })
        match.phase = 'play'
        gain(p)
        if (r.kind === 'corner') {
          const end = Math.sign(r.z)
          const box = nearest(mates(p).filter((q) => q.role !== 'GK'), { x: rand(-4, 4), z: end * 44 })
          kick(p, { x: clamp(box.x, -7, 7), z: end * rand(42, 47) }, { loft: true, receiver: box })
        } else if (r.kind === 'goalkick') {
          if (!pass(p)) kick(p, { x: 0, z: 0 }, { loft: true })
        } else if (r.kind === 'kickoff') pass(p, players[r.team * 11 + 6])
        else pass(p)
      }
      return
    }
    if (match.phase === 'play') {
      physics(dt)
      contests(dt)
      for (const team of [0, 1]) keeping(keeper(team))
      boundaries()
    } else if (match.phase === 'goal') {
      physics(dt)
      // The net holds the ball.
      if (Math.abs(ball.z) > HALF_L + 1.9) { ball.z = Math.sign(ball.z) * (HALF_L + 1.9); ball.vz *= -0.1; ball.vx *= 0.5 }
      if (Math.abs(ball.z) > HALF_L && Math.abs(ball.x) > GOAL_HALF - 0.1) { ball.x = Math.sign(ball.x) * (GOAL_HALF - 0.1); ball.vx *= -0.2 }
    }
  }

  place()
  setupKickoff(0)

  return {
    ...match,
    state: match,
    dirOf,
    /** Advances by `delta` seconds in small fixed steps. */
    update(delta) {
      for (let left = Math.min(delta, 0.25); left > 1e-4; left -= 1 / 60) step(Math.min(left, 1 / 60))
    },
  }
}

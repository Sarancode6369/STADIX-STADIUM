// The introduction plays once per browser session.
const KEY = 'stadix-intro-seen'

export function introSeen() {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function markIntroSeen() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    // Private modes may refuse storage; the intro simply plays again.
  }
}

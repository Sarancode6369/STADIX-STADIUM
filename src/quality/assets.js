// Downloads for the heavy files: several tries, smaller versions when asked, and progress.
import { qualityStore } from './store.js'

const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const STALL = 30000 // give up on a try when nothing has arrived for this long

/** Fetches a whole file as an ArrayBuffer, retrying after 1, 2 and 4 seconds. */
export async function fetchBytes(url, { tries = 4, delay = 1000, onBytes, fetcher = fetch } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const abort = new AbortController()
    let timer = setTimeout(() => abort.abort(), STALL)
    try {
      const response = await fetcher(url, { signal: abort.signal })
      if (!response.ok) throw Object.assign(new Error(`${url}: ${response.status}`), { status: response.status })
      if (!response.body) return await response.arrayBuffer()
      const reader = response.body.getReader()
      const parts = []
      let received = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        clearTimeout(timer)
        timer = setTimeout(() => abort.abort(), STALL)
        parts.push(value)
        received += value.length
        onBytes?.(received)
      }
      return await new Blob(parts).arrayBuffer()
    } catch (error) {
      // A missing file will not appear by asking again.
      if (attempt >= tries || error.status === 404) throw error
      await wait(delay * 2 ** (attempt - 1))
    } finally {
      clearTimeout(timer)
    }
  }
}

export const fetchJson = async (url) => JSON.parse(new TextDecoder().decode(await fetchBytes(url)))

/** A `.pack` file is gzipped data. Some servers unzip it on the way, so look before unzipping. */
export async function unpack(buffer) {
  const head = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength))
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buffer
  return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

export const canUnpack = () => typeof DecompressionStream === 'function'

/** Loads a binary with progress shown under the given name. */
export async function fetchPacked(name, packed, plain, size) {
  const track = (received) => qualityStore.progress(name, Math.min(0.99, received / size))
  const data = canUnpack() ? await unpack(await fetchBytes(packed, { onBytes: track })) : await fetchBytes(plain, { onBytes: track })
  qualityStore.progress(name, 1)
  return data
}

/** Runs any promise-returning load again after a failure (for loaders that do their own fetching). */
export async function retrying(load, { tries = 3, delay = 1000 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await load()
    } catch (error) {
      if (attempt >= tries) throw error
      await wait(delay * 2 ** (attempt - 1))
    }
  }
}

// Offline and repeat-visit cache.
//  - built files have a content hash in their name, so a saved copy is always right
//  - the models and textures are served from the copy and refreshed behind the scenes
//  - pages come from the network first, so a new release is picked up
const CACHE = 'stadix-v1'
const scope = new URL(self.registration.scope).pathname

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch(scope, { cache: 'reload' })
    const html = await page.clone().text()
    await cache.put(scope, page)
    // The first visit loads these before the worker is in charge, so fetch them into the cache here.
    const files = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((match) => match[1])
    await cache.addAll(files)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('stadix-') && key !== CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

// The page tells the worker what it already downloaded, so the first visit is enough to go offline.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'keep') return
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    for (const url of event.data.urls) {
      if (!url.startsWith(self.location.origin) || (await cache.match(url))) continue
      await cache.add(url).catch(() => {})
    }
  })())
})

async function save(request, response) {
  if (response.ok && response.status === 200) {
    const cache = await caches.open(CACHE)
    await cache.put(request, response.clone())
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match(scope)) ?? Response.error()))
    return
  }
  event.respondWith((async () => {
    const saved = await caches.match(request)
    const fresh = () => fetch(request).then((response) => save(request, response))
    if (!saved) return fresh()
    if (!url.pathname.startsWith(`${scope}assets/`)) event.waitUntil(fresh().catch(() => {}))
    return saved
  })())
})

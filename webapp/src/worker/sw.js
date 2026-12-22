// Keeps the app usable without a network. The build fills in PRECACHE and
// VERSION (vite.config.ts); files under /assets/ have their hash in the name.
const PRECACHE = __PRECACHE__
const CACHE = 'macrorunner-__VERSION__'
const SHELL = '/index.html'
// A hashed file is the same whoever asks: a "Vary: Origin" from the server
// must not hide it from a <script crossorigin>.
const anyway = { ignoreVary: true }

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // Unchanged files come over from the previous version.
      await Promise.all(
        PRECACHE.map(async (url) => {
          const kept = url.startsWith('/assets/') ? await caches.match(url, anyway) : undefined
          await cache.put(url, kept ?? (await fetched(url)))
        }),
      )
    })(),
  )
})

async function fetched(url) {
  const response = await fetch(url, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response
}

// Runs once no tab uses the previous version any more.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('macrorunner-') && name !== CACHE) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') event.respondWith(page(request))
  else event.respondWith(file(event, url))
})

/** The newest page when the network answers quickly, else the stored one. */
async function page(request) {
  const stored = await caches.match(SHELL, anyway)
  try {
    const response = await fetch(request, stored ? { signal: AbortSignal.timeout(2500) } : undefined)
    if (response.ok) return response
    return stored ?? response
  } catch (error) {
    if (stored) return stored
    throw error
  }
}

async function file(event, url) {
  const { request } = event
  const stored = await caches.match(request, anyway)
  if (stored) return stored
  const response = await fetch(request)
  if (response.ok && url.pathname.startsWith('/assets/')) {
    // A full disk must not fail a file that has arrived.
    const copy = response.clone()
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}))
  }
  return response
}

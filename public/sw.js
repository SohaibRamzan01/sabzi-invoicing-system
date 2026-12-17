// Service Worker for Offline Mandi Invoicing
const CACHE_NAME = 'sabzi-app-v4'

self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    }).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  // Never intercept Supabase, other origins, or development data endpoints.
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/rest/') || url.pathname.startsWith('/functions/') || url.pathname.startsWith('/realtime/') || url.pathname.startsWith('/storage/')) return
  const navigation = event.request.mode === 'navigate'
  if (!navigation && !/\.(?:js|css|woff2?|png|jpg|jpeg|webp|svg|ico|webmanifest)$/.test(url.pathname)) return

  // Network-First strategy for HTML navigation requests (prevents stale asset hash 404s after new deployments)
  if (
    navigation
  ) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone()
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone)))
          }
          return response
        })
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Stale-While-Revalidate for other static assets (CSS, JS, fonts, SVGs)
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone))
          }
          return networkResponse
        })
        .catch(() => cachedResponse)

      return cachedResponse || fetchPromise
    })
  )
})

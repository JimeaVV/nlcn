// The Flutter build registered a worker under this name. Browsers that still
// have it fetch this file, which removes it; the new app uses /sw.js.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.registration.unregister()))

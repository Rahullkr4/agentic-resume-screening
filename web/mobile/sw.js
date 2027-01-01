// Only cache the public app shell. Never cache documents or API requests.
const cacheName = 'resumelab-mobile-v1';
const urls = ['./','./app.js','./icon.png','./manifest.webmanifest']
  .map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!urls.includes(request.url)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try {
      const response=await fetch(request);
      if(response.ok) {
        await cache.put(request,response.clone()).catch(()=>{});
        return response;
      }
      return (await cache.match(request))||response;
    } catch {
      return (await cache.match(request))||Response.error();
    }
  })());
});

'use strict';
const CACHE='wznb-premium-offline-v15',ASSETS=['./','./index.html','./style.css','./app.js','./manifest.webmanifest','./art/hero-firefighter.webp','./art/helmet-beer.webp','./art/kamerad.webp','./art/kamerad-1.webp','./art/kamerad-2.webp','./art/kamerad-3.webp','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('wznb-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)))});

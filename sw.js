/* ፍሬ የዱቄት ፋብሪካ — Service Worker (ያለ ኢንተርኔት እንዲከፈት እና Install እንዲሆን)
   ይህን ፋይል ከ index.html ጋር በአንድ ፎልደር ውስጥ ያስቀምጡ። */
const CACHE = 'fre-flour-v9';
const CORE = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase እና EmailJS ጥያቄዎች ሁልጊዜ በቀጥታ ወደ ኢንተርኔት
  if (/firebaseio\.com|firebasedatabase\.app|api\.emailjs\.com|googleapis\.com\/identitytoolkit/.test(url.hostname + url.pathname)) return;

  // ገጹ ራሱ: መጀመሪያ ከኢንተርኔት (አዲሱን ስሪት ለማግኘት)፣ ከሌለ ከተቀመጠው
  if (req.mode === 'navigate') {
    e.respondWith(
      (() => {
        const net = fetch(req).then(res => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
          return res;
        });
        const cached = () => caches.match('./index.html').then(r => r || caches.match('./'));
        // ኢንተርኔቱ ከ2.5 ሰከንድ በላይ ከዘገየ ከካች ይከፈታል
        const slow = new Promise(ok => setTimeout(ok, 2500)).then(cached).then(r => r || net);
        return Promise.race([net.catch(() => cached().then(r => r || net)), slow]);
      })()
    );
    return;
  }

  // ሌሎች (Excel፣ EmailJS ላይብረሪ፣ ፎንት...): ከተቀመጠው ፈጥኖ፣ ከጀርባ ያድሳል
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./index.html#/payroll');
  }));
});

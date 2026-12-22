const CACHE_NAME = 'faithportal-v14';
const urlsToCache = [
  '/',
  '/manifest.json',
  '/logo-192.png',
  '/logo-512.png'
];

// 베라 알람 경로 판별 공용 헬퍼
function isAlarmPath(pathname) {
  return pathname.startsWith('/app/alarm') || pathname === '/apps/alarm/popup';
}

self.addEventListener('install', (event) => {
  // 새로운 서비스 워커가 즉시 대기 상태를 건너뛰고 활성화되도록 함
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('activate', (event) => {
  // 이전 버전의 캐시를 모두 삭제
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // 오디오·비디오 Range 스트리밍(/api/user/drive/stream/ 등), API 호출, Next.js RSC 라우트 전환 요청은
  // 서비스 워커가 가로채지 않고 브라우저 네이티브 네트워크 스택이 직접 처리하도록 우회
  const req = event.request;
  if (
    req.method !== 'GET' ||
    req.headers.has('range') ||
    req.url.includes('/api/') ||
    req.url.includes('/_next/')
  ) {
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url);
  } catch (e) {
    return;
  }

  // 베라 알람 캐싱: HTML 문서는 항상 네트워크 우선(구버전 번들 고착 차단), 해시 정적 에셋은 캐시 우선
  if (parsedUrl.origin === self.location.origin && isAlarmPath(parsedUrl.pathname)) {
    const isAlarmHtml =
      req.mode === 'navigate' ||
      parsedUrl.pathname === '/app/alarm' ||
      parsedUrl.pathname === '/app/alarm/' ||
      parsedUrl.pathname === '/app/alarm/index.html' ||
      parsedUrl.pathname === '/apps/alarm/popup';

    if (isAlarmHtml) {
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          fetch(req, { cache: 'no-store' })
            .then((networkRes) => {
              if (networkRes && networkRes.status === 200) {
                cache.put(req, networkRes.clone());
              }
              return networkRes;
            })
            .catch(() => cache.match(req))
        )
      );
      return;
    }

    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((networkRes) => {
              if (networkRes && networkRes.status === 200) {
                cache.put(req, networkRes.clone());
              }
              return networkRes;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
  }
});

// ===== Web Push Notifications =====
self.addEventListener('push', (event) => {
  let data = {
    title: '📢 [VERA 알림]',
    body: '새로운 알림이 도착했습니다.',
    url: '/mypage',
    icon: '/logo-192.png',
    badge: '/logo-192.png',
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        data = Object.assign(data, parsed);
      }
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const targetUrl = data.url || '/mypage';
  const extra = data.data || null;

  const options = {
    body: data.body,
    icon: data.icon || '/logo-192.png',
    badge: data.badge || '/logo-192.png',
    tag: data.tag || undefined,
    silent: Boolean(data.silent),
    renotify: Boolean(data.renotify),
    requireInteraction: Boolean(data.requireInteraction),
    vibrate: Array.isArray(data.vibrate) ? data.vibrate : [200, 100, 200],
    actions: Array.isArray(data.actions) ? data.actions : undefined,
    data: {
      url: targetUrl,
      notificationId: data.notificationId || null,
      category: data.category || 'system',
      extra,
    },
  };

  let targetPathname = '/mypage';
  try {
    targetPathname = new URL(String(targetUrl), self.location.origin).pathname;
  } catch (e) {
    // 잘못된 URL 형식은 기본 경로로 폴백
  }

  const showPromise = self.registration.showNotification(data.title, options);
  const notifyPromise =
    isAlarmPath(targetPathname) || data.category === 'alarm'
      ? clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
          for (const client of windowClients) {
            try {
              const clientUrl = new URL(client.url);
              if (clientUrl.origin !== self.location.origin) continue;
              if (isAlarmPath(clientUrl.pathname)) {
                client.postMessage({
                  type: 'VERA_ALARM_PUSH_RING',
                  url: targetUrl,
                  clientAlarmId: extra?.clientAlarmId || null,
                  scheduleId: extra?.scheduleId || null,
                  mode: extra?.mode || null,
                });
              }
            } catch (e) {
              // 유효하지 않은 클라이언트 URL 무시
            }
          }
        })
      : Promise.resolve();

  event.waitUntil(Promise.all([showPromise, notifyPromise]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url || '/mypage';
  const notificationId = event.notification.data?.notificationId || null;
  let targetUrl;
  try {
    targetUrl = new URL(rawUrl, self.location.origin);
  } catch (e) {
    targetUrl = new URL('/mypage', self.location.origin);
  }

  if (event.action === 'snooze' || event.action === 'dismiss') {
    targetUrl.searchParams.set('action', event.action);
  }

  const targetRelativeUrl = targetUrl.pathname + targetUrl.search + targetUrl.hash;
  const isAlarmTarget = isAlarmPath(targetUrl.pathname);

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      if (isAlarmTarget) {
        // 알람 알림 클릭 시 열려 있는 알람 창을 우선 포커스하고, 없으면 새 알람 창을 직접 연다.
        for (const client of windowClients) {
          try {
            const clientUrl = new URL(client.url);
            if (clientUrl.origin !== self.location.origin) continue;
            if (isAlarmPath(clientUrl.pathname) && 'focus' in client) {
              client.postMessage({
                type: 'VERA_NOTIFICATION_NAVIGATE',
                url: targetRelativeUrl,
                notificationId,
              });
              return client.focus();
            }
          } catch (e) {
            // 유효하지 않은 클라이언트 URL 무시
          }
        }

        if (clients.openWindow) {
          return clients.openWindow(targetUrl.href);
        }
        return undefined;
      }

      let sameOriginClient = null;
      for (const client of windowClients) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin !== self.location.origin) continue;
          if (!sameOriginClient) sameOriginClient = client;

          if (clientUrl.pathname === targetUrl.pathname && 'focus' in client) {
            client.postMessage({
              type: 'VERA_NOTIFICATION_NAVIGATE',
              url: targetRelativeUrl,
              notificationId,
            });
            return client.focus();
          }
        } catch (e) {
          // 유효하지 않은 클라이언트 URL 무시
        }
      }

      if (sameOriginClient) {
        if ('navigate' in sameOriginClient) {
          return sameOriginClient
            .navigate(targetUrl.href)
            .then((navigatedClient) => {
              const target = navigatedClient || sameOriginClient;
              return 'focus' in target ? target.focus() : undefined;
            })
            .catch(() => ('focus' in sameOriginClient ? sameOriginClient.focus() : undefined));
        }
        if ('focus' in sameOriginClient) {
          return sameOriginClient.focus();
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl.href);
      }
      return undefined;
    })
  );
});

'use client';

import { useEffect, useState } from 'react';

export function ServiceWorkerRegistration() {
  const [status, setStatus] = useState<'loading' | 'registered' | 'error'>('loading');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          console.log('Service Worker registered:', registration.scope);
          setStatus('registered');

          // On a first visit the page's script/style files load before the service
          // worker takes control, so they aren't stored for offline use. Once it is
          // ready, send it the list so the app also opens offline straight away.
          navigator.serviceWorker.ready.then((ready) => {
            const urls = performance
              .getEntriesByType('resource')
              .map((entry) => entry.name)
              .filter((name) => {
                try {
                  const u = new URL(name);
                  return u.origin === location.origin && u.pathname.startsWith('/_next/static/');
                } catch {
                  return false;
                }
              });
            urls.push(location.pathname);
            ready.active?.postMessage({ type: 'CACHE_URLS', data: { urls } });
          });

          // Check for updates
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // New version available
                  console.log('New version available!');
                }
              });
            }
          });
        })
        .catch((error) => {
          console.error('Service Worker registration failed:', error);
          setStatus('error');
        });
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Service worker not supported, set error state
      setStatus('error');
    }
  }, []);

  // Listen for messages from service worker
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'DOCUMENT_CACHED') {
        // Dispatch custom event for components to listen to
        window.dispatchEvent(
          new CustomEvent('offline-document-updated', {
            detail: event.data,
          })
        );
      }
    };

    navigator.serviceWorker?.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', handleMessage);
    };
  }, []);

  return null; // This component doesn't render anything
}

// Hook to check online status
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- Intentional for client-side initialization
    setIsOnline(navigator.onLine);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

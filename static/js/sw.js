/**
 * Service Worker for FloraNest Care PWA
 * Handles offline functionality, caching, and push notifications
 */

const CACHE_NAME = 'plant-care-v1.2.1';
const STATIC_CACHE = 'plant-care-static-v1.2.1';
const DYNAMIC_CACHE = 'plant-care-dynamic-v1.2.1';

// Files to cache for offline functionality
const STATIC_FILES = [
    '/',
    '/static/css/style.css',
    '/static/js/animations.js',
    '/static/js/realtime.js',
    '/static/js/plants.js',
    '/static/js/customer.js',
    '/static/js/owner.js',
    '/static/js/caretaker.js',
    '/static/js/login.js',
    '/static/js/register.js',
    '/static/images/plant-icon.png',
    '/static/images/plant-logo.png',
    '/static/sounds/notification.mp3',
    '/login',
    '/register',
    '/customer/dashboard',
    '/owner/dashboard',
    '/caretaker/dashboard',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
    'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];

// API endpoints to cache
const API_CACHE_PATTERNS = [
    '/api/plants',
    '/api/nurseries',
    '/api/customer/nurseries',
    '/api/notifications'
];

// Install event - cache static files
self.addEventListener('install', (event) => {
    console.log('🔧 Service Worker installing...');
    
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('📦 Caching static files...');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('✅ Static files cached successfully');
                return self.skipWaiting();
            })
            .catch((error) => {
                console.error('❌ Error caching static files:', error);
            })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    console.log('🚀 Service Worker activating...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
                            console.log('🗑️ Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => {
                console.log('✅ Service Worker activated');
                return self.clients.claim();
            })
    );
});

// Fetch event - handle requests with caching strategy
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }
    
    // Handle different types of requests
    if (url.pathname.startsWith('/api/')) {
        // API requests - Network First with fallback
        event.respondWith(handleApiRequest(request));
    } else if (url.pathname.startsWith('/static/')) {
        // Static assets - Cache First
        event.respondWith(handleStaticRequest(request));
    } else if (url.pathname === '/' || url.pathname.startsWith('/login') || url.pathname.startsWith('/register')) {
        // App shell - Cache First with network fallback
        event.respondWith(handleAppShellRequest(request));
    } else {
        // Other requests - Network First
        event.respondWith(handleNetworkFirstRequest(request));
    }
});

// Handle API requests with Network First strategy
async function handleApiRequest(request) {
    const url = new URL(request.url);
    
    try {
        // Try network first
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            // Cache successful API responses
            const cache = await caches.open(DYNAMIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        console.log('🌐 Network failed, trying cache for:', url.pathname);
        
        // Fallback to cache
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }
        
        // Return offline response for specific endpoints
        if (url.pathname.includes('/plants') || url.pathname.includes('/nurseries')) {
            return new Response(JSON.stringify({
                error: 'Offline',
                message: 'You are currently offline. Some data may not be up to date.',
                cached: true
            }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' }
            });
        }
        
        throw error;
    }
}

async function handleStaticRequest(request) {
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
        // Return cached version but update it in the background
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const cache = caches.open(STATIC_CACHE);
                    cache.then(c => c.put(request, response));
                }
            })
            .catch(() => {});
        return cachedResponse;
    }
    
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        console.error('❌ Failed to fetch static resource:', request.url);
        throw error;
    }
}

// Handle app shell requests
async function handleAppShellRequest(request) {
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
        // Return cached version and update in background
        fetch(request)
            .then(response => {
                if (response.ok) {
                    const cache = caches.open(STATIC_CACHE);
                    cache.then(c => c.put(request, response));
                }
            })
            .catch(() => {
                // Ignore network errors for background updates
            });
        
        return cachedResponse;
    }
    
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        // Return offline page
        return caches.match('/offline.html') || new Response(
            generateOfflinePage(),
            { headers: { 'Content-Type': 'text/html' } }
        );
    }
}

// Handle other requests with Network First strategy
async function handleNetworkFirstRequest(request) {
    try {
        const networkResponse = await fetch(request);
        
        if (networkResponse.ok) {
            const cache = await caches.open(DYNAMIC_CACHE);
            cache.put(request, networkResponse.clone());
        }
        
        return networkResponse;
    } catch (error) {
        const cachedResponse = await caches.match(request);
        
        if (cachedResponse) {
            return cachedResponse;
        }
        
        throw error;
    }
}

// Generate offline page HTML
function generateOfflinePage() {
    return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Offline - FloraNest Care</title>
            <style>
                body {
                    font-family: 'Inter', sans-serif;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    margin: 0;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    text-align: center;
                }
                .offline-container {
                    max-width: 400px;
                    padding: 2rem;
                }
                .offline-icon {
                    font-size: 4rem;
                    margin-bottom: 1rem;
                }
                .offline-title {
                    font-size: 2rem;
                    margin-bottom: 1rem;
                    font-weight: 600;
                }
                .offline-message {
                    font-size: 1.1rem;
                    margin-bottom: 2rem;
                    opacity: 0.9;
                }
                .retry-button {
                    background: rgba(255, 255, 255, 0.2);
                    border: 2px solid rgba(255, 255, 255, 0.3);
                    color: white;
                    padding: 0.75rem 1.5rem;
                    border-radius: 8px;
                    cursor: pointer;
                    font-size: 1rem;
                    transition: all 0.3s ease;
                }
                .retry-button:hover {
                    background: rgba(255, 255, 255, 0.3);
                    border-color: rgba(255, 255, 255, 0.5);
                }
            </style>
        </head>
        <body>
            <div class="offline-container">
                <div class="offline-icon">🌱</div>
                <h1 class="offline-title">You're Offline</h1>
                <p class="offline-message">
                    It looks like you're not connected to the internet. 
                    Some features may not be available until you reconnect.
                </p>
                <button class="retry-button" id="retry-btn">
                    Try Again
                </button>
            </div>
            <script>document.getElementById('retry-btn').addEventListener('click', function() { window.location.reload(); });</script>
        </body>
        </html>
    `;
}

// Handle push notifications
self.addEventListener('push', (event) => {
    console.log('📱 Push notification received');
    
    if (!event.data) {
        return;
    }
    
    const data = event.data.json();
    const options = {
        body: data.message || 'New notification from FloraNest Care',
        icon: '/static/images/plant-icon.png',
        badge: '/static/images/plant-badge.png',
        image: data.image,
        data: data.data || {},
        actions: [
            {
                action: 'view',
                title: 'View',
                icon: '/static/images/view-icon.png'
            },
            {
                action: 'dismiss',
                title: 'Dismiss',
                icon: '/static/images/dismiss-icon.png'
            }
        ],
        requireInteraction: true,
        tag: data.tag || 'plant-care-notification'
    };
    
    event.waitUntil(
        self.registration.showNotification(data.title || 'FloraNest Care', options)
    );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
    console.log('🔔 Notification clicked:', event.action);
    
    event.notification.close();
    
    if (event.action === 'view') {
        // Open the app to relevant page
        const urlToOpen = event.notification.data.url || '/';
        
        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true })
                .then((clientList) => {
                    // Check if app is already open
                    for (const client of clientList) {
                        if (client.url.includes(self.location.origin)) {
                            client.focus();
                            client.postMessage({
                                type: 'NOTIFICATION_CLICK',
                                data: event.notification.data
                            });
                            return;
                        }
                    }
                    
                    // Open new window
                    return clients.openWindow(urlToOpen);
                })
        );
    }
});

// Handle background sync
self.addEventListener('sync', (event) => {
    console.log('🔄 Background sync triggered:', event.tag);
    
    if (event.tag === 'background-sync') {
        event.waitUntil(doBackgroundSync());
    }
});

// Perform background sync operations
async function doBackgroundSync() {
    try {
        // Sync pending orders
        await syncPendingOrders();
        
        // Sync notifications
        await syncNotifications();
        
        // Update cached data
        await updateCachedData();
        
        console.log('✅ Background sync completed');
    } catch (error) {
        console.error('❌ Background sync failed:', error);
    }
}

// Sync pending orders
async function syncPendingOrders() {
    const pendingOrders = await getStoredData('pendingOrders') || [];
    if (pendingOrders.length === 0) return;

    let csrfToken = '';
    try {
        const csrfRes = await fetch('/api/csrf-token');
        if (csrfRes.ok) {
            const csrfData = await csrfRes.json();
            csrfToken = csrfData.data?.csrf_token || '';
        }
    } catch (csrfErr) {
        console.error('Failed to fetch CSRF token for order sync:', csrfErr);
    }
    
    for (const order of pendingOrders) {
        try {
            const headers = { 'Content-Type': 'application/json' };
            if (csrfToken) {
                headers['X-CSRF-Token'] = csrfToken;
            }
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(order)
            });
            
            if (response.ok) {
                // Remove from pending orders
                await removeStoredData('pendingOrders', order.id);
            }
        } catch (error) {
            console.error('Failed to sync order:', order.id, error);
        }
    }
}

// Sync notifications
async function syncNotifications() {
    try {
        const response = await fetch('/api/notifications');
        if (response.ok) {
            const notifications = await response.json();
            await storeData('notifications', notifications);
        }
    } catch (error) {
        console.error('Failed to sync notifications:', error);
    }
}

// Update cached data
async function updateCachedData() {
    const urlsToUpdate = [
        '/api/plants',
        '/api/nurseries',
        '/api/customer/nurseries'
    ];
    
    const cache = await caches.open(DYNAMIC_CACHE);
    
    for (const url of urlsToUpdate) {
        try {
            const response = await fetch(url);
            if (response.ok) {
                await cache.put(url, response.clone());
            }
        } catch (error) {
            console.error('Failed to update cached data for:', url, error);
        }
    }
}

// IndexedDB helper functions
async function storeData(key, data) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('PlantCareDB', 1);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['data'], 'readwrite');
            const store = transaction.objectStore('data');
            
            store.put({ key, data, timestamp: Date.now() });
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
        };
        
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('data')) {
                db.createObjectStore('data', { keyPath: 'key' });
            }
        };
    });
}

async function getStoredData(key) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('PlantCareDB', 1);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['data'], 'readonly');
            const store = transaction.objectStore('data');
            const getRequest = store.get(key);
            
            getRequest.onsuccess = () => {
                const result = getRequest.result;
                resolve(result ? result.data : null);
            };
            getRequest.onerror = () => reject(getRequest.error);
        };
    });
}

// Message handling from main thread
self.addEventListener('message', (event) => {
    console.log('📨 Message received in service worker:', event.data);
    
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

console.log('🌱 FloraNest Care Service Worker loaded successfully');
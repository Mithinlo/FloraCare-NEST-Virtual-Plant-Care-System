/**
 * PWA Manager for FloraNest Care
 * Handles app installation, theme management, and offline functionality
 */

class PWAManager {
    constructor() {
        this.deferredPrompt = null;
        this.isInstalled = false;
        this.currentTheme = 'light';
        this.serviceWorker = null;
        
        this.init();
    }
    
    init() {
        this.registerServiceWorker();
        this.setupInstallPrompt();
        this.setupThemeManager();
        this.setupOfflineDetection();
        this.setupUpdateNotification();
        this.createPWAControls();
    }
    
    // Service Worker Registration
    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('/static/js/sw.js', {
                    scope: '/'
                });
                
                this.serviceWorker = registration;
                console.log('✅ Service Worker registered successfully');
                
                // Listen for updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            this.showUpdateNotification();
                        }
                    });
                });
                
                // Listen for messages from service worker
                navigator.serviceWorker.addEventListener('message', (event) => {
                    this.handleServiceWorkerMessage(event.data);
                });
                
            } catch (error) {
                console.error('❌ Service Worker registration failed:', error);
            }
        }
    }
    
    // PWA Installation
    setupInstallPrompt() {
        window.addEventListener('beforeinstallprompt', (e) => {
            console.log('💾 PWA install prompt available');
            e.preventDefault();
            this.deferredPrompt = e;
            this.showInstallButton();
        });
        
        window.addEventListener('appinstalled', () => {
            console.log('🎉 PWA installed successfully');
            this.isInstalled = true;
            this.hideInstallButton();
            this.showInstallSuccessMessage();
        });
        
        // Check if already installed
        if (window.matchMedia('(display-mode: standalone)').matches) {
            this.isInstalled = true;
            console.log('📱 Running as installed PWA');
        }
    }
    
    async installPWA() {
        if (!this.deferredPrompt) {
            console.log('❌ Install prompt not available');
            return;
        }
        
        try {
            this.deferredPrompt.prompt();
            const { outcome } = await this.deferredPrompt.userChoice;
            
            if (outcome === 'accepted') {
                console.log('✅ User accepted PWA install');
            } else {
                console.log('❌ User dismissed PWA install');
            }
            
            this.deferredPrompt = null;
            this.hideInstallButton();
            
        } catch (error) {
            console.error('❌ PWA install error:', error);
        }
    }
    
    // Theme Management
    setupThemeManager() {
        // Get saved theme or detect system preference
        const savedTheme = localStorage.getItem('plant-care-theme');
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        
        this.currentTheme = savedTheme || systemTheme;
        this.applyTheme(this.currentTheme);
        
        // Listen for system theme changes
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!localStorage.getItem('plant-care-theme')) {
                this.currentTheme = e.matches ? 'dark' : 'light';
                this.applyTheme(this.currentTheme);
            }
        });
    }
    
    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme(this.currentTheme);
        localStorage.setItem('plant-care-theme', this.currentTheme);
        
        // Announce theme change for accessibility
        this.announceThemeChange();
    }
    
    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        
        // Update theme toggle button
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            const icon = themeToggle.querySelector('i');
            if (icon) {
                icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
            }
        }
        
        // Update meta theme-color for mobile browsers
        const metaThemeColor = document.querySelector('meta[name="theme-color"]');
        if (metaThemeColor) {
            metaThemeColor.content = theme === 'dark' ? '#0F172A' : '#4CAF50';
        }
        
        console.log(`🎨 Theme changed to: ${theme}`);
    }
    
    // Offline Detection
    setupOfflineDetection() {
        const updateOnlineStatus = () => {
            const isOnline = navigator.onLine;
            const statusElement = document.getElementById('connection-status');
            
            if (statusElement) {
                statusElement.textContent = isOnline ? 'Online' : 'Offline';
                statusElement.className = `connection-status ${isOnline ? 'success' : 'error'}`;
            }
            
            // Show offline notification
            if (!isOnline) {
                this.showOfflineNotification();
            }
            
            console.log(`🌐 Connection status: ${isOnline ? 'Online' : 'Offline'}`);
        };
        
        window.addEventListener('online', updateOnlineStatus);
        window.addEventListener('offline', updateOnlineStatus);
        
        // Initial status
        updateOnlineStatus();
    }
    
    // Update Notifications
    setupUpdateNotification() {
        // Check for updates periodically
        if (this.serviceWorker) {
            setInterval(() => {
                this.serviceWorker.update();
            }, 60000); // Check every minute
        }
    }
    
    showUpdateNotification() {
        const notification = {
            title: 'App Update Available',
            message: 'A new version of the app is available. Refresh to update.',
            type: 'info',
            actions: [
                {
                    text: 'Update Now',
                    action: () => this.updateApp()
                },
                {
                    text: 'Later',
                    action: () => {}
                }
            ]
        };
        
        this.showCustomNotification(notification);
    }
    
    updateApp() {
        if (this.serviceWorker && this.serviceWorker.waiting) {
            this.serviceWorker.waiting.postMessage({ type: 'SKIP_WAITING' });
            window.location.reload();
        }
    }
    
    // UI Creation
    createPWAControls() {
        // Create PWA controls container
        const controlsContainer = document.createElement('div');
        controlsContainer.className = 'pwa-controls';
        controlsContainer.innerHTML = `
            <button id="theme-toggle" class="theme-toggle" title="Toggle theme" aria-label="Toggle dark/light theme">
                <i class="fas fa-moon"></i>
            </button>
            <button id="pwa-install" class="pwa-install-button" title="Install app" aria-label="Install app">
                <i class="fas fa-download"></i>
                <span>Install App</span>
            </button>
            <div id="connection-status" class="connection-status">
                <span>Checking...</span>
            </div>
        `;
        
        // Add to page (you can customize the location)
        const targetContainer = document.querySelector('.header-controls') || document.body;
        targetContainer.appendChild(controlsContainer);
        
        // Add event listeners
        document.getElementById('theme-toggle').addEventListener('click', () => {
            this.toggleTheme();
        });
        
        document.getElementById('pwa-install').addEventListener('click', () => {
            this.installPWA();
        });
    }
    
    showInstallButton() {
        const installButton = document.getElementById('pwa-install');
        if (installButton) {
            installButton.classList.add('show');
        }
    }
    
    hideInstallButton() {
        const installButton = document.getElementById('pwa-install');
        if (installButton) {
            installButton.classList.remove('show');
        }
    }
    
    // Notifications
    showInstallSuccessMessage() {
        const notification = {
            title: 'App Installed!',
            message: 'FloraNest Care has been installed successfully. You can now access it from your home screen.',
            type: 'success'
        };
        
        this.showCustomNotification(notification);
    }
    
    showOfflineNotification() {
        const notification = {
            title: 'You\'re Offline',
            message: 'Some features may not be available. The app will sync when you\'re back online.',
            type: 'warning'
        };
        
        this.showCustomNotification(notification);
    }
    
    showCustomNotification(notification) {
        // Use the real-time notification system if available
        if (window.realTimeManager) {
            window.realTimeManager.handleNewNotification(notification);
        } else {
            // Fallback to simple notification
            this.showSimpleNotification(notification);
        }
    }
    
    showSimpleNotification(notification) {
        const toast = document.createElement('div');
        toast.className = `toast-notification ${notification.type}`;

        const content = document.createElement('div');
        content.className = 'toast-content';

        const toastTitle = document.createElement('div');
        toastTitle.className = 'toast-title';
        toastTitle.textContent = notification.title;

        const toastMsg = document.createElement('div');
        toastMsg.className = 'toast-message';
        toastMsg.textContent = notification.message;

        content.append(toastTitle, toastMsg);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'toast-close';
        const closeIcon = document.createElement('i');
        closeIcon.className = 'fas fa-times';
        closeBtn.appendChild(closeIcon);
        closeBtn.addEventListener('click', () => toast.remove());

        toast.append(content, closeBtn);

        let container = document.getElementById('notification-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notification-container';
            container.className = 'notification-container';
            document.body.appendChild(container);
        }

        container.appendChild(toast);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (toast.parentElement) {
                toast.classList.add('fade-out');
                setTimeout(() => toast.remove(), 300);
            }
        }, 5000);
    }
    
    // Accessibility
    announceThemeChange() {
        const announcement = document.createElement('div');
        announcement.setAttribute('aria-live', 'polite');
        announcement.setAttribute('aria-atomic', 'true');
        announcement.className = 'sr-only';
        announcement.textContent = `Theme changed to ${this.currentTheme} mode`;
        
        document.body.appendChild(announcement);
        
        setTimeout(() => {
            document.body.removeChild(announcement);
        }, 1000);
    }
    
    // Service Worker Message Handling
    handleServiceWorkerMessage(data) {
        switch (data.type) {
            case 'NOTIFICATION_CLICK':
                this.handleNotificationClick(data.data);
                break;
            case 'BACKGROUND_SYNC':
                console.log('📡 Background sync completed');
                break;
            default:
                console.log('📨 Service worker message:', data);
        }
    }
    
    handleNotificationClick(data) {
        // Handle notification click actions
        if (data.url) {
            window.location.href = data.url;
        }
    }
    
    // Push Notifications
    async requestNotificationPermission() {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            console.log(`🔔 Notification permission: ${permission}`);
            return permission === 'granted';
        }
        return false;
    }
    
    async subscribeToPushNotifications() {
        if (!this.serviceWorker || !('PushManager' in window)) {
            console.log('❌ Push notifications not supported');
            return null;
        }
        
        try {
            const subscription = await this.serviceWorker.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: this.urlBase64ToUint8Array(VAPID_PUBLIC_KEY) // You'll need to set this
            });
            
            console.log('✅ Push notification subscription created');
            
            // Send subscription to server
            await this.sendSubscriptionToServer(subscription);
            
            return subscription;
        } catch (error) {
            console.error('❌ Push subscription failed:', error);
            return null;
        }
    }
    
    async sendSubscriptionToServer(subscription) {
        try {
            await fetch('/api/push-subscription', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(subscription)
            });
        } catch (error) {
            console.error('❌ Failed to send subscription to server:', error);
        }
    }
    
    // Utility Methods
    urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/-/g, '+')
            .replace(/_/g, '/');
        
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }
    
    // App Shortcuts
    setupAppShortcuts() {
        // Handle app shortcuts from manifest
        if ('launchQueue' in window) {
            window.launchQueue.setConsumer((launchParams) => {
                if (launchParams.targetURL) {
                    const url = new URL(launchParams.targetURL);
                    // Handle the shortcut navigation
                    window.location.href = url.pathname;
                }
            });
        }
    }
    
    // Performance Monitoring
    monitorPerformance() {
        if ('performance' in window) {
            window.addEventListener('load', () => {
                setTimeout(() => {
                    const perfData = performance.getEntriesByType('navigation')[0];
                    console.log('📊 App Performance:', {
                        loadTime: perfData.loadEventEnd - perfData.loadEventStart,
                        domContentLoaded: perfData.domContentLoadedEventEnd - perfData.domContentLoadedEventStart,
                        firstPaint: performance.getEntriesByType('paint')[0]?.startTime
                    });
                }, 0);
            });
        }
    }
}

// Initialize PWA Manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.pwaManager = new PWAManager();
    
    // Request notification permission on user interaction
    document.addEventListener('click', async () => {
        if (!window.notificationPermissionRequested) {
            window.notificationPermissionRequested = true;
            await window.pwaManager.requestNotificationPermission();
        }
    }, { once: true });
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PWAManager;
}
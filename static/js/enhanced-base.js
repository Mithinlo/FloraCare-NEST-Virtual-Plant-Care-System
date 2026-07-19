/*
 * enhanced-base.js — Enhanced Base Page Navigation & PWA Logic
 * Enforces strict Content Security Policy (CSP) compliance.
 */

// Global app configuration
window.APP_CONFIG = {
    apiBase: '/api',
    wsUrl: window.location.origin,
    version: '2.0.0',
    features: {
        realtime: true,
        pwa: true,
        darkMode: true,
        notifications: true
    }
};

// Enhanced navigation functionality
class NavigationManager {
    constructor() {
        this.init();
    }
    
    init() {
        this.setupMobileMenu();
        this.setupUserMenu();
        this.setupSearch();
        this.setupActiveLinks();
    }
    
    setupMobileMenu() {
        const toggle = document.getElementById('mobile-menu-toggle');
        const nav = document.getElementById('main-navigation');
        
        if (toggle && nav) {
            toggle.addEventListener('click', () => {
                const isOpen = nav.classList.contains('open');
                nav.classList.toggle('open');
                toggle.setAttribute('aria-expanded', !isOpen);
                toggle.classList.toggle('active');
            });
            
            // Close on outside click
            document.addEventListener('click', (e) => {
                if (!toggle.contains(e.target) && !nav.contains(e.target)) {
                    nav.classList.remove('open');
                    toggle.setAttribute('aria-expanded', 'false');
                    toggle.classList.remove('active');
                }
            });
        }
    }
    
    setupUserMenu() {
        const toggle = document.getElementById('user-menu-toggle');
        const dropdown = document.getElementById('user-menu-dropdown');
        
        if (toggle && dropdown) {
            toggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = dropdown.classList.contains('open');
                dropdown.classList.toggle('open');
                toggle.setAttribute('aria-expanded', !isOpen);
            });
            
            // Close on outside click
            document.addEventListener('click', () => {
                dropdown.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            });
            
            // Handle keyboard navigation
            toggle.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle.click();
                }
            });
        }
    }
    
    setupSearch() {
        const searchInput = document.getElementById('global-search');
        const searchButton = document.querySelector('.search-button');
        
        if (searchInput) {
            let searchTimeout;
            
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                const query = e.target.value.trim();
                
                if (query.length >= 2) {
                    searchTimeout = setTimeout(() => {
                        this.performSearch(query);
                    }, 300);
                }
            });
            
            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.performSearch(searchInput.value.trim());
                }
            });
        }
        
        if (searchButton) {
            searchButton.addEventListener('click', () => {
                this.performSearch(searchInput.value.trim());
            });
        }
    }
    
    async performSearch(query) {
        if (!query) return;
        
        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            const results = await response.json();
            
            // Handle search results
            console.log('Search results:', results);
            
            // Navigate to search results page
            window.location.href = `/search?q=${encodeURIComponent(query)}`;
            
        } catch (error) {
            console.error('Search error:', error);
        }
    }
    
    setupActiveLinks() {
        const currentPath = window.location.pathname;
        const navLinks = document.querySelectorAll('.nav-link');
        
        navLinks.forEach(link => {
            if (link.getAttribute('href') === currentPath) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            }
        });
    }
}

// Loading overlay management
class LoadingManager {
    static show(message = 'Loading...') {
        const overlay = document.getElementById('loading-overlay');
        if (!overlay) return;
        const text = overlay.querySelector('p');
        if (text) text.textContent = message;
        overlay.style.display = 'flex';
    }
    
    static hide() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) overlay.style.display = 'none';
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.navigationManager = new NavigationManager();
    window.LoadingManager = LoadingManager;
    
    // Add loading states to forms
    document.querySelectorAll('form').forEach(form => {
        form.addEventListener('submit', () => {
            LoadingManager.show('Processing...');
        });
    });
    
    // Add loading states to navigation links
    document.querySelectorAll('a[href^="/"]').forEach(link => {
        link.addEventListener('click', (e) => {
            if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                LoadingManager.show('Loading page...');
            }
        });
    });
    
    // Hide loading on page load
    window.addEventListener('load', () => {
        LoadingManager.hide();
    });
});

// Service Worker registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/static/js/sw.js')
            .then(registration => {
                console.log('✅ SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('❌ SW registration failed: ', registrationError);
            });
    });
}

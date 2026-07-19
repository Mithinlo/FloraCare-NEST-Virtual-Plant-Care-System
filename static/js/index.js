/**
 * index.js — Home page animations and interactions.
 * Complies with strict CSP policies.
 */
(function() {
    'use strict';

    document.addEventListener('DOMContentLoaded', () => {
        // Animate feature cards on scroll
        const observer = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (e.isIntersecting) {
                    e.target.style.opacity = '1';
                    e.target.style.transform = 'translateY(0)';
                }
            });
        }, { threshold: 0.1 });

        document.querySelectorAll('.feature-item, .role-card').forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px)';
            el.style.transition = 'opacity .5s ease, transform .5s ease';
            observer.observe(el);
        });

        // Search redirect
        const searchInput = document.querySelector('.nav-search input');
        const searchBtn = document.querySelector('.nav-search-btn');

        if (searchInput) {
            searchInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    const q = searchInput.value.trim();
                    if (q) window.location.href = `/plants?q=${encodeURIComponent(q)}`;
                }
            });
        }

        if (searchBtn && searchInput) {
            searchBtn.addEventListener('click', () => {
                const q = searchInput.value.trim();
                if (q) window.location.href = `/plants?q=${encodeURIComponent(q)}`;
            });
        }

        // Load featured items if AppCore is available
        if (window.AppCore && window.AppCore.httpClient) {
            loadFeaturedPlants();
            loadFeaturedNurseries();
        }
    });

    // Utility for safe HTML
    const T = v => {
        const d = document.createElement('div');
        d.textContent = String(v ?? '');
        return d.innerHTML;
    };

    async function loadFeaturedPlants() {
        const grid = document.getElementById('featuredPlantsGrid');
        if (!grid) return;
        
        try {
            const res = await window.AppCore.httpClient.get('/api/plants?limit=4');
            if (!res.success) throw new Error('Failed to load plants');
            
            const plants = res.data.items || res.data || [];
            if (!plants.length) {
                grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><p>No plants available.</p></div>';
                return;
            }

            grid.innerHTML = plants.slice(0, 4).map(p => {
                const img = (p.images && p.images[0]) || '';
                return `
                  <a href="/plants/${T(p._id)}" class="plant-card" style="text-decoration:none;">
                    <div style="overflow:hidden;">
                      ${img
                        ? `<img class="plant-card-img-hero" src="${T(img)}" alt="${T(p.name)}" loading="lazy" onerror="this.style.display='none'">`
                        : `<div class="plant-card-img-hero" style="background:linear-gradient(135deg,var(--green-100),var(--green-200));display:flex;align-items:center;justify-content:center;font-size:3rem;">🌱</div>`
                      }
                    </div>
                    <div class="plant-card-body">
                      <div class="plant-card-category">${T(p.category || 'General')}</div>
                      <div class="plant-card-name">${T(p.name)}</div>
                      <div class="plant-card-footer" style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
                        <div class="price-sale" style="font-size:1.1rem;">${p.price ? '₹' + parseFloat(p.price).toFixed(2) : ''}</div>
                      </div>
                    </div>
                  </a>
                `;
            }).join('');
        } catch (err) {
            console.error('loadFeaturedPlants:', err);
            grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><p>Could not load featured plants.</p></div>';
        }
    }

    async function loadFeaturedNurseries() {
        const grid = document.getElementById('featuredNurseriesGrid');
        if (!grid) return;
        
        try {
            const res = await window.AppCore.httpClient.get('/api/nurseries?limit=4');
            if (!res.success) throw new Error('Failed to load nurseries');
            
            const nurseries = res.data.items || res.data || [];
            if (!nurseries.length) {
                grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><p>No nurseries available.</p></div>';
                return;
            }

            grid.innerHTML = nurseries.slice(0, 4).map(n => {
                const logo = n.logo || '';
                return `
                  <a href="/nurseries/${T(n._id)}" class="plant-card" style="text-decoration:none;">
                    <div style="overflow:hidden;padding:20px;text-align:center;background:var(--gray-50);">
                      ${logo
                        ? `<img src="${T(logo)}" alt="${T(n.name)}" loading="lazy" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:3px solid var(--white);box-shadow:var(--shadow-sm);" onerror="this.style.display='none'">`
                        : `<div style="width:80px;height:80px;border-radius:50%;background:var(--green-600);color:var(--white);display:flex;align-items:center;justify-content:center;font-size:2rem;margin:0 auto;">🏪</div>`
                      }
                    </div>
                    <div class="plant-card-body" style="text-align:center;">
                      <div class="plant-card-name" style="margin-bottom:8px;">${T(n.name)}</div>
                      <div style="font-size:.85rem;color:var(--gray-500);"><i class="fas fa-map-marker-alt" style="color:var(--green-500);"></i> ${T(n.location || 'Online')}</div>
                    </div>
                  </a>
                `;
            }).join('');
        } catch (err) {
            console.error('loadFeaturedNurseries:', err);
            grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><p>Could not load featured nurseries.</p></div>';
        }
    }
})();

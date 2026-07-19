'use strict';
(function () {
  const { appState, httpClient, ui, modal, auth } = window.AppCore || {};
  const T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };
  
  if (!window.CustomerApp) window.CustomerApp = {};
    class CustomerState {
      constructor() {
        this.currentNurseryId = null;
        this.allNurseries     = [];
        this.allPlants        = [];
        this.allOrders        = [];
        this.favorites        = this._loadFavorites();
      }

      _loadFavorites() {
        try { return JSON.parse(localStorage.getItem('plantFavorites') || '[]'); }
        catch (_) { return []; }
      }

      setNurseries(list) { this.allNurseries = list; this._updateStats(); }
      setPlants(list)    { this.allPlants    = list; this._updateStats(); }
      setOrders(list)    { this.allOrders    = list; this._updateStats(); }

      addFavorite(item) {
        if (this.favorites.some(f => f.id === item.id)) return;
        this.favorites.push(item);
        this._saveFavorites();
        ui.showNotification('Added to favorites', 'success');
      }

      removeFavorite(id) {
        this.favorites = this.favorites.filter(f => f.id !== id);
        this._saveFavorites();
        ui.showNotification('Removed from favorites', 'info');
      }

      isFavorite(id) { return this.favorites.some(f => f.id === id); }

      _saveFavorites() {
        localStorage.setItem('plantFavorites', JSON.stringify(this.favorites));
        this._updateStats();
      }

      _updateStats() {
        const map = {
          totalNurseries: this.allNurseries.length,
          totalPlants:    this.allPlants.length,
          myOrders:       this.allOrders.length,
          myFavorites:    this.favorites.length,
        };
        Object.entries(map).forEach(([id, val]) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        });
      }
    }

    const state = new CustomerState();


  window.CustomerApp.state = state;

    async function loadPaymentUploadsTabData() {
      const { httpClient, ui, appState } = window.AppCore;
      try {
        const res = await httpClient.get('/api/orders', false);
        state.setOrders(res.data || []);
      } catch (err) {
        console.error('Failed to load orders for payment uploads:', err);
      }
      
      const select = document.getElementById('uploadOrderSelect');
      if (select) {
        select.innerHTML = '<option value="">Select Order</option>';
        const unpaid = state.allOrders.filter(o => o.status === 'accepted');
        unpaid.forEach(o => {
          const opt = document.createElement('option');
          opt.value = o._id || o.id;
          opt.textContent = `Order #${(o._id || o.id || '').slice(-6)}: ${o.plant_name} (₹${o.total_price.toFixed(2)})`;
          select.appendChild(opt);
        });
      }
      
      const list = document.getElementById('paymentUploadsTrackerList');
      if (list) {
        const relevant = state.allOrders.filter(o => ['accepted', 'verification_pending', 'paid', 'completed'].includes(o.status));
        if (relevant.length === 0) {
          list.innerHTML = '<p style="color:var(--gray-500); font-size:0.9rem;">No orders require payment screenshots.</p>';
        } else {
          const statusLabels = {
            accepted: '⚠️ UNPAID - READY TO UPLOAD',
            verification_pending: '⏳ PENDING ADMIN VERIFICATION',
            paid: '💳 PAID & VERIFIED',
            completed: '✅ COMPLETED & VERIFIED',
          };
          list.innerHTML = relevant.map(o => `
            <div style="padding:12px; border-bottom:1px solid #f1f5f9; display:flex; justify-content:space-between; align-items:center; background:#fff; margin-bottom:8px; border-radius:6px; border:1px solid #e2e8f0;">
              <div>
                <strong style="font-size:0.9rem; color:var(--gray-900);">Order #${(o._id || o.id || '').slice(-6)}</strong>
                <div style="font-size:0.8rem; color:#64748b; margin-top:2px;">${o.plant_name} (₹${o.total_price.toFixed(2)})</div>
              </div>
              <span class="status-badge status-${o.status}" style="font-size:0.75rem; padding:2px 8px; border-radius:10px; font-weight:600;">
                ${statusLabels[o.status] || o.status.toUpperCase()}
              </span>
            </div>
          `).join('');
        }
      }
    }

    function showMainSection(name) {
      document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
      document.querySelector(`[data-section="${name}"]`)?.classList.add('active');

      document.querySelectorAll('.tab-content').forEach(s => {
        s.classList.remove('active');
        s.classList.add('hidden');
      });

      const section = document.getElementById(`${name}-section`);
      if (section) {
        section.classList.remove('hidden');
        section.classList.add('active');
        section.classList.add('is-visible');
      }

      const loaders = {
        nurseries: loadNurseries,
        plants:    loadAllPlants,
        orders:    loadOrders,
        favorites: renderFavorites,
        'payment-uploads': loadPaymentUploadsTabData,
      };
      loaders[name]?.();
    }

    /* ── Data loaders ────────────────────────────────────────────────────── */
    function filterNurseries() {
      const q    = (document.getElementById('nurserySearch')?.value || '').toLowerCase();
      const loc  = (document.getElementById('locationFilter')?.value || '').toLowerCase();
      const spec = (document.getElementById('specialtyFilter')?.value || '').toLowerCase();

      renderNurseries(state.allNurseries.filter(n =>
        (!q    || n.name.toLowerCase().includes(q) || (n.description || '').toLowerCase().includes(q)) &&
        (!loc  || (n.location || '').toLowerCase().includes(loc)) &&
        (!spec || (n.specialties || '').toLowerCase().includes(spec))
      ));
    }

    // Exported for clear filters
    function filterPlants() {
      const q         = (document.getElementById('plantSearch')?.value || '').toLowerCase();
      const category  = document.getElementById('plantCategoryFilter')?.value || '';
      const priceRange = document.getElementById('plantPriceFilter')?.value || '';
      const careLevel = document.getElementById('careLevelFilter')?.value || '';

      renderPlants(state.allPlants.filter(p => {
        const matchSearch   = !q || p.name.toLowerCase().includes(q) ||
                              (p.scientific_name || '').toLowerCase().includes(q);
        const matchCategory = !category  || p.category === category;
        const matchCare     = !careLevel || p.care_level === careLevel;
        let   matchPrice    = true;
        if (priceRange) {
          const price = p.price || 0;
          if (priceRange === '0-500')     matchPrice = price < 500;
          if (priceRange === '500-1000')  matchPrice = price >= 500  && price < 1000;
          if (priceRange === '1000-2000') matchPrice = price >= 1000 && price < 2000;
          if (priceRange === '2000+')     matchPrice = price >= 2000;
        }
        return matchSearch && matchCategory && matchCare && matchPrice;
      }));
    }

    function filterOrders() {
      const status   = document.getElementById('orderStatusFilter')?.value || '';
      const dateFrom = document.getElementById('orderDateFrom')?.value;
      const dateTo   = document.getElementById('orderDateTo')?.value;

      renderOrders(state.allOrders.filter(o => {
        const matchStatus = !status || o.status === status;
        let   matchDate   = true;
        if (dateFrom || dateTo) {
          const d = new Date(o.created_at);
          if (dateFrom) matchDate = matchDate && d >= new Date(dateFrom);
          if (dateTo)   matchDate = matchDate && d <= new Date(dateTo);
        }
        return matchStatus && matchDate;
      }));
    }

    /* ── Clear filters ───────────────────────────────────────────────────── */
    function clearNurseryFilters() {
      ['nurserySearch','locationFilter','specialtyFilter'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      renderNurseries(state.allNurseries);
    }

    // Exported
    function clearPlantFilters() {
      ['plantSearch','plantCategoryFilter','plantPriceFilter','careLevelFilter'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      renderPlants(state.allPlants);
    }

    function clearOrderFilters() {
      ['orderStatusFilter','orderDateFrom','orderDateTo'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      renderOrders(state.allOrders);
    }

    /* ── Actions ─────────────────────────────────────────────────────────── */
    function refreshNurseries() { appState.clearCache('api:/api/nurseries'); loadNurseries(); }
    function refreshPlants()    { appState.clearCache('api:/api/plants');    loadAllPlants(); }
    function refreshOrders()    { appState.clearCache('api:/api/orders');    loadOrders(); }
    function refreshFavorites() { renderFavorites(); }

    /* ── Init ────────────────────────────────────────────────────────────── */
    document.addEventListener('DOMContentLoaded', () => {
      showMainSection('nurseries');

      // Filter listeners — all use debounce to avoid thrashing
      const dNursery = ui.debounce(filterNurseries, 300);
      const dPlant   = ui.debounce(filterPlants, 300);
      const dOrder   = ui.debounce(filterOrders, 300);

      [
        ['nurserySearch',       dNursery, 'input'],
        ['locationFilter',      dNursery, 'change'],
        ['specialtyFilter',     dNursery, 'change'],
        ['plantSearch',         dPlant,   'input'],
        ['plantCategoryFilter', dPlant,   'change'],
        ['plantPriceFilter',    dPlant,   'change'],
        ['careLevelFilter',     dPlant,   'change'],
        ['orderStatusFilter',   dOrder,   'change'],
        ['orderDateFrom',       dOrder,   'change'],
        ['orderDateTo',         dOrder,   'change'],
      ].forEach(([id, fn, evt]) => {
        document.getElementById(id)?.addEventListener(evt, fn);
      });

      // Bind Payment Upload Form submission
      document.getElementById('dashboardPaymentUploadForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const orderId = document.getElementById('uploadOrderSelect').value;
        const fileInput = document.getElementById('uploadScreenshotInput');
        if (!orderId || !fileInput.files.length) {
          ui.showNotification('Please select an order and file', 'error');
          return;
        }
        
        const formData = new FormData();
        formData.append('order_id', orderId);
        formData.append('file', fileInput.files[0]);
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        const orig = submitBtn.textContent;
        submitBtn.textContent = 'Uploading...';
        submitBtn.disabled = true;
        
        try {
          const csrf = await httpClient.get('/api/csrf-token');
          const token = csrf.data?.csrf_token;
          
          const res = await fetch('/api/payments/upload-screenshot', {
            method: 'POST',
            body: formData,
            headers: {
              'X-CSRF-Token': token
            }
          });
          
          const json = await res.json();
          if (res.ok && json.success) {
            ui.showNotification('Screenshot uploaded successfully! Pending verification.', 'success');
            fileInput.value = '';
            appState.clearCache('api:/api/orders');
            await loadPaymentUploadsTabData();
          } else {
            throw new Error(json.error || 'Upload failed');
          }
        } catch (err) {
          ui.showNotification(err.message, 'error');
        } finally {
          submitBtn.textContent = orig;
          submitBtn.disabled = false;
        }
      });

      // Scroll animation observer
      const observer = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('is-visible'); });
      }, { threshold: 0.08 });
      document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));

      // Bind close button to collapse details
      document.getElementById('closeDetailCardBtn')?.addEventListener('click', function() {
        const detailContainer = document.getElementById('detailCardContainer');
        if (detailContainer) detailContainer.style.display = 'none';
        document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    // Programmatic click delegation for customer action buttons (CSP compliance)
    document.addEventListener('click', e => {
      const target = e.target.closest('[data-action]');
      if (!target) return;

      const action = target.getAttribute('data-action');
      
      if (target.tagName === 'A') {
        e.preventDefault();
      }

      switch (action) {
        case 'nav-tab':
          const section = target.getAttribute('data-section');
          showMainSection(section);
          const detailContainer = document.getElementById('detailCardContainer');
          if (detailContainer) {
            detailContainer.style.display = 'block';
            detailContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          break;
        case 'refresh-nurseries':
          refreshNurseries();
          break;
        case 'clear-nursery-filters':
          clearNurseryFilters();
          break;
        case 'refresh-plants':
          refreshPlants();
          break;
        case 'clear-plant-filters':
          clearPlantFilters();
          break;
        case 'refresh-orders':
          refreshOrders();
          break;
        case 'clear-order-filters':
          clearOrderFilters();
          break;
        case 'clear-all-favorites':
          clearAllFavorites();
          break;
        case 'refresh-favorites':
          refreshFavorites();
          break;
      }
    });


  Object.assign(window, window.CustomerApp, {
    showMainSection, filterNurseries, filterPlants, filterOrders,
    clearNurseryFilters, clearPlantFilters, clearOrderFilters,
    refreshNurseries, refreshPlants, refreshOrders, refreshFavorites
  });

})();

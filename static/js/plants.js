/**
 * plants.js — Public plant browsing page
 * Depends on: core.js
 */
'use strict';

/* ── State (module-level, safe before DOMContentLoaded) ────────────── */
(function() {
let _allPlants      = [];
let _filteredPlants = [];
let _nurseryMap     = {};
let _currentView    = 'grid';
let _currentPage    = 1;
const PAGE_SIZE     = 12;

/* Helpers resolved after AppCore is ready */
let httpClient, ui, modal, T;

/* ── Init ────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Resolve AppCore references safely inside DOMContentLoaded
  ({ httpClient, ui, modal } = window.AppCore);
  T = v => {                              // safe text escape (no XSS)
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };

  _loadData();
  _setupEventListeners();
  _checkURLParams();
});

async function _loadData() {
  try {
    ui.showLoading('plantsContainer', 'Loading plants…');

    // Fetch plants and nurseries in parallel — eliminates the N+1 pattern
    const [plantsRes, nurseriesRes] = await Promise.all([
      httpClient.get('/api/plants'),
      httpClient.get('/api/nurseries'),
    ]);

    // Build nursery lookup map
    const nurseries = nurseriesRes.data || nurseriesRes || [];
    nurseries.forEach(n => { _nurseryMap[n._id] = n; });

    // Enrich plants with nursery info (no extra fetches)
    _allPlants = (plantsRes.data || plantsRes || []).map(p => {
      const nursery = _nurseryMap[p.nursery_id] || {};
      return {
        ...p,
        id:               p._id,
        nursery_name:     nursery.name     || 'Unknown Nursery',
        nursery_location: nursery.location || 'Unknown Location',
      };
    });

    _filteredPlants = [..._allPlants];
    _renderPlants();
    _updateResultsCount();
  } catch (err) {
    console.error('loadData:', err);
    ui.showError('plantsContainer', err.message || 'Failed to load plants');
  }
}

/* ── Event listeners ─────────────────────────────────────────────────── */
function _setupEventListeners() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    const debouncedSearch = ui.debounce(_applyFilters, 400);
    searchInput.addEventListener('input', debouncedSearch);
    searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') _applyFilters(); });
  }

  ['categoryFilter', 'lightFilter', 'waterFilter', 'careFilter', 'stockFilter'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', _applyFilters);
  });

  ['minPrice', 'maxPrice'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', ui.debounce(_applyFilters, 400));
  });

  // Programmatic bindings for strict CSP compliance
  document.querySelector('.nav-search-btn')?.addEventListener('click', _applyFilters);
  document.getElementById('sortSelect')?.addEventListener('change', sortPlants);

  document.addEventListener('click', e => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = target.getAttribute('data-action');
    if (action === 'clear-filters') {
      clearFilters();
    } else if (action === 'set-view') {
      setView(target.getAttribute('data-view'));
    }
  });
}

function _checkURLParams() {
  const p = new URLSearchParams(window.location.search);
  const nurseryId   = p.get('nursery');
  const nurseryName = p.get('name');
  if (nurseryId && nurseryName) {
    // Wait for data to load
    setTimeout(() => filterByNursery(nurseryId, nurseryName), 800);
  }
}

/* ── Filtering & sorting ─────────────────────────────────────────────── */
function _applyFilters() {
  const q        = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const category = document.getElementById('categoryFilter')?.value || '';
  const light    = document.getElementById('lightFilter')?.value    || '';
  const water    = document.getElementById('waterFilter')?.value    || '';
  const care     = document.getElementById('careFilter')?.value     || '';
  const stock    = document.getElementById('stockFilter')?.value    || '';
  const minPrice = parseFloat(document.getElementById('minPrice')?.value) || 0;
  const maxPrice = parseFloat(document.getElementById('maxPrice')?.value) || Infinity;

  _filteredPlants = _allPlants.filter(p => {
    const careLevel = _determineCareLevel(p);
    const plantStock = p.stock || 0;

    return (
      (!q        || [p.name, p.scientific_name, p.description, p.category, p.nursery_name]
                      .some(v => (v || '').toLowerCase().includes(q))) &&
      (!category || (p.category || '').toLowerCase().includes(category.toLowerCase())) &&
      (!light    || (p.light_requirements || '').toLowerCase().includes(light.toLowerCase())) &&
      (!water    || (p.water_requirements || '').toLowerCase().includes(water.toLowerCase())) &&
      (!care     || careLevel.toLowerCase() === care.toLowerCase()) &&
      (stock !== 'available' || plantStock > 0) &&
      (stock !== 'low'       || (plantStock > 0 && plantStock <= 5)) &&
      (p.price || 0) >= minPrice &&
      (p.price || 0) <= maxPrice
    );
  });

  _currentPage = 1;
  _renderPlants();
  _updateResultsCount();
}

function sortPlants() {
  const by = document.getElementById('sortSelect')?.value || 'name';
  _filteredPlants.sort((a, b) => {
    switch (by) {
      case 'name':       return a.name.localeCompare(b.name);
      case 'name-desc':  return b.name.localeCompare(a.name);
      case 'price':      return (a.price || 0) - (b.price || 0);
      case 'price-desc': return (b.price || 0) - (a.price || 0);
      case 'stock':      return (b.stock || 0) - (a.stock || 0);
      case 'category':   return (a.category || '').localeCompare(b.category || '');
      default:           return 0;
    }
  });
  _renderPlants();
}

function clearFilters() {
  ['searchInput','categoryFilter','lightFilter','waterFilter',
   'careFilter','stockFilter','minPrice','maxPrice'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const sort = document.getElementById('sortSelect');
  if (sort) sort.value = 'name';
  _filteredPlants = [..._allPlants];
  _currentPage = 1;
  _renderPlants();
  _updateResultsCount();
}

function filterByNursery(nurseryId, nurseryName) {
  _filteredPlants = _allPlants.filter(p => p.nursery_id === nurseryId);
  _currentPage = 1;
  _renderPlants();
  _updateResultsCount();
  const h1 = document.querySelector('.plants-hero h1');
  const sub = document.querySelector('.plants-hero p');
  if (h1) h1.textContent = `Plants from ${nurseryName}`;
  if (sub) sub.textContent = `Browse the plant collection from ${nurseryName}`;
  ui.showNotification(`Showing plants from ${nurseryName}`, 'info');
}

/* ── Rendering ───────────────────────────────────────────────────────── */
function _renderPlants() {
  const container = document.getElementById('plantsContainer');
  if (!container) return;
  container.className = _currentView === 'grid' ? 'plants-grid' : 'plants-list';

  if (_filteredPlants.length === 0) {
    ui.showEmpty('plantsContainer', 'No Plants Found',
      'No plants match your search criteria.',
      '<button class="btn btn-primary" onclick="clearFilters()">Clear Filters</button>');
    return;
  }

  const start = (_currentPage - 1) * PAGE_SIZE;
  const page  = _filteredPlants.slice(start, start + PAGE_SIZE);

  container.innerHTML = '';
  page.forEach((plant, i) => container.appendChild(_createPlantCard(plant, i)));
  _renderPagination();
}

function _createPlantCard(plant, index) {
  const card  = document.createElement('article');
  card.className = 'plant-card';
  card.style.animationDelay = `${index * 0.05}s`;
  card.dataset.plantId = plant.id;

  const stock      = plant.stock || 0;
  const stockClass = stock > 10 ? 'stock-available' : stock > 0 ? 'stock-low' : 'stock-out';
  const stockText  = stock > 10 ? `${stock} in stock` : stock > 0 ? `${stock} left` : 'Out of Stock';
  const price      = plant.price ? `₹${parseFloat(plant.price).toFixed(2)}` : 'Price TBD';

  // Primary image
  const imgs = plant.images || [];
  const heroImg = imgs[0] || '';
  const imgEl = heroImg
    ? `<img class="plant-card-img-hero" src="${T(heroImg)}" alt="${T(plant.name)}" loading="lazy" onerror="this.style.background='linear-gradient(135deg,var(--green-100),var(--green-200))';">`
    : `<div class="plant-card-img-hero" style="background:linear-gradient(135deg,var(--green-100),var(--green-200));display:flex;align-items:center;justify-content:center;font-size:3rem;">🌱</div>`;

  const imgCount = imgs.length > 1
    ? `<div class="plant-card-img-count">📷 ${imgs.length}</div>` : '';

  card.innerHTML = `
    <div style="position:relative;overflow:hidden;">
      ${imgEl}
      ${imgCount}
    </div>

    <div class="plant-card-body" style="padding:14px 16px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
        <div>
          <h3 class="plant-card-name">${T(plant.name)}</h3>
          <div class="plant-card-meta">${T(plant.category || 'General')} · ${T(plant.nursery_name || '')}</div>
        </div>
        <span class="stock-badge ${stockClass}" style="white-space:nowrap;font-size:.72rem;padding:3px 8px;border-radius:var(--r-pill);font-weight:600;flex-shrink:0;">${T(stockText)}</span>
      </div>
      <div class="price-sale" style="font-size:1.05rem;">${T(price)}</div>
      <div style="font-size:.78rem;color:var(--gray-500);margin-top:4px;">📍 ${T(plant.nursery_location || '')}</div>
    </div>

    <div class="plant-card-actions" style="padding:8px 14px 14px;gap:8px;">
      <a href="/plants/${T(plant.id)}" class="action-btn btn-secondary" style="flex:1;text-align:center;font-size:.8rem;">
        <i class="fas fa-eye"></i> Details
      </a>
      <a href="/plants/${T(plant.id)}" class="action-btn btn-primary ${stock <= 0 ? 'disabled' : ''}" style="flex:1;text-align:center;font-size:.8rem;${stock <= 0 ? 'opacity:.5;pointer-events:none;' : ''}">
        ${stock <= 0 ? 'Out of Stock' : '<i class="fas fa-shopping-cart"></i> Order'}
      </a>
    </div>
  `;

  return card;
}



/* ── Pagination ──────────────────────────────────────────────────────── */

function _renderPagination() {
  const totalPages = Math.ceil(_filteredPlants.length / PAGE_SIZE);
  const el = document.getElementById('pagination');
  if (!el) return;

  if (totalPages <= 1) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  el.innerHTML = '';

  const addBtn = (label, page, active = false, disabled = false) => {
    const btn = document.createElement('button');
    btn.className = `page-btn${active ? ' active' : ''}`;
    btn.textContent = label;
    btn.disabled = disabled;
    btn.setAttribute('aria-current', active ? 'page' : 'false');
    btn.addEventListener('click', () => changePage(page));
    el.appendChild(btn);
  };

  addBtn('← Prev', _currentPage - 1, false, _currentPage === 1);
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - _currentPage) <= 2) {
      addBtn(i, i, i === _currentPage);
    } else if (Math.abs(i - _currentPage) === 3) {
      const dots = document.createElement('span');
      dots.textContent = '…';
      dots.style.padding = '0 8px';
      el.appendChild(dots);
    }
  }
  addBtn('Next →', _currentPage + 1, false, _currentPage === totalPages);
}

function changePage(page) {
  _currentPage = page;
  _renderPlants();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function _updateResultsCount() {
  const el = document.getElementById('resultsCount');
  if (el) el.textContent = `Showing ${_filteredPlants.length} of ${_allPlants.length} plants`;
}

/* ── View toggle ─────────────────────────────────────────────────────── */
function setView(view) {
  _currentView = view;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`[data-view="${view}"]`)?.classList.add('active');
  _renderPlants();
}

/* ── Actions ─────────────────────────────────────────────────────────── */
async function orderPlant(plantId, btn) {
  const plant = _allPlants.find(p => p.id === plantId);
  if (!plant) return;

  const original = btn.textContent;
  btn.textContent = 'Placing Order…';
  btn.disabled = true;

  try {
    const res = await httpClient.post('/api/orders', {
      plant_id:   plantId,
      nursery_id: plant.nursery_id,
      quantity:   1,
    });

    if (res.success) {
      btn.textContent = 'Order Placed!';
      ui.showNotification(`Order placed for ${plant.name}! Check your dashboard.`, 'success');
      setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 3000);
    } else {
      throw new Error(res.error || 'Failed to place order');
    }
  } catch (err) {
    btn.textContent = original;
    btn.disabled = false;
    ui.showNotification(err.message, 'error');
  }
}

function viewPlantDetails(plantId) {
  const plant = _allPlants.find(p => p.id === plantId);
  if (!plant) return;

  const stock     = plant.stock || 0;
  const careLevel = _determineCareLevel(plant);
  const price     = plant.price ? ui.formatCurrency(plant.price) : 'Price not set';

  modal.openDynamic(`
    <button class="close-btn" data-modal-close aria-label="Close">&times;</button>
    <div class="modal-plant-header">
      <h2>${T(plant.name)}</h2>
      <p class="plant-scientific-modal">${T(plant.scientific_name || '')}</p>
      <span class="price-badge-lg">${T(price)}</span>
    </div>

    <div class="modal-stats-grid">
      <div class="modal-stat">
        <span aria-hidden="true">📂</span>
        <div class="stat-label">Category</div>
        <div class="stat-value">${T(plant.category || 'General')}</div>
      </div>
      <div class="modal-stat">
        <span aria-hidden="true">📦</span>
        <div class="stat-label">Stock</div>
        <div class="stat-value ${stock > 0 ? 'text-success' : 'text-danger'}">
          ${stock > 0 ? `${stock} Available` : 'Out of Stock'}
        </div>
      </div>
      <div class="modal-stat">
        <span aria-hidden="true">🎯</span>
        <div class="stat-label">Care Level</div>
        <div class="stat-value">${T(careLevel)}</div>
      </div>
    </div>

    <div class="modal-care-grid">
      <div><h4>🌞 Light</h4><p>${T(plant.light_requirements || 'Standard')}</p></div>
      <div><h4>💧 Water</h4><p>${T(plant.water_requirements || 'Regular')}</p></div>
      <div><h4>🌡️ Temperature</h4><p>${T(plant.temperature_range || 'Room temp')}</p></div>
      <div><h4>📏 Mature Size</h4><p>${T(plant.mature_size || 'Medium')}</p></div>
    </div>

    ${plant.description ? `
      <div class="modal-section modal-section--green">
        <h4>📝 About This Plant</h4>
        <p>${T(plant.description)}</p>
      </div>` : ''}

    ${plant.care_instructions ? `
      <div class="modal-section modal-section--yellow">
        <h4>🌿 Care Instructions</h4>
        <p>${T(plant.care_instructions)}</p>
      </div>` : ''}

    <div class="modal-section modal-section--blue">
      <h4>🏪 Available at</h4>
      <p><strong>${T(plant.nursery_name)}</strong></p>
      <p>📍 ${T(plant.nursery_location)}</p>
    </div>

    <div class="modal-actions">
      <button class="btn btn-primary js-modal-order"
              data-plant-id="${T(plant.id)}"
              ${stock <= 0 ? 'disabled' : ''}>
        ${stock <= 0 ? 'Out of Stock' : 'Order This Plant'}
      </button>
      <button class="btn btn-outline js-modal-nursery"
              data-nursery-id="${T(plant.nursery_id)}">
        Visit Nursery
      </button>
    </div>
  `, { label: `Plant details: ${plant.name}` });

  // Wire modal buttons after insertion
  document.querySelector('.js-modal-order')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    modal.close();
    orderPlant(btn.dataset.plantId, btn);
  });
  document.querySelector('.js-modal-nursery')?.addEventListener('click', e => {
    modal.close();
    viewNursery(e.currentTarget.dataset.nurseryId);
  });
}

function viewNursery(nurseryId) {
  window.location.href = `/nurseries?highlight=${encodeURIComponent(nurseryId)}`;
}

async function logout() {
  const { auth } = window.AppCore;
  await auth.logout();
}

/* ── Helpers ─────────────────────────────────────────────────────────── */
function _determineCareLevel(plant) {
  const light = (plant.light_requirements || '').toLowerCase();
  const water = (plant.water_requirements || '').toLowerCase();
  if (light.includes('low') && water.includes('low')) return 'Easy';
  if (light.includes('direct') || water.includes('high')) return 'Advanced';
  return 'Medium';
}

// Expose functions called from HTML attributes
window.clearFilters    = clearFilters;
window.filterByNursery = filterByNursery;
window.sortPlants      = sortPlants;
window.setView         = setView;
window.changePage      = changePage;
window.logout          = logout;
})();

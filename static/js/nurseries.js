/**
 * nurseries.js — Public nursery browsing page
 * Depends on: core.js  (window.AppCore)
 */
'use strict';

/* ── State (safe before DOMContentLoaded) ────────────────────────────── */
(function() {
let _all      = [];
let _filtered = [];
let _view     = 'grid';
let _page     = 1;
const PAGE_SIZE = 12;

/* Helpers resolved after AppCore is ready */
let httpClient, ui, modal, auth, T;

/* ── Init ────────────────────────────────────────────────────────────── */
function _init() {
  // Resolve AppCore references safely
  ({ httpClient, ui, modal, auth } = window.AppCore);
  T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };

  _loadNurseries();
  _setupListeners();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _init);
} else {
  _init();
}

/* ── Data ────────────────────────────────────────────────────────────── */
async function _loadNurseries() {
  try {
    ui.showLoading('nurseriesContainer', 'Loading nurseries…');
    // Use the correct API endpoint (not the old /api/customer/nurseries/detailed)
    const res = await httpClient.get('/api/nurseries');
    _all      = res.data || [];
    _filtered = [..._all];
    _render();
    _updateCount();
  } catch (err) {
    console.error('loadNurseries:', err);
    ui.showError('nurseriesContainer', err.message || 'Failed to load nurseries');
  }
}

/* ── Event listeners ─────────────────────────────────────────────────── */
function _setupListeners() {
  const search = document.getElementById('searchInput');
  if (search) {
    const debounced = ui.debounce(_applyFilters, 400);
    search.addEventListener('input', debounced);
    search.addEventListener('keydown', e => { if (e.key === 'Enter') _applyFilters(); });
  }

  const searchBtn = document.getElementById('searchBtn');
  if (searchBtn) {
    searchBtn.addEventListener('click', searchNurseries);
  }

  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', clearFilters);
  }

  document.querySelectorAll('[data-action="set-view"]').forEach(btn => {
    btn.addEventListener('click', e => {
      const view = e.currentTarget.getAttribute('data-view');
      setView(view);
    });
  });

  ['locationFilter', 'specialtyFilter', 'serviceFilter', 'sizeFilter'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', _applyFilters);
  });
}

/* ── Filtering ───────────────────────────────────────────────────────── */
function _applyFilters() {
  const q        = (document.getElementById('searchInput')?.value || '').toLowerCase();
  const location = (document.getElementById('locationFilter')?.value || '').toLowerCase();
  const specialty = (document.getElementById('specialtyFilter')?.value || '').toLowerCase();
  const size     = document.getElementById('sizeFilter')?.value || '';

  _filtered = _all.filter(n => {
    const plantCount = n.plant_count || 0;
    const matchSearch = !q ||
      (n.name || '').toLowerCase().includes(q) ||
      (n.description || '').toLowerCase().includes(q) ||
      (n.specialties || '').toLowerCase().includes(q) ||
      (n.location || '').toLowerCase().includes(q);
    const matchLocation  = !location  || (n.location || '').toLowerCase().includes(location);
    const matchSpecialty = !specialty || (n.specialties || '').toLowerCase().includes(specialty);
    const matchSize = !size ||
      (size === 'Small'  && plantCount <= 10) ||
      (size === 'Medium' && plantCount > 10 && plantCount <= 20) ||
      (size === 'Large'  && plantCount > 20);
    return matchSearch && matchLocation && matchSpecialty && matchSize;
  });

  _page = 1;
  _render();
  _updateCount();
}

function searchNurseries() { _applyFilters(); }

function clearFilters() {
  ['searchInput','locationFilter','specialtyFilter','serviceFilter','sizeFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  _filtered = [..._all];
  _page = 1;
  _render();
  _updateCount();
}

function applyFilters() { _applyFilters(); }

/* ── Rendering ───────────────────────────────────────────────────────── */
function _render() {
  const container = document.getElementById('nurseriesContainer');
  if (!container) return;
  container.className = _view === 'grid' ? 'nurseries-grid' : 'nurseries-list';

  if (!_filtered.length) {
    ui.showEmpty('nurseriesContainer', 'No Nurseries Found',
      'No nurseries match your search criteria.',
      '<button class="btn btn-primary" id="emptyClearFiltersBtn">Clear Filters</button>');
    const emptyClearBtn = document.getElementById('emptyClearFiltersBtn');
    if (emptyClearBtn) {
      emptyClearBtn.addEventListener('click', clearFilters);
    }
    return;
  }

  const start = (_page - 1) * PAGE_SIZE;
  const page  = _filtered.slice(start, start + PAGE_SIZE);

  container.innerHTML = '';
  page.forEach((nursery, i) => container.appendChild(_createCard(nursery, i)));
  _renderPagination();
}

function _createCard(nursery, index) {
  const card = document.createElement('article');
  card.className = 'nursery-card';
  card.style.animationDelay = `${index * 0.05}s`;

  const plantCount = nursery.plant_count || 0;
  const specialties = Array.isArray(nursery.specialties)
    ? nursery.specialties.join(', ')
    : (nursery.specialties || '');

  const cover = nursery.cover_photo || (nursery.images && nursery.images[0]) || '';
  const logo  = nursery.logo || '';

  const coverHtml = cover
    ? `<img class="nursery-card-cover-img" src="${T(cover)}" alt="${T(nursery.name)}" loading="lazy" onerror="this.style.display='none'">`
    : `<div class="nursery-card-cover-img" style="background:linear-gradient(135deg,var(--green-100),var(--green-200));"></div>`;

  const logoHtml = logo
    ? `<img class="nursery-card-logo-badge" src="${T(logo)}" alt="${T(nursery.name)} logo" onerror="this.outerHTML='<div class=\\'nursery-card-logo-placeholder\\'>🏪</div>'">`
    : `<div class="nursery-card-logo-placeholder">🏪</div>`;

  card.innerHTML = `
    <div class="nursery-card-img-wrap">
      ${coverHtml}
      ${logoHtml}
    </div>

    <div class="nursery-card-body-padded">
      <h3 class="nursery-card-name">${T(nursery.name)}</h3>
      <div class="nursery-card-location"><i class="fas fa-map-marker-alt"></i> ${T(nursery.location || '')}</div>
      ${specialties ? `<p style="font-size:.8rem;color:var(--gray-500);margin:6px 0 0;">🌟 ${T(specialties)}</p>` : ''}
      <p class="nursery-description" style="margin:10px 0 0;font-size:.85rem;color:var(--gray-600);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${T(nursery.description || '')}</p>
    </div>

    <div class="nursery-actions" style="padding:12px 16px;border-top:1px solid var(--gray-100);display:flex;gap:8px;">
      <a class="action-btn btn-primary js-view-plants"
         href="/plants?nursery=${T(nursery._id)}&name=${encodeURIComponent(nursery.name)}"
         aria-label="View plants at ${T(nursery.name)}"
         style="flex:1;text-align:center;">
        🌱 Plants (${T(plantCount)})
      </a>
      <a class="action-btn btn-secondary js-details"
         href="/nurseries/${T(nursery._id)}"
         aria-label="Full details for ${T(nursery.name)}"
         style="flex:1;text-align:center;">
        ℹ️ Details
      </a>
    </div>
  `;

  return card;
}

/* ── Pagination ──────────────────────────────────────────────────────── */

function _renderPagination() {
  const totalPages = Math.ceil(_filtered.length / PAGE_SIZE);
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
    btn.addEventListener('click', () => changePage(page));
    el.appendChild(btn);
  };

  addBtn('← Prev', _page - 1, false, _page === 1);
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - _page) <= 2) {
      addBtn(i, i, i === _page);
    } else if (Math.abs(i - _page) === 3) {
      const dots = document.createElement('span');
      dots.textContent = '…';
      dots.style.padding = '0 8px';
      el.appendChild(dots);
    }
  }
  addBtn('Next →', _page + 1, false, _page === totalPages);
}

function changePage(page) {
  _page = page;
  _render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function _updateCount() {
  const el = document.getElementById('resultsCount');
  if (el) el.textContent = `Showing ${_filtered.length} of ${_all.length} nurseries`;
}

/* ── View toggle ─────────────────────────────────────────────────────── */
function setView(view) {
  if (_view === view) return;
  _view = view;
  
  document.querySelectorAll('[data-action="set-view"]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-view') === view);
  });
  
  _render();
}

/* ── Actions ─────────────────────────────────────────────────────────── */
function viewPlants(nurseryId, nurseryName) {
  window.location.href = `/plants?nursery=${encodeURIComponent(nurseryId)}&name=${encodeURIComponent(nurseryName)}`;
}

async function viewNurseryDetails(nurseryId) {
  try {
    const res = await httpClient.get(`/api/nurseries/${nurseryId}`);
    if (!res.success) throw new Error(res.error || 'Failed to load nursery');
    const n = res.data;

    modal.openDynamic(`
      <button class="close-btn" data-modal-close aria-label="Close">&times;</button>
      <h2>🏪 ${T(n.name)}</h2>
      <div class="modal-two-col">
        <div>
          <h3>📞 Contact</h3>
          <p><strong>Location:</strong> ${T(n.location || n.address || 'N/A')}</p>
          <p><strong>Phone:</strong> ${T(n.phone || 'N/A')}</p>
          ${n.email ? `<p><strong>Email:</strong> ${T(n.email)}</p>` : ''}
        </div>
        <div>
          <h3>🏪 Info</h3>
          <p><strong>Specialties:</strong> ${T(n.specialties || 'General Plants')}</p>
          <p><strong>Plants available:</strong> ${T(n.plant_count || 0)}</p>
        </div>
      </div>
      <div class="modal-section modal-section--green">
        <h3>📝 About</h3>
        <p>${T(n.description || '')}</p>
      </div>
      <div class="modal-actions">
        <button class="btn btn-primary js-modal-plants"
                data-id="${T(n._id)}"
                data-name="${T(n.name)}">
          🌱 View Plants (${T(n.plant_count || 0)})
        </button>
      </div>
    `, { label: `Nursery: ${n.name}` });

    document.querySelector('.js-modal-plants')?.addEventListener('click', e => {
      modal.close();
      viewPlants(e.currentTarget.dataset.id, e.currentTarget.dataset.name);
    });
  } catch (err) {
    ui.showNotification(err.message, 'error');
  }
}

async function logout() {
  await auth.logout();
}

/* ── Expose to HTML ──────────────────────────────────────────────────── */
window.searchNurseries = searchNurseries;
window.applyFilters    = applyFilters;
window.clearFilters    = clearFilters;
window.setView         = setView;
window.changePage      = changePage;
window.viewPlants      = viewPlants;
window.viewNurseryDetails = viewNurseryDetails;
window.logout          = logout;
})();

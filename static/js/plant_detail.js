/**
 * plant_detail.js — Full plant detail page
 * Depends on: core.js (window.AppCore)
 */
'use strict';

(function() {
let httpClient, ui, auth;
let T;

const PLANT_ID = window.__PLANT_ID__ || document.body.dataset.plantId;

let _plant    = null;
let _images   = [];
let _imgIdx   = 0;
let _qty      = 1;

/* ── Bootstrap ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  ({ httpClient, ui, auth } = window.AppCore);
  T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };

  if (!PLANT_ID) { _showError('No plant specified.'); return; }
  _load();
  _wireQty();
  _wireCarousel();
  _wireOrder();
  _wireLogout();
});

/* ── Data ────────────────────────────────────────────────────── */
async function _load() {
  try {
    const res = await httpClient.get(`/api/plants/${PLANT_ID}`);
    if (!res.success) throw new Error(res.error || 'Plant not found');
    _plant  = res.data;
    _images = (_plant.images && _plant.images.length) ? _plant.images : [''];

    _renderBreadcrumb(_plant);
    _renderCarousel(_images);
    _renderInfo(_plant);
    _renderCareGuide(_plant);
    _renderNurseryPanel(_plant);
    _renderOrderPanel(_plant);
    _renderRelated(_plant.related_plants || []);
    _setPageMeta(_plant);

    document.getElementById('pageLoader').style.display = 'none';
    document.getElementById('breadcrumbWrap').style.display = 'block';
    document.getElementById('mainBody').style.display = 'grid';

  } catch (err) {
    console.error('plant_detail load:', err);
    _showError(err.message || 'Failed to load plant.');
  }
}

/* ── Renderers ───────────────────────────────────────────────── */
function _renderBreadcrumb(p) {
  const cat = p.category || '';
  document.getElementById('bcName').textContent = p.name;
  if (cat) {
    document.getElementById('bcCategory').textContent = cat;
    document.getElementById('bcCatSep').style.display = '';
  }
}

function _renderCarousel(imgs) {
  const mainImg  = document.getElementById('carouselMain');
  const thumbsEl = document.getElementById('carouselThumbs');
  const dotsEl   = document.getElementById('carouselDots');

  // Show first image
  _imgIdx = 0;
  mainImg.src = imgs[0] || '';
  mainImg.alt = _plant.name;

  if (imgs.length <= 1) {
    document.getElementById('carouselPrev').style.display = 'none';
    document.getElementById('carouselNext').style.display = 'none';
  }

  // Thumbnails
  thumbsEl.innerHTML = imgs.map((url, i) => `
    <img class="img-carousel-thumb ${i === 0 ? 'active' : ''}"
         src="${T(url)}" alt="View ${i + 1}"
         data-idx="${i}" loading="lazy"
         onerror="this.style.display='none'">
  `).join('');

  thumbsEl.querySelectorAll('.img-carousel-thumb').forEach(th => {
    th.addEventListener('click', () => _goToImg(+th.dataset.idx));
  });

  // Dots
  if (imgs.length > 1) {
    dotsEl.innerHTML = imgs.map((_, i) =>
      `<button class="img-carousel-dot ${i === 0 ? 'active' : ''}" data-idx="${i}" aria-label="Go to image ${i + 1}"></button>`
    ).join('');
    dotsEl.querySelectorAll('.img-carousel-dot').forEach(d => {
      d.addEventListener('click', () => _goToImg(+d.dataset.idx));
    });
  }
}

function _goToImg(idx) {
  _imgIdx = idx;
  const mainImg = document.getElementById('carouselMain');
  mainImg.style.opacity = '0';
  setTimeout(() => {
    mainImg.src = _images[idx];
    mainImg.style.opacity = '1';
  }, 130);

  document.querySelectorAll('.img-carousel-thumb').forEach((t, i) => t.classList.toggle('active', i === idx));
  document.querySelectorAll('.img-carousel-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
}

function _wireCarousel() {
  document.getElementById('carouselPrev').addEventListener('click', () => {
    _goToImg((_imgIdx - 1 + _images.length) % _images.length);
  });
  document.getElementById('carouselNext').addEventListener('click', () => {
    _goToImg((_imgIdx + 1) % _images.length);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') _goToImg((_imgIdx - 1 + _images.length) % _images.length);
    if (e.key === 'ArrowRight') _goToImg((_imgIdx + 1) % _images.length);
  });
}

function _renderInfo(p) {
  document.getElementById('plantName').textContent = p.name;
  document.getElementById('plantSciName').textContent = p.scientific_name || '';
  document.getElementById('plantCategoryBig').textContent = p.category || 'General';
  document.getElementById('plantDesc').textContent = p.description || 'No description available.';

  const stock = p.stock || 0;
  const stockClass = stock > 10 ? 'stock-available' : stock > 0 ? 'stock-low' : 'stock-out';
  const stockTxt   = stock > 10 ? `${stock} in stock` : stock > 0 ? `Only ${stock} left` : 'Out of stock';
  const pct = Math.min(100, (stock / 50) * 100);

  document.getElementById('stockBarText').textContent = stockTxt;
  const fill = document.getElementById('stockBarFill');
  fill.style.width = pct + '%';
  fill.className = `stock-bar-fill ${stock === 0 ? 'out' : stock <= 5 ? 'low' : ''}`;

  // Badges row
  const badges = document.getElementById('plantBadges');
  const careLevel = _careLevel(p);
  badges.innerHTML = `
    <span class="stock-badge ${stockClass}" style="padding:4px 10px;border-radius:var(--r-pill);font-size:.8rem;font-weight:600;">${T(stockTxt)}</span>
    <span style="background:var(--green-50);color:var(--green-700);border:1px solid var(--green-200);padding:4px 10px;border-radius:var(--r-pill);font-size:.78rem;font-weight:600;">${T(careLevel)} Care</span>
    ${p.size ? `<span style="background:var(--gray-100);color:var(--gray-700);padding:4px 10px;border-radius:var(--r-pill);font-size:.78rem;">${T(p.size)}</span>` : ''}
  `;
}

function _renderCareGuide(p) {
  const items = [
    { icon: '🌞', label: 'Light',       value: p.light_requirements || 'Standard' },
    { icon: '💧', label: 'Water',       value: p.water_requirements || 'Regular' },
    { icon: '🌡️', label: 'Temperature', value: p.temperature_range  || 'Room temp' },
    { icon: '📏', label: 'Mature Size', value: p.mature_size         || p.size || 'Medium' },
    { icon: '🪴', label: 'Soil',        value: p.soil_type           || 'Well-draining' },
    { icon: '🎯', label: 'Care Level',  value: _careLevel(p) },
  ];

  document.getElementById('careGrid').innerHTML = items.map(it => `
    <div style="background:var(--green-50);border:1px solid var(--green-100);border-radius:var(--r-lg);padding:14px;text-align:center;">
      <div style="font-size:1.6rem;margin-bottom:6px;">${it.icon}</div>
      <div style="font-size:.72rem;font-weight:600;color:var(--gray-500);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px;">${it.label}</div>
      <div style="font-size:.9rem;font-weight:600;color:var(--gray-800);">${T(it.value)}</div>
    </div>
  `).join('');

  if (p.care_instructions) {
    document.getElementById('careInstructions').style.display = 'block';
    document.getElementById('careInstructionsText').textContent = p.care_instructions;
  }
}

function _renderNurseryPanel(p) {
  document.getElementById('nurseryCardName').textContent = p.nursery_name || 'Unknown Nursery';
  const locEl = document.getElementById('nurseryCardLocation').querySelector('span');
  if (locEl) locEl.textContent = p.nursery_location || '';

  const phoneEl = document.getElementById('nurseryCardPhone');
  if (p.nursery_phone) {
    phoneEl.innerHTML = `<i class="fas fa-phone" style="color:var(--green-600)"></i> ${T(p.nursery_phone)}`;
  }

  const link = document.getElementById('nurseryCardLink');
  link.href = `/nurseries/${T(p.nursery_id)}`;

  const logoWrap = document.getElementById('nurseryLogoWrap');
  if (p.nursery_logo) {
    logoWrap.innerHTML = `<img src="${T(p.nursery_logo)}" alt="${T(p.nursery_name)} logo"
      style="width:52px;height:52px;border-radius:var(--r-md);object-fit:cover;border:2px solid var(--green-200);"
      onerror="this.outerHTML='<div style=\\'width:52px;height:52px;border-radius:var(--r-md);background:var(--green-600);display:flex;align-items:center;justify-content:center;font-size:1.4rem;\\'>🏪</div>'">`;
  } else {
    logoWrap.innerHTML = `<div style="width:52px;height:52px;border-radius:var(--r-md);background:var(--green-600);display:flex;align-items:center;justify-content:center;font-size:1.4rem;">🏪</div>`;
  }
}

function _renderOrderPanel(p) {
  const stock = p.stock || 0;

  document.getElementById('orderPrice').textContent = p.price ? `₹${parseFloat(p.price).toFixed(2)}` : 'Price TBD';

  const stockClass = stock > 10 ? 'stock-available' : stock > 0 ? 'stock-low' : 'stock-out';
  const stockTxt   = stock > 10 ? `✓ ${stock} in stock` : stock > 0 ? `⚠ Only ${stock} left` : '✗ Out of stock';
  document.getElementById('orderStockBadge').innerHTML = `
    <span class="stock-badge ${stockClass}" style="padding:5px 12px;border-radius:var(--r-pill);font-size:.82rem;font-weight:600;">${T(stockTxt)}</span>
  `;

  const qtyInput = document.getElementById('qtyInput');
  qtyInput.max = stock;

  const orderBtn = document.getElementById('orderBtn');
  if (stock <= 0) {
    orderBtn.disabled = true;
    orderBtn.textContent = 'Out of Stock';
    document.getElementById('qtyMinus').disabled = true;
    document.getElementById('qtyPlus').disabled = true;
    qtyInput.disabled = true;
  }

  // Quick care sidebar
  document.getElementById('quickCare').innerHTML = [
    { label: 'Light', value: p.light_requirements || '—' },
    { label: 'Water', value: p.water_requirements  || '—' },
    { label: 'Size',  value: p.mature_size || p.size || '—' },
    { label: 'Care',  value: _careLevel(p) },
  ].map(it => `
    <div style="background:var(--gray-50);border-radius:var(--r-sm);padding:8px 10px;">
      <div style="font-size:.7rem;color:var(--gray-500);font-weight:600;text-transform:uppercase;">${it.label}</div>
      <div style="font-size:.82rem;color:var(--gray-800);font-weight:500;">${T(it.value)}</div>
    </div>
  `).join('');
}

function _renderRelated(plants) {
  if (!plants.length) return;
  const section = document.getElementById('relatedSection');
  section.style.display = 'block';

  document.getElementById('relatedGrid').innerHTML = plants.map(p => {
    const img = (p.images && p.images[0]) || '';
    return `
      <a href="/plants/${T(p._id)}" class="plant-card" style="text-decoration:none;cursor:pointer;">
        <div style="overflow:hidden;">
          ${img
            ? `<img class="plant-card-img-hero" src="${T(img)}" alt="${T(p.name)}" loading="lazy" onerror="this.style.display='none'" style="height:140px;">`
            : `<div class="plant-card-img-hero" style="height:140px;background:linear-gradient(135deg,var(--green-100),var(--green-200));display:flex;align-items:center;justify-content:center;font-size:2rem;">🌱</div>`
          }
        </div>
        <div class="plant-card-body" style="padding:10px;">
          <div class="plant-card-name" style="font-size:.85rem;">${T(p.name)}</div>
          <div class="price-sale" style="font-size:.9rem;">${p.price ? '₹' + parseFloat(p.price).toFixed(2) : ''}</div>
        </div>
      </a>
    `;
  }).join('');
}

/* ── Qty ─────────────────────────────────────────────────────── */
function _wireQty() {
  const input = document.getElementById('qtyInput');
  document.getElementById('qtyMinus').addEventListener('click', () => {
    _qty = Math.max(1, _qty - 1);
    input.value = _qty;
  });
  document.getElementById('qtyPlus').addEventListener('click', () => {
    const max = _plant ? (_plant.stock || 99) : 99;
    _qty = Math.min(max, _qty + 1);
    input.value = _qty;
  });
  input.addEventListener('change', () => {
    _qty = Math.max(1, Math.min(_plant ? (_plant.stock || 99) : 99, parseInt(input.value) || 1));
    input.value = _qty;
  });
}

/* ── Order ───────────────────────────────────────────────────── */
function _wireOrder() {
  document.getElementById('orderBtn')?.addEventListener('click', _placeOrder);
}

async function _placeOrder() {
  if (!_plant) return;
  const btn = document.getElementById('orderBtn');
  const orig = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Placing Order…';
  btn.disabled = true;
  try {
    const res = await httpClient.post('/api/orders', {
      plant_id:   PLANT_ID,
      nursery_id: _plant.nursery_id,
      quantity:   _qty,
    });
    if (!res.success) throw new Error(res.error || 'Order failed');
    btn.innerHTML = '<i class="fas fa-check"></i> Order Placed!';
    btn.style.background = 'var(--green-600)';
    ui.showNotification(`Order placed for ${_plant.name}! Go to your dashboard to upload payment.`, 'success');
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.disabled = false;
      btn.style.background = '';
    }, 4000);
  } catch (err) {
    btn.innerHTML = orig;
    btn.disabled = false;
    ui.showNotification(err.message, 'error');
  }
}

/* ── Misc ────────────────────────────────────────────────────── */
function _wireLogout() {
  document.querySelectorAll('[data-action="logout"]').forEach(btn => {
    btn.addEventListener('click', () => auth.logout());
  });
}

function _careLevel(p) {
  if (p.care_level) return p.care_level.charAt(0).toUpperCase() + p.care_level.slice(1);
  const light = (p.light_requirements || '').toLowerCase();
  const water = (p.water_requirements || '').toLowerCase();
  if (light.includes('low') && water.includes('low')) return 'Easy';
  if (light.includes('direct') || water.includes('high') || water.includes('daily')) return 'Advanced';
  return 'Medium';
}

function _setPageMeta(p) {
  document.title = `${p.name} — FloraNest Care`;
  const desc = document.getElementById('pageDesc');
  if (desc) desc.setAttribute('content', (p.description || p.name).slice(0, 160));
}

function _showError(msg) {
  document.getElementById('pageLoader').innerHTML = `
    <div class="empty-state">
      <span class="empty-icon">⚠️</span>
      <h3>Could Not Load Plant</h3>
      <p class="empty-message">${T(msg)}</p>
      <a href="/plants" class="btn btn-primary btn-sm">← Back to Plants</a>
    </div>
  `;
}
})();

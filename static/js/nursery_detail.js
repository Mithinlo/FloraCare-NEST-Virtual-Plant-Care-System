/**
 * nursery_detail.js — Full nursery detail page
 * Depends on: core.js (window.AppCore)
 */
'use strict';

(function() {
let httpClient, ui, auth;
let T;

const NURSERY_ID = window.__NURSERY_ID__ || document.body.dataset.nurseryId;

// Gallery lightbox state
let _galleryImages = [];
let _lightboxIdx   = 0;

/* ── Bootstrap ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  ({ httpClient, ui, auth } = window.AppCore);
  T = v => {
    const d = document.createElement('div');
    d.textContent = String(v ?? '');
    return d.innerHTML;
  };

  if (!NURSERY_ID) { _showError('No nursery specified.'); return; }
  _load();
  _wireLightbox();
  _wireShare();
  _wireLogout();
});

/* ── Data ────────────────────────────────────────────────────── */
async function _load() {
  try {
    const [nurRes, plantsRes] = await Promise.all([
      httpClient.get(`/api/nurseries/${NURSERY_ID}`),
      httpClient.get(`/api/plants?nursery_id=${NURSERY_ID}`)
    ]);

    if (!nurRes.success) throw new Error(nurRes.error || 'Nursery not found');
    const n = nurRes.data;
    const plants = plantsRes.data || [];

    _renderHero(n);
    _renderBreadcrumb(n);
    _renderAbout(n);
    _renderGallery(n);
    _renderContactCard(n);
    _renderHoursCard(n);
    _renderPlants(plants);
    _setPageMeta(n);

    document.getElementById('pageLoader').style.display = 'none';
    document.getElementById('heroSection').style.display = 'block';
    document.getElementById('breadcrumbWrap').style.display = 'block';
    document.getElementById('mainBody').style.display = 'grid';

  } catch (err) {
    console.error('nursery_detail load:', err);
    _showError(err.message || 'Failed to load nursery.');
  }
}

/* ── Renderers ───────────────────────────────────────────────── */
function _renderHero(n) {
  const coverImg = document.getElementById('heroCoverImg');
  const cover = n.cover_photo || (n.images && n.images[0]) || '';
  if (cover) {
    coverImg.src = cover;
    coverImg.style.display = 'block';
    coverImg.onerror = () => { coverImg.style.display = 'none'; };
  }

  const logoWrap = document.getElementById('heroLogoWrap');
  if (n.logo) {
    logoWrap.innerHTML = `<img class="detail-hero-logo" src="${T(n.logo)}" alt="${T(n.name)} logo" onerror="this.parentElement.innerHTML='<div class=\\'detail-hero-logo-placeholder\\'>🏪</div>'">`;
  } else {
    logoWrap.innerHTML = `<div class="detail-hero-logo-placeholder">🏪</div>`;
  }

  document.getElementById('heroName').textContent = n.name;

  const sub = document.getElementById('heroSub');
  const loc = n.location || n.city || '';
  const plantCount = n.plant_count || 0;
  sub.innerHTML = `
    ${loc ? `<span><i class="fas fa-map-marker-alt"></i> ${T(loc)}</span>` : ''}
    <span><i class="fas fa-seedling"></i> ${T(plantCount)} Plants</span>
    ${n.phone ? `<span><i class="fas fa-phone"></i> ${T(n.phone)}</span>` : ''}
  `;

  document.getElementById('heroViewPlants').href = '#plants-section';
}

function _renderBreadcrumb(n) {
  document.getElementById('bcName').textContent = n.name;
}

function _renderAbout(n) {
  document.getElementById('aboutDesc').textContent = n.description || 'No description provided.';

  const specialtiesRow = document.getElementById('specialtiesRow');
  const specs = Array.isArray(n.specialties)
    ? n.specialties
    : (n.specialties || '').split(',').map(s => s.trim()).filter(Boolean);
  if (specs.length) {
    specialtiesRow.innerHTML = specs.map(s =>
      `<span style="background:var(--green-50);color:var(--green-700);border:1px solid var(--green-200);padding:4px 12px;border-radius:var(--r-pill);font-size:.78rem;font-weight:600;">${T(s)}</span>`
    ).join('');
  }
}

function _renderGallery(n) {
  // Collect all gallery images (gallery[] + images[] minus cover)
  const cover = n.cover_photo || '';
  let imgs = [...(n.gallery || []), ...(n.images || [])];
  imgs = [...new Set(imgs)].filter(u => u && u !== cover);

  if (!imgs.length) return;

  _galleryImages = imgs;
  const section = document.getElementById('gallerySection');
  section.style.display = 'block';

  const grid = document.getElementById('galleryGrid');
  grid.innerHTML = imgs.map((url, i) => `
    <div class="gallery-item" data-idx="${i}">
      <img src="${T(url)}" alt="Gallery photo ${i + 1}" loading="lazy" onerror="this.closest('.gallery-item').style.display='none'">
      <div class="gallery-item-overlay"><i class="fas fa-search-plus"></i></div>
    </div>
  `).join('');

  grid.querySelectorAll('.gallery-item').forEach(el => {
    el.addEventListener('click', () => _openLightbox(+el.dataset.idx));
  });
}

function _renderContactCard(n) {
  const rows = document.getElementById('infoRows');
  const items = [
    n.phone    && { icon: 'fa-phone',        label: 'Phone',   value: n.phone },
    n.email    && { icon: 'fa-envelope',     label: 'Email',   value: n.email },
    (n.location || n.address) && { icon: 'fa-map-marker-alt', label: 'Address', value: n.location || n.address },
    n.city     && !n.location && { icon: 'fa-city', label: 'City', value: [n.city, n.state, n.zip_code].filter(Boolean).join(', ') },
    n.website  && { icon: 'fa-globe',        label: 'Website', value: n.website, href: n.website },
  ].filter(Boolean);

  rows.innerHTML = items.map(it => `
    <div class="info-row">
      <div class="info-row-icon"><i class="fas ${T(it.icon)}"></i></div>
      <div>
        <span class="info-row-label">${T(it.label)}</span>
        <span class="info-row-value">${it.href
          ? `<a href="${T(it.href)}" target="_blank" rel="noopener" style="color:var(--green-600)">${T(it.value)}</a>`
          : T(it.value)
        }</span>
      </div>
    </div>
  `).join('');
}

function _renderHoursCard(n) {
  const hours = n.business_hours;
  if (!hours || typeof hours !== 'object') return;

  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const cardEl = document.getElementById('hoursCard');
  cardEl.style.display = 'block';

  // Determine open/closed now
  const now = new Date();
  const dayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][now.getDay()];
  const todayHours = hours[dayName] || hours[dayName.toLowerCase()];
  const isOpenNow = _isOpenNow(todayHours);

  const badge = document.getElementById('openStatusBadge');
  badge.innerHTML = isOpenNow
    ? `<div class="biz-hours-open-now">● Open Now</div>`
    : `<div class="biz-hours-closed-now">● Closed Now</div>`;

  const grid = document.getElementById('hoursGrid');
  grid.innerHTML = days.map(d => {
    const h = hours[d] || hours[d.toLowerCase()] || 'Closed';
    const isToday = d === dayName;
    const closed = h === 'Closed' || h === 'closed' || !h;
    return `
      <span class="biz-hours-day" style="${isToday ? 'color:var(--green-600)' : ''}">${d.slice(0,3)}</span>
      <span class="${closed ? 'biz-hours-closed' : 'biz-hours-time'}" style="${isToday ? 'font-weight:600' : ''}">
        ${T(h)}
      </span>
    `;
  }).join('');
}

function _isOpenNow(hoursStr) {
  if (!hoursStr || hoursStr === 'Closed') return false;
  // Parse "9:00 AM – 6:00 PM" or "9AM-6PM"
  const match = hoursStr.match(/(\d{1,2}(?::\d{2})?\s*[AP]M)\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*[AP]M)/i);
  if (!match) return false;
  const parseTime = s => {
    const d = new Date();
    const [time, ampm] = s.trim().split(/\s+/);
    let [h, m] = time.split(':').map(Number);
    if (!m) m = 0;
    if (/pm/i.test(ampm) && h !== 12) h += 12;
    if (/am/i.test(ampm) && h === 12) h = 0;
    d.setHours(h, m, 0, 0);
    return d;
  };
  const now = new Date();
  return now >= parseTime(match[1]) && now <= parseTime(match[2]);
}

function _renderPlants(plants) {
  const grid = document.getElementById('plantsGrid');
  const countEl = document.getElementById('plantCountLabel');
  countEl.textContent = plants.length;

  if (!plants.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><span class="empty-icon">🌱</span><h3>No Plants Listed</h3><p class="empty-message">This nursery hasn't added any plants yet.</p></div>`;
    return;
  }

  grid.innerHTML = plants.map(p => _plantCard(p)).join('');

  // Wire search
  document.getElementById('plantSearch').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    grid.querySelectorAll('.nursery-plant-card').forEach(card => {
      card.style.display = card.dataset.name.includes(q) ? '' : 'none';
    });
  });
}

function _plantCard(p) {
  const stock = p.stock || 0;
  const img = (p.images && p.images[0]) || '';
  const imgEl = img
    ? `<img class="plant-card-img-hero" src="${T(img)}" alt="${T(p.name)}" loading="lazy" onerror="this.style.display='none'">`
    : `<div class="plant-card-img-hero" style="background:linear-gradient(135deg,var(--green-100),var(--green-200));display:flex;align-items:center;justify-content:center;font-size:3rem;">🌱</div>`;

  const stockClass = stock > 10 ? 'stock-available' : stock > 0 ? 'stock-low' : 'stock-out';
  const stockTxt  = stock > 10 ? `${stock} in stock` : stock > 0 ? `Only ${stock} left` : 'Out of stock';

  const imgCount = p.images && p.images.length > 1
    ? `<div class="plant-card-img-count">+${p.images.length - 1} photos</div>` : '';

  return `
    <article class="plant-card nursery-plant-card" data-name="${T(p.name.toLowerCase())}">
      <div style="position:relative;overflow:hidden;">
        ${imgEl}
        ${imgCount}
      </div>
      <div class="plant-card-body" style="padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <div class="plant-card-name">${T(p.name)}</div>
            <div class="plant-card-meta">${T(p.category || 'General')}</div>
          </div>
          <span class="stock-badge ${stockClass}" style="white-space:nowrap;font-size:.72rem;padding:3px 8px;border-radius:var(--r-pill);font-weight:600;">${T(stockTxt)}</span>
        </div>
        <div class="plant-card-price">
          <span class="price-sale">${p.price ? '₹' + parseFloat(p.price).toFixed(2) : 'Price TBD'}</span>
        </div>
      </div>
      <div class="plant-card-actions">
        <a href="/plants/${T(p._id)}" class="btn btn-secondary btn-sm" style="flex:1;text-align:center;"><i class="fas fa-eye"></i> Details</a>
        <a href="/plants/${T(p._id)}" class="btn btn-primary btn-sm" style="flex:1;text-align:center;">${stock > 0 ? '<i class="fas fa-shopping-cart"></i> Order' : 'Out of Stock'}</a>
      </div>
    </article>
  `;
}

/* ── Lightbox ─────────────────────────────────────────────────── */
function _openLightbox(idx) {
  _lightboxIdx = idx;
  const lb = document.getElementById('galleryLightbox');
  document.getElementById('lightboxImg').src = _galleryImages[idx];
  lb.classList.add('open');
}

function _wireLightbox() {
  document.getElementById('lightboxClose').addEventListener('click', () => {
    document.getElementById('galleryLightbox').classList.remove('open');
  });
  document.getElementById('lightboxPrev').addEventListener('click', () => {
    _lightboxIdx = (_lightboxIdx - 1 + _galleryImages.length) % _galleryImages.length;
    document.getElementById('lightboxImg').src = _galleryImages[_lightboxIdx];
  });
  document.getElementById('lightboxNext').addEventListener('click', () => {
    _lightboxIdx = (_lightboxIdx + 1) % _galleryImages.length;
    document.getElementById('lightboxImg').src = _galleryImages[_lightboxIdx];
  });
  document.addEventListener('keydown', e => {
    const lb = document.getElementById('galleryLightbox');
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lb.classList.remove('open');
    if (e.key === 'ArrowLeft') document.getElementById('lightboxPrev').click();
    if (e.key === 'ArrowRight') document.getElementById('lightboxNext').click();
  });
  document.getElementById('galleryLightbox').addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
  });
}

function _wireShare() {
  document.getElementById('qaShare')?.addEventListener('click', () => {
    if (navigator.share) {
      navigator.share({ title: document.title, url: window.location.href });
    } else {
      navigator.clipboard?.writeText(window.location.href);
      ui.showNotification('Link copied to clipboard!', 'success');
    }
  });
}

function _wireLogout() {
  document.querySelectorAll('[data-action="logout"]').forEach(btn => {
    btn.addEventListener('click', () => auth.logout());
  });
}

function _setPageMeta(n) {
  document.title = `${n.name} — FloraNest Care`;
  document.getElementById('pageTitle').textContent = document.title;
  const desc = document.getElementById('pageDesc');
  if (desc) desc.setAttribute('content', n.description ? n.description.slice(0, 160) : n.name);
}

function _showError(msg) {
  document.getElementById('pageLoader').innerHTML = `
    <div class="empty-state">
      <span class="empty-icon">⚠️</span>
      <h3>Could Not Load Nursery</h3>
      <p class="empty-message">${T(msg)}</p>
      <a href="/nurseries" class="btn btn-primary btn-sm">← Back to Nurseries</a>
    </div>
  `;
}
})();
